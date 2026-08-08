import React, { useState, useEffect, useRef } from 'react';
import Head from 'next/head';
import { toast } from 'sonner';
import { motion, AnimatePresence } from 'framer-motion';
import EnterpriseRateConEngine from '../components/RateConParser';
// Assuming your css file is named HomeStudio.module.css
import styles from '../styles/HomeStudio.module.css'; 

const createDefaultLoad = () => ({
    id: `load_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
    pdfFile: null,
    pdfUrl: null,
    pickupDate: "",
    pickupTime: "",
    pickupAddress: "",
    drops: [{ id: Date.now(), date: "", time: "", address: "" }],
    commodity: "",
    puNumber: "",
    temp: "",
    output: ""
});

export default function LoadDispatchPro() {
    const [isBatchMode, setIsBatchMode] = useState(false);

    // --- State Array: Zero floating state residue ---
    const [loads, setLoads] = useState([createDefaultLoad()]);
    const [activeIndex, setActiveIndex] = useState(0);
    const activeLoad = loads[activeIndex] || createDefaultLoad();

    // --- Global Data (shared across tabs) ---
    const [checkInLocs, setCheckInLocs] = useState([]);
    const [selectedCheckIn, setSelectedCheckIn] = useState("");
    const [routes, setRoutes] = useState([]);
    const [selectedRoute, setSelectedRoute] = useState("");
    const [savedFormats, setSavedFormats] = useState([]);
    
    // --- UI/AI Modal State ---
    const [isAiModalOpen, setIsAiModalOpen] = useState(false);
    const [aiState, setAiState] = useState("idle"); 
    const [isDragging, setIsDragging] = useState(false);
    
    const fileInputRef = useRef(null);
    const outputRef = useRef(null);

    useEffect(() => {
        try {
            setCheckInLocs(JSON.parse(localStorage.getItem('saved_locs')) || []);
            setRoutes(JSON.parse(localStorage.getItem('saved_rts')) || []);
            setSavedFormats(JSON.parse(localStorage.getItem("saved_dispatch_formats")) || []);
        } catch (error) {
            console.error("Local storage sync error.");
        }
    }, []);

    const updateActiveLoad = (updates) => {
        setLoads(prev => prev.map((load, i) => i === activeIndex ? { ...load, ...updates } : load));
    };

    // ==========================================
    // TRUE BATCH AI PARSER (ONE PAYLOAD Flow)
    // ==========================================
    const handlePdfUploadBatch = async (files) => {
        const fileArray = Array.from(files).filter(file => file.type === "application/pdf");
        if (!fileArray.length) {
            toast.error("Please provide valid PDFs.");
            return;
        }

        setIsAiModalOpen(true);
        setAiState("analyzing");
        
        let currentLoads = [...loads];
        // Where to start appending parsed forms
        let startIndex = currentLoads[0].pickupAddress === "" && !currentLoads[0].pdfUrl && currentLoads.length === 1 ? 0 : currentLoads.length;
        if (startIndex === 0) currentLoads = [];

        try {
            // SINGLE mapped request to the secure backend BATCH API
            const batchResults = await EnterpriseRateConEngine.parseBatch(fileArray);

            fileArray.forEach((file, index) => {
                const fileUrl = URL.createObjectURL(file);
                let newLoad = createDefaultLoad();
                newLoad.pdfFile = file;
                newLoad.pdfUrl = fileUrl;

                const parsedData = batchResults[index] || {};

                newLoad = {
                    ...newLoad,
                    pickupDate: parsedData.pickupDate || "",
                    pickupTime: parsedData.pickupTime || "",
                    pickupAddress: parsedData.pickupAddress || "",
                    drops: parsedData.drops?.length > 0 ? parsedData.drops : newLoad.drops,
                    commodity: parsedData.commodity || "",
                    puNumber: parsedData.puNumber || "",
                    temp: parsedData.temp || ""
                };
                
                currentLoads.push(newLoad);
            });

            if (currentLoads.length === 0) currentLoads.push(createDefaultLoad());

            setLoads(currentLoads);
            setActiveIndex(startIndex);
            toast.success(`${fileArray.length} Rate Con(s) Scanned via ONE secure request!`);

        } catch (error) {
            console.error("Batch Failure:", error);
            toast.error("Batch payload processing failure.");
        }
        
        setAiState("idle");
        setIsAiModalOpen(false);
    };

    // SINGLE PDF upload (original flow)
    const handlePdfUploadSingle = async (file) => {
        if (!file || file.type !== "application/pdf") return;
        setAiState("reading");
        try {
            const parsedData = await EnterpriseRateConEngine.parse(file);
            updateActiveLoad({
                pdfFile: file,
                pdfUrl: URL.createObjectURL(file),
                pickupDate: parsedData.pickupDate || "",
                pickupTime: parsedData.pickupTime || "",
                pickupAddress: parsedData.pickupAddress || "",
                drops: parsedData.drops || activeLoad.drops,
                commodity: parsedData.commodity || "",
                puNumber: parsedData.puNumber || "",
                temp: parsedData.temp || ""
            });
            setIsAiModalOpen(false);
            toast.success("Rate Con Scanned! Verify details.");
        } catch (err) { toast.error("OCR Extraction failed."); }
        setAiState("idle");
    };

    // ==========================================
    // TABS MANAGEMENT (NO Conflict Layout)
    // ==========================================
    const addBlankTab = () => {
        setLoads(prev => [...prev, createDefaultLoad()]);
        setActiveIndex(loads.length);
    };

    const removeTab = (index) => {
        if (loads.length === 1) return;
        let newLoads = [...loads];
        if (newLoads[index].pdfUrl) URL.revokeObjectURL(newLoads[index].pdfUrl);
        newLoads.splice(index, 1);
        setLoads(newLoads);
        if (activeIndex >= newLoads.length) setActiveIndex(Math.max(0, newLoads.length - 1));
        else if (activeIndex === index) setActiveIndex(Math.max(0, index - 1));
    };

    const closeSplitScreen = () => {
        if (activeLoad.pdfUrl) URL.revokeObjectURL(activeLoad.pdfUrl);
        updateActiveLoad({ pdfUrl: null, pdfFile: null });
    };

    // ==========================================
    // ACTIVE FORM LOGIC
    // ==========================================
    const addDrop = () => {
        updateActiveLoad({ drops: [...activeLoad.drops, { id: Date.now(), date: "", time: "", address: "" }] });
    };
    
    const removeDrop = (idToRemove) => {
        updateActiveLoad({ drops: activeLoad.drops.filter(drop => drop.id !== idToRemove) });
    };
    
    const updateDrop = (id, field, value) => {
        updateActiveLoad({ drops: activeLoad.drops.map(drop => drop.id === id ? { ...drop, [field]: value } : drop) });
    };

    const handleAddGlobalOption = (key, setFunc) => {
        const val = window.prompt(`Enter new location/route:`)?.toUpperCase();
        if (val) {
            let items = JSON.parse(localStorage.getItem(key)) || [];
            if (!items.includes(val)) items.push(val);
            localStorage.setItem(key, JSON.stringify(items));
            setFunc(items);
            toast.success("Option Saved Globally!");
        }
    };

    const generateDispatchText = () => {
        let res = `Pickup: ${activeLoad.pickupDate} @ ${activeLoad.pickupTime.toUpperCase()}\n\nAddress:\n${activeLoad.pickupAddress}\n\n\n`;
        if (activeLoad.commodity.trim() !== "") res += `COMMODITY: ${activeLoad.commodity.trim().toUpperCase()}\n`;
        res += `PU# ${activeLoad.puNumber}\n`;
        if (activeLoad.temp.toUpperCase() !== "DRY") res += `TEMP: ${activeLoad.temp.toUpperCase()}\n`;
        res += `\n\n`;

        activeLoad.drops.forEach((drop, index) => {
            const dropLabel = activeLoad.drops.length === 1 ? 'Drop' : `Drop ${index + 1}`;
            res += `${dropLabel}: ${drop.date} @ ${drop.time.toUpperCase()}\n\nAddress:\n${drop.address}\n\n`;
        });

        if(selectedCheckIn) res += `*CHECK IN: ${selectedCheckIn.toUpperCase()}*\n\n`;
        if(selectedRoute) res += `*ROUTE: USE ${selectedRoute.toUpperCase()}*\n\n`;
        res += `*NOTE : USE LOAD LOCKS*\n\n`;
        res += `First Need trailer picture with open doors, then put seal on the trailer and send picture after pick up or there will be $1000 fine\n\n`;
        res += `NEED LOADING PPRS, SEAL PICTURE WHEN LOADED DO NOT MOVE WITHOUT SENDING THESE OR THERE WILL BE $500 FINE`;

        updateActiveLoad({ output: res });
        setTimeout(() => outputRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' }), 100);
    };

    const copyOutput = () => {
        if (!activeLoad.output) return;
        navigator.clipboard.writeText(activeLoad.output).then(() => toast.success("Dispatch copied!"));
    };

    const resetForm = () => {
        if (window.confirm("Clear all data for this tab?")) {
            updateActiveLoad({
                pickupDate: "", pickupTime: "", pickupAddress: "",
                drops: [{ id: Date.now(), date: "", time: "", address: "" }],
                commodity: "", puNumber: "", temp: "", output: ""
            });
        }
    };

    // Format Logic - Updates just the active tab
    const saveFormat = () => {
        const formatName = window.prompt("Dispatch Format Name:");
        if (!formatName) return;
        const dropsData = activeLoad.drops.map(d => ({ dropAddress: d.address }));
        const data = { 
            name: formatName, pickupAddress: activeLoad.pickupAddress, drops: dropsData, 
            dropAddress: activeLoad.drops[0]?.address || "", commodity: activeLoad.commodity, temp: activeLoad.temp, 
        };
        let localFormats = savedFormats.filter(item => item.name.toLowerCase() !== formatName.toLowerCase());
        localFormats.push(data);
        localStorage.setItem("saved_dispatch_formats", JSON.stringify(localFormats));
        setSavedFormats(localFormats);
        const blob = new Blob([JSON.stringify(data)], { type: "text/plain" });
        const a = document.createElement("a");
        const url = URL.createObjectURL(blob);
        a.href = url; a.download = `${formatName.replace(/\s+/g, '_')}_dispatch.txt`; a.click();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
        toast.success("Format saved!");
    };

    const applyFormat = (data) => {
        // Updates active form array state - no residue
        updateActiveLoad({
            pickupAddress: data.pickupAddress || "",
            commodity: data.commodity || "",
            temp: data.temp || "",
            drops: data.drops && data.drops.length > 0 
                ? data.drops.map(d => ({ id: Date.now() + Math.random(), date: "", time: "", address: d.dropAddress || "" }))
                : data.dropAddress ? [{ id: Date.now(), date: "", time: "", address: data.dropAddress }] : [{ id: Date.now(), date: "", time: "", address: "" }],
        });
        toast.success(`Loaded format: ${data.name}`);
    };

    const deleteFormat = (e, index) => {
        e.stopPropagation();
        const formatName = savedFormats[index].name;
        if (window.confirm(`Delete "${formatName}" shortcut?`)) {
            const updated = [...savedFormats]; 
            updated.splice(index, 1);
            setSavedFormats(updated); 
            localStorage.setItem("saved_dispatch_formats", JSON.stringify(updated));
            toast.success("Format deleted");
        }
    };

    return (
        <div className={styles.appStudioWrapper}>
            <Head><title>Dispatch Generator Studio | Dispatch Pro</title></Head>

            {/* AI MODAL */}
            <AnimatePresence>
                {isAiModalOpen && (
                    <div className={styles.modalOverlay} onClick={() => aiState === "idle" && setIsAiModalOpen(false)}>
                        <motion.div className={styles.aiModal} onClick={(e) => e.stopPropagation()} initial={{ opacity: 0, scale: 0.9, y: 20 }} animate={{ opacity: 1, scale: 1, y: 0 }} exit={{ opacity: 0, scale: 0.9, y: 20 }}>
                            <button className={styles.closeModalBtn} onClick={() => setIsAiModalOpen(false)} disabled={aiState !== "idle"}><span className="material-icons-round">close</span></button>
                            
                            <div className={styles.aiModalHeader}>
                                <span className={`material-icons-round ${styles.aiIconSparkle}`}>auto_awesome</span>
                                <h2>Smart Batch Extraction</h2>
                                <p>Provide Rate Cons (PDFs). ONE payload securely parsed to prevent rate limits.</p>
                            </div>

                            {aiState === "idle" && (
                                <div className={`${styles.aiDropzone} ${isDragging ? styles.aiDropzoneActive : ''}`}
                                    onDragOver={(e) => { e.preventDefault(); setIsDragging(true); }} onDragLeave={() => setIsDragging(false)}
                                    onDrop={(e) => { e.preventDefault(); setIsDragging(false); handlePdfUploadBatch(e.dataTransfer.files); }}
                                >
                                    <input type="file" accept="application/pdf" multiple className={styles.hiddenFile} 
                                        onChange={(e) => handlePdfUploadBatch(e.target.files)} id="pdf-upload"
                                    />
                                    <label htmlFor="pdf-upload" className={styles.aiDropzoneLabel}><span className="material-icons-round">upload_file</span><h3>Select Multiple PDFs</h3><p>or drag & drop</p></label>
                                </div>
                            )}

                            {aiState !== "idle" && (
                                <div className={styles.aiProcessingState}><div className={styles.scanSpinner}></div><h3 className={styles.aiPulseText}>Mapping context & addresses...</h3><div className={styles.aiTerminal}><div className={styles.laserLine}></div><pre>AGGREGATING OCR PAYLOAD...{"\n"}TRANSMITTING SECURE BATCH REQUEST...{"\n"}LOCATING ZIP CODES...{"\n"}MAPPING DROPS...</pre></div></div>
                            )}
                        </motion.div>
                    </div>
                )}
            </AnimatePresence>

            <div className={styles.mainAppWrapper}>
                {/* STUDIO HEADER */}
                <div className={styles.studioHeader}>
                    <div className={styles.pageHeaderGroup}>
                        <h1 className={styles.pageTitle} style={{margin:0}}><span className={`material-icons-round ${styles.icon}`}>send</span> Dispatch Studio</h1>
                        
                        {/* THE FIXed SLIDER TOGGLE REQUESTED */}
                        <div className={styles.studioToggleContainer} onClick={() => setIsBatchMode(!isBatchMode)}>
                            <div className={`${styles.sliderBackground} ${isBatchMode ? styles.batchActive : ''}`}>
                                <span className={styles.sliderLabel}>Single</span>
                                <span className={styles.sliderLabel}>Batch Payload</span>
                                <div className={styles.sliderThumb}></div>
                            </div>
                        </div>
                    </div>
                </div>

                {/* WORKSPACE BENEATH HEADER */}
                <div className={styles.studioWorkspace}>
                    
                    {/* BATCH TABS BAR - Always present, always conflict-free */}
                    <div className={styles.tabsSidebar}>
                        <div className={styles.sidebarHeader}>
                            <h3>Dispatches</h3>
                            <div style={{ display: 'flex', gap: '8px' }}>
                                <button className={styles.iconBtnStudio} onClick={addBlankTab} title="New Blank Form"><span className="material-icons-round">note_add</span></button>
                                {isBatchMode && <label className={styles.iconBtnStudio} title="Upload Multiple PDF Batch"><span className="material-icons-round">upload_file</span><input type="file" accept="application/pdf" multiple onChange={(e) => handlePdfUploadBatch(e.target.files)} style={{display: 'none'}} /></label>}
                            </div>
                        </div>

                        <div className={styles.tabsScroller}>
                            {loads.map((load, index) => (
                                <div key={load.id} className={`${styles.tabWidget} ${activeIndex === index ? styles.tabWidgetActive : ''}`} onClick={() => setActiveIndex(index)}>
                                    <span className={styles.tabNumBadge}>{index + 1}</span>
                                    <div className={styles.tabMeta}><strong>{load.puNumber ? `PU# ${load.puNumber}` : 'New Dispatch'}</strong><span>{load.pickupAddress ? load.pickupAddress.substring(0, 25) + '...' : 'Verify location'}</span></div>
                                    {loads.length > 1 && <button className={styles.tabWidgetDelete} onClick={(e) => { e.stopPropagation(); removeTab(index); }}><span className="material-icons-round">close</span></button>}
                                </div>
                            ))}
                        </div>
                    </div>

                    {/* DYNAMIC FORM PANE (SPLIT SCREEN IF PDF URL EXISTS) */}
                    <div className={activeLoad?.pdfUrl ? styles.mainContentSplit : styles.mainContentSingle}>
                        {activeLoad?.pdfUrl && (
                            <div className={styles.pdfPaneStudio}>
                                <div className={styles.paneHeaderStudio}><button className={styles.closePdfStudioBtn} onClick={closeSplitScreen} title="Close PDF"><span className="material-icons-round">visibility_off</span> Close PDF</button></div>
                                <div className={styles.iframeStudioContainer}><iframe src={`${activeLoad.pdfUrl}#toolbar=1&navpanes=0&view=FitH`} className={styles.viewerStudioIframe} title="Rate Con" /></div>
                            </div>
                        )}

                        <div className={styles.formPaneStudio}>
                            <div className={styles.formHeaderStudio}>
                                <h2 style={{ fontSize: '1.1rem', margin: 0 }}>Dispatch Form Data</h2>
                                {!isBatchMode && !activeLoad.pdfUrl && (
                                    <label className={styles.studioAutoBtn} title="Auto-fill ONE via PDF OCR">
                                        <span className="material-icons-round">auto_awesome</span> OCR Auto-Fill
                                        <input type="file" accept="application/pdf" onChange={(e) => handlePdfUploadSingle(e.target.files[0])} style={{display: 'none'}} />
                                    </label>
                                )}
                            </div>

                            {/* ZERO RESIDUE FORM ROWS - uses array indexing */}
                            <div className={styles.formStudioRow}>
                                <div className={styles.formStudioCol}>
                                    <h2 className={styles.sectionStudioTitle}><span className="material-icons-round">place</span> Pickup Details</h2>
                                    <div className={styles.formStudioGroup}><label className={styles.label Studio}>Pickup Date</label><input type="text" className={styles.input Studio} placeholder="MM/DD/YYYY" value={activeLoad.pickupDate} onChange={e => updateActiveLoad({pickupDate: e.target.value})} /></div>
                                    <div className={styles.formStudioGroup}><label className={styles.label Studio}>Pickup Time Window</label><input type="text" className={`${styles.input Studio} ${styles.uppercase Studio}`} placeholder="e.g. 8AM-2PM" value={activeLoad.pickupTime} onChange={e => updateActiveLoad({pickupTime: e.target.value})} /></div>
                                    <div className={styles.formStudioGroup}><label className={styles.label Studio}>Pickup Address</label><textarea className={styles.input Studio} rows={4} value={activeLoad.pickupAddress} onChange={e => updateActiveLoad({pickupAddress: e.target.value})}></textarea></div>
                                </div>

                                <div className={styles.formStudioCol}>
                                    <div className={styles.headerStudioWithBtn}><h2 className={styles.sectionStudioTitle}><span className="material-icons-round">flag</span> Delivery Details</h2><button className={styles.btnStudioInlineAdd} onClick={addDrop} title="Add drop"><span className="material-icons-round">add</span></button></div>
                                    <div>{activeLoad.drops.map((drop, index) => (
                                        <div key={drop.id} className={styles.dropStudioItem}>
                                            <div style={{ display: 'flex', justifyContent: 'flex-end' }}>{activeLoad.drops.length > 1 && <button className={styles.removeDropStudioBtn} onClick={() => removeDrop(drop.id)}><span className="material-icons-round">close</span> Remove</button>}</div>
                                            <div className={styles.formStudioGroup}><label className={styles.label Studio}>Drop {index + 1} Date</label><input type="text" className={styles.input Studio} placeholder="MM/DD/YYYY" value={drop.date} onChange={e => updateDrop(drop.id, 'date', e.target.value)} /></div>
                                            <div className={styles.formStudioGroup}><label className={styles.label Studio}>Drop {index + 1} Time Window</label><input type="text" className={`${styles.input Studio} ${styles.uppercase Studio}`} placeholder="e.g. 12AM-5AM" value={drop.time} onChange={e => updateDrop(drop.id, 'time', e.target.value)} /></div>
                                            <div className={styles.formStudioGroup}><label className={styles.label Studio}>Drop {index + 1} Address</label><textarea className={styles.input Studio} rows={3} value={drop.address} onChange={e => updateDrop(drop.id, 'address', e.target.value)}></textarea></div>
                                        </div>
                                    ))}</div>
                                </div>
                            </div>

                            <div className={styles.formStudioRow}>
                                <div className={styles.formStudioCol}>
                                    <h2 className={styles.sectionStudioTitle}><span className="material-icons-round">inventory_2</span> Load Specs</h2>
                                    <div className={styles.formStudioGroup}><label className={styles.label Studio}>Commodity</label><input type="text" className={styles.input Studio} value={activeLoad.commodity} onChange={e => updateActiveLoad({commodity: e.target.value})} /></div>
                                    <div className={styles.formStudioGroup}><label className={styles.label Studio}>PU#</label><input type="text" className={styles.input Studio} value={activeLoad.puNumber} onChange={e => updateActiveLoad({puNumber: e.target.value})} /></div>
                                    <div className={styles.formStudioGroup}><label className={styles.label Studio}>Temperature</label><input type="text" className={`${styles.input Studio} ${styles.uppercase Studio}`} placeholder="e.g. 34F or DRY" value={activeLoad.temp} onChange={e => updateActiveLoad({temp: e.target.value})} /></div>
                                </div>
                                <div className={styles.formStudioCol}>
                                    <h2 className={styles.sectionStudioTitle}><span className="material-icons-round">info</span> Global Settings</h2>
                                    <div className={styles.formStudioGroup}><label className={styles.label Studio}>Check In Location</label><div className={styles.dropdownStudioContainer}><select className={styles.input Studio} value={selectedCheckIn} onChange={e => setSelectedCheckIn(e.target.value)}><option value="">Select Location</option>{checkInLocs.map((loc, i) => <option key={i} value={loc}>{loc}</option>)}</select><button className={styles.btnStudioAddOption} onClick={() => handleAddGlobalOption('saved_locs', setCheckInLocs)}><span className="material-icons-round">add</span></button></div></div>
                                    <div className={styles.formStudioGroup}><label className={styles.label Studio}>Route Setup</label><div className={styles.dropdownStudioContainer}><select className={styles.input Studio} value={selectedRoute} onChange={e => setSelectedRoute(e.target.value)}><option value="">Select Route</option>{routes.map((rt, i) => <option key={i} value={rt}>{rt}</option>)}</select><button className={styles.btnStudioAddOption} onClick={() => handleAddGlobalOption('saved_rts', setRoutes)}><span className="material-icons-round">add</span></button></div></div>
                                </div>
                            </div>

                            <div className={styles.studioButtonGroup}>
                                <button className={`${styles.mainStudioBtn} ${styles.generateStudioBtn}`} onClick={generateDispatchText}><span className="material-icons-round">bolt</span> Generate</button>
                                <button className={`${styles.mainStudioBtn} ${styles.copyStudioBtn}`} onClick={copyOutput} disabled={!activeLoad.output}><span className="material-icons-round">content_copy</span> Copy</button>
                                <button className={`${styles.mainStudioBtn} ${styles.saveStudioFormatBtn}`} onClick={saveFormat}><span className="material-icons-round">bookmark_add</span> Save format.txt</button>
                                <button className={`${styles.mainStudioBtn} ${styles.loadStudioFormatBtn}`} onClick={() => fileInputRef.current?.click()}><span className="material-icons-round">upload_file</span> Load format.txt</button>
                                <button className={`${styles.mainStudioBtn} ${styles.resetStudioBtn}`} onClick={resetForm}><span className="material-icons-round">refresh</span> Clear</button>
                                <input type="file" ref={fileInputRef} style={{ display: 'none' }} accept=".txt" onChange={(e) => {
                                    const file = e.target.files[0]; 
                                    if (!file) return;
                                    const reader = new FileReader();
                                    reader.onload = (ev) => { try { applyFormat(JSON.parse(ev.target.result)); } catch (err) { toast.error("Invalid format file."); } };
                                    reader.readAsText(file); 
                                    e.target.value = null; 
                                }} />
                            </div>

                            {activeLoad.output && (
                                <div ref={outputRef} className={styles.outputStudioContainer}>
                                    <div className={styles.outputStudio}>{activeLoad.output}</div>
                                </div>
                            )}
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
}
