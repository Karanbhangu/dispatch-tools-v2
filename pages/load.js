import React, { useState, useEffect, useRef } from 'react';
import Head from 'next/head';
import { motion, AnimatePresence } from 'framer-motion';
import { toast } from 'sonner';
import NewLoadEngine from '../components/NewLoadParser';
import styles from '../styles/NewLoad.module.css';

// --- CORE HELPER: Generates the Tab-Separated Row ---
const generateLoadRowString = (data) => {
    let routeString = (data.fromLocation || "").trim().toUpperCase();
    const drops = data.drops || [];
    drops.forEach((dest, index) => {
        const val = (dest.value || dest.address || "").trim().toUpperCase();
        if (val) { routeString += index === 0 ? ` -------->>>>>>>> ${val}` : ` ----->>> ${val}`; }
    });

    // Fallback to drops array if root date/time is missing
    let delDate = data.delDate || (drops.length > 0 ? drops[0].date : "") || "";
    let delTime = data.delTime || (drops.length > 0 ? drops[0].time : "") || "";
    let delDay = data.delDay || "";
    if (!delDay && delDate) {
        const d = new Date(delDate);
        if (!isNaN(d)) delDay = d.toLocaleDateString('en-US', { weekday: 'long' }).toUpperCase();
    }

    return [
        (data.brokerLoad || "").trim(), (data.broker || "").trim().toUpperCase(), (data.rate || "").trim(), 
        routeString, (data.puDate || "").trim(), (data.puTime || "").trim().toUpperCase(), 
        delDate.trim(), delDay.trim().toUpperCase(), delTime.trim().toUpperCase(), 
        "", "", "", "", (data.temp || "").trim().toUpperCase() 
    ].join("\t");
};

