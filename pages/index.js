import React, { useState, useEffect, useRef } from 'react';
import Head from 'next/head';
import { toast } from 'sonner';
import { motion, AnimatePresence } from 'framer-motion';
import EnterpriseRateConEngine from '../components/RateConParser';
import styles from '../styles/NewLoad.module.css'; // USING NEWLOAD CSS FOR PERFECT CONSISTENCY

// --- CORE HELPER: Generates the Multi-Line Dispatch String ---
const generateDispatchText = (data, checkIn = "", route = "") => {
    let res = `Pickup: ${data.pickupDate || ''} @ ${(data.pickupTime || '').toUpperCase()}\n\nAddress:\n${data.pickupAddress || ''}\n\n\n`;
    if ((data.commodity || "").trim() !== "") res += `COMMODITY: ${data.commodity.trim().toUpperCase()}\n`;
    res += `PU# ${data.puNumber || ''}\n`;
    if ((data.temp || "").toUpperCase() !== "DRY" && data.temp) res += `TEMP: ${data.temp.toUpperCase()}\n`;
    res += `\n\n`;

    const drops = data.drops && data.drops.length > 0 ? data.drops : [{ date: "", time: "", address: "" }];
    drops.forEach((drop, index) => {
        const dropLabel = drops.length === 1 ? 'Drop' : `Drop ${index + 1}`;
        res += `${dropLabel}: ${drop.date || ''} @ ${(drop.time || '').toUpperCase()}\n\nAddress:\n${drop.address || ''}\n\n`;
    });

    if (checkIn) res += `*CHECK IN: ${checkIn.toUpperCase()}*\n\n`;
    if (route) res += `*ROUTE: USE ${route.toUpperCase()}*\n\n`;
    res += `*NOTE : USE LOAD LOCKS*\n\n`;
    res += `First Need trailer picture with open doors, then put seal on the trailer and send picture after pick up or there will be $1000 fine\n\n`;
    res += `NEED LOADING PPRS, SEAL PICTURE WHEN LOADED DO NOT MOVE WITHOUT SENDING THESE OR THERE WILL BE $500 FINE`;
    return res;
};

