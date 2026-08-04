import React, { useState, useEffect } from 'react';
import Head from 'next/head';
import { motion, AnimatePresence } from 'framer-motion';
import NewLoadEngine from '../components/NewLoadParser';
import styles from '../styles/NewLoad.module.css';

// --- CORE HELPER: Generates the Tab-Separated Row ---
const generateLoadRowString = (data) => {
    let routeString = (data.fromLocation || "").trim().toUpperCase();
    
    const drops = data.drops || [];
    drops.forEach((dest, index) => {
        // Handle both single form (dest.value) and direct AI output (dest.address)
        const val = (dest.value || dest.address || "").trim().toUpperCase();
        if (val) {
            if (index === 0) routeString += ` -------->>>>>>>> ${val}`;
            else routeString += ` ----->>> ${val}`;
        }
    });

    // Determine delivery details based on if it's form data or raw AI data
    let delDate = data.delDate || (drops.length > 0 ? drops[0].date : "") || "";
    let delTime = data.delTime || (drops.length > 0 ? drops[0].time : "") || "";
    
    let delDay = data.delDay || "";
    if (!delDay && delDate) {
        const d = new Date(delDate);
        if (!isNaN(d)) delDay = d.toLocaleDateString('en-US', { weekday: 'long' }).toUpperCase();
    }

    return [
        (data.brokerLoad || "").trim(), 
        (data.broker || "").trim().toUpperCase(), 
        (data.rate || "").trim(), 
        routeString, 
        (data.puDate || "").trim(), 
        (data.puTime || "").trim().toUpperCase(), 
        delDate.trim(), 
        delDay.trim().toUpperCase(), 
        delTime.trim().toUpperCase(), 
        "", "", "", "", 
        (data.temp || "").trim().toUpperCase() 
    ].join("\t");
};


