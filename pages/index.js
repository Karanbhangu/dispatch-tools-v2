import React, { useState, useEffect, useRef } from 'react';
import Head from 'next/head';
import { toast } from 'sonner';
import { motion, AnimatePresence } from 'framer-motion';
import EnterpriseRateConEngine from '../components/RateConParser';
import styles from '../styles/Home.module.css';

// Helper to generate text for batch loads dynamically
const generateBatchText = (load, checkIn, route) => {
    let res = `Pickup: ${load.pickupDate || load.puDate || ""} @ ${(load.pickupTime || load.puTime || "").toUpperCase()}\n\nAddress:\n${load.pickupAddress || load.fromLocation || ""}\n\n\n`;
    if ((load.commodity || "").trim() !== "") res += `COMMODITY: ${load.commodity.trim().toUpperCase()}\n`;
    
    res += `PU# ${load.puNumber || load.brokerLoad || ""}\n`;
    
    if ((load.temp || "").toUpperCase() !== "DRY" && load.temp) res += `TEMP: ${(load.temp || "").toUpperCase()}\n`;
    res += `\n\n`;

    const drops = load.drops && load.drops.length > 0 ? load.drops : [{ date: "", time: "", address: "" }];
    drops.forEach((drop, index) => {
        const dropLabel = drops.length === 1 ? 'Drop' : `Drop ${index + 1}`;
        res += `${dropLabel}: ${drop.date || ""} @ ${(drop.time || "").toUpperCase()}\n\nAddress:\n${drop.address || ""}\n\n`;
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

    // --- ORIGINAL FORM STATE ---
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

    // --- WARNING MODAL STATE ---
    const [warningModal, setWarningModal] = useState({ show: false, title: "", message: "" });

    // --- BATCH RESULTS STATE ---
    const [batchResults, setBatchResults] = useState([]);
    const [isBatchProcessing, setIsBatchProcessing] = useState(false);
    const [previewBatchIndex, setPreviewBatchIndex] = useState(null); // Tracks WHICH batch item is being previewed
    
    const fileInputRef = useRef(null);
    const outputRef = useRef(null);

    const [brokerLoad, setBrokerLoad] = useState("");
    const [broker, setBroker] = useState("");
    const [rate, setRate] = useState("");
    const [fromLocation, setFromLocation] = useState("");
    const [delDate, setDelDate] = useState("");
    const [delDay, setDelDay] = useState("");
    const [delTime, setDelTime] = useState("");
    const [clipboardRawData, setClipboardRawData] = useState("");
    const [generatedData, setGeneratedData] = useState(null);

    // Determines if SINGLE split screen should be shown
    const isSplitScreenActive = (pdfUrl && !isBatchMode);

    useEffect(() => {
        try {
            setCheckInLocs(JSON.parse(localStorage.getItem('saved_locs')) || []);
            setRoutes(JSON.parse(localStorage.getItem('saved_rts')) || []);
            setSavedFormats(JSON.parse(localStorage.getItem("saved_dispatch_formats")) || []);
        } catch (error) {
            console.error("Failed to parse local storage data.");
        }
    }, []);

    // ==========================================
    // FIXED PDF CLEANUP LOGIC
    // ==========================================
    
    // 1. Track latest batch results without causing re-renders in the cleanup hook
    const batchResultsRef = useRef(batchResults);
    useEffect(() => {
        batchResultsRef.current = batchResults;
    }, [batchResults]);

    // 2. Clean up Single PDF when it changes or unmounts
    useEffect(() => { 
        return () => { 
            if (pdfUrl) URL.revokeObjectURL(pdfUrl); 
        }; 
    }, [pdfUrl]);

    // 3. Clean up Batch PDFs ONLY when the component completely unmounts
    useEffect(() => {
        return () => {
            batchResultsRef.current.forEach(res => { 
                if (res.pdfUrl) URL.revokeObjectURL(res.pdfUrl); 
            });
        };
    }, []);

    // ==========================================

    const showToast = (message, type = "success") => {
        toast[type === 'error' ? 'error' : 'success'](message);
    };

    const getDayName = (dateString) => {
        if (!dateString) return "";
        const date = new Date(dateString);
        if (isNaN(date)) return "";
        return date.toLocaleDateString('en-US', { weekday: 'long' }).toUpperCase();
    };

    // ==========================================
    // PDF UPLOAD HANDLERS
    // ==========================================
    const handlePdfUploadSingle = async (file) => {
        if (!file || file.type !== "application/pdf") { showToast("Please upload a valid PDF.", "error"); return; }

        setAiState("analyzing");
        try {
            const parsedData = await EnterpriseRateConEngine.parse(file, { includeFullAddress: true });

            setPickupDate(parsedData.pickupDate || parsedData.puDate || "");
            setPickupTime(parsedData.pickupTime || parsedData.puTime || "");
            setPickupAddress(parsedData.pickupAddress || parsedData.fromLocation || "");
            if (parsedData.drops && parsedData.drops.length > 0) setDrops(parsedData.drops);
            setCommodity(parsedData.commodity || "");
            setPuNumber(parsedData.puNumber || parsedData.brokerLoad || "");
            setTemp(parsedData.temp || "");

            setBrokerLoad(parsedData.brokerLoad || "");
            setBroker(parsedData.broker || "");
            setRate(parsedData.rate || "");
            setFromLocation(parsedData.fromLocation || parsedData.pickupAddress || "");
            if (parsedData.drops && parsedData.drops.length > 0) {
                setDelDate(parsedData.drops[0].date || "");
                setDelTime(parsedData.drops[0].time || "");
                setDelDay(getDayName(parsedData.drops[0].date));
            }

            const fileUrl = URL.createObjectURL(file);
            setPdfUrl(fileUrl);
            setIsAiModalOpen(false);
            setAiState("idle");
            showToast("Rate Con Scanned! Verify details.");

        } catch (error) {
            showToast("Failed to parse document.", "error");
            if (pdfUrl) URL.revokeObjectURL(pdfUrl); setPdfUrl(URL.createObjectURL(file));
            setIsAiModalOpen(false); setAiState("idle");
        }
    };

    const handlePdfUploadBatch = async (files) => {
        const fileArray = Array.from(files).filter(f => f.type === 'application/pdf');
        if (fileArray.length < 1) { showToast("Please provide valid PDFs.", "error"); return; }

        if (!selectedCheckIn || !selectedRoute) {
            setWarningModal({
                show: true,
                title: "Missing Global Info",
                message: "Please select both a Global Check-In Location and a Global Route before extracting batch PDFs."
            });
            setIsAiModalOpen(false);
            return;
        }

        setIsAiModalOpen(false); 
        setIsBatchProcessing(true);
        batchResults.forEach(res => { if (res.pdfUrl) URL.revokeObjectURL(res.pdfUrl); });
        setBatchResults([]);
        setPreviewBatchIndex(null);

        try {
            const parsedArray = await EnterpriseRateConEngine.parseBatch(fileArray, { includeFullAddress: true });

            const finalResults = parsedArray.map((item, index) => ({
                fileName: fileArray[index]?.name || `Document_${index+1}.pdf`,
                data: item,
                dispatchText: generateBatchText(item, selectedCheckIn, selectedRoute),
                pdfUrl: URL.createObjectURL(fileArray[index])
            }));

            setBatchResults(finalResults);
            showToast(`Batch processed ${finalResults.length} loads successfully!`);

        } catch (err) {
            showToast("Batch processing failed.", "error");
        } finally {
            setIsBatchProcessing(false);
        }
    };

    const closeSplitScreen = () => {
        if (pdfUrl) URL.revokeObjectURL(pdfUrl);
        setPdfUrl(null);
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
            setCheckInLocs(items); setSelectedCheckIn(val); showToast("Location Saved!");
        }
    };

    const handleAddRoute = () => {
        const val = window.prompt("Enter new route:")?.toUpperCase();
        if (val) {
            let items = [...routes];
            if (!items.includes(val)) items.push(val);
            localStorage.setItem('saved_rts', JSON.stringify(items));
            setRoutes(items); setSelectedRoute(val); showToast("Route Saved!");
        }
    };

    const generateDispatch = () => {
        if (!selectedCheckIn || !selectedRoute) {
            setWarningModal({
                show: true,
                title: "Missing Global Info",
                message: "Please select both a Check-In Location and a Route before generating the dispatch."
            });
            return;
        }

        let res = `Pickup: ${pickupDate} @ ${pickupTime.toUpperCase()}\n\nAddress:\n${pickupAddress}\n\n\n`;
        if (commodity.trim() !== "") res += `COMMODITY: ${commodity.trim().toUpperCase()}\n`;
        res += `PU# ${puNumber}\n`;
        if (temp.toUpperCase() !== "DRY") res += `TEMP: ${temp.toUpperCase()}\n`;
        res += `\n\n`;

        drops.forEach((drop, index) => {
            const dropLabel = drops.length === 1 ? 'Drop' : `Drop ${index + 1}`;
            res += `${dropLabel}: ${drop.date} @ ${drop.time.toUpperCase()}\n\nAddress:\n${drop.address}\n\n`;
        });

        res += `*CHECK IN: ${selectedCheckIn.toUpperCase()}*\n\n`;
        res += `*ROUTE: USE ${selectedRoute.toUpperCase()}*\n\n`;
        res += `*NOTE : USE LOAD LOCKS*\n\n`;
        res += `First Need trailer picture with open doors, then put seal on the trailer and send picture after pick up or there will be $1000 fine\n\n`;
        res += `NEED LOADING PPRS, SEAL PICTURE WHEN LOADED DO NOT MOVE WITHOUT SENDING THESE OR THERE WILL BE $500 FINE`;

        setOutput(res);
        setTimeout(() => outputRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' }), 100);
    };

    const handleGenerate = () => {
        if (!fromLocation.trim() || !drops[0]?.address.trim()) {
            setWarningModal({
                show: true,
                title: "Missing Route Details",
                message: "Please ensure both the Origin (From) and at least one Destination (To) are filled out before generating the sheet string."
            });
            return;
        }

        const formData = { brokerLoad, broker, rate, temp, fromLocation, puDate: pickupDate, puTime: pickupTime, delDate, delDay, delTime, drops };
        
        // Ensure generateLoadRowString is imported or defined in your actual project
        const rawTab = typeof generateLoadRowString === 'function' ? generateLoadRowString(formData) : "Raw string placeholder";
        
        let routeString = fromLocation.trim().toUpperCase();
        drops.forEach((dest, index) => { if (dest.address.trim()) routeString += index === 0 ? ` -------->>>>>>>> ${dest.address.trim().toUpperCase()}` : ` ----->>> ${dest.address.trim().toUpperCase()}`; });
        
        setClipboardRawData(rawTab);
        setGeneratedData({ brokerLoad, broker: broker.toUpperCase(), rate, routeString, puDate: pickupDate, puTime: pickupTime.toUpperCase(), delDate, delDay: delDay.toUpperCase(), delTime: delTime.toUpperCase(), temp: temp.toUpperCase() });
        showToast("String generated successfully!");
    };

    const copyOutput = () => {
        if (!output) return;
        navigator.clipboard.writeText(output).then(() => showToast("Dispatch copied to clipboard!"));
    };

    const copyBatchAll = () => {
        if (batchResults.length === 0) return;
        if (!selectedCheckIn || !selectedRoute) {
            setWarningModal({ show: true, title: "Missing Global Info", message: "Please select both Check-In and Route before copying." });
            return;
        }
        const allText = batchResults.map((r, i) => `=== LOAD ${i+1} (${r.fileName}) ===\n${r.dispatchText}`).join("\n\n========================================\n\n");
        navigator.clipboard.writeText(allText).then(() => showToast(`Copied ${batchResults.length} dispatches!`));
    };

    const copyBatchSingle = (text) => {
        if (!selectedCheckIn || !selectedRoute) {
            setWarningModal({ show: true, title: "Missing Global Info", message: "Please select both Check-In and Route before copying." });
            return;
        }
        navigator.clipboard.writeText(text).then(() => showToast("Dispatch copied!"));
    };

    const resetForm = () => {
        if (window.confirm("Clear all form data?")) {
            setPickupDate(""); setPickupTime(""); setPickupAddress("");
            setDrops([{ id: Date.now(), date: "", time: "", address: "" }]);
            setCommodity(""); setPuNumber(""); setTemp("");
            setSelectedCheckIn(""); setSelectedRoute("");
            setOutput("");
            batchResults.forEach(res => { if (res.pdfUrl) URL.revokeObjectURL(res.pdfUrl); });
            setBatchResults([]);
            setPreviewBatchIndex(null);
            setBrokerLoad(""); setBroker(""); setRate(""); setFromLocation(""); setDelDate(""); setDelDay(""); setDelTime(""); setClipboardRawData(""); setGeneratedData(null);
            closeSplitScreen();
        }
    };

    const saveFormat = () => {
        const formatName = window.prompt("Enter Dispatch Format Name:");
        if (!formatName) return;
        const dropsData = drops.map(d => ({ dropAddress: d.address }));
        const data = { name: formatName, pickupAddress, drops: dropsData, dropAddress: drops[0]?.address || "", commodity, temp, checkIn: selectedCheckIn, route: selectedRoute };
        let localFormats = savedFormats.filter(item => item.name.toLowerCase() !== formatName.toLowerCase());
        localFormats.push(data);
        localStorage.setItem("saved_dispatch_formats", JSON.stringify(localFormats));
        setSavedFormats(localFormats);
        const blob = new Blob([JSON.stringify(data)], { type: "text/plain" });
        const a = document.createElement("a");
        const url = URL.createObjectURL(blob);
        a.href = url; a.download = `${formatName.replace(/\s+/g, '_')}_format.txt`; a.click();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
        showToast("Format saved successfully!");
    };

    const applyFormat = (data) => {
        setPickupAddress(data.pickupAddress || ""); setCommodity(data.commodity || ""); setTemp(data.temp || "");
        if (data.drops && data.drops.length > 0) setDrops(data.drops.map(d => ({ id: Date.now() + Math.random(), date: "", time: "", address: d.dropAddress || "" })));
        else if (data.dropAddress) setDrops([{ id: Date.now(), date: "", time: "", address: data.dropAddress }]);
        else setDrops([{ id: Date.now(), date: "", time: "", address: "" }]);
        if (data.checkIn) { if (!checkInLocs.includes(data.checkIn)) { const newLocs = [...checkInLocs, data.checkIn]; setCheckInLocs(newLocs); localStorage.setItem('saved_locs', JSON.stringify(newLocs)); } setSelectedCheckIn(data.checkIn); }
        if (data.route) { if (!routes.includes(data.route)) { const newRoutes = [...routes, data.route]; setRoutes(newRoutes); localStorage.setItem('saved_rts', JSON.stringify(newRoutes)); } setSelectedRoute(data.route); }
        showToast(`Loaded format: ${data.name || 'File'}`);
    };

    const deleteFormat = (e, index) => {
        e.stopPropagation();
        if (window.confirm(`Delete shortcut?`)) {
            const updated = [...savedFormats]; updated.splice(index, 1);
            setSavedFormats(updated); localStorage.setItem("saved_dispatch_formats", JSON.stringify(updated));
            showToast("Format deleted");
        }
    };

    const handleFormatUpload = (e) => {
        const file = e.target.files[0]; if (!file) return;
        const reader = new FileReader();
        reader.onload = (ev) => { try { applyFormat(JSON.parse(ev.target.result)); } catch (err) { showToast("Invalid format file", "error"); } };
        reader.readAsText(file); e.target.value = null; 
    };

    return (
        <>
        <Head>
            <title>Load Dispatch | Dispatch Pro</title>
            <link rel="icon" type="image/svg+xml" href="https://api.iconify.design/material-symbols/home-rounded.svg?color=%23007aff" />
        </Head>

        {/* --- CUSTOM WARNING MODAL --- */}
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
                        <button className={`${styles.mainBtn} ${styles.btnDangerSolid}`} onClick={() => setWarningModal({ show: false, title: "", message: "" })}>
                            Got it
                        </button>
                    </motion.div>
                </div>
            )}
        </AnimatePresence>

        {/* --- DUAL SPLIT-SCREEN BATCH PREVIEW MODAL --- */}
        <AnimatePresence>
            {previewBatchIndex !== null && batchResults[previewBatchIndex] && (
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
                            <h2><span className="material-icons-round">compare</span> Verify & Edit Load {previewBatchIndex + 1}</h2>
                            <button className={styles.closeCompareBtn} onClick={() => setPreviewBatchIndex(null)} title="Close">
                                <span className="material-icons-round">close</span>
                            </button>
                        </div>
                        <div className={styles.pdfCompareBody}>
                            {/* LEFT: PDF Viewer */}
                            <div className={styles.pdfCompareLeft}>
                                <iframe 
                                    src={`${batchResults[previewBatchIndex].pdfUrl}#toolbar=0&navpanes=0&FitH`} 
                                    className={styles.pdfIframeFullScreen} 
                                    title="PDF Viewer" 
                                />
                            </div>
                            {/* RIGHT: Text Editor */}
                            <div className={styles.pdfCompareRight}>
                                <div className={styles.formGroup} style={{ height: '100%', display: 'flex', flexDirection: 'column', marginBottom: 0 }}>
                                    <label className={styles.label}>Dispatch Text Output</label>
                                    <textarea
                                        className={styles.batchTextArea}
                                        style={{ flex: 1, minHeight: 0, margin: 0, resize: 'none' }}
                                        value={batchResults[previewBatchIndex].dispatchText}
                                        onChange={(e) => {
                                            const newResults = [...batchResults];
                                            newResults[previewBatchIndex].dispatchText = e.target.value;
                                            setBatchResults(newResults);
                                        }}
                                    />
                                    <button 
                                        className={styles.batchCopyBtn} 
                                        style={{ marginTop: '16px', padding: '16px', background: '#007aff', color: 'white', border: 'none' }}
                                        onClick={() => copyBatchSingle(batchResults[previewBatchIndex].dispatchText)}
                                    >
                                        <span className="material-icons-round" style={{color: 'white'}}>content_copy</span> Copy Dispatch
                                    </button>
                                </div>
                            </div>
                        </div>
                    </motion.div>
                </div>
            )}
        </AnimatePresence>

        {/* AI UPLOAD MODAL */}
        <AnimatePresence>
            {isAiModalOpen && (
                <div className={styles.modalOverlay} onClick={() => aiState === "idle" && setIsAiModalOpen(false)}>
                    <motion.div 
                        className={styles.aiModal} onClick={(e) => e.stopPropagation()}
                        initial={{ opacity: 0, scale: 0.9, y: 20 }} animate={{ opacity: 1, scale: 1, y: 0 }} exit={{ opacity: 0, scale: 0.9, y: 20 }}
                    >
                        <button className={styles.closeModalBtn} onClick={() => setIsAiModalOpen(false)} disabled={aiState !== "idle"}>
                            <span className="material-icons-round">close</span>
                        </button>
                        
                        <div className={styles.aiModalHeader}>
                            <span className={`material-icons-round ${styles.aiIconSparkle}`}>auto_awesome</span>
                            <h2>{isBatchMode ? "Smart Batch Extraction" : "Smart PDF Extraction"}</h2>
                            <p>{isBatchMode ? "Upload multiple Rate Cons at once." : "Upload any Rate Confirmation PDF."}</p>
                        </div>

                        {aiState === "idle" && (
                            <div 
                                className={`${styles.aiDropzone} ${isDragging ? styles.aiDropzoneActive : ''}`}
                                onDragOver={(e) => { e.preventDefault(); setIsDragging(true); }} onDragLeave={() => setIsDragging(false)}
                                onDrop={(e) => {
                                    e.preventDefault(); setIsDragging(false);
                                    if (isBatchMode) handlePdfUploadBatch(e.dataTransfer.files);
                                    else handlePdfUploadSingle(e.dataTransfer.files[0]);
                                }}
                            >
                                <input 
                                    type="file" accept="application/pdf" multiple={isBatchMode} className={styles.hiddenFile} 
                                    onChange={(e) => {
                                        if (isBatchMode) handlePdfUploadBatch(e.target.files);
                                        else handlePdfUploadSingle(e.target.files[0]);
                                    }} id="pdf-upload"
                                />
                                <label htmlFor="pdf-upload" className={styles.aiDropzoneLabel}>
                                    <span className="material-icons-round">{isBatchMode ? "library_books" : "upload_file"}</span>
                                    <h3>Drag & Drop Rate Con{isBatchMode ? "s (PDFs)" : " (PDF)"}</h3>
                                    <p>or click to browse your files</p>
                                </label>
                            </div>
                        )}

                        {aiState !== "idle" && (
                            <div className={styles.aiProcessingState}>
                                <div className={styles.scanSpinner}></div>
                                <h3 className={styles.aiPulseText}>Analyzing Context...</h3>
                                <div className={styles.aiTerminal}>
                                    <div className={styles.laserLine}></div>
                                    <pre>SCANNING BROKER DOCUMENT...{"\n"}LOCATING ZIP CODES & ADDRESSES...{"\n"}EXTRACTING PU# & COMMODITY...</pre>
                                </div>
                            </div>
                        )}
                    </motion.div>
                </div>
            )}
        </AnimatePresence>

        <div className={isSplitScreenActive ? styles.splitScreenLayout : styles.normalLayout}>
            
            {/* LEFT: 45% STICKY PDF WINDOW WIDGET (Single Mode Only) */}
            {isSplitScreenActive && (
                <div className={styles.pdfPaneWrapper}>
                    <div className={styles.pdfWidgetCard}>
                        <div className={styles.paneHeader}>
                            <h3><span className="material-icons-round">visibility</span> Rate Confirmation</h3>
                            <button className={styles.closePdfBtn} onClick={closeSplitScreen} title="Close PDF">
                                <span className="material-icons-round">close</span>
                            </button>
                        </div>
                        <div className={styles.iframeContainer}>
                            <iframe 
                                src={`${pdfUrl}#toolbar=1&navpanes=0&view=Fit`} 
                                className={styles.pdfIframe} 
                                title="Rate Con Viewer" 
                            />
                        </div>
                    </div>
                </div>
            )}

            {/* RIGHT/CENTER: THE FORM CONTAINER */}
            <div className={isSplitScreenActive ? styles.formPane : styles.fullWidthPane}>
                <div className={isSplitScreenActive ? styles.splitFormContainer : styles.container}>
                    
                    {/* UNIVERSAL TOP HEADER */}
                    <div className={styles.pageHeaderGroup}>
                        <h1 className={styles.pageTitle}>
                            <span className={`material-icons-round ${styles.icon}`}>
                                {isBatchMode ? "dynamic_feed" : "description"}
                            </span> 
                            {isBatchMode ? "Batch Processing Dashboard" : (pdfUrl ? "Verify Dispatch Details" : "Load Dispatch Information")}
                        </h1>
                        
                        <div className={styles.headerActionBtns}>
                            <div className={styles.sliderToggleContainer} onClick={() => {
                                setIsBatchMode(!isBatchMode);
                                setPreviewBatchIndex(null);
                            }}>
                                <div className={`${styles.sliderBackground} ${isBatchMode ? styles.batchActive : ''}`}>
                                    <span className={styles.sliderLabel}>Single</span>
                                    <span className={styles.sliderLabel}>Batch</span>
                                    <div className={styles.sliderThumb}></div>
                                </div>
                            </div>

                            {!isBatchMode && (
                                <button className={styles.aiMagicBtn} onClick={() => setIsAiModalOpen(true)}>
                                    <span className="material-icons-round">auto_awesome</span> Auto-Fill
                                </button>
                            )}
                        </div>
                    </div>

                    {/* ==========================================
                        SINGLE LOAD VIEW
                    ========================================== */}
                    {!isBatchMode ? (
                        <>
                            <div className={styles.formRow}>
                                <div className={styles.formCol}>
                                    <h2 className={styles.sectionTitle}><span className={`material-icons-round ${styles.icon}`}>place</span> Pickup Details</h2>
                                    <div className={styles.formGroup}>
                                        <label className={`${styles.label} ${styles.required}`}>Pickup Date</label>
                                        <input type="text" className={styles.input} placeholder="MM/DD/YYYY" value={pickupDate} onChange={e => setPickupDate(e.target.value)} />
                                    </div>
                                    <div className={styles.formGroup}>
                                        <label className={`${styles.label} ${styles.required}`}>Pickup Time Window</label>
                                        <input type="text" className={`${styles.input} ${styles.uppercase}`} placeholder="e.g. 8AM-2PM" value={pickupTime} onChange={e => setPickupTime(e.target.value)} />
                                    </div>
                                    <div className={styles.formGroup}>
                                        <label className={`${styles.label} ${styles.required}`}>Pickup Address</label>
                                        <textarea className={styles.input} rows={4} value={pickupAddress} onChange={e => setPickupAddress(e.target.value)}></textarea>
                                    </div>
                                </div>

                                <div className={styles.formCol}>
                                    <div className={styles.headerWithBtn}>
                                        <h2 className={styles.sectionTitle}><span className={`material-icons-round ${styles.icon}`}>flag</span> Drop Details</h2>
                                        <button className={styles.btnInlineAdd} onClick={addDrop} title="Add another drop">
                                            <span className="material-icons-round">add</span>
                                        </button>
                                    </div>
                                    <div>
                                        {drops.map((drop, index) => (
                                            <div key={drop.id} className={styles.dropItem}>
                                                <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
                                                    {drops.length > 1 && (
                                                        <button className={styles.removeDropBtn} onClick={() => removeDrop(drop.id)}>
                                                            <span className={`material-icons-round ${styles.icon}`}>close</span> Remove
                                                        </button>
                                                    )}
                                                </div>
                                                <div className={styles.formGroup}>
                                                    <label className={`${styles.label} ${styles.required}`}>{drops.length === 1 ? 'Drop Date' : `Drop ${index + 1} Date`}</label>
                                                    <input type="text" className={styles.input} placeholder="MM/DD/YYYY" value={drop.date} onChange={e => updateDrop(drop.id, 'date', e.target.value)} />
                                                </div>
                                                <div className={styles.formGroup}>
                                                    <label className={`${styles.label} ${styles.required}`}>{drops.length === 1 ? 'Drop Time Window' : `Drop ${index + 1} Time Window`}</label>
                                                    <input type="text" className={`${styles.input} ${styles.uppercase}`} placeholder="e.g. 12AM-5AM" value={drop.time} onChange={e => updateDrop(drop.id, 'time', e.target.value)} />
                                                </div>
                                                <div className={styles.formGroup}>
                                                    <label className={`${styles.label} ${styles.required}`}>{drops.length === 1 ? 'Drop Address' : `Drop ${index + 1} Address`}</label>
                                                    <textarea className={styles.input} rows={3} value={drop.address} onChange={e => updateDrop(drop.id, 'address', e.target.value)}></textarea>
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                </div>
                            </div>

                            <div className={styles.formRow}>
                                <div className={styles.formCol}>
                                    <h2 className={styles.sectionTitle}><span className={`material-icons-round ${styles.icon}`}>inventory_2</span> Load Specs</h2>
                                    <div className={styles.formGroup}>
                                        <label className={styles.label}>Commodity</label>
                                        <input type="text" className={styles.input} value={commodity} onChange={e => setCommodity(e.target.value)} />
                                    </div>
                                    <div className={styles.formGroup}>
                                        <label className={`${styles.label} ${styles.required}`}>PU#</label>
                                        <input type="text" className={styles.input} value={puNumber} onChange={e => setPuNumber(e.target.value)} />
                                    </div>
                                    <div className={styles.formGroup}>
                                        <label className={`${styles.label} ${styles.required}`}>Temperature</label>
                                        <input type="text" className={`${styles.input} ${styles.uppercase}`} placeholder="e.g. 34F or DRY" value={temp} onChange={e => setTemp(e.target.value)} />
                                    </div>
                                </div>

                                <div className={styles.formCol}>
                                    <h2 className={styles.sectionTitle}><span className={`material-icons-round ${styles.icon}`}>info</span> Additional Info (Global)</h2>
                                    <div className={styles.formGroup}>
                                        <label className={`${styles.label} ${styles.required}`}>Check In Location</label>
                                        <div className={styles.dropdownContainer}>
                                            <select className={styles.input} value={selectedCheckIn} onChange={e => setSelectedCheckIn(e.target.value)}>
                                                <option value="">Select Location</option>
                                                {checkInLocs.map((loc, i) => <option key={i} value={loc}>{loc}</option>)}
                                            </select>
                                            <button className={styles.btnAddOption} onClick={handleAddLoc}><span className="material-icons-round">save</span></button>
                                        </div>
                                    </div>
                                    <div className={styles.formGroup}>
                                        <label className={`${styles.label} ${styles.required}`}>Route</label>
                                        <div className={styles.dropdownContainer}>
                                            <select className={styles.input} value={selectedRoute} onChange={e => setSelectedRoute(e.target.value)}>
                                                <option value="">Select Route</option>
                                                {routes.map((rt, i) => <option key={i} value={rt}>{rt}</option>)}
                                            </select>
                                            <button className={styles.btnAddOption} onClick={handleAddRoute}><span className="material-icons-round">save</span></button>
                                        </div>
                                    </div>
                                </div>
                            </div>

                            <div className={styles.buttonGroup}>
                                <button className={`${styles.mainBtn} ${styles.generateBtn}`} onClick={generateDispatch}><span className="material-icons-round">bolt</span> Generate Dispatch</button>
                                <button className={`${styles.mainBtn} ${styles.copyBtn}`} onClick={copyOutput}><span className="material-icons-round">content_copy</span> Copy Output</button>
                                <button className={`${styles.mainBtn} ${styles.generateBtn}`} onClick={handleGenerate} style={{ background: '#10b981' }}><span className="material-icons-round">table_view</span> Generate For Sheets</button>
                                <button className={`${styles.mainBtn} ${styles.copyBtn}`} onClick={() => { if (!clipboardRawData) return showToast("Generate for Sheets first!", "error"); navigator.clipboard.writeText(clipboardRawData).then(() => showToast("Copied!")); }}><span className="material-icons-round">copy_all</span> Copy Sheet String</button>
                                <button className={`${styles.mainBtn} ${styles.saveFormatBtn}`} onClick={saveFormat}><span className="material-icons-round">bookmark_add</span> Save Format</button>
                                <button className={`${styles.mainBtn} ${styles.loadFormatBtn}`} onClick={() => fileInputRef.current?.click()}><span className="material-icons-round">upload_file</span> Load Format</button>
                                <button className={`${styles.mainBtn} ${styles.resetBtn}`} onClick={resetForm}><span className="material-icons-round">refresh</span> Clear Form</button>
                                <input type="file" ref={fileInputRef} style={{ display: 'none' }} accept=".txt" onChange={handleFormatUpload} />
                            </div>

                            <div className={styles.savedFormatsSection}>
                                <h3><span className="material-icons-round">bookmarks</span> Quick Access Formats</h3>
                                <div className={styles.formatsContainer}>
                                    {savedFormats.length === 0 ? (
                                        <span style={{ fontSize: '13px', color: 'var(--text-muted)', fontStyle: 'italic' }}>No custom formats saved yet. Click 'Save Format' to create shortcuts.</span>
                                    ) : (
                                        savedFormats.map((format, index) => {
                                            const dropsPreview = format.drops && format.drops.length > 1 
                                                ? format.drops.map((d, idx) => `Drop ${idx+1}: ${d.dropAddress || 'N/A'}`).join('\n')
                                                : `Drop: ${format.drops?.[0]?.dropAddress || format.dropAddress || 'N/A'}`;
                                            
                                            const tooltipText = `Pickup: ${format.pickupAddress || 'N/A'}\n${dropsPreview}\nCommodity: ${format.commodity || 'N/A'}\nCompany: ${format.checkIn || 'N/A'}\nRoute: ${format.route || 'N/A'}`;

                                            return (
                                                <div key={index} className={`${styles.formatChip} ${styles.tooltip}`} data-tooltip={tooltipText} onClick={() => applyFormat(format)}>
                                                    <span className="material-icons-round" style={{ fontSize: '16px', color: 'var(--primary)' }}>insert_drive_file</span>
                                                    <span>{format.name}</span>
                                                    <span className={`material-icons-round ${styles.deleteChipBtn}`} onClick={(e) => deleteFormat(e, index)}>cancel</span>
                                                </div>
                                            );
                                        })
                                    )}
                                </div>
                            </div>

                            {output && (
                                <div ref={outputRef} className={styles.outputContainer}>
                                    <div className={styles.output}>{output}</div>
                                </div>
                            )}
                        </>
                    ) : (

                    /* ==========================================
                        NEW BATCH DASHBOARD VIEW
                    ========================================== */
                        <div className={styles.batchDashboard}>
                            
                            {/* BATCH GLOBAL CONTROL PANEL */}
                            <div className={styles.batchTopBar}>
                                <div className={styles.formGroup} style={{ marginBottom: 0 }}>
                                    <label className={`${styles.label} ${styles.required}`}>Global Check In Location</label>
                                    <div className={styles.dropdownContainer}>
                                        <select className={styles.input} value={selectedCheckIn} onChange={e => setSelectedCheckIn(e.target.value)}>
                                            <option value="">Select Location</option>
                                            {checkInLocs.map((loc, i) => <option key={i} value={loc}>{loc}</option>)}
                                        </select>
                                        <button className={styles.btnAddOption} onClick={handleAddLoc}><span className="material-icons-round">save</span></button>
                                    </div>
                                </div>

                                <div className={styles.formGroup} style={{ marginBottom: 0 }}>
                                    <label className={`${styles.label} ${styles.required}`}>Global Route</label>
                                    <div className={styles.dropdownContainer}>
                                        <select className={styles.input} value={selectedRoute} onChange={e => setSelectedRoute(e.target.value)}>
                                            <option value="">Select Route</option>
                                            {routes.map((rt, i) => <option key={i} value={rt}>{rt}</option>)}
                                        </select>
                                        <button className={styles.btnAddOption} onClick={handleAddRoute}><span className="material-icons-round">save</span></button>
                                    </div>
                                </div>

                                <div className={styles.batchTopActions}>
                                    <button className={`${styles.mainBtn} ${styles.resetBtn}`} onClick={resetForm} style={{ padding: '12px', flex: '0 0 auto' }}>
                                        <span className="material-icons-round" title="Clear Batch Data">refresh</span>
                                    </button>
                                    <button className={styles.aiMagicBtn} onClick={() => setIsAiModalOpen(true)} style={{ flex: 1, padding: '12px' }}>
                                        <span className="material-icons-round">library_books</span> Auto-Fill Batch PDFs
                                    </button>
                                </div>
                            </div>

                            {/* BATCH EMPTY STATE */}
                            {batchResults.length === 0 && !isBatchProcessing && (
                                <div className={styles.batchEmptyState}>
                                    <span className="material-icons-round">post_add</span>
                                    <h3>No Rate Cons Loaded</h3>
                                    <p>Upload your rate confirmations to instantly extract all dispatch details at once.</p>
                                    <button className={styles.aiMagicBtn} onClick={() => setIsAiModalOpen(true)} style={{ marginTop: '16px' }}>
                                        <span className="material-icons-round">upload_file</span> Upload PDFs
                                    </button>
                                </div>
                            )}

                            {/* BATCH LOADING STATE */}
                            {isBatchProcessing && (
                                <div className={styles.batchLoadingState}>
                                    <div className={styles.scanSpinner}></div>
                                    <h3>AI is processing your batch payload...</h3>
                                </div>
                            )}

                            {/* BATCH RESULTS GRID */}
                            {!isBatchProcessing && batchResults.length > 0 && (
                                <div className={styles.batchWorkspaceContainer}>
                                    <div className={styles.batchWorkspaceHeader}>
                                        <h2><span className="material-icons-round">grid_view</span> Generated Dispatches</h2>
                                        <button className={`${styles.mainBtn} ${styles.generateBtn}`} onClick={copyBatchAll} style={{ margin: 0, padding: '10px 20px' }}>
                                            <span className="material-icons-round">content_copy</span> Copy All Dispatches
                                        </button>
                                    </div>

                                    <div className={styles.batchResultsGrid}>
                                        {batchResults.map((res, i) => (
                                            <div key={i} className={styles.batchResultCard}>
                                                <div className={styles.batchCardHeader}>
                                                    <div className={styles.batchCardHeaderLeft}>
                                                        <strong>Load {i + 1}</strong>
                                                        <span className={styles.batchFileName} title={res.fileName}>{res.fileName}</span>
                                                    </div>
                                                    <button 
                                                        className={styles.batchViewPdfBtn} 
                                                        onClick={() => setPreviewBatchIndex(i)} 
                                                        title="Compare with Original PDF"
                                                    >
                                                        <span className="material-icons-round" style={{ fontSize: '18px' }}>compare</span>
                                                    </button>
                                                </div>
                                                <textarea 
                                                    className={styles.batchTextArea}
                                                    value={res.dispatchText}
                                                    onChange={(e) => {
                                                        const newResults = [...batchResults];
                                                        newResults[i].dispatchText = e.target.value;
                                                        setBatchResults(newResults);
                                                    }}
                                                />
                                                <button className={styles.batchCopyBtn} onClick={() => copyBatchSingle(res.dispatchText)}>
                                                    <span className="material-icons-round">content_copy</span> Copy Individual Load
                                                </button>
                                            </div>
                                        ))}
                                    </div>
                                </div>
                            )}

                        </div>
                    )}

                </div>
            </div>
        </div>
        </>
    );
}
