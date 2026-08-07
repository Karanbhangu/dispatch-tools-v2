// pages/load-dispatch.js
import React, { useState, useEffect, useRef } from 'react';
import Head from 'next/head';
import { toast } from 'sonner';
import { motion, AnimatePresence } from 'framer-motion';
import EnterpriseRateConEngine from '../components/RateConParser';
import styles from '../styles/Home.module.css';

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
    selectedCheckIn: "",
    selectedRoute: "",
    output: ""
});

export default function LoadDispatchPro() {
    // --- BATCH TRAY STATE ---
    const [loads, setLoads] = useState([createDefaultLoad()]);
    const [activeIndex, setActiveIndex] = useState(0);
    const activeLoad = loads[activeIndex] || createDefaultLoad();

    // --- APP DATA ---
    const [checkInLocs, setCheckInLocs] = useState([]);
    const [routes, setRoutes] = useState([]);
    const [savedFormats, setSavedFormats] = useState([]);
    
    // --- AI MODAL STATE ---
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
            console.error("Failed to parse local storage data.");
        }
    }, []);

    const updateActiveLoad = (updates) => {
        setLoads(prev => prev.map((load, i) => i === activeIndex ? { ...load, ...updates } : load));
    };

    // ==========================================
    // TRUE BATCH AI PARSER (ONE API CALL)
    // ==========================================
    const handlePdfUpload = async (files) => {
        const fileArray = Array.from(files).filter(file => file.type === "application/pdf");
        if (!fileArray.length) {
            toast.error("Please upload valid PDFs.");
            return;
        }

        setIsAiModalOpen(true);
        setAiState("analyzing");
        
        let currentLoads = [...loads];
        let startIndex = currentLoads[0].pickupAddress === "" && !currentLoads[0].pdfUrl && currentLoads.length === 1 ? 0 : currentLoads.length;

        if (startIndex === 0) currentLoads = [];

        try {
            // Sends ONE mapped payload to your secure API instead of looping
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
            toast.success(`${fileArray.length} Rate Con(s) Scanned via 1 API Call!`);

        } catch (error) {
            console.error("Batch Parser Error:", error);
            toast.error("Failed to parse the batch payload.");
        }
        
        setAiState("idle");
        setIsAiModalOpen(false);
    };

    // ==========================================
    // BATCH MANAGEMENT
    // ==========================================
    const addBlankLoad = () => {
        setLoads(prev => [...prev, createDefaultLoad()]);
        setActiveIndex(loads.length);
    };

    const removeLoad = (index) => {
        let newLoads = [...loads];
        if (newLoads[index].pdfUrl) URL.revokeObjectURL(newLoads[index].pdfUrl);
        newLoads.splice(index, 1);
        
        if (newLoads.length === 0) newLoads.push(createDefaultLoad());
        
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

    const handleAddLoc = () => {
        const val = window.prompt("Enter new location:")?.toUpperCase();
        if (val) {
            let items = [...checkInLocs];
            if (!items.includes(val)) items.push(val);
            localStorage.setItem('saved_locs', JSON.stringify(items));
            setCheckInLocs(items);
            updateActiveLoad({ selectedCheckIn: val });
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
            updateActiveLoad({ selectedRoute: val });
            toast.success("Route Saved!");
        }
    };

    const generateDispatch = () => {
        let res = `Pickup: ${activeLoad.pickupDate} @ ${activeLoad.pickupTime.toUpperCase()}\n\nAddress:\n${activeLoad.pickupAddress}\n\n\n`;
        if (activeLoad.commodity.trim() !== "") res += `COMMODITY: ${activeLoad.commodity.trim().toUpperCase()}\n`;
        res += `PU# ${activeLoad.puNumber}\n`;
        if (activeLoad.temp.toUpperCase() !== "DRY") res += `TEMP: ${activeLoad.temp.toUpperCase()}\n`;
        res += `\n\n`;

        activeLoad.drops.forEach((drop, index) => {
            const dropLabel = activeLoad.drops.length === 1 ? 'Drop' : `Drop ${index + 1}`;
            res += `${dropLabel}: ${drop.date} @ ${drop.time.toUpperCase()}\n\nAddress:\n${drop.address}\n\n`;
        });

        if(activeLoad.selectedCheckIn) res += `*CHECK IN: ${activeLoad.selectedCheckIn.toUpperCase()}*\n\n`;
        if(activeLoad.selectedRoute) res += `*ROUTE: USE ${activeLoad.selectedRoute.toUpperCase()}*\n\n`;
        res += `*NOTE : USE LOAD LOCKS*\n\n`;
        res += `First Need trailer picture with open doors, then put seal on the trailer and send picture after pick up or there will be $1000 fine\n\n`;
        res += `NEED LOADING PPRS, SEAL PICTURE WHEN LOADED DO NOT MOVE WITHOUT SENDING THESE OR THERE WILL BE $500 FINE`;

        updateActiveLoad({ output: res });
        setTimeout(() => outputRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' }), 100);
    };

    const copyOutput = () => {
        if (!activeLoad.output) return;
        navigator.clipboard.writeText(activeLoad.output).then(() => toast.success("Dispatch copied to clipboard!"));
    };

    const resetForm = () => {
        if (window.confirm("Clear all data for this load?")) {
            updateActiveLoad({
                pickupDate: "", pickupTime: "", pickupAddress: "",
                drops: [{ id: Date.now(), date: "", time: "", address: "" }],
                commodity: "", puNumber: "", temp: "",
                selectedCheckIn: "", selectedRoute: "", output: ""
            });
        }
    };

    const saveFormat = () => {
        const formatName = window.prompt("Enter Dispatch Format Name:");
        if (!formatName) return;
        
        const dropsData = activeLoad.drops.map(d => ({ dropAddress: d.address }));
        const data = { 
            name: formatName, pickupAddress: activeLoad.pickupAddress, drops: dropsData, 
            dropAddress: activeLoad.drops[0]?.address || "", commodity: activeLoad.commodity, temp: activeLoad.temp, 
            checkIn: activeLoad.selectedCheckIn, route: activeLoad.selectedRoute 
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

    const applyFormat = (data) => {
        updateActiveLoad({
            pickupAddress: data.pickupAddress || "",
            commodity: data.commodity || "",
            temp: data.temp || "",
            drops: data.drops && data.drops.length > 0 
                ? data.drops.map(d => ({ id: Date.now() + Math.random(), date: "", time: "", address: d.dropAddress || "" }))
                : data.dropAddress ? [{ id: Date.now(), date: "", time: "", address: data.dropAddress }] : [{ id: Date.now(), date: "", time: "", address: "" }],
            selectedCheckIn: data.checkIn || "",
            selectedRoute: data.route || ""
        });
        
        if (data.checkIn && !checkInLocs.includes(data.checkIn)) {
            const newLocs = [...checkInLocs, data.checkIn];
            setCheckInLocs(newLocs); 
            localStorage.setItem('saved_locs', JSON.stringify(newLocs));
        }
        
        if (data.route && !routes.includes(data.route)) {
            const newRoutes = [...routes, data.route];
            setRoutes(newRoutes); 
            localStorage.setItem('saved_rts', JSON.stringify(newRoutes));
        }
        toast.success(`Loaded format: ${data.name || 'File'}`);
    };

    const deleteFormat = (e, index) => {
        e.stopPropagation();
        if (window.confirm(`Delete shortcut?`)) {
            const updated = [...savedFormats]; 
            updated.splice(index, 1);
            setSavedFormats(updated); 
            localStorage.setItem("saved_dispatch_formats", JSON.stringify(updated));
            toast.success("Format deleted");
        }
    };

    return (
        <div className={styles.pageWrapper}>
            <Head>
                <title>Batch Load Dispatch | Dispatch Pro</title>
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
                                <h2>Smart Batch Extraction</h2>
                                <p>Upload multiple Rate Confirmation PDFs at once. Our local engine will map out the addresses and details for each one.</p>
                            </div>

                            {aiState === "idle" && (
                                <div 
                                    className={`${styles.aiDropzone} ${isDragging ? styles.aiDropzoneActive : ''}`}
                                    onDragOver={(e) => { e.preventDefault(); setIsDragging(true); }}
                                    onDragLeave={() => setIsDragging(false)}
                                    onDrop={(e) => {
                                        e.preventDefault();
                                        setIsDragging(false);
                                        handlePdfUpload(e.dataTransfer.files);
                                    }}
                                >
                                    <input 
                                        type="file" accept="application/pdf" multiple className={styles.hiddenFile} 
                                        onChange={(e) => handlePdfUpload(e.target.files)} id="pdf-upload"
                                    />
                                    <label htmlFor="pdf-upload" className={styles.aiDropzoneLabel}>
                                        <span className="material-icons-round">upload_file</span>
                                        <h3>Drag & Drop Rate Cons (PDFs)</h3>
                                        <p>or click to browse your files</p>
                                    </label>
                                </div>
                            )}

                            {aiState !== "idle" && (
                                <div className={styles.aiProcessingState}>
                                    <div className={styles.scanSpinner}></div>
                                    <h3 className={styles.aiPulseText}>Processing Documents...</h3>
                                    <div className={styles.aiTerminal}>
                                        <div className={styles.laserLine}></div>
                                        <pre>SCANNING BROKER DOCUMENTS...{"\n"}LOCATING ZIP CODES & ADDRESSES...{"\n"}EXTRACTING PU# & COMMODITY...</pre>
                                    </div>
                                </div>
                            )}
                        </motion.div>
                    </div>
                )}
            </AnimatePresence>

            {/* DYNAMIC STUDIO LAYOUT */}
            <div className={styles.studioLayout}>
                
                {/* LEFT: BATCH TRAY */}
                <div className={styles.sidebarLeft}>
                    <div className={styles.sidebarHeader}>
                        <h3>Batch Tray</h3>
                        <div style={{ display: 'flex', gap: '8px' }}>
                            <button className={styles.iconBtnPrimary} onClick={addBlankLoad} title="New Blank Form">
                                <span className="material-icons-round">note_add</span>
                            </button>
                            <label className={styles.iconBtnPrimary} title="Upload PDF(s)">
                                <span className="material-icons-round">upload_file</span>
                                <input type="file" accept="application/pdf" multiple onChange={(e) => handlePdfUpload(e.target.files)} style={{display: 'none'}} />
                            </label>
                        </div>
                    </div>

                    <div className={styles.thumbnailList}>
                        {loads.map((load, index) => (
                            <div
                                key={load.id}
                                className={`${styles.thumbnailCard} ${activeIndex === index ? styles.thumbnailActive : ''}`}
                                onClick={() => setActiveIndex(index)}
                            >
                                <span className={styles.pageNumberBadge}>{index + 1}</span>
                                <div className={styles.thumbContent}>
                                    <strong>{load.puNumber ? `PU# ${load.puNumber}` : 'Dispatch Form'}</strong>
                                    <span className={styles.thumbDest}>{load.pickupAddress ? load.pickupAddress.substring(0, 25) + '...' : 'No Location Set'}</span>
                                </div>
                                {loads.length > 1 && (
                                    <button className={styles.thumbDelete} onClick={(e) => {
                                        e.stopPropagation();
                                        removeLoad(index);
                                    }}><span className="material-icons-round">close</span></button>
                                )}
                            </div>
                        ))}
                    </div>
                </div>

                {/* RIGHT: WORKSPACE (SPLIT SCREEN IF PDF EXISTS) */}
                <div className={styles.workspace}>
                    {activeLoad?.pdfUrl && (
                        <div className={styles.pdfPaneWrapper}>
                            <div className={styles.paneHeader}>
                                <h3><span className="material-icons-round">visibility</span> Rate Confirmation</h3>
                                <button className={styles.closePdfBtn} onClick={closeSplitScreen} title="Close PDF">
                                    <span className="material-icons-round">close</span>
                                </button>
                            </div>
                            <div className={styles.iframeContainer}>
                                <iframe src={`${activeLoad.pdfUrl}#toolbar=1&navpanes=0&view=FitH`} className={styles.pdfIframe} title="Viewer" />
                            </div>
                        </div>
                    )}

                    <div className={styles.formPane}>
                        <div className={styles.pageHeaderGroup}>
                            <h1 className={styles.pageTitle}>
                                <span className={`material-icons-round ${styles.icon}`}>description</span> 
                                {activeLoad?.pdfUrl ? "Verify Dispatch Details" : `Load Dispatch #${activeIndex + 1}`}
                            </h1>
                            
                            {!activeLoad?.pdfUrl && (
                                <button className={styles.aiMagicBtn} onClick={() => setIsAiModalOpen(true)}>
                                    <span className="material-icons-round">auto_awesome</span>
                                    Auto-Fill via PDF
                                </button>
                            )}
                        </div>

                        {activeLoad && (
                            <>
                            <div className={styles.formRow}>
                                {/* Pickup Col */}
                                <div className={styles.formCol}>
                                    <h2 className={styles.sectionTitle}><span className={`material-icons-round ${styles.icon}`}>place</span> Pickup Details</h2>
                                    <div className={styles.formGroup}>
                                        <label className={`${styles.label} ${styles.required}`}>Pickup Date</label>
                                        <input type="text" className={styles.input} placeholder="MM/DD/YYYY" value={activeLoad.pickupDate} onChange={e => updateActiveLoad({pickupDate: e.target.value})} />
                                    </div>
                                    <div className={styles.formGroup}>
                                        <label className={`${styles.label} ${styles.required}`}>Pickup Time Window</label>
                                        <input type="text" className={`${styles.input} ${styles.uppercase}`} placeholder="e.g. 8AM-2PM" value={activeLoad.pickupTime} onChange={e => updateActiveLoad({pickupTime: e.target.value})} />
                                    </div>
                                    <div className={styles.formGroup}>
                                        <label className={`${styles.label} ${styles.required}`}>Pickup Address</label>
                                        <textarea className={styles.input} rows={4} value={activeLoad.pickupAddress} onChange={e => updateActiveLoad({pickupAddress: e.target.value})}></textarea>
                                    </div>
                                </div>

                                {/* Drop Col */}
                                <div className={styles.formCol}>
                                    <div className={styles.headerWithBtn}>
                                        <h2 className={styles.sectionTitle}><span className={`material-icons-round ${styles.icon}`}>flag</span> Drop Details</h2>
                                        <button className={styles.btnInlineAdd} onClick={addDrop} title="Add another drop"><span className="material-icons-round">add</span></button>
                                    </div>
                                    
                                    <div>
                                        {activeLoad.drops.map((drop, index) => (
                                            <div key={drop.id} className={styles.dropItem}>
                                                <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
                                                    {activeLoad.drops.length > 1 && (
                                                        <button className={styles.removeDropBtn} onClick={() => removeDrop(drop.id)}>
                                                            <span className={`material-icons-round ${styles.icon}`}>close</span> Remove
                                                        </button>
                                                    )}
                                                </div>
                                                <div className={styles.formGroup}>
                                                    <label className={`${styles.label} ${styles.required}`}>{activeLoad.drops.length === 1 ? 'Drop Date' : `Drop ${index + 1} Date`}</label>
                                                    <input type="text" className={styles.input} placeholder="MM/DD/YYYY" value={drop.date} onChange={e => updateDrop(drop.id, 'date', e.target.value)} />
                                                </div>
                                                <div className={styles.formGroup}>
                                                    <label className={`${styles.label} ${styles.required}`}>{activeLoad.drops.length === 1 ? 'Drop Time Window' : `Drop ${index + 1} Time Window`}</label>
                                                    <input type="text" className={`${styles.input} ${styles.uppercase}`} placeholder="e.g. 12AM-5AM" value={drop.time} onChange={e => updateDrop(drop.id, 'time', e.target.value)} />
                                                </div>
                                                <div className={styles.formGroup}>
                                                    <label className={`${styles.label} ${styles.required}`}>{activeLoad.drops.length === 1 ? 'Drop Address' : `Drop ${index + 1} Address`}</label>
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
                                        <input type="text" className={styles.input} value={activeLoad.commodity} onChange={e => updateActiveLoad({commodity: e.target.value})} />
                                    </div>
                                    <div className={styles.formGroup}>
                                        <label className={`${styles.label} ${styles.required}`}>PU#</label>
                                        <input type="text" className={styles.input} value={activeLoad.puNumber} onChange={e => updateActiveLoad({puNumber: e.target.value})} />
                                    </div>
                                    <div className={styles.formGroup}>
                                        <label className={`${styles.label} ${styles.required}`}>Temperature</label>
                                        <input type="text" className={`${styles.input} ${styles.uppercase}`} placeholder="e.g. 34F or DRY" value={activeLoad.temp} onChange={e => updateActiveLoad({temp: e.target.value})} />
                                    </div>
                                </div>

                                <div className={styles.formCol}>
                                    <h2 className={styles.sectionTitle}><span className={`material-icons-round ${styles.icon}`}>info</span> Additional Info</h2>
                                    <div className={styles.formGroup}>
                                        <label className={`${styles.label} ${styles.required}`}>Check In Location</label>
                                        <div className={styles.dropdownContainer}>
                                            <select className={styles.input} value={activeLoad.selectedCheckIn} onChange={e => updateActiveLoad({selectedCheckIn: e.target.value})}>
                                                <option value="">Select Location</option>
                                                {checkInLocs.map((loc, i) => <option key={i} value={loc}>{loc}</option>)}
                                            </select>
                                            <button className={styles.btnAddOption} onClick={handleAddLoc}><span className="material-icons-round">save</span></button>
                                        </div>
                                    </div>
                                    <div className={styles.formGroup}>
                                        <label className={`${styles.label} ${styles.required}`}>Route</label>
                                        <div className={styles.dropdownContainer}>
                                            <select className={styles.input} value={activeLoad.selectedRoute} onChange={e => updateActiveLoad({selectedRoute: e.target.value})}>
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
                                
                                {/* Ref attached correctly here without residue logic */}
                                <input type="file" ref={fileInputRef} style={{ display: 'none' }} accept=".txt" onChange={handleFormatUpload} />
                            </div>

                            <div className={styles.savedFormatsSection}>
                                <h3><span className="material-icons-round">bookmarks</span> Quick Access Formats</h3>
                                <div className={styles.formatsContainer}>
                                    {savedFormats.length === 0 ? (
                                        <span style={{ fontSize: '13px', color: 'var(--text-muted)', fontStyle: 'italic' }}>No custom formats saved yet.</span>
                                    ) : (
                                        savedFormats.map((format, index) => {
                                            const dropsPreview = format.drops && format.drops.length > 1 
                                                ? format.drops.map((d, idx) => `Drop ${idx+1}: ${d.dropAddress || 'N/A'}`).join('\n')
                                                : `Drop: ${format.drops?.[0]?.dropAddress || format.dropAddress || 'N/A'}`;
                                            
                                            const tooltipText = `Pickup: ${format.pickupAddress || 'N/A'}\n${dropsPreview}\nCommodity: ${format.commodity || 'N/A'}\nCompany: ${format.checkIn || 'N/A'}`;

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

                            {activeLoad.output && (
                                <div ref={outputRef} className={styles.outputContainer}>
                                    <div className={styles.output}>{activeLoad.output}</div>
                                </div>
                            )}
                            </>
                        )}
                    </div>
                </div>
            </div>
        </div>
    );
}