export default function NewLoad() {
    // App Mode State
    const [isBatchMode, setIsBatchMode] = useState(false);

    // --- SINGLE FORM STATE ---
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
    const [savedFormats, setSavedFormats] = useState([]);
    
    // UI Feedback & PDF Viewer State
    const [toast, setToast] = useState({ show: false, message: "", type: "success" });
    const [pdfUrl, setPdfUrl] = useState(null);

    // AI Modal State (Single Mode)
    const [isAiModalOpen, setIsAiModalOpen] = useState(false);
    const [aiState, setAiState] = useState("idle"); 
    const [isDragging, setIsDragging] = useState(false);

    // --- BATCH PROCESSING STATE ---
    const [batchState, setBatchState] = useState({
        isProcessing: false,
        current: 0,
        total: 0,
        results: []
    });

    // Initialization
    useEffect(() => {
        setSavedFormats(JSON.parse(localStorage.getItem("saved_load_formats")) || []);
    }, []);

    useEffect(() => {
        return () => { if (pdfUrl) URL.revokeObjectURL(pdfUrl); };
    }, [pdfUrl]);

    const showToast = (message, type = "success") => {
        setToast({ show: true, message, type });
        setTimeout(() => setToast({ show: false, message, type }), 3000);
    };

    const getDayName = (dateString) => {
        if (!dateString) return "";
        const date = new Date(dateString);
        if (isNaN(date)) return "";
        return date.toLocaleDateString('en-US', { weekday: 'long' }).toUpperCase();
    };

    // ==========================================
    // SINGLE MODE LOGIC
    // ==========================================
    const handleSinglePdfUpload = async (file) => {
        if (!file || file.type !== "application/pdf") {
            showToast("Please upload a valid PDF.", "error"); return;
        }
        setAiState("analyzing");
        try {
            const parsedData = await NewLoadEngine.parse(file);

            setBrokerLoad(parsedData.brokerLoad || "");
            setBroker(parsedData.broker || "");
            setRate(parsedData.rate || "");
            setFromLocation(parsedData.fromLocation || "");
            setPuDate(parsedData.puDate || "");
            setPuTime(parsedData.puTime || "");
            setTemp(parsedData.temp || "");
            
            if (parsedData.drops && parsedData.drops.length > 0) {
                setDelDate(parsedData.drops[0].date || "");
                setDelTime(parsedData.drops[0].time || "");
                setDelDay(getDayName(parsedData.drops[0].date));
                const mappedDestinations = parsedData.drops.map((drop, idx) => ({ id: Date.now() + idx, value: drop.address || "" }));
                setDestinations(mappedDestinations);
            }

            if (pdfUrl) URL.revokeObjectURL(pdfUrl);
            setPdfUrl(URL.createObjectURL(file));

            setIsAiModalOpen(false);
            setAiState("idle");
            showToast("Rate Con Scanned successfully!");
        } catch (error) {
            console.error("Parser Error:", error);
            showToast("Failed to parse document. You can fill manually.", "error");
            if (pdfUrl) URL.revokeObjectURL(pdfUrl);
            setPdfUrl(URL.createObjectURL(file));
            setIsAiModalOpen(false);
            setAiState("idle");
        }
    };

    const closePdfViewer = () => {
        if (pdfUrl) URL.revokeObjectURL(pdfUrl);
        setPdfUrl(null);
    };

    const addDestination = () => setDestinations([...destinations, { id: Date.now(), value: "" }]);
    const removeDestination = (idToRemove) => setDestinations(destinations.filter(dest => dest.id !== idToRemove));
    const updateDestination = (id, val) => setDestinations(destinations.map(dest => dest.id === id ? { ...dest, value: val } : dest));

    const handleGenerate = () => {
        const formData = {
            brokerLoad, broker, rate, temp, fromLocation, puDate, puTime, delDate, delDay, delTime, drops: destinations
        };
        const rawTab = generateLoadRowString(formData);
        
        let routeString = fromLocation.trim().toUpperCase();
        destinations.forEach((dest, index) => {
            const val = dest.value.trim().toUpperCase();
            if (val) routeString += index === 0 ? ` -------->>>>>>>> ${val}` : ` ----->>> ${val}`;
        });

        setClipboardRawData(rawTab);
        setGeneratedData({
            brokerLoad, broker: broker.toUpperCase(), rate, routeString,
            puDate, puTime: puTime.toUpperCase(), delDate, delDay: delDay.toUpperCase(),
            delTime: delTime.toUpperCase(), temp: temp.toUpperCase()
        });
        showToast("String generated successfully!");
    };

    const handleCopy = () => {
        if (!clipboardRawData) { showToast("Generate a load first!", "error"); return; }
        navigator.clipboard.writeText(clipboardRawData).then(() => showToast("Copied! Ready to paste into Sheets."));
    };

    const handleClear = () => {
        if (window.confirm("Clear all form data?")) {
            setBrokerLoad(""); setBroker(""); setRate(""); setTemp(""); setFromLocation(""); setPuDate(""); setPuTime("");
            setDelDate(""); setDelDay(""); setDelTime(""); setDestinations([{ id: Date.now(), value: "" }]);
            setGeneratedData(null); setClipboardRawData(""); closePdfViewer();
        }
    };

    const saveFormat = () => {
        const formatName = window.prompt("Enter a name for this Load Format:");
        if (!formatName) return; 
        const toLocs = destinations.map(dest => dest.value.trim().toUpperCase());
        const data = { name: formatName, broker: broker.toUpperCase(), rate, from: fromLocation.toUpperCase(), tos: toLocs, temp: temp.toUpperCase() };
        let localFormats = savedFormats.filter(item => item.name.toLowerCase() !== formatName.toLowerCase());
        localFormats.push(data);
        localStorage.setItem("saved_load_formats", JSON.stringify(localFormats));
        setSavedFormats(localFormats);
        showToast("Format saved successfully!");
    };

    const applyFormat = (data) => {
        setBroker(data.broker || ""); setRate(data.rate || ""); setFromLocation(data.from || ""); setTemp(data.temp || "");
        if (data.tos && data.tos.length > 0) setDestinations(data.tos.map(loc => ({ id: Date.now() + Math.random(), value: loc })));
        else setDestinations([{ id: Date.now(), value: "" }]);
        showToast(`Loaded format: ${data.name}`);
    };

    const deleteFormat = (e, index) => {
        e.stopPropagation();
        if (window.confirm(`Delete "${savedFormats[index].name}" format?`)) {
            const updated = [...savedFormats];
            updated.splice(index, 1);
            setSavedFormats(updated);
            localStorage.setItem("saved_load_formats", JSON.stringify(updated));
            showToast("Format deleted");
        }
    };


    // ==========================================
    // BATCH MODE LOGIC
    // ==========================================
    const handleBatchUpload = async (e) => {
        const files = Array.from(e.target.files).filter(f => f.type === 'application/pdf');
        if (files.length === 0) return;

        setBatchState({ isProcessing: true, current: 0, total: files.length, results: [] });
        let newResults = [];

        for (let i = 0; i < files.length; i++) {
            setBatchState(prev => ({ ...prev, current: i + 1 }));
            try {
                const parsed = await NewLoadEngine.parse(files[i]);
                parsed.fileName = files[i].name; // Attach filename for reference
                parsed.rawString = generateLoadRowString(parsed); // Pre-calculate the tab string
                newResults.push(parsed);
            } catch (err) {
                console.error(`Failed to parse ${files[i].name}`, err);
                newResults.push({ fileName: files[i].name, error: true });
            }
        }
        
        setBatchState(prev => ({ ...prev, isProcessing: false, results: newResults }));
        showToast(`Batch processed ${files.length} loads!`);
    };

    // Group the batch results by pickup date
    const groupedBatchLoads = batchState.results.reduce((acc, curr) => {
        if (curr.error) {
            if (!acc["Errors"]) acc["Errors"] = [];
            acc["Errors"].push(curr);
            return acc;
        }
        const dateKey = curr.puDate || "No Date Found";
        if (!acc[dateKey]) acc[dateKey] = [];
        acc[dateKey].push(curr);
        return acc;
    }, {});

    const copyBatchGroup = (dateKey) => {
        const loads = groupedBatchLoads[dateKey];
        const groupString = loads.map(load => load.rawString).join("\n");
        navigator.clipboard.writeText(groupString).then(() => {
            showToast(`Copied ${loads.length} loads for ${dateKey}!`);
        });
    };

    return (
        <>
        <Head>
            <title>New Load Entry</title>
            <link rel="icon" type="image/svg+xml" href="https://api.iconify.design/material-symbols/add-box-rounded.svg?color=%23007aff" />
        </Head>

        {/* --- AI SINGLE UPLOAD MODAL --- */}
        <AnimatePresence>
            {isAiModalOpen && !isBatchMode && (
                <div className={styles.modalOverlay} onClick={() => aiState === "idle" && setIsAiModalOpen(false)}>
                    <motion.div className={styles.aiModal} onClick={(e) => e.stopPropagation()} initial={{ opacity: 0, scale: 0.9, y: 20 }} animate={{ opacity: 1, scale: 1, y: 0 }} exit={{ opacity: 0, scale: 0.9, y: 20 }}>
                        <button className={styles.closeModalBtn} onClick={() => setIsAiModalOpen(false)} disabled={aiState !== "idle"}><span className="material-icons-round">close</span></button>
                        <div className={styles.aiModalHeader}>
                            <span className={`material-icons-round ${styles.aiIconSparkle}`}>auto_awesome</span>
                            <h2>Smart PDF Extraction</h2>
                            <p>Upload a Rate Confirmation. Our engine will map the load specs directly into the fields.</p>
                        </div>
                        {aiState === "idle" && (
                            <div className={`${styles.aiDropzone} ${isDragging ? styles.aiDropzoneActive : ''}`} onDragOver={(e) => { e.preventDefault(); setIsDragging(true); }} onDragLeave={() => setIsDragging(false)} onDrop={(e) => { e.preventDefault(); setIsDragging(false); handleSinglePdfUpload(e.dataTransfer.files[0]); }}>
                                <input type="file" accept="application/pdf" className={styles.hiddenFile} onChange={(e) => handleSinglePdfUpload(e.target.files[0])} id="pdf-upload" />
                                <label htmlFor="pdf-upload" className={styles.aiDropzoneLabel}>
                                    <span className="material-icons-round">upload_file</span>
                                    <h3>Drag & Drop Rate Con (PDF)</h3><p>or click to browse your files</p>
                                </label>
                            </div>
                        )}
                        {aiState !== "idle" && (
                            <div className={styles.aiProcessingState}>
                                <div className={styles.scanSpinner}></div>
                                <h3 className={styles.aiPulseText}>{aiState === "reading" ? "Decrypting PDF Layers..." : "Mapping Contextual Logistics Data..."}</h3>
                                <div className={styles.aiTerminal}><div className={styles.laserLine}></div><pre>SCANNING BROKER DOCUMENT...{"\n"}EXTRACTING DATES & TIMES...{"\n"}MAPPING DESTINATIONS...</pre></div>
                            </div>
                        )}
                    </motion.div>
                </div>
            )}
        </AnimatePresence>

        <div className={styles.pageWrapper}>
            
            {/* APP HEADER & MODE TOGGLE */}
            <div className={styles.appHeaderControls}>
                <h1 className={styles.pageTitle} style={{ margin: 0 }}>
                    <span className={`material-icons-round ${styles.icon}`}>{isBatchMode ? "dynamic_feed" : "post_add"}</span>
                    {isBatchMode ? "Batch Processor Pro" : "Load Entry Pro"}
                </h1>
                
                <div className={styles.modeToggle}>
                    <button className={`${styles.toggleBtn} ${!isBatchMode ? styles.activeToggle : ''}`} onClick={() => setIsBatchMode(false)}>
                        <span className="material-icons-round">edit_document</span> Single Entry
                    </button>
                    <button className={`${styles.toggleBtn} ${isBatchMode ? styles.activeToggle : ''}`} onClick={() => setIsBatchMode(true)}>
                        <span className="material-icons-round">library_add</span> Batch Mode
                    </button>
                </div>
            </div>

            {/* ========================================= */}
            {/* VIEW 1: SINGLE ENTRY MODE                 */}
            {/* ========================================= */}
            {!isBatchMode && (
                <div className={`${styles.mainLayout} ${pdfUrl ? styles.isSplit : ''}`}>
                    {/* PDF VIEWER PANE */}
                    {pdfUrl && (
                        <div className={styles.pdfViewerPane}>
                            <div className={styles.pdfHeader}>
                                <h3><span className="material-icons-round">picture_as_pdf</span> Rate Confirmation Document</h3>
                                <button onClick={closePdfViewer} className={styles.closePdfBtn} title="Close PDF Viewer"><span className="material-icons-round">close</span></button>
                            </div>
                            <iframe src={`${pdfUrl}#toolbar=0&view=FitH`} className={styles.pdfIframe} title="PDF Viewer" />
                        </div>
                    )}

                    {/* MAIN FORM PANE */}
                    <div className={styles.container}>
                        <div className={styles.pageHeaderGroup}>
                            <h2 style={{ fontSize: '1.2rem', margin: 0, fontWeight: 600 }}>Manual / Auto-Fill Form</h2>
                            <button className={styles.aiMagicBtn} onClick={() => setIsAiModalOpen(true)}>
                                <span className="material-icons-round">auto_awesome</span> Auto-Fill via PDF
                            </button>
                        </div>

                        <div className={styles.formRow}>
                            <div>
                                <h2 className={styles.sectionTitle}><span className={`material-icons-round ${styles.icon}`}>tag</span> Load Specs</h2>
                                <div className={styles.formGroup}><label className={styles.label}>Broker Load #</label><input type="text" className={styles.input} value={brokerLoad} onChange={(e) => setBrokerLoad(e.target.value)} /></div>
                                <div className={styles.formGroup}><label className={styles.label}>Broker Name</label><input type="text" className={`${styles.input} ${styles.uppercase}`} value={broker} onChange={(e) => setBroker(e.target.value)} /></div>
                                <div className={styles.formGroup}><label className={styles.label}>Rate</label><input type="text" className={styles.input} value={rate} onChange={(e) => setRate(e.target.value)} /></div>
                                <div className={styles.formGroup}><label className={styles.label}>Temp/Dry</label><input type="text" className={`${styles.input} ${styles.uppercase}`} value={temp} onChange={(e) => setTemp(e.target.value)} /></div>
                            </div>
                            <div>
                                <h2 className={styles.sectionTitle}><span className={`material-icons-round ${styles.icon}`}>place</span> Pickup Location</h2>
                                <div className={styles.formGroup}><label className={styles.label}>From (Origin)</label><input type="text" className={`${styles.input} ${styles.uppercase}`} value={fromLocation} onChange={(e) => setFromLocation(e.target.value)} /></div>
                                <div className={styles.gridCols2}>
                                    <div className={styles.formGroup}><label className={styles.label}>Pickup Date</label><input type="text" className={styles.input} value={puDate} onChange={(e) => setPuDate(e.target.value)} /></div>
                                    <div className={styles.formGroup}><label className={styles.label}>Pickup Time</label><input type="text" className={`${styles.input} ${styles.uppercase}`} value={puTime} onChange={(e) => setPuTime(e.target.value)} /></div>
                                </div>
                            </div>
                            <div>
                                <div className={styles.headerWithBtn}>
                                    <h2 className={styles.sectionTitle}><span className={`material-icons-round ${styles.icon}`}>flag</span> Destinations</h2>
                                    <button className={styles.btnInlineAdd} onClick={addDestination}><span className="material-icons-round">add</span></button>
                                </div>
                                <div>
                                    {destinations.map((dest, index) => (
                                        <div key={dest.id} className={`${styles.formGroup} ${styles.destItem}`}>
                                            <label className={styles.label}>To ({destinations.length === 1 ? 'Drop 1' : `Drop ${index + 1}`})</label>
                                            <input type="text" className={`${styles.input} ${styles.uppercase}`} value={dest.value} onChange={(e) => updateDestination(dest.id, e.target.value)} />
                                            {index > 0 && <button className={styles.removeDestBtn} onClick={() => removeDestination(dest.id)}><span className="material-icons-round">close</span></button>}
                                        </div>
                                    ))}
                                </div>
                                <div className={styles.formGroup}><label className={styles.label}>Del Date</label><input type="text" className={styles.input} value={delDate} onChange={(e) => { setDelDate(e.target.value); setDelDay(getDayName(e.target.value)); }} /></div>
                                <div className={styles.gridCols2}>
                                    <div className={styles.formGroup}><label className={styles.label}>Del Day</label><input type="text" className={`${styles.input} ${styles.uppercase}`} value={delDay} onChange={(e) => setDelDay(e.target.value)} /></div>
                                    <div className={styles.formGroup}><label className={styles.label}>Del Time</label><input type="text" className={`${styles.input} ${styles.uppercase}`} value={delTime} onChange={(e) => setDelTime(e.target.value)} /></div>
                                </div>
                            </div>
                        </div>

                        <div className={styles.buttonGroup}>
                            <button className={`${styles.btn} ${styles.btnAccent}`} onClick={handleGenerate}><span className="material-icons-round">bolt</span> Generate Load</button>
                            <button className={`${styles.btn} ${styles.btnDark}`} onClick={handleCopy} disabled={!generatedData}><span className="material-icons-round">content_copy</span> Copy to Sheets</button>
                            <button className={`${styles.btn} ${styles.btnPurple}`} onClick={saveFormat}><span className="material-icons-round">bookmark_add</span> Save Format</button>
                            <button className={`${styles.btn} ${styles.btnSecondary}`} onClick={handleClear}><span className="material-icons-round">refresh</span> Clear Form</button>
                        </div>
                    </div>
                </div>
            )}


            {/* ========================================= */}
            {/* VIEW 2: BATCH PROCESSING MODE             */}
            {/* ========================================= */}
            {isBatchMode && (
                <div className={styles.batchContainer}>
                    
                    {/* BATCH DROPZONE */}
                    <div className={styles.batchHeaderCard}>
                        <h2>Bulk Rate Con Extraction</h2>
                        <p>Select multiple PDFs. The engine will extract, format, and organize them perfectly by Pickup Date.</p>
                        
                        {!batchState.isProcessing && (
                            <div className={styles.batchDropzone}>
                                <input type="file" multiple accept="application/pdf" className={styles.hiddenFile} onChange={handleBatchUpload} id="batch-upload" />
                                <label htmlFor="batch-upload" className={styles.batchDropzoneLabel}>
                                    <span className="material-icons-round">file_upload</span>
                                    <h3>Select Multiple PDFs</h3>
                                    <p>Shift+Click or Drag to select multiple</p>
                                </label>
                            </div>
                        )}

                        {/* PROGRESS BAR */}
                        {batchState.isProcessing && (
                            <div className={styles.progressContainer}>
                                <div className={styles.progressHeader}>
                                    <span>Processing Queue...</span>
                                    <span>{batchState.current} / {batchState.total}</span>
                                </div>
                                <div className={styles.progressBarBg}>
                                    <div className={styles.progressBarFill} style={{ width: `${(batchState.current / batchState.total) * 100}%` }}></div>
                                </div>
                                <p className={styles.progressSubtext}>Extracting logistics data via AI...</p>
                            </div>
                        )}
                    </div>

                    {/* BATCH RESULTS */}
                    {Object.keys(groupedBatchLoads).length > 0 && !batchState.isProcessing && (
                        <div className={styles.batchResultsArea}>
                            {Object.entries(groupedBatchLoads).map(([dateKey, loads]) => (
                                <div key={dateKey} className={styles.dateGroupCard}>
                                    <div className={styles.dateGroupHeader}>
                                        <div className={styles.dateInfo}>
                                            <span className="material-icons-round">event</span>
                                            <h3>{dateKey}</h3>
                                            <span className={styles.loadCountBadge}>{loads.length} Load{loads.length > 1 ? 's' : ''}</span>
                                        </div>
                                        {dateKey !== "Errors" && (
                                            <button className={`${styles.btn} ${styles.btnAccent} ${styles.btnSmall}`} onClick={() => copyBatchGroup(dateKey)}>
                                                <span className="material-icons-round">content_copy</span> Copy All
                                            </button>
                                        )}
                                    </div>
                                    
                                    <div className={styles.batchTableWrapper}>
                                        <table className={styles.minimalTable}>
                                            <thead>
                                                <tr>
                                                    <th>File</th>
                                                    <th>Load #</th>
                                                    <th>Broker</th>
                                                    <th>Rate</th>
                                                    <th>Origin</th>
                                                    <th>PU Date</th>
                                                    <th>Status</th>
                                                </tr>
                                            </thead>
                                            <tbody>
                                                {loads.map((load, i) => (
                                                    <tr key={i} className={load.error ? styles.rowError : ''}>
                                                        <td style={{ fontWeight: 600, color: 'var(--primary)' }}>{load.fileName}</td>
                                                        {load.error ? (
                                                            <td colSpan="6" style={{ color: 'var(--danger)' }}>Failed to extract data. PDF might be corrupted or illegible.</td>
                                                        ) : (
                                                            <>
                                                                <td>{load.brokerLoad}</td>
                                                                <td>{load.broker}</td>
                                                                <td>{load.rate}</td>
                                                                <td>{load.fromLocation}</td>
                                                                <td>{load.puDate}</td>
                                                                <td><span className={styles.statusSuccess}>Parsed</span></td>
                                                            </>
                                                        )}
                                                    </tr>
                                                ))}
                                            </tbody>
                                        </table>
                                    </div>
                                </div>
                            ))}
                        </div>
                    )}
                </div>
            )}

            {/* Toast Notification */}
            <div className={`${styles.toast} ${toast.show ? styles.toastShow : ''}`}>
                <span className="material-icons-round" style={{ color: toast.type === 'error' ? 'var(--danger)' : 'var(--success)' }}>
                    {toast.type === 'success' ? 'check_circle' : 'error_outline'}
                </span>
                <span>{toast.message}</span>
            </div>
        </div>
        </>
    );
}