export default function NewLoad() {
    const [isBatchMode, setIsBatchMode] = useState(false);

    // Form State
    const [brokerLoad, setBrokerLoad] = useState("");
    const [broker, setBroker] = useState("");
    const [rate, setRate] = useState("");
    const [temp, setTemp] = useState("");
    const [fromLocation, setFromLocation] = useState("");
    const [puDate, setPuDate] = useState("");
    const [puTime, setPuTime] = useState("");
    const [delDate, setDelDate] = useState("");
    const [delDay, setDelDay] = useState("");
    const [delTime, setDelTime] = useState(""); 
    const [destinations, setDestinations] = useState([{ id: Date.now(), value: "" }]);

    const [generatedData, setGeneratedData] = useState(null);
    const [clipboardRawData, setClipboardRawData] = useState("");
    
    const [pdfUrl, setPdfUrl] = useState(null);
    const [isAiModalOpen, setIsAiModalOpen] = useState(false);
    const [aiState, setAiState] = useState("idle"); 
    const [isDragging, setIsDragging] = useState(false);

    // Batch State
    const [batchState, setBatchState] = useState({
        isProcessing: false, current: 0, total: 0, statusText: "", results: []
    });
    
    // Tracks WHICH batch item is being previewed for edit
    const [previewBatchIndex, setPreviewBatchIndex] = useState(null);
    
    // Memory leak cleanup
    useEffect(() => { 
        return () => { 
            if (pdfUrl) URL.revokeObjectURL(pdfUrl); 
            batchState.results.forEach(res => { if (res.pdfUrl) URL.revokeObjectURL(res.pdfUrl); });
        }; 
    }, [pdfUrl, batchState.results]);

    const showToast = (message, type = "success") => {
        toast[type === 'error' ? 'error' : 'success'](message);
    };

    const getDayName = (dateString) => {
        if (!dateString) return "";
        const date = new Date(dateString);
        if (isNaN(date)) return "";
        return date.toLocaleDateString('en-US', { weekday: 'long' }).toUpperCase();
    };

    const handleSinglePdfUpload = async (file) => {
        if (!file || file.type !== "application/pdf") { showToast("Please upload a valid PDF.", "error"); return; }
        setAiState("analyzing");
        try {
            const parsedData = await NewLoadEngine.parse(file);
            setBrokerLoad(parsedData.brokerLoad || ""); setBroker(parsedData.broker || ""); setRate(parsedData.rate || ""); setFromLocation(parsedData.fromLocation || ""); setPuDate(parsedData.puDate || ""); setPuTime(parsedData.puTime || ""); setTemp(parsedData.temp || "");
            
            if (parsedData.drops && parsedData.drops.length > 0) {
                setDelDate(parsedData.drops[0].date || ""); setDelTime(parsedData.drops[0].time || ""); setDelDay(getDayName(parsedData.drops[0].date));
                setDestinations(parsedData.drops.map((drop, idx) => ({ id: Date.now() + idx, value: drop.address || "" })));
            }
            if (pdfUrl) URL.revokeObjectURL(pdfUrl);
            setPdfUrl(URL.createObjectURL(file));
            setIsAiModalOpen(false); setAiState("idle");
            showToast("Rate Con Scanned successfully!");
        } catch (error) {
            showToast("Failed to parse document.", "error");
            if (pdfUrl) URL.revokeObjectURL(pdfUrl); setPdfUrl(URL.createObjectURL(file));
            setIsAiModalOpen(false); setAiState("idle");
        }
    };

    const handleBatchUpload = async (e) => {
        const files = Array.from(e.target.files).filter(f => f.type === 'application/pdf');
        if (files.length === 0) return;

        setBatchState({ isProcessing: true, current: 0, total: files.length, statusText: "Initializing...", results: [] });

        try {
            const parsedArray = await NewLoadEngine.parseBatch(files, (curr, tot, text) => {
                setBatchState(prev => ({ ...prev, current: curr, total: tot, statusText: text }));
            });

            // Map and hoist properties to root level so the editor inputs populate automatically
            const finalResults = parsedArray.map((item, index) => {
                const hoistedDelDate = item.delDate || (item.drops && item.drops.length > 0 ? item.drops[0].date : "");
                const hoistedDelTime = item.delTime || (item.drops && item.drops.length > 0 ? item.drops[0].time : "");
                const hoistedDelDay = item.delDay || getDayName(hoistedDelDate);
                
                const flattenedItem = {
                    ...item,
                    delDate: hoistedDelDate,
                    delTime: hoistedDelTime,
                    delDay: hoistedDelDay,
                    id: Date.now() + index,
                    fileName: files[index]?.name || item.fileName || `Document_${index+1}.pdf`,
                    pdfUrl: URL.createObjectURL(files[index])
                };

                flattenedItem.rawString = generateLoadRowString(flattenedItem);
                return flattenedItem;
            });

            setBatchState(prev => ({ ...prev, isProcessing: false, results: finalResults }));
            showToast(`Batch processed ${finalResults.length} loads!`);
        } catch (err) {
            console.error("Batch Failed", err);
            showToast("Batch processing timed out or failed.", "error");
            setBatchState(prev => ({ ...prev, isProcessing: false }));
        }
    };

    const updateBatchItem = (index, field, value) => {
        const newResults = [...batchState.results];
        newResults[index][field] = value;
        if (field === 'delDate') newResults[index].delDay = getDayName(value); 
        newResults[index].rawString = generateLoadRowString(newResults[index]);
        setBatchState(prev => ({ ...prev, results: newResults }));
    };

    const groupedBatchLoads = batchState.results.reduce((acc, curr) => {
        const dateKey = curr.puDate || "Unknown Date";
        if (!acc[dateKey]) acc[dateKey] = [];
        acc[dateKey].push(curr);
        return acc;
    }, {});

    const copyBatchGroup = (dateKey) => {
        const loads = groupedBatchLoads[dateKey];
        const groupString = loads.map(load => load.rawString).join("\n");
        navigator.clipboard.writeText(groupString).then(() => showToast(`Copied ${loads.length} loads for ${dateKey}!`));
    };

    // Standard Form logic
    const addDestination = () => setDestinations([...destinations, { id: Date.now(), value: "" }]);
    const removeDestination = (id) => setDestinations(destinations.filter(d => d.id !== id));
    const updateDestination = (id, val) => setDestinations(destinations.map(d => d.id === id ? { ...d, value: val } : d));

    const handleGenerate = () => {
        const formData = { brokerLoad, broker, rate, temp, fromLocation, puDate, puTime, delDate, delDay, delTime, drops: destinations };
        const rawTab = generateLoadRowString(formData);
        let routeString = fromLocation.trim().toUpperCase();
        destinations.forEach((dest, index) => { if (dest.value.trim()) routeString += index === 0 ? ` -------->>>>>>>> ${dest.value.trim().toUpperCase()}` : ` ----->>> ${dest.value.trim().toUpperCase()}`; });
        
        setClipboardRawData(rawTab);
        setGeneratedData({ brokerLoad, broker: broker.toUpperCase(), rate, routeString, puDate, puTime: puTime.toUpperCase(), delDate, delDay: delDay.toUpperCase(), delTime: delTime.toUpperCase(), temp: temp.toUpperCase() });
        showToast("Row string generated successfully!");
    };
    
    const handleCopy = () => { if (!clipboardRawData) return showToast("Generate first!", "error"); navigator.clipboard.writeText(clipboardRawData).then(() => showToast("Copied to clipboard!")); };
    
    const handleClear = () => { 
        if (window.confirm("Clear form?")) { 
            setBrokerLoad(""); setBroker(""); setRate(""); setTemp(""); setFromLocation(""); setPuDate(""); setPuTime(""); setDelDate(""); setDelDay(""); setDelTime(""); 
            setDestinations([{ id: Date.now(), value: "" }]); setGeneratedData(null); setClipboardRawData(""); 
            if (pdfUrl) URL.revokeObjectURL(pdfUrl); setPdfUrl(null); 
            setBatchState({ isProcessing: false, current: 0, total: 0, statusText: "", results: [] });
            setPreviewBatchIndex(null);
        } 
    };

    const isSplitScreenActive = (pdfUrl && !isBatchMode);

    return (
        <>
        <Head>
            <title>New Load Entry</title>
            <link rel="icon" type="image/svg+xml" href="https://api.iconify.design/material-symbols/add-rounded.svg?color=%23007aff" />
        </Head>

        {/* --- DUAL SPLIT-SCREEN BATCH EDIT MODAL --- */}
        <AnimatePresence>
            {previewBatchIndex !== null && batchState.results[previewBatchIndex] && (
                <div className={styles.modalOverlay} onClick={() => setPreviewBatchIndex(null)}>
                    <motion.div 
                        className={styles.pdfCompareModal}
                        onClick={(e) => e.stopPropagation()}
                        initial={{ opacity: 0, scale: 0.95, y: 20 }}
                        animate={{ opacity: 1, scale: 1, y: 0 }}
                        exit={{ opacity: 0, scale: 0.95, y: 20 }}
                        transition={{ duration: 0.2 }}
                    >
                        <div className={styles.pdfCompareHeader}>
                            <h2><span className="material-icons-round">compare</span> Verify & Edit Load Data</h2>
                            <button className={styles.closeCompareBtn} onClick={() => setPreviewBatchIndex(null)} title="Close">
                                <span className="material-icons-round">close</span>
                            </button>
                        </div>
                        <div className={styles.pdfCompareBody}>
                            {/* LEFT: PDF Viewer */}
                            <div className={styles.pdfCompareLeft}>
                                <iframe 
                                    src={`${batchState.results[previewBatchIndex].pdfUrl}#toolbar=0&navpanes=0&view=Fit`} 
                                    className={styles.pdfIframeFullScreen} 
                                    title="PDF Viewer" 
                                />
                            </div>
                            {/* RIGHT: Structured Fields Editor */}
                            <div className={styles.pdfCompareRight}>
                                <div className={styles.scrollableEditor}>
                                    <h3 style={{fontSize: '1rem', marginTop: 0, color: 'var(--text-main)'}}>Edit Extracted Data</h3>
                                    <p style={{fontSize: '0.8rem', color: 'var(--text-muted)', marginBottom: '16px'}}>Update fields safely to prevent spreadsheet formatting errors.</p>
                                    
                                    <div className={styles.gridCols2}>
                                        <div className={styles.formGroup}><label className={styles.label}>Load #</label><input className={styles.input} value={batchState.results[previewBatchIndex].brokerLoad || ''} onChange={e => updateBatchItem(previewBatchIndex, 'brokerLoad', e.target.value)} /></div>
                                        <div className={styles.formGroup}><label className={styles.label}>Broker</label><input className={styles.input} value={batchState.results[previewBatchIndex].broker || ''} onChange={e => updateBatchItem(previewBatchIndex, 'broker', e.target.value)} /></div>
                                        <div className={styles.formGroup}><label className={styles.label}>Rate</label><input className={styles.input} value={batchState.results[previewBatchIndex].rate || ''} onChange={e => updateBatchItem(previewBatchIndex, 'rate', e.target.value)} /></div>
                                        <div className={styles.formGroup}><label className={styles.label}>Temp</label><input className={styles.input} value={batchState.results[previewBatchIndex].temp || ''} onChange={e => updateBatchItem(previewBatchIndex, 'temp', e.target.value)} /></div>
                                        
                                        <div className={styles.formGroup}><label className={styles.label}>PU Date</label><input className={styles.input} value={batchState.results[previewBatchIndex].puDate || ''} onChange={e => updateBatchItem(previewBatchIndex, 'puDate', e.target.value)} /></div>
                                        <div className={styles.formGroup}><label className={styles.label}>PU Time</label><input className={styles.input} value={batchState.results[previewBatchIndex].puTime || ''} onChange={e => updateBatchItem(previewBatchIndex, 'puTime', e.target.value)} /></div>
                                        
                                        <div className={styles.formGroup}><label className={styles.label}>Del Date</label><input className={styles.input} value={batchState.results[previewBatchIndex].delDate || ''} onChange={e => updateBatchItem(previewBatchIndex, 'delDate', e.target.value)} /></div>
                                        <div className={styles.formGroup}><label className={styles.label}>Del Time</label><input className={styles.input} value={batchState.results[previewBatchIndex].delTime || ''} onChange={e => updateBatchItem(previewBatchIndex, 'delTime', e.target.value)} /></div>
                                    </div>
                                    
                                    <div className={styles.formGroup}>
                                        <label className={styles.label}>Origin Location</label>
                                        <input className={styles.input} value={batchState.results[previewBatchIndex].fromLocation || ''} onChange={e => updateBatchItem(previewBatchIndex, 'fromLocation', e.target.value)} />
                                    </div>

                                    <div className={styles.formGroup} style={{ marginTop: '16px', background: 'var(--input-bg)', padding: '12px', borderRadius: '12px', border: '1px solid var(--border-hard)' }}>
                                        <label className={styles.label} style={{display: 'flex', alignItems: 'center', gap: '6px'}}><span className="material-icons-round" style={{fontSize: '14px', color: '#10b981'}}>grid_on</span> Generated Sheet Output (Tab-Separated)</label>
                                        <textarea 
                                            className={styles.input} 
                                            style={{ height: '70px', resize: 'none', background: 'var(--card-bg)', fontSize: '0.8rem', color: 'var(--text-muted)' }} 
                                            readOnly 
                                            value={batchState.results[previewBatchIndex].rawString} 
                                        />
                                    </div>

                                    <button 
                                        className={`${styles.btn} ${styles.btnAccent}`} 
                                        style={{ width: '100%', marginTop: 'auto' }} 
                                        onClick={() => { navigator.clipboard.writeText(batchState.results[previewBatchIndex].rawString); showToast("Row copied to clipboard!"); }}
                                    >
                                        <span className="material-icons-round">content_copy</span> Copy Row For Sheets
                                    </button>
                                </div>
                            </div>
                        </div>
                    </motion.div>
                </div>
            )}
        </AnimatePresence>

        {/* AI Modal (Single & Batch Upload) */}
        <AnimatePresence>
            {isAiModalOpen && (
                <div className={styles.modalOverlay} onClick={() => aiState === "idle" && setIsAiModalOpen(false)}>
                    <motion.div className={styles.aiModal} onClick={(e) => e.stopPropagation()} initial={{ opacity: 0, scale: 0.9, y: 20 }} animate={{ opacity: 1, scale: 1, y: 0 }} exit={{ opacity: 0, scale: 0.9, y: 20 }}>
                        <button className={styles.closeModalBtn} onClick={() => setIsAiModalOpen(false)} disabled={aiState !== "idle"}><span className="material-icons-round">close</span></button>
                        <div className={styles.aiModalHeader}>
                            <span className={`material-icons-round ${styles.aiIconSparkle}`}>auto_awesome</span>
                            <h2>{isBatchMode ? "Smart Batch Extraction" : "Smart PDF Extraction"}</h2>
                            <p>{isBatchMode ? "Upload multiple Rate Cons at once." : "Upload any Rate Confirmation PDF."}</p>
                        </div>
                        {aiState === "idle" ? (
                            <div className={styles.aiDropzone} onDragOver={(e) => { e.preventDefault(); setIsDragging(true); }} onDragLeave={() => setIsDragging(false)} onDrop={(e) => { e.preventDefault(); setIsDragging(false); if(isBatchMode) handleBatchUpload({target:{files: e.dataTransfer.files}}); else handleSinglePdfUpload(e.dataTransfer.files[0]); }}>
                                <input type="file" accept="application/pdf" multiple={isBatchMode} className={styles.hiddenFile} onChange={(e) => { if(isBatchMode) handleBatchUpload(e); else handleSinglePdfUpload(e.target.files[0]); }} id="pdf-upload" />
                                <label htmlFor="pdf-upload" className={styles.aiDropzoneLabel}><span className="material-icons-round">{isBatchMode ? "library_books" : "upload_file"}</span><h3>Drag & Drop Rate Con{isBatchMode ? "s" : ""} (PDF)</h3></label>
                            </div>
                        ) : (
                            <div className={styles.aiProcessingState}><div className={styles.scanSpinner}></div><h3 className={styles.aiPulseText}>{aiState === "reading" ? "Decrypting PDF Layers..." : "Mapping Contextual Logistics Data..."}</h3></div>
                        )}
                    </motion.div>
                </div>
            )}
        </AnimatePresence>

        <div className={styles.pageWrapper}>
            {/* --- HEADER TOGGLE --- */}
            <div className={styles.appHeaderControls}>
                <h1 className={styles.pageTitle} style={{ margin: 0 }}>
                    <span className={`material-icons-round ${styles.icon}`}>{isBatchMode ? "dynamic_feed" : "post_add"}</span>
                    Load Entry Pro
                </h1>
                
                <div className={styles.sliderToggleContainer} onClick={() => { setIsBatchMode(!isBatchMode); setPreviewBatchIndex(null); }}>
                    <div className={`${styles.sliderBackground} ${isBatchMode ? styles.batchActive : ''}`}>
                        <span className={styles.sliderLabel}>Single</span>
                        <span className={styles.sliderLabel}>Batch</span>
                        <div className={styles.sliderThumb}></div>
                    </div>
                </div>
            </div>

            {/* SINGLE MODE */}
            {!isBatchMode && (
                <div className={`${styles.mainLayout} ${isSplitScreenActive ? styles.isSplit : ''}`}>
                    {/* LEFT: PDF VIEWER WIDGET (view=Fit stops crazy zooming) */}
                    {isSplitScreenActive && (
                        <div className={styles.pdfViewerPane}>
                            <div className={styles.pdfHeader}>
                                <h3><span className="material-icons-round">picture_as_pdf</span> Rate Confirmation Document</h3>
                                <button onClick={() => { URL.revokeObjectURL(pdfUrl); setPdfUrl(null); }} className={styles.closePdfBtn}><span className="material-icons-round">close</span></button>
                            </div>
                            <iframe src={`${pdfUrl}#toolbar=0&view=Fit`} className={styles.pdfIframe} />
                        </div>
                    )}
                    
                    {/* RIGHT: SINGLE ENTRY FORM */}
                    <div className={styles.container}>
                        <div className={styles.pageHeaderGroup}>
                            <h2 style={{ fontSize: '1.2rem', margin: 0, fontWeight: 600 }}>Manual / Auto-Fill Form</h2>
                            <button className={styles.aiMagicBtn} onClick={() => setIsAiModalOpen(true)}><span className="material-icons-round">auto_awesome</span> Auto-Fill</button>
                        </div>

                        {/* Form Rows */}
                        <div className={styles.formRow}>
                            <div>
                                <h2 className={styles.sectionTitle}><span className="material-icons-round">tag</span> Load Specs</h2>
                                <div className={styles.formGroup}><label className={styles.label}>Broker Load #</label><input type="text" className={styles.input} value={brokerLoad} onChange={(e) => setBrokerLoad(e.target.value)} /></div>
                                <div className={styles.formGroup}><label className={styles.label}>Broker Name</label><input type="text" className={`${styles.input} ${styles.uppercase}`} value={broker} onChange={(e) => setBroker(e.target.value)} /></div>
                                <div className={styles.formGroup}><label className={styles.label}>Rate</label><input type="text" className={styles.input} value={rate} onChange={(e) => setRate(e.target.value)} /></div>
                                <div className={styles.formGroup}><label className={styles.label}>Temp/Dry</label><input type="text" className={`${styles.input} ${styles.uppercase}`} value={temp} onChange={(e) => setTemp(e.target.value)} /></div>
                            </div>
                            <div>
                                <h2 className={styles.sectionTitle}><span className="material-icons-round">place</span> Pickup Location</h2>
                                <div className={styles.formGroup}><label className={styles.label}>From (Origin)</label><input type="text" className={`${styles.input} ${styles.uppercase}`} value={fromLocation} onChange={(e) => setFromLocation(e.target.value)} /></div>
                                <div className={styles.gridCols2}>
                                    <div className={styles.formGroup}><label className={styles.label}>Pickup Date</label><input type="text" className={styles.input} value={puDate} onChange={(e) => setPuDate(e.target.value)} /></div>
                                    <div className={styles.formGroup}><label className={styles.label}>Pickup Time</label><input type="text" className={`${styles.input} ${styles.uppercase}`} value={puTime} onChange={(e) => setPuTime(e.target.value)} /></div>
                                </div>
                            </div>
                            <div>
                                <div className={styles.headerWithBtn}>
                                    <h2 className={styles.sectionTitle}><span className="material-icons-round">flag</span> Destinations</h2>
                                    <button className={styles.btnInlineAdd} onClick={addDestination}><span className="material-icons-round">add</span></button>
                                </div>
                                {destinations.map((dest, index) => (
                                    <div key={dest.id} className={`${styles.formGroup} ${styles.destItem}`}>
                                        <label className={styles.label}>To ({destinations.length === 1 ? 'Drop 1' : `Drop ${index + 1}`})</label>
                                        <input type="text" className={`${styles.input} ${styles.uppercase}`} value={dest.value} onChange={(e) => updateDestination(dest.id, e.target.value)} />
                                        {index > 0 && <button className={styles.removeDestBtn} onClick={() => removeDestination(dest.id)}><span className="material-icons-round">close</span></button>}
                                    </div>
                                ))}
                                <div className={styles.gridCols2}>
                                    <div className={styles.formGroup}><label className={styles.label}>Del Date</label><input type="text" className={styles.input} value={delDate} onChange={(e) => { setDelDate(e.target.value); setDelDay(getDayName(e.target.value)); }} /></div>
                                    <div className={styles.formGroup}><label className={styles.label}>Del Time</label><input type="text" className={`${styles.input} ${styles.uppercase}`} value={delTime} onChange={(e) => setDelTime(e.target.value)} /></div>
                                </div>
                            </div>
                        </div>

                        <div className={styles.buttonGroup}>
                            <button className={`${styles.btn} ${styles.btnAccent}`} onClick={handleGenerate}><span className="material-icons-round">bolt</span> Generate Load</button>
                            <button className={`${styles.btn} ${styles.btnDark}`} onClick={handleCopy} disabled={!generatedData}><span className="material-icons-round">content_copy</span> Copy to Sheets</button>
                            <button className={`${styles.btn} ${styles.btnSecondary}`} onClick={handleClear}><span className="material-icons-round">refresh</span> Clear Form</button>
                        </div>

                        {/* --- SINGLE MODE PREVIEW OUTPUT --- */}
                        <AnimatePresence>
                            {clipboardRawData && (
                                <motion.div 
                                    className={styles.outputContainer}
                                    initial={{ opacity: 0, y: 10, height: 0 }}
                                    animate={{ opacity: 1, y: 0, height: 'auto' }}
                                    exit={{ opacity: 0, y: 10, height: 0 }}
                                    style={{ marginTop: '30px' }}
                                >
                                    <div className={styles.headerWithBtn}>
                                        <h2 className={styles.sectionTitle} style={{ border: 'none', margin: 0 }}><span className="material-icons-round" style={{color: '#10b981'}}>grid_on</span> Generated Sheet Output</h2>
                                        <button className={styles.btnIconSmall} onClick={() => setClipboardRawData("")}><span className="material-icons-round">close</span></button>
                                    </div>
                                    <textarea 
                                        className={styles.input} 
                                        style={{ height: '70px', resize: 'none', background: 'var(--card-bg)', fontSize: '0.85rem', color: 'var(--text-muted)' }} 
                                        readOnly 
                                        value={clipboardRawData} 
                                    />
                                </motion.div>
                            )}
                        </AnimatePresence>
                    </div>
                </div>
            )}

            {/* BATCH MODE */}
            {isBatchMode && (
                <div className={styles.batchContainer}>
                    <div className={styles.batchHeaderCard}>
                        <h2>Bulk Rate Con Extraction</h2>
                        <p>Select multiple PDFs. Extract and format them directly for Google Sheets.</p>
                        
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
                                    <span>{batchState.statusText}</span>
                                    <span>{batchState.current} / {batchState.total}</span>
                                </div>
                                <div className={styles.progressBarBg}>
                                    <div className={styles.progressBarFill} style={{ width: `${(batchState.current / batchState.total) * 100}%` }}></div>
                                </div>
                            </div>
                        )}
                    </div>

                    {Object.keys(groupedBatchLoads).length > 0 && !batchState.isProcessing && (
                        <div className={styles.batchResultsArea}>
                            <div style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: '10px' }}>
                                <button className={`${styles.btn} ${styles.btnSecondary}`} onClick={handleClear}>
                                    <span className="material-icons-round">refresh</span> Clear All Batch Data
                                </button>
                            </div>
                            
                            {Object.entries(groupedBatchLoads).map(([dateKey, loads]) => (
                                <div key={dateKey} className={styles.dateGroupCard}>
                                    <div className={styles.dateGroupHeader}>
                                        <div className={styles.dateInfo}>
                                            <span className="material-icons-round">event</span><h3>{dateKey}</h3>
                                            <span className={styles.loadCountBadge}>{loads.length} Load{loads.length > 1 ? 's' : ''}</span>
                                        </div>
                                        <button className={`${styles.btn} ${styles.btnAccent} ${styles.btnSmall}`} onClick={() => copyBatchGroup(dateKey)}>
                                            <span className="material-icons-round">content_copy</span> Copy Group
                                        </button>
                                    </div>
                                    <div className={styles.batchTableWrapper}>
                                        <table className={styles.minimalTable}>
                                            <thead>
                                                <tr><th>File</th><th>Load #</th><th>Broker</th><th>Rate</th><th>Origin</th><th>PU Date</th><th style={{textAlign:'right'}}>Action</th></tr>
                                            </thead>
                                            <tbody>
                                                {loads.map((load) => {
                                                    const masterIndex = batchState.results.findIndex(r => r.id === load.id);
                                                    return (
                                                        <tr key={load.id}>
                                                            <td style={{ fontWeight: 600, color: 'var(--primary)' }}>{load.fileName}</td>
                                                            <td>{load.brokerLoad}</td><td>{load.broker}</td><td>{load.rate}</td><td>{load.fromLocation}</td><td>{load.puDate}</td>
                                                            <td style={{textAlign:'right'}}>
                                                                <button className={styles.btnIconSmall} onClick={() => setPreviewBatchIndex(masterIndex)} title="Compare & Edit">
                                                                    <span className="material-icons-round" style={{color: '#a855f7'}}>compare</span>
                                                                </button>
                                                            </td>
                                                        </tr>
                                                    );
                                                })}
                                            </tbody>
                                        </table>
                                    </div>
                                </div>
                            ))}
                        </div>
                    )}
                </div>
            )}

            <div className={`${styles.toast} ${toast.show ? styles.toastShow : ''}`}><span>{toast.message}</span></div>
        </div>
        </>
    );
}
