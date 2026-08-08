import React, { useState, useEffect, useRef } from 'react';
import Head from 'next/head';
import { toast } from 'sonner';
import { motion, AnimatePresence } from 'framer-motion';
// We will update this component next to handle multi-text extraction
import EnterpriseRateConEngine from '../components/RateConParser'; 
import styles from '../styles/Home.module.css';

export default function LoadDispatchPro() {
    // --- SINGLE FORM STATE (Current Active Load) ---
    const [pickupDate, setPickupDate] = useState("");
    const [pickupTime, setPickupTime] = useState("");
    const [pickupAddress, setPickupAddress] = useState("");
    const [drops, setDrops] = useState([{ id: Date.now(), date: "", time: "", address: "" }]);
    const [commodity, setCommodity] = useState("");
    const [puNumber, setPuNumber] = useState("");
    const [temp, setTemp] = useState("");
    
    // --- APP DATA ---
    const [checkInLocs, setCheckInLocs] = useState([]);
    const [selectedCheckIn, setSelectedCheckIn] = useState("");
    const [routes, setRoutes] = useState([]);
    const [selectedRoute, setSelectedRoute] = useState("");
    const [output, setOutput] = useState("");
    const [savedFormats, setSavedFormats] = useState([]);
    
    // --- AI / SPLIT SCREEN STATE ---
    const [isAiModalOpen, setIsAiModalOpen] = useState(false);
    const [pdfUrl, setPdfUrl] = useState(null);
    const [aiState, setAiState] = useState("idle"); 
    const [isDragging, setIsDragging] = useState(false);

    // --- BATCH PROCESSING STATE ---
    const [uploadMode, setUploadMode] = useState("single"); // "single" or "batch"
    const [parsedBatchLoads, setParsedBatchLoads] = useState([]); // Array of parsed loads
    const [currentBatchFileName, setCurrentBatchFileName] = useState("");
    
    const fileInputRef = useRef(null);
    const batchInputRef = useRef(null);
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

    // Helper to map generated dispatch text for copying
    const getDispatchTextForLoad = (load) => {
        let res = `Pickup: ${load.pickupDate} @ ${load.pickupTime?.toUpperCase()}\n\nAddress:\n${load.pickupAddress}\n\n\n`;
        if (load.commodity?.trim()) res += `COMMODITY: ${load.commodity.trim().toUpperCase()}\n`;
        res += `PU# ${load.puNumber}\n`;
        if (load.temp?.toUpperCase() !== "DRY") res += `TEMP: ${load.temp?.toUpperCase()}\n`;
        res += `\n\n`;

        load.drops?.forEach((drop, index) => {
            const dropLabel = load.drops.length === 1 ? 'Drop' : `Drop ${index + 1}`;
            res += `${dropLabel}: ${drop.date} @ ${drop.time?.toUpperCase()}\n\nAddress:\n${drop.address}\n\n`;
        });

        // Add global settings if selected in main form
        if (selectedCheckIn) res += `*CHECK IN: ${selectedCheckIn.toUpperCase()}*\n\n`;
        if (selectedRoute) res += `*ROUTE: USE ${selectedRoute.toUpperCase()}*\n\n`;
        
        res += `*NOTE : USE LOAD LOCKS*\n\n`;
        res += `First Need trailer picture with open doors, then put seal on the trailer and send picture after pick up or there will be $1000 fine\n\n`;
        res += `NEED LOADING PPRS, SEAL PICTURE WHEN LOADED DO NOT MOVE WITHOUT SENDING THESE OR THERE WILL BE $500 FINE`;
        
        return res;
    };

    // ==========================================
    // SINGLE PDF UPLOAD & PARSE
    // ==========================================
    const handlePdfUpload = async (file) => {
        if (!file || file.type !== "application/pdf") {
            toast.error("Please upload a valid PDF.");
            return;
        }
        // Clear previous batch state
        setParsedBatchLoads([]);
        setCurrentBatchFileName("");

        setAiState("analyzing");
        try {
            const parsedData = await EnterpriseRateConEngine.parseSingle(file);
            applyParsedDataToForm(parsedData);

            const fileUrl = URL.createObjectURL(file);
            setPdfUrl(fileUrl);
            setIsAiModalOpen(false);
            toast.success("Rate Con Scanned!");
        } catch (error) {
            console.error("Parser Error:", error);
            toast.error("Failed to parse document.");
        } finally {
            setAiState("idle");
        }
    };

    // ==========================================
    // BATCH PDF UPLOAD & PARSE (NEW)
    // ==========================================
    const handleBatchUpload = async (files) => {
        const fileArray = Array.from(files).filter(f => f.type === "application/pdf");
        if (fileArray.length < 2) {
            toast.error("Please select at least 2 PDFs for batch processing.");
            return;
        }

        // Reset current view
        closeSplitScreen();
        resetFormState();

        setAiState("batch_processing");
        setIsAiModalOpen(true);

        try {
            // Call utility to extract text locally from all PDFs and call batch API
            const results = await EnterpriseRateConEngine.parseBatch(fileArray);
            
            if (results && results.length > 0) {
                // Store object URLs for viewing later
                const resultsWithUrls = results.map(load => {
                    const originalFile = fileArray.find(f => f.name === load.fileName);
                    return {
                        ...load,
                        // Ensure ID exists for drops
                        drops: load.drops?.map(d => ({...d, id: d.id || Date.now() + Math.random()})) || [],
                        blobUrl: originalFile ? URL.createObjectURL(originalFile) : null
                    };
                });

                setParsedBatchLoads(resultsWithUrls);
                toast.success(`Successfully parsed ${resultsWithUrls.length} documents! See workspace below.`);
                setIsAiModalOpen(false);
                
                // Auto-load first one
                loadSingleFromBatch(resultsWithUrls[0]);
            }
        } catch (error) {
            console.error("Batch Error:", error);
            toast.error("Failed to process batch. Gemini quota might be exceeded.");
        } finally {
            setAiState("idle");
        }
    };

    // Helper to load data into main form
    const applyParsedDataToForm = (data) => {
        setPickupDate(data.pickupDate || "");
        setPickupTime(data.pickupTime || "");
        setPickupAddress(data.pickupAddress || "");
        if (data.drops && data.drops.length > 0) setDrops(data.drops);
        setCommodity(data.commodity || "");
        setPuNumber(data.puNumber || "");
        setTemp(data.temp || "");
        setOutput(""); // Clear output on new load
    };

    // Load specific item from batch tray into main editor
    const loadSingleFromBatch = (load) => {
        applyParsedDataToForm(load);
        setCurrentBatchFileName(load.fileName);
        if (load.blobUrl) {
            setPdfUrl(load.blobUrl);
        } else {
            setPdfUrl(null);
        }
        window.scrollTo({ top: 0, behavior: 'smooth' });
    };

    const copyAllBatchDispatches = () => {
        if (parsedBatchLoads.length === 0) return;
        
        const allText = parsedBatchLoads.map((load, index) => {
            const header = `=== LOAD ${index + 1} (${load.fileName}) ===\n`;
            const body = getDispatchTextForLoad(load);
            return header + body;
        }).join('\n\n' + '='.repeat(30) + '\n\n');

        navigator.clipboard.writeText(allText).then(() => {
            toast.success(`Copied all ${parsedBatchLoads.length} dispatches to clipboard!`);
        });
    };

    const closeSplitScreen = () => {
        // Only revoke if it's not part of the batch loads (to prevent breaking batch view)
        const isBlobInBatch = parsedBatchLoads.some(ld => ld.blobUrl === pdfUrl);
        if (pdfUrl && !isBlobInBatch) URL.revokeObjectURL(pdfUrl);
        
        setPdfUrl(null);
        setCurrentBatchFileName("");
        setAiState("idle");
    };

    // ==========================================
    // STANDARD LOGIC
    // ==========================================
    const addDrop = () => setDrops([...drops, { id: Date.now(), date: "", time: "", address: "" }]);
    const removeDrop = (idToRemove) => setDrops(drops.filter(drop => drop.id !== idToRemove));
    const updateDrop = (id, field, value) => setDrops(drops.map(drop => drop.id === id ? { ...drop, [field]: value } : drop));

    const handleAddLoc = () => {
        const val = window.prompt("Enter new location:")?.toUpperCase();
        if (val) {
            let items = [...checkInLocs];
            if (!items.includes(val)) items.push(val);
            localStorage.setItem('saved_locs', JSON.stringify(items));
            setCheckInLocs(items);
            setSelectedCheckIn(val);
            toast.success("Location Saved!");
        }
    };

    const handleAddRoute = () => {
        const val = window.prompt("Enter new route:")?.toUpperCase();
        if (val) {
            let items = [...routes];
            if (!items.includes(val)) items.push(val);
            localStorage.setItem('saved_rts', JSON.stringify(items));
            setRoutes(items);
            setSelectedRoute(val);
            toast.success("Route Saved!");
        }
    };

    const generateDispatch = () => {
        // Construct temporary object to use shared logic
        const currentLoad = { pickupDate, pickupTime, pickupAddress, commodity, puNumber, temp, drops };
        const res = getDispatchTextForLoad(currentLoad);
        setOutput(res);
        setTimeout(() => outputRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' }), 100);
    };

    const copyOutput = () => {
        if (!output) return;
        navigator.clipboard.writeText(output).then(() => toast.success("Dispatch copied to clipboard!"));
    };

    const resetFormState = () => {
        setPickupDate(""); setPickupTime(""); setPickupAddress("");
        setDrops([{ id: Date.now(), date: "", time: "", address: "" }]);
        setCommodity(""); setPuNumber(""); setTemp("");
        setOutput("");
    };

    const resetFormFull = () => {
        if (window.confirm("Clear all form data?")) {
            resetFormState();
            setSelectedCheckIn(""); setSelectedRoute("");
            // Revoke batch URLs
            parsedBatchLoads.forEach(ld => ld.blobUrl && URL.revokeObjectURL(ld.blobUrl));
            setParsedBatchLoads([]);
            closeSplitScreen();
        }
    };

    // --- Saved Format Logic (Unchanged) ---
    const saveFormat = () => {
        const formatName = window.prompt("Enter Dispatch Format Name:");
        if (!formatName) return;
        const dropsData = drops.map(d => ({ dropAddress: d.address }));
        const data = { 
            name: formatName, pickupAddress, drops: dropsData, commodity, temp, checkIn: selectedCheckIn, route: selectedRoute 
        };
        let localFormats = savedFormats.filter(item => item.name.toLowerCase() !== formatName.toLowerCase());
        localFormats.push(data);
        localStorage.setItem("saved_dispatch_formats", JSON.stringify(localFormats));
        setSavedFormats(localFormats);
        toast.success("Format saved!");
    };

    const applyFormat = (data) => {
        setPickupAddress(data.pickupAddress || ""); commodity(data.commodity || ""); setTemp(data.temp || "");
        if (data.drops?.length > 0) { setDrops(data.drops.map(d => ({ id: Date.now() + Math.random(), date: "", time: "", address: d.dropAddress || "" }))); }
        if (data.checkIn) { setSelectedCheckIn(data.checkIn); }
        if (data.route) { setSelectedRoute(data.route); }
        toast.success(`Loaded format: ${data.name || 'File'}`);
    };

    const handleFormatUpload = (e) => {
        const file = e.target.files[0]; if (!file) return;
        const reader = new FileReader();
        reader.onload = (ev) => { try { applyFormat(JSON.parse(ev.target.result)); } catch (err) { toast.error("Invalid format file"); } };
        reader.readAsText(file); e.target.value = null; 
    };

    return (
        <>
        <Head>
            <title>Dispatch Studio | Dispatch Pro</title>
            <link rel="icon" type="image/svg+xml" href="https://api.iconify.design/material-symbols/home-rounded.svg?color=%23007aff" />
        </Head>

        {/* AI UPLOAD MODAL */}
        <AnimatePresence>
            {isAiModalOpen && (
                <div className={styles.modalOverlay} onClick={() => aiState === "idle" && setIsAiModalOpen(false)}>
                    <motion.div className={styles.aiModal} onClick={(e) => e.stopPropagation()} initial={{ opacity: 0, scale: 0.9, y: 20 }} animate={{ opacity: 1, scale: 1, y: 0 }} exit={{ opacity: 0, scale: 0.9, y: 20 }}>
                        <button className={styles.closeModalBtn} onClick={() => setIsAiModalOpen(false)} disabled={aiState !== "idle"}>
                            <span className="material-icons-round">close</span>
                        </button>
                        
                        <div className={styles.aiModalHeader}>
                            <span className={`material-icons-round ${styles.aiIconSparkle}`}>auto_awesome</span>
                            <h2>{uploadMode === 'batch' ? "Smart Batch Extraction" : "Smart PDF Extraction"}</h2>
                            <p>
                                {uploadMode === 'batch' 
                                    ? "Upload multiple Rate Confirmation PDFs. We will process them in sequence."
                                    : "Upload a Rate Confirmation PDF. Our local engine will map out details."
                                }
                            </p>
                        </div>

                        {aiState === "idle" && (
                            <div className={styles.uploadModeSwitcher}>
                                <button className={uploadMode === 'single' ? styles.activeMode : ''} onClick={() => setUploadMode('single')}>Single PDF</button>
                                <button className={uploadMode === 'batch' ? styles.activeMode : ''} onClick={() => setUploadMode('batch')}>Batch (Multi)</button>
                            </div>
                        )}

                        {aiState === "idle" && (
                            <div 
                                className={`${styles.aiDropzone} ${isDragging ? styles.aiDropzoneActive : ''}`}
                                onDragOver={(e) => { e.preventDefault(); setIsDragging(true); }}
                                onDragLeave={() => setIsDragging(false)}
                                onDrop={(e) => {
                                    e.preventDefault(); setIsDragging(false);
                                    if (uploadMode === 'batch') handleBatchUpload(e.dataTransfer.files);
                                    else handlePdfUpload(e.dataTransfer.files[0]);
                                }}
                            >
                                {uploadMode === 'single' ? (
                                    <>
                                        <input type="file" accept="application/pdf" className={styles.hiddenFile} onChange={(e) => handlePdfUpload(e.target.files[0])} id="pdf-upload-single" />
                                        <label htmlFor="pdf-upload-single" className={styles.aiDropzoneLabel}>
                                            <span className="material-icons-round">upload_file</span>
                                            <h3>Drag & Drop Rate Con</h3><p>or click to browse</p>
                                        </label>
                                    </>
                                ) : (
                                    <>
                                        <input type="file" accept="application/pdf" multiple className={styles.hiddenFile} onChange={(e) => handleBatchUpload(e.target.files)} id="pdf-upload-batch" />
                                        <label htmlFor="pdf-upload-batch" className={styles.aiDropzoneLabel}>
                                            <span className="material-icons-round">library_books</span>
                                            <h3>Drag & Drop Multiple PDFs</h3><p>click to browse</p>
                                        </label>
                                    </>
                                )}
                            </div>
                        )}

                        {aiState !== "idle" && (
                            <div className={styles.aiProcessingState}>
                                <div className={styles.scanSpinner}></div>
                                <h3 className={styles.aiPulseText}>
                                    {aiState === "batch_processing" ? "Processing Batch via Gemini 1.5 Flash..." : "Analyzing Document..."}
                                </h3>
                                <div className={styles.aiTerminal}>
                                    <div className={styles.laserLine}></div>
                                    <pre>
                                        {uploadMode === 'batch' 
                                            ? `EXECUTING BATCH OCR...\nAGGREGATING TEXT PROMPT...\nCALLING GEMINI 1.5 FLASH...\nPARSING JSON ARRAY...`
                                            : `SCANNING BROKER DOCUMENT...\nLOCATING ZIP CODES & ADDRESSES...\nEXTRACTING PU# & COMMODITY...`
                                        }
                                    </pre>
                                </div>
                            </div>
                        )}
                    </motion.div>
                </div>
            )}
        </AnimatePresence>

        <div className={pdfUrl ? styles.splitScreenLayout : styles.normalLayout}>
            
            {/* LEFT: sticky PDF */}
            {pdfUrl && (
                <div className={styles.pdfPaneWrapper}>
                    <div className={styles.pdfWidgetCard}>
                        <div className={styles.paneHeader}>
                            <h3><span className="material-icons-round">visibility</span> Rate Con {currentBatchFileName && `(${currentBatchFileName})`}</h3>
                            <button className={styles.closePdfBtn} onClick={closeSplitScreen} title="Close PDF">
                                <span className="material-icons-round">close</span>
                            </button>
                        </div>
                        <div className={styles.iframeContainer}>
                            <iframe src={`${pdfUrl}#toolbar=1&navpanes=0&view=FitH`} className={styles.pdfIframe} title="Rate Con Viewer" />
                        </div>
                    </div>
                </div>
            )}

            {/* RIGHT: Form */}
            <div className={pdfUrl ? styles.formPane : styles.fullWidthPane}>
                <div className={pdfUrl ? styles.splitFormContainer : styles.container}>
                    
                    <div className={styles.pageHeaderGroup}>
                        <h1 className={styles.pageTitle}>
                            <span className={`material-icons-round ${styles.icon}`}>send</span> 
                            Dispatch Studio
                        </h1>
                        
                        <div className={styles.headerActionBtns}>
                            <button className={styles.aiMagicBtn} onClick={() => { setUploadMode('single'); setIsAiModalOpen(true); }}>
                                <span className="material-icons-round">auto_awesome</span>
                                Import PDF
                            </button>
                            <button className={`${styles.aiMagicBtn} ${styles.batchBtn}`} onClick={() => { setUploadMode('batch'); setIsAiModalOpen(true); }}>
                                <span className="material-icons-round">library_books</span>
                                Batch Process
                            </button>
                        </div>
                    </div>

                    {/* --- MAIN FORM (Pickup, Drops, Specs) --- */}
                    <div className={styles.formRow}>
                        <div className={styles.formCol}>
                            <h2 className={styles.sectionTitle}><span className={`material-icons-round ${styles.icon}`}>place</span> Pickup</h2>
                            <div className={styles.formGroup}>
                                <label className={`${styles.label} ${styles.required}`}>Date</label>
                                <input type="text" className={styles.input} placeholder="MM/DD/YYYY" value={pickupDate} onChange={e => setPickupDate(e.target.value)} />
                            </div>
                            <div className={styles.formGroup}>
                                <label className={`${styles.label} ${styles.required}`}>Time Window</label>
                                <input type="text" className={`${styles.input} ${styles.uppercase}`} placeholder="e.g. 8AM-2PM" value={pickupTime} onChange={e => setPickupTime(e.target.value)} />
                            </div>
                            <div className={styles.formGroup}>
                                <label className={`${styles.label} ${styles.required}`}>Address</label>
                                <textarea className={styles.input} rows={4} value={pickupAddress} onChange={e => setPickupAddress(e.target.value)} placeholder="Name /n Street /n City, ST Zip"></textarea>
                            </div>
                        </div>

                        <div className={styles.formCol}>
                            <div className={styles.headerWithBtn}>
                                <h2 className={styles.sectionTitle}><span className={`material-icons-round ${styles.icon}`}>flag</span> Deliveries</h2>
                                <button className={styles.btnInlineAdd} onClick={addDrop} title="Add drop"><span className="material-icons-round">add</span></button>
                            </div>
                            
                            {drops.map((drop, index) => (
                                <div key={drop.id} className={styles.dropItem}>
                                    <div className={styles.dropHeader}>
                                        <span className={styles.dropNumber}>#{index + 1}</span>
                                        {drops.length > 1 && <button className={styles.removeDropBtn} onClick={() => removeDrop(drop.id)}><span className="material-icons-round">delete</span></button>}
                                    </div>
                                    <div className={styles.formRowSmall}>
                                        <input type="text" className={styles.input} placeholder="Date" value={drop.date} onChange={e => updateDrop(drop.id, 'date', e.target.value)} />
                                        <input type="text" className={`${styles.input} ${styles.uppercase}`} placeholder="Time" value={drop.time} onChange={e => updateDrop(drop.id, 'time', e.target.value)} />
                                    </div>
                                    <textarea className={styles.input} rows={3} value={drop.address} onChange={e => updateDrop(drop.id, 'address', e.target.value)} placeholder="Address"></textarea>
                                </div>
                            ))}
                        </div>
                    </div>

                    <div className={styles.formRow}>
                        <div className={styles.formCol}>
                            <h2 className={styles.sectionTitle}><span className={`material-icons-round ${styles.icon}`}>inventory_2</span> Specs</h2>
                            <div className={styles.formRowSmall}>
                                <div className={styles.formGroup}>
                                    <label className={`${styles.label} ${styles.required}`}>PU / Load #</label>
                                    <input type="text" className={styles.input} value={puNumber} onChange={e => setPuNumber(e.target.value)} />
                                </div>
                                <div className={styles.formGroup}>
                                    <label className={`${styles.label} ${styles.required}`}>Temp</label>
                                    <input type="text" className={`${styles.input} ${styles.uppercase}`} placeholder="34F or DRY" value={temp} onChange={e => setTemp(e.target.value)} />
                                </div>
                            </div>
                            <div className={styles.formGroup}>
                                <label className={styles.label}>Commodity</label>
                                <input type="text" className={styles.input} value={commodity} onChange={e => setCommodity(e.target.value)} />
                            </div>
                        </div>

                        <div className={styles.formCol}>
                            <h2 className={styles.sectionTitle}><span className={`material-icons-round ${styles.icon}`}>settings</span> Macros</h2>
                            <div className={styles.formGroup}>
                                <label className={styles.label}>Check In At</label>
                                <div className={styles.dropdownContainer}>
                                    <select className={styles.input} value={selectedCheckIn} onChange={e => setSelectedCheckIn(e.target.value)}>
                                        <option value="">Select Company</option>
                                        {checkInLocs.map((loc, i) => <option key={i} value={loc}>{loc}</option>)}
                                    </select>
                                    <button className={styles.btnAddOption} onClick={handleAddLoc}><span className="material-icons-round">add</span></button>
                                </div>
                            </div>
                            <div className={styles.formGroup}>
                                <label className={styles.label}>Preferred Route</label>
                                <div className={styles.dropdownContainer}>
                                    <select className={styles.input} value={selectedRoute} onChange={e => setSelectedRoute(e.target.value)}>
                                        <option value="">Select Route</option>
                                        {routes.map((rt, i) => <option key={i} value={rt}>{rt}</option>)}
                                    </select>
                                    <button className={styles.btnAddOption} onClick={handleAddRoute}><span className="material-icons-round">add</span></button>
                                </div>
                            </div>
                        </div>
                    </div>

                    {/* --- ACTION BUTTONS --- */}
                    <div className={styles.buttonGroup}>
                        <button className={`${styles.mainBtn} ${styles.generateBtn}`} onClick={generateDispatch}><span className="material-icons-round">bolt</span> Generate</button>
                        <button className={`${styles.mainBtn} ${styles.copyBtn}`} onClick={copyOutput} disabled={!output}><span className="material-icons-round">content_copy</span> Copy</button>
                        <button className={`${styles.mainBtn} ${styles.saveFormatBtn}`} onClick={saveFormat}><span className="material-icons-round">bookmark</span> Save Preset</button>
                        <button className={`${styles.mainBtn} ${styles.loadFormatBtn}`} onClick={() => fileInputRef.current?.click()}><span className="material-icons-round">upload</span> Load Preset</button>
                        <button className={`${styles.mainBtn} ${styles.resetBtn}`} onClick={resetFormFull}><span className="material-icons-round">restart_alt</span> Reset</button>
                        <input type="file" ref={fileInputRef} style={{ display: 'none' }} accept=".txt" onChange={handleFormatUpload} />
                    </div>

                    {/* --- OUTPUT AREA --- */}
                    {output && (
                        <div ref={outputRef} className={styles.outputContainer}>
                            <div className={styles.outputHeader}>Generated Dispatch Text</div>
                            <div className={styles.output}>{output}</div>
                        </div>
                    )}
                </div>

                {/* ==========================================
                    BATCH WORKSPACE TRAY (NEW)
                   ========================================== */}
                <AnimatePresence>
                    {parsedBatchLoads.length > 0 && (
                        <motion.div 
                            className={styles.batchWorkspace}
                            initial={{ opacity: 0, y: 50 }}
                            animate={{ opacity: 1, y: 0 }}
                            exit={{ opacity: 0, y: 50 }}
                        >
                            <div className={styles.batchHeader}>
                                <h2><span className="material-icons-round">library_books</span> Batch Workspace ({parsedBatchLoads.length} Loads)</h2>
                                <button className={styles.copyAllBtn} onClick={copyAllBatchDispatches}>
                                    <span className="material-icons-round">content_copy</span> Copy All Dispatches
                                </button>
                            </div>

                            <div className={styles.batchGrid}>
                                {parsedBatchLoads.map((load, index) => {
                                    const isCurrent = load.fileName === currentBatchFileName;
                                    const dispatchText = getDispatchTextForLoad(load);

                                    return (
                                        <div key={index} className={`${styles.batchCard} ${isCurrent ? styles.batchCardActive : ''}`}>
                                            <div className={styles.batchCardHeader}>
                                                <div className={styles.batchCardMeta}>
                                                    <span className={styles.loadNumber}>Load {index + 1}</span>
                                                    <span className={styles.fileName} title={load.fileName}>{load.fileName}</span>
                                                </div>
                                                <button 
                                                    className={styles.iconCopyBtn} 
                                                    onClick={() => {
                                                        navigator.clipboard.writeText(dispatchText);
                                                        toast.success(`Dispatch ${index+1} copied!`);
                                                    }}
                                                    title="Copy this dispatch text"
                                                >
                                                    <span className="material-icons-round">content_copy</span>
                                                </button>
                                            </div>
                                            
                                            <div className={styles.batchCardBody}>
                                                <p><strong>PU:</strong> {load.puDate} @ {load.puTime}</p>
                                                <p><strong>From:</strong> {load.fromLocation}</p>
                                                <p><strong>PO/Load:</strong> {load.puNumber}</p>
                                            </div>

                                            <button className={styles.viewEditBtn} onClick={() => loadSingleFromBatch(load)}>
                                                <span className="material-icons-round">edit</span>
                                                {isCurrent ? "Currently Editing" : "View / Edit"}
                                            </button>
                                        </div>
                                    );
                                })}
                            </div>
                        </motion.div>
                    )}
                </AnimatePresence>
            </div>
        </div>
        </>
    );
}