export default function LoadDispatchPro() {
    // --- MODE STATE ---
    const [isBatchMode, setIsBatchMode] = useState(false);

    // --- SINGLE FORM STATE ---
    const [pickupDate, setPickupDate] = useState("");
    const [pickupTime, setPickupTime] = useState("");
    const [pickupAddress, setPickupAddress] = useState("");
    const [drops, setDrops] = useState([{ id: Date.now(), date: "", time: "", address: "" }]);
    const [commodity, setCommodity] = useState("");
    const [puNumber, setPuNumber] = useState("");
    const [temp, setTemp] = useState("");
    const [output, setOutput] = useState("");

    // --- APP DATA ---
    const [checkInLocs, setCheckInLocs] = useState([]);
    const [selectedCheckIn, setSelectedCheckIn] = useState("");
    const [routes, setRoutes] = useState([]);
    const [selectedRoute, setSelectedRoute] = useState("");
    const [savedFormats, setSavedFormats] = useState([]);
    
    // --- UI/AI STATE ---
    const [pdfUrl, setPdfUrl] = useState(null);
    const [isAiModalOpen, setIsAiModalOpen] = useState(false);
    const [aiState, setAiState] = useState("idle"); 
    const [isDragging, setIsDragging] = useState(false);
    
    // --- BATCH STATE ---
    const [batchState, setBatchState] = useState({
        isProcessing: false, total: 0, results: []
    });

    const fileInputRef = useRef(null);
    const outputRef = useRef(null);

    useEffect(() => {
        try {
            setCheckInLocs(JSON.parse(localStorage.getItem('saved_locs')) || []);
            setRoutes(JSON.parse(localStorage.getItem('saved_rts')) || []);
            setSavedFormats(JSON.parse(localStorage.getItem("saved_dispatch_formats")) || []);
        } catch (error) {
            console.error("Failed to parse local storage data.");
        }
    }, []);

    useEffect(() => { return () => { if (pdfUrl) URL.revokeObjectURL(pdfUrl); }; }, [pdfUrl]);

    // ==========================================
    // SINGLE MODE LOGIC
    // ==========================================
    const handleSinglePdfUpload = async (file) => {
        if (!file || file.type !== "application/pdf") { toast.error("Please upload a valid PDF."); return; }
        
        setAiState("analyzing");
        try {
            const parsedData = await EnterpriseRateConEngine.parse(file);
            setPickupDate(parsedData.pickupDate || "");
            setPickupTime(parsedData.pickupTime || "");
            setPickupAddress(parsedData.pickupAddress || "");
            if (parsedData.drops && parsedData.drops.length > 0) setDrops(parsedData.drops);
            setCommodity(parsedData.commodity || "");
            setPuNumber(parsedData.puNumber || "");
            setTemp(parsedData.temp || "");

            if (pdfUrl) URL.revokeObjectURL(pdfUrl);
            setPdfUrl(URL.createObjectURL(file));
            setIsAiModalOpen(false);
            setAiState("idle");
            toast.success("Rate Con Scanned successfully!");
        } catch (error) {
            toast.error("Failed to parse document. You can still fill it manually.");
            if (pdfUrl) URL.revokeObjectURL(pdfUrl);
            setPdfUrl(URL.createObjectURL(file));
            setIsAiModalOpen(false);
            setAiState("idle");
        }
    };

    const generateSingleDispatch = () => {
        const data = { pickupDate, pickupTime, pickupAddress, drops, commodity, puNumber, temp };
        const res = generateDispatchText(data, selectedCheckIn, selectedRoute);
        setOutput(res);
        setTimeout(() => outputRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' }), 100);
        toast.success("Dispatch generated successfully!");
    };

    // ==========================================
    // BATCH MODE LOGIC
    // ==========================================
    const handleBatchUpload = async (e) => {
        const files = Array.from(e.target.files).filter(f => f.type === 'application/pdf');
        if (files.length === 0) return;

        setBatchState({ isProcessing: true, total: files.length, results: [] });

        try {
            // One call to the API
            const parsedArray = await EnterpriseRateConEngine.parseBatch(files);

            // Generate dispatch text for each parsed load using global check-in/route
            const finalResults = parsedArray.map((item, index) => ({
                fileName: files[index].name,
                data: item,
                dispatchText: generateDispatchText(item, selectedCheckIn, selectedRoute)
            }));

            setBatchState({ isProcessing: false, total: files.length, results: finalResults });
            toast.success(`Batch processed ${finalResults.length} loads!`);

        } catch (err) {
            console.error("Batch Failed", err);
            toast.error("Batch processing timed out or failed.");
            setBatchState({ isProcessing: false, total: 0, results: [] });
        }
    };

    const updateBatchText = (index, newText) => {
        const newResults = [...batchState.results];
        newResults[index].dispatchText = newText;
        setBatchState(prev => ({ ...prev, results: newResults }));
    };

    const copyBatchDispatch = (text) => {
        navigator.clipboard.writeText(text).then(() => toast.success("Dispatch copied!"));
    };

    // ==========================================
    // SHARED / UTILITY LOGIC
    // ==========================================
    const addDrop = () => setDrops([...drops, { id: Date.now(), date: "", time: "", address: "" }]);
    const removeDrop = (id) => setDrops(drops.filter(drop => drop.id !== id));
    const updateDrop = (id, field, value) => setDrops(drops.map(drop => drop.id === id ? { ...drop, [field]: value } : drop));

    const handleAddLoc = () => {
        const val = window.prompt("Enter new location:")?.toUpperCase();
        if (val && !checkInLocs.includes(val)) {
            const newLocs = [...checkInLocs, val];
            setCheckInLocs(newLocs); localStorage.setItem('saved_locs', JSON.stringify(newLocs));
            setSelectedCheckIn(val); toast.success("Location Saved!");
        }
    };

    const handleAddRoute = () => {
        const val = window.prompt("Enter new route:")?.toUpperCase();
        if (val && !routes.includes(val)) {
            const newRoutes = [...routes, val];
            setRoutes(newRoutes); localStorage.setItem('saved_rts', JSON.stringify(newRoutes));
            setSelectedRoute(val); toast.success("Route Saved!");
        }
    };

    const copyOutput = () => {
        if (!output) return toast.error("Generate first!");
        navigator.clipboard.writeText(output).then(() => toast.success("Copied!"));
    };

    const resetForm = () => {
        if (window.confirm("Clear form?")) {
            setPickupDate(""); setPickupTime(""); setPickupAddress("");
            setDrops([{ id: Date.now(), date: "", time: "", address: "" }]);
            setCommodity(""); setPuNumber(""); setTemp("");
            setOutput("");
            if (pdfUrl) URL.revokeObjectURL(pdfUrl); setPdfUrl(null);
        }
    };

    const saveFormat = () => {
        const formatName = window.prompt("Enter Dispatch Format Name:");
        if (!formatName) return;
        const data = { name: formatName, pickupAddress, drops: drops.map(d => ({ dropAddress: d.address })), commodity, temp, checkIn: selectedCheckIn, route: selectedRoute };
        let localFormats = savedFormats.filter(item => item.name.toLowerCase() !== formatName.toLowerCase());
        localFormats.push(data);
        localStorage.setItem("saved_dispatch_formats", JSON.stringify(localFormats));
        setSavedFormats(localFormats);
        toast.success("Format saved successfully!");
    };

    const applyFormat = (data) => {
        setPickupAddress(data.pickupAddress || ""); setCommodity(data.commodity || ""); setTemp(data.temp || "");
        if (data.drops && data.drops.length > 0) setDrops(data.drops.map(d => ({ id: Date.now() + Math.random(), date: "", time: "", address: d.dropAddress || "" })));
        else setDrops([{ id: Date.now(), date: "", time: "", address: "" }]);
        if (data.checkIn) { if (!checkInLocs.includes(data.checkIn)) setCheckInLocs([...checkInLocs, data.checkIn]); setSelectedCheckIn(data.checkIn); }
        if (data.route) { if (!routes.includes(data.route)) setRoutes([...routes, data.route]); setSelectedRoute(data.route); }
        toast.success(`Loaded format: ${data.name}`);
    };

    const deleteFormat = (e, index) => {
        e.stopPropagation();
        if (window.confirm("Delete shortcut?")) {
            const updated = [...savedFormats]; updated.splice(index, 1);
            setSavedFormats(updated); localStorage.setItem("saved_dispatch_formats", JSON.stringify(updated));
            toast.success("Format deleted");
        }
    };

    return (
        <>
        <Head><title>Dispatch Generator | Dispatch Pro</title></Head>

        {/* AI Modal (Single Mode Only) */}
        <AnimatePresence>
            {isAiModalOpen && !isBatchMode && (
                <div className={styles.modalOverlay} onClick={() => aiState === "idle" && setIsAiModalOpen(false)}>
                    <motion.div className={styles.aiModal} onClick={(e) => e.stopPropagation()} initial={{ opacity: 0, scale: 0.9, y: 20 }} animate={{ opacity: 1, scale: 1, y: 0 }} exit={{ opacity: 0, scale: 0.9, y: 20 }}>
                        <button className={styles.closeModalBtn} onClick={() => setIsAiModalOpen(false)} disabled={aiState !== "idle"}><span className="material-icons-round">close</span></button>
                        <div className={styles.aiModalHeader}>
                            <span className={`material-icons-round ${styles.aiIconSparkle}`}>auto_awesome</span>
                            <h2>Smart PDF Extraction</h2>
                        </div>
                        {aiState === "idle" ? (
                            <div className={styles.aiDropzone} onDragOver={(e) => { e.preventDefault(); setIsDragging(true); }} onDragLeave={() => setIsDragging(false)} onDrop={(e) => { e.preventDefault(); setIsDragging(false); handleSinglePdfUpload(e.dataTransfer.files[0]); }}>
                                <input type="file" accept="application/pdf" className={styles.hiddenFile} onChange={(e) => handleSinglePdfUpload(e.target.files[0])} id="pdf-upload" />
                                <label htmlFor="pdf-upload" className={styles.aiDropzoneLabel}><span className="material-icons-round">upload_file</span><h3>Drag & Drop Rate Con</h3></label>
                            </div>
                        ) : (
                            <div className={styles.aiProcessingState}><div className={styles.scanSpinner}></div><h3 className={styles.aiPulseText}>Mapping Logistics Data...</h3></div>
                        )}
                    </motion.div>
                </div>
            )}
        </AnimatePresence>

        <div className={styles.pageWrapper}>
            {/* HEADER CONTROLS (Exactly like NewLoad) */}
            <div className={styles.appHeaderControls}>
                <h1 className={styles.pageTitle} style={{ margin: 0 }}>
                    <span className={`material-icons-round ${styles.icon}`}>{isBatchMode ? "dynamic_feed" : "send"}</span>
                    Dispatch Generator
                </h1>
                
                <div className={styles.sliderToggleContainer} onClick={() => setIsBatchMode(!isBatchMode)}>
                    <div className={`${styles.sliderBackground} ${isBatchMode ? styles.batchActive : ''}`}>
                        <span className={styles.sliderLabel}>Single</span>
                        <span className={styles.sliderLabel}>Batch</span>
                        <div className={styles.sliderThumb}></div>
                    </div>
                </div>
            </div>

            {/* SHARED GLOBALS (Check-in & Route - Applies to both modes) */}
            <div className={styles.container} style={{ marginBottom: '24px', padding: '24px' }}>
                <h2 className={styles.sectionTitle} style={{ margin: 0, border: 'none', padding: 0 }}><span className="material-icons-round">info</span> Global Dispatch Settings (Applies to Single & Batch)</h2>
                <div className={styles.gridCols2} style={{ marginTop: '16px' }}>
                    <div className={styles.formGroup}>
                        <label className={styles.label}>Check In Location</label>
                        <div className={styles.dropdownContainer}>
                            <select className={styles.input} value={selectedCheckIn} onChange={e => setSelectedCheckIn(e.target.value)}>
                                <option value="">Select Location...</option>
                                {checkInLocs.map((loc, i) => <option key={i} value={loc}>{loc}</option>)}
                            </select>
                            <button className={styles.btnAddOption} onClick={handleAddLoc}><span className="material-icons-round">add</span></button>
                        </div>
                    </div>
                    <div className={styles.formGroup}>
                        <label className={styles.label}>Route Setup</label>
                        <div className={styles.dropdownContainer}>
                            <select className={styles.input} value={selectedRoute} onChange={e => setSelectedRoute(e.target.value)}>
                                <option value="">Select Route...</option>
                                {routes.map((rt, i) => <option key={i} value={rt}>{rt}</option>)}
                            </select>
                            <button className={styles.btnAddOption} onClick={handleAddRoute}><span className="material-icons-round">add</span></button>
                        </div>
                    </div>
                </div>
            </div>

            {/* SINGLE MODE UI */}
            {!isBatchMode && (
                <div className={`${styles.mainLayout} ${pdfUrl ? styles.isSplit : ''}`}>
                    {pdfUrl && (
                        <div className={styles.pdfViewerPane}>
                            <div className={styles.pdfHeader}>
                                <h3><span className="material-icons-round">picture_as_pdf</span> Document</h3>
                                <button onClick={() => { URL.revokeObjectURL(pdfUrl); setPdfUrl(null); }} className={styles.closePdfBtn}><span className="material-icons-round">close</span></button>
                            </div>
                            <iframe src={`${pdfUrl}#toolbar=0&view=FitH`} className={styles.pdfIframe} />
                        </div>
                    )}

                    <div className={styles.container}>
                        <div className={styles.pageHeaderGroup}>
                            <h2 style={{ fontSize: '1.2rem', margin: 0, fontWeight: 600 }}>Dispatch Details</h2>
                            <button className={styles.aiMagicBtn} onClick={() => setIsAiModalOpen(true)}><span className="material-icons-round">auto_awesome</span> Auto-Fill</button>
                        </div>

                        <div className={styles.formRow} style={{ gridTemplateColumns: '1fr 1fr', gap: '30px' }}>
                            {/* COL 1 */}
                            <div>
                                <h2 className={styles.sectionTitle}><span className="material-icons-round">place</span> Pickup</h2>
                                <div className={styles.gridCols2}>
                                    <div className={styles.formGroup}><label className={styles.label}>Date</label><input type="text" className={styles.input} value={pickupDate} onChange={e => setPickupDate(e.target.value)} /></div>
                                    <div className={styles.formGroup}><label className={styles.label}>Time</label><input type="text" className={`${styles.input} ${styles.uppercase}`} value={pickupTime} onChange={e => setPickupTime(e.target.value)} /></div>
                                </div>
                                <div className={styles.formGroup}><label className={styles.label}>Address</label><textarea className={styles.input} rows={4} value={pickupAddress} onChange={e => setPickupAddress(e.target.value)}></textarea></div>
                                
                                <h2 className={styles.sectionTitle} style={{ marginTop: '20px' }}><span className="material-icons-round">inventory_2</span> Specs</h2>
                                <div className={styles.formGroup}><label className={styles.label}>Commodity</label><input type="text" className={styles.input} value={commodity} onChange={e => setCommodity(e.target.value)} /></div>
                                <div className={styles.gridCols2}>
                                    <div className={styles.formGroup}><label className={styles.label}>PU#</label><input type="text" className={styles.input} value={puNumber} onChange={e => setPuNumber(e.target.value)} /></div>
                                    <div className={styles.formGroup}><label className={styles.label}>Temp/Dry</label><input type="text" className={`${styles.input} ${styles.uppercase}`} value={temp} onChange={e => setTemp(e.target.value)} /></div>
                                </div>
                            </div>
                            
                            {/* COL 2 */}
                            <div>
                                <div className={styles.headerWithBtn}>
                                    <h2 className={styles.sectionTitle}><span className="material-icons-round">flag</span> Drops</h2>
                                    <button className={styles.btnInlineAdd} onClick={addDrop}><span className="material-icons-round">add</span></button>
                                </div>
                                {drops.map((drop, index) => (
                                    <div key={drop.id} className={styles.destItem} style={{ background: 'var(--input-bg)', padding: '16px', borderRadius: '8px', marginBottom: '16px' }}>
                                        {index > 0 && <button className={styles.removeDestBtn} style={{ top: '10px' }} onClick={() => removeDrop(drop.id)}><span className="material-icons-round">close</span></button>}
                                        <div className={styles.gridCols2}>
                                            <div className={styles.formGroup}><label className={styles.label}>Date {index+1}</label><input type="text" className={styles.input} value={drop.date} onChange={e => updateDrop(drop.id, 'date', e.target.value)} /></div>
                                            <div className={styles.formGroup}><label className={styles.label}>Time {index+1}</label><input type="text" className={`${styles.input} ${styles.uppercase}`} value={drop.time} onChange={e => updateDrop(drop.id, 'time', e.target.value)} /></div>
                                        </div>
                                        <div className={styles.formGroup} style={{ marginBottom: 0 }}><label className={styles.label}>Address {index+1}</label><textarea className={styles.input} rows={2} value={drop.address} onChange={e => updateDrop(drop.id, 'address', e.target.value)}></textarea></div>
                                    </div>
                                ))}
                            </div>
                        </div>

                        <div className={styles.buttonGroup}>
                            <button className={`${styles.btn} ${styles.btnAccent}`} onClick={generateSingleDispatch}><span className="material-icons-round">bolt</span> Generate Dispatch</button>
                            <button className={`${styles.btn} ${styles.btnDark}`} onClick={copyOutput} disabled={!output}><span className="material-icons-round">content_copy</span> Copy Output</button>
                            <button className={`${styles.btn} ${styles.btnPurple}`} onClick={saveFormat}><span className="material-icons-round">bookmark_add</span> Save Format</button>
                            <button className={`${styles.btn} ${styles.btnSecondary}`} onClick={resetForm}><span className="material-icons-round">refresh</span> Clear Form</button>
                        </div>

                        {/* Saved Formats row */}
                        <div style={{ marginTop: '20px', padding: '16px', background: 'var(--input-bg)', borderRadius: '12px', border: '1px dashed var(--border-hard)' }}>
                            <h3 style={{ fontSize: '0.9rem', color: 'var(--text-muted)', marginBottom: '12px', display: 'flex', alignItems: 'center', gap: '6px' }}><span className="material-icons-round" style={{ fontSize: '18px' }}>bookmarks</span> Quick Formats</h3>
                            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
                                {savedFormats.length === 0 ? <span style={{ fontSize: '12px', color: 'var(--text-muted)' }}>No formats saved.</span> : savedFormats.map((f, i) => (
                                    <div key={i} className={styles.btnSecondary} style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', padding: '6px 12px', borderRadius: '20px', fontSize: '0.85rem', cursor: 'pointer', background: 'white' }} onClick={() => applyFormat(f)}>
                                        {f.name} <span className="material-icons-round" style={{ fontSize: '14px', color: 'var(--danger)' }} onClick={(e) => deleteFormat(e, i)}>close</span>
                                    </div>
                                ))}
                            </div>
                        </div>

                        {output && (
                            <div ref={outputRef} style={{ marginTop: '24px', padding: '24px', background: '#f8fafc', border: '1px solid #cbd5e1', borderRadius: '12px' }}>
                                <pre style={{ whiteSpace: 'pre-wrap', fontFamily: 'Inter, sans-serif', fontSize: '0.95rem', margin: 0, color: '#0f172a', lineHeight: 1.6 }}>{output}</pre>
                            </div>
                        )}
                    </div>
                </div>
            )}

            {/* BATCH MODE UI */}
            {isBatchMode && (
                <div className={styles.batchContainer}>
                    <div className={styles.batchHeaderCard}>
                        <h2>Bulk Dispatch Generation</h2>
                        <p>Upload multiple Rate Cons. Uses Global Settings above for Check-in & Route.</p>
                        
                        {!batchState.isProcessing && (
                            <div className={styles.batchDropzone}>
                                <input type="file" multiple accept="application/pdf" className={styles.hiddenFile} onChange={handleBatchUpload} id="batch-upload" />
                                <label htmlFor="batch-upload" className={styles.batchDropzoneLabel}>
                                    <span className="material-icons-round">file_upload</span>
                                    <h3>Select Multiple PDFs</h3>
                                </label>
                            </div>
                        )}

                        {batchState.isProcessing && (
                            <div className={styles.progressContainer}>
                                <div className={styles.progressHeader}>
                                    <span>Processing AI Extraction...</span>
                                </div>
                                <div className={styles.progressBarBg}>
                                    <div className={styles.progressBarFill} style={{ width: `100%`, animation: 'pulse 1.5s infinite' }}></div>
                                </div>
                            </div>
                        )}
                    </div>

                    {batchState.results.length > 0 && !batchState.isProcessing && (
                        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(400px, 1fr))', gap: '24px' }}>
                            {batchState.results.map((res, i) => (
                                <div key={i} className={styles.container} style={{ padding: '24px', margin: 0, display: 'flex', flexDirection: 'column' }}>
                                    <h3 style={{ fontSize: '1rem', color: 'var(--primary)', margin: '0 0 12px 0', borderBottom: '1px solid var(--border-hard)', paddingBottom: '12px' }}>
                                        {res.fileName}
                                    </h3>
                                    <textarea 
                                        style={{ width: '100%', flex: 1, minHeight: '250px', padding: '12px', background: '#f8fafc', border: '1px solid var(--border-hard)', borderRadius: '8px', fontFamily: 'Inter, sans-serif', fontSize: '0.9rem', resize: 'vertical', outline: 'none' }}
                                        value={res.dispatchText}
                                        onChange={(e) => updateBatchText(i, e.target.value)}
                                    />
                                    <button className={`${styles.btn} ${styles.btnAccent}`} style={{ width: '100%', marginTop: '16px' }} onClick={() => copyBatchDispatch(res.dispatchText)}>
                                        <span className="material-icons-round">content_copy</span> Copy Dispatch Text
                                    </button>
                                </div>
                            ))}
                        </div>
                    )}
                </div>
            )}
        </div>
        </>
    );
}
