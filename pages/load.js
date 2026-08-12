// pages/newload.js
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
        const val = (dest.value || dest.address || "").trim().toUpperCase();
        if (val) { routeString += index === 0 ? ` -------->>>>>>>> ${val}` : ` ----->>> ${val}`; }
    });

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
    const [savedFormats, setSavedFormats] = useState([]);
    
    const [toast, setToast] = useState({ show: false, message: "", type: "success" });
    const [pdfUrl, setPdfUrl] = useState(null);

    const [isAiModalOpen, setIsAiModalOpen] = useState(false);
    const [aiState, setAiState] = useState("idle"); 
    const [isDragging, setIsDragging] = useState(false);

    // Custom Warning Modal State
    const [warningModal, setWarningModal] = useState({ show: false, title: "", message: "" });

    // Batch State
    const [batchState, setBatchState] = useState({
        isProcessing: false, current: 0, total: 0, statusText: "", results: []
    });

    useEffect(() => { setSavedFormats(JSON.parse(localStorage.getItem("saved_load_formats")) || []); }, []);
    useEffect(() => { return () => { if (pdfUrl) URL.revokeObjectURL(pdfUrl); }; }, [pdfUrl]);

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

            const finalResults = parsedArray.map(item => ({
                ...item,
                rawString: generateLoadRowString(item)
            }));

            setBatchState(prev => ({ ...prev, isProcessing: false, results: finalResults }));
            showToast(`Batch processed ${finalResults.length} loads!`);

        } catch (err) {
            console.error("Batch Failed", err);
            showToast("Batch processing timed out or failed.", "error");
            setBatchState(prev => ({ ...prev, isProcessing: false }));
        }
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

    const addDestination = () => setDestinations([...destinations, { id: Date.now(), value: "" }]);
    const removeDestination = (id) => setDestinations(destinations.filter(d => d.id !== id));
    const updateDestination = (id, val) => setDestinations(destinations.map(d => d.id === id ? { ...d, value: val } : d));

    const handleGenerate = () => {
        // Validation: Block generation if From Location or First Destination is empty
        if (!fromLocation.trim() || !destinations[0]?.value.trim()) {
            setWarningModal({
                show: true,
                title: "Missing Route Details",
                message: "Please ensure both the Origin (From) and at least one Destination (To) are filled out before generating."
            });
            return;
        }

        const formData = { brokerLoad, broker, rate, temp, fromLocation, puDate, puTime, delDate, delDay, delTime, drops: destinations };
        const rawTab = generateLoadRowString(formData);
        let routeString = fromLocation.trim().toUpperCase();
        destinations.forEach((dest, index) => { if (dest.value.trim()) routeString += index === 0 ? ` -------->>>>>>>> ${dest.value.trim().toUpperCase()}` : ` ----->>> ${dest.value.trim().toUpperCase()}`; });
        setClipboardRawData(rawTab);
        setGeneratedData({ brokerLoad, broker: broker.toUpperCase(), rate, routeString, puDate, puTime: puTime.toUpperCase(), delDate, delDay: delDay.toUpperCase(), delTime: delTime.toUpperCase(), temp: temp.toUpperCase() });
        showToast("String generated successfully!");
    };

    const handleCopy = () => { if (!clipboardRawData) return showToast("Generate first!", "error"); navigator.clipboard.writeText(clipboardRawData).then(() => showToast("Copied!")); };
    const handleClear = () => { if (window.confirm("Clear form?")) { setBrokerLoad(""); setBroker(""); setRate(""); setTemp(""); setFromLocation(""); setPuDate(""); setPuTime(""); setDelDate(""); setDelDay(""); setDelTime(""); setDestinations([{ id: Date.now(), value: "" }]); setGeneratedData(null); setClipboardRawData(""); if (pdfUrl) URL.revokeObjectURL(pdfUrl); setPdfUrl(null); } };

    return (
        <>
        <Head>
            <title>New Load Entry</title>
            <link rel="icon" type="image/svg+xml" href="https://api.iconify.design/material-symbols/add-rounded.svg?color=%23007aff" />
        </Head>

        {/* Custom Warning Modal */}
        <AnimatePresence>
            {warningModal.show && (
                <div className={styles.modalOverlay} onClick={() => setWarningModal({ show: false, title: "", message: "" })}>
                    <motion.div 
                        className={styles.warningModal} 
                        onClick={(e) => e.stopPropagation()} 
                        initial={{ opacity: 0, scale: 0.9, y: 20 }} 
                        animate={{ opacity: 1, scale: 1, y: 0 }} 
                        exit={{ opacity: 0, scale: 0.9, y: 20 }}
                        transition={{ type: "spring", stiffness: 400, damping: 30 }}
                    >
                        <div className={styles.warningIconWrapper}>
                            <span className="material-icons-round">warning_amber</span>
                        </div>
                        <h2>{warningModal.title}</h2>
                        <p>{warningModal.message}</p>
                        <button className={`${styles.btn} ${styles.btnDangerSolid}`} onClick={() => setWarningModal({ show: false, title: "", message: "" })}>
                            Got it
                        </button>
                    </motion.div>
                </div>
            )}
        </AnimatePresence>

        {/* AI Modal (Single) */}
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
                                <label htmlFor="pdf-upload" className={styles.aiDropzoneLabel}><span className="material-icons-round">upload_file</span><h3>Drag & Drop Rate Con (PDF)</h3></label>
                            </div>
                        ) : (
                            <div className={styles.aiProcessingState}><div className={styles.scanSpinner}></div><h3 className={styles.aiPulseText}>{aiState === "reading" ? "Decrypting PDF Layers..." : "Mapping Contextual Logistics Data..."}</h3></div>
                        )}
                    </motion.div>
                </div>
            )}
        </AnimatePresence>

        <div className={styles.pageWrapper}>
            {/* --- NEW HEADER TOGGLE --- */}
            <div className={styles.appHeaderControls}>
                <h1 className={styles.pageTitle} style={{ margin: 0 }}>
                    <span className={`material-icons-round ${styles.icon}`}>{isBatchMode ? "dynamic_feed" : "post_add"}</span>
                    Load Entry Pro
                </h1>
                
                <div className={styles.sliderToggleContainer} onClick={() => setIsBatchMode(!isBatchMode)}>
                    <div className={`${styles.sliderBackground} ${isBatchMode ? styles.batchActive : ''}`}>
                        <span className={styles.sliderLabel}>Single</span>
                        <span className={styles.sliderLabel}>Batch</span>
                        <div className={styles.sliderThumb}></div>
                    </div>
                </div>
            </div>

            {/* SINGLE MODE */}
            {!isBatchMode && (
                <div className={`${styles.mainLayout} ${pdfUrl ? styles.isSplit : ''}`}>
                    {pdfUrl && (
                        <div className={styles.pdfViewerPane}>
                            <div className={styles.pdfHeader}>
                                <h3><span className="material-icons-round">picture_as_pdf</span> Rate Confirmation Document</h3>
                                <button onClick={() => { URL.revokeObjectURL(pdfUrl); setPdfUrl(null); }} className={styles.closePdfBtn}><span className="material-icons-round">close</span></button>
                            </div>
                            <iframe src={`${pdfUrl}#toolbar=0&view=FitH`} className={styles.pdfIframe} />
                        </div>
                    )}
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
                                <div className={styles.formGroup}><label className={styles.label}>Del Date</label><input type="text" className={styles.input} value={delDate} onChange={(e) => { setDelDate(e.target.value); setDelDay(getDayName(e.target.value)); }} /></div>
                            </div>
                        </div>

                        <div className={styles.buttonGroup}>
                            <button className={`${styles.btn} ${styles.btnAccent}`} onClick={handleGenerate}><span className="material-icons-round">bolt</span> Generate Load</button>
                            <button className={`${styles.btn} ${styles.btnDark}`} onClick={handleCopy} disabled={!generatedData}><span className="material-icons-round">content_copy</span> Copy to Sheets</button>
                            <button className={`${styles.btn} ${styles.btnSecondary}`} onClick={handleClear}><span className="material-icons-round">refresh</span> Clear Form</button>
                        </div>
                    </div>
                </div>
            )}

            {/* BATCH MODE */}
            {isBatchMode && (
                <div className={styles.batchContainer}>
                    <div className={styles.batchHeaderCard}>
                        <h2>Bulk Rate Con Extraction</h2>
                        <p>Select multiple PDFs. Sent in one secure payload to prevent rate limits.</p>
                        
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
                                                <tr><th>File</th><th>Load #</th><th>Broker</th><th>Rate</th><th>Origin</th><th>PU Date</th></tr>
                                            </thead>
                                            <tbody>
                                                {loads.map((load, i) => (
                                                    <tr key={i}>
                                                        <td style={{ fontWeight: 600, color: 'var(--primary)' }}>{load.fileName}</td>
                                                        <td>{load.brokerLoad}</td><td>{load.broker}</td><td>{load.rate}</td><td>{load.fromLocation}</td><td>{load.puDate}</td>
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

            <div className={`${styles.toast} ${toast.show ? styles.toastShow : ''}`}><span>{toast.message}</span></div>
        </div>
        </>
    );
}
