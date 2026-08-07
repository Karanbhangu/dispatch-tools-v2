import React, { useState, useEffect, useRef } from 'react';
import Head from 'next/head';
import { toast } from 'sonner';
import { motion, AnimatePresence } from 'framer-motion';
import EnterpriseRateConEngine from '../components/RateConParser';
import styles from '../styles/Home.module.css';

export default function LoadDispatchPro() {
    // --- FORM STATE ---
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

    // ==========================================
    // ROBUST PDF UPLOAD & PARSE
    // ==========================================
    const handlePdfUpload = async (file) => {
        if (!file || file.type !== "application/pdf") {
            toast.error("Please upload a valid PDF.");
            return;
        }

        setAiState("analyzing");
        
        try {
            const parsedData = await EnterpriseRateConEngine.parse(file);

            setPickupDate(parsedData.pickupDate || "");
            setPickupTime(parsedData.pickupTime || "");
            setPickupAddress(parsedData.pickupAddress || "");
            
            if (parsedData.drops && parsedData.drops.length > 0) {
                setDrops(parsedData.drops);
            }

            setCommodity(parsedData.commodity || "");
            setPuNumber(parsedData.puNumber || "");
            setTemp(parsedData.temp || "");

            const fileUrl = URL.createObjectURL(file);
            setPdfUrl(fileUrl);
            setIsAiModalOpen(false);
            setAiState("idle");
            toast.success("Rate Con Scanned! Verify details on the right.");

        } catch (error) {
            console.error("Parser Error:", error);
            toast.error("Failed to parse document. You can still fill it manually.");
            setAiState("idle");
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

    const copyOutput = () => {
        if (!output) return;
        navigator.clipboard.writeText(output).then(() => toast.success("Dispatch copied to clipboard!"));
    };

    const resetForm = () => {
        if (window.confirm("Clear all form data?")) {
            setPickupDate(""); setPickupTime(""); setPickupAddress("");
            setDrops([{ id: Date.now(), date: "", time: "", address: "" }]);
            setCommodity(""); setPuNumber(""); setTemp("");
            setSelectedCheckIn(""); setSelectedRoute("");
            setOutput("");
            closeSplitScreen();
        }
    };

    const saveFormat = () => {
        const formatName = window.prompt("Enter Dispatch Format Name:");
        if (!formatName) return;
        
        const dropsData = drops.map(d => ({ dropAddress: d.address }));
        const data = { 
            name: formatName, pickupAddress, drops: dropsData, 
            dropAddress: drops[0]?.address || "", commodity, temp, 
            checkIn: selectedCheckIn, route: selectedRoute 
        };
        
        let localFormats = savedFormats.filter(item => item.name.toLowerCase() !== formatName.toLowerCase());
        localFormats.push(data);
        localStorage.setItem("saved_dispatch_formats", JSON.stringify(localFormats));
        setSavedFormats(localFormats);
        
        const blob = new Blob([JSON.stringify(data)], { type: "text/plain" });
        const a = document.createElement("a");
        const url = URL.createObjectURL(blob);
        a.href = url; 
        a.download = `${formatName.replace(/\s+/g, '_')}_format.txt`; 
        a.click();
        
        setTimeout(() => URL.revokeObjectURL(url), 1000);
        toast.success("Format saved successfully!");
    };

    const applyFormat = (data) => {
        setPickupAddress(data.pickupAddress || ""); 
        setCommodity(data.commodity || ""); 
        setTemp(data.temp || "");
        
        if (data.drops && data.drops.length > 0) {
            setDrops(data.drops.map(d => ({ id: Date.now() + Math.random(), date: "", time: "", address: d.dropAddress || "" })));
        } else if (data.dropAddress) {
            setDrops([{ id: Date.now(), date: "", time: "", address: data.dropAddress }]);
        } else {
            setDrops([{ id: Date.now(), date: "", time: "", address: "" }]);
        }
        
        if (data.checkIn) {
            if (!checkInLocs.includes(data.checkIn)) {
                const newLocs = [...checkInLocs, data.checkIn];
                setCheckInLocs(newLocs); 
                localStorage.setItem('saved_locs', JSON.stringify(newLocs));
            }
            setSelectedCheckIn(data.checkIn);
        }
        
        if (data.route) {
            if (!routes.includes(data.route)) {
                const newRoutes = [...routes, data.route];
                setRoutes(newRoutes); 
                localStorage.setItem('saved_rts', JSON.stringify(newRoutes));
            }
            setSelectedRoute(data.route);
        }
        toast.success(`Loaded format: ${data.name || 'File'}`);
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

    const handleFormatUpload = (e) => {
        const file = e.target.files[0]; 
        if (!file) return;
        const reader = new FileReader();
        reader.onload = (ev) => { 
            try { 
                applyFormat(JSON.parse(ev.target.result)); 
            } catch (err) { 
                toast.error("Invalid format file"); 
            } 
        };
        reader.readAsText(file); 
        e.target.value = null; 
    };

    return (
        <>
        <Head>
            <title>Load Dispatch | Dispatch Pro</title>
            <link rel="icon" type="image/svg+xml" href="https://api.iconify.design/material-symbols/home-rounded.svg?color=%23007aff" />
        </Head>

        {/* AI UPLOAD MODAL */}
        <AnimatePresence>
            {isAiModalOpen && (
                <div className={styles.modalOverlay} onClick={() => aiState === "idle" && setIsAiModalOpen(false)}>
                    <motion.div 
                        className={styles.aiModal}
                        onClick={(e) => e.stopPropagation()}
                        initial={{ opacity: 0, scale: 0.9, y: 20 }}
                        animate={{ opacity: 1, scale: 1, y: 0 }}
                        exit={{ opacity: 0, scale: 0.9, y: 20 }}
                    >
                        <button className={styles.closeModalBtn} onClick={() => setIsAiModalOpen(false)} disabled={aiState !== "idle"}>
                            <span className="material-icons-round">close</span>
                        </button>
                        
                        <div className={styles.aiModalHeader}>
                            <span className={`material-icons-round ${styles.aiIconSparkle}`}>auto_awesome</span>
                            <h2>Smart PDF Extraction</h2>
                            <p>Upload any Rate Confirmation PDF. Our local engine will automatically map out the addresses, dates, and specs.</p>
                        </div>

                        {aiState === "idle" && (
                            <div 
                                className={`${styles.aiDropzone} ${isDragging ? styles.aiDropzoneActive : ''}`}
                                onDragOver={(e) => { e.preventDefault(); setIsDragging(true); }}
                                onDragLeave={() => setIsDragging(false)}
                                onDrop={(e) => {
                                    e.preventDefault();
                                    setIsDragging(false);
                                    handlePdfUpload(e.dataTransfer.files[0]);
                                }}
                            >
                                <input 
                                    type="file" accept="application/pdf" className={styles.hiddenFile} 
                                    onChange={(e) => handlePdfUpload(e.target.files[0])} id="pdf-upload"
                                />
                                <label htmlFor="pdf-upload" className={styles.aiDropzoneLabel}>
                                    <span className="material-icons-round">upload_file</span>
                                    <h3>Drag & Drop Rate Con (PDF)</h3>
                                    <p>or click to browse your files</p>
                                </label>
                            </div>
                        )}

                        {aiState !== "idle" && (
                            <div className={styles.aiProcessingState}>
                                <div className={styles.scanSpinner}></div>
                                <h3 className={styles.aiPulseText}>
                                    {aiState === "reading" ? "Decrypting PDF Layers..." : "Mapping Contextual Logistics Data..."}
                                </h3>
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

        {/* DYNAMIC LAYOUT WRAPPER */}
        <div className={pdfUrl ? styles.splitScreenLayout : styles.normalLayout}>
            
            {/* LEFT: 42% STICKY PDF WINDOW WIDGET */}
            {pdfUrl && (
                <div className={styles.pdfPaneWrapper}>
                    <div className={styles.pdfWidgetCard}>
                        <div className={styles.paneHeader}>
                            <h3><span className="material-icons-round">visibility</span> Rate Confirmation</h3>
                            <button className={styles.closePdfBtn} onClick={closeSplitScreen} title="Close PDF">
                                <span className="material-icons-round">close</span>
                            </button>
                        </div>
                        <div className={styles.iframeContainer}>
                            {/* view=FitH automatically scales width to fit perfectly without guessing zoom */}
                            <iframe src={`${pdfUrl}#toolbar=1&navpanes=0&view=FitH`} className={styles.pdfIframe} title="Rate Con Viewer" />
                        </div>
                    </div>
                </div>
            )}

            {/* RIGHT/CENTER: THE FORM (NATURAL SCROLL) */}
            <div className={pdfUrl ? styles.formPane : styles.fullWidthPane}>
                <div className={pdfUrl ? styles.splitFormContainer : styles.container}>
                    
                    <div className={styles.pageHeaderGroup}>
                        <h1 className={styles.pageTitle}>
                            <span className={`material-icons-round ${styles.icon}`}>description</span> 
                            {pdfUrl ? "Verify Dispatch Details" : "Load Dispatch Information"}
                        </h1>
                        
                        {!pdfUrl && (
                            <button className={styles.aiMagicBtn} onClick={() => setIsAiModalOpen(true)}>
                                <span className="material-icons-round">auto_awesome</span>
                                Auto-Fill via PDF
                            </button>
                        )}
                    </div>

                    <div className={styles.formRow}>
                        {/* Pickup Col */}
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

                        {/* Drop Col */}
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
                            <h2 className={styles.sectionTitle}><span className={`material-icons-round ${styles.icon}`}>info</span> Additional Info</h2>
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
                </div>
            </div>
        </div>
        </>
    );
}
