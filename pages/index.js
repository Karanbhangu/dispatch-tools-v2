import React, { useState, useEffect, useRef } from 'react';
import Head from 'next/head';
import styles from '../styles/Home.module.css';

export default function LoadDispatchPro() {
    // Auth State
    const [isAuthenticated, setIsAuthenticated] = useState(false);
    const [passwordInput, setPasswordInput] = useState("");

    // Form State
    const [pickupDate, setPickupDate] = useState("");
    const [pickupTime, setPickupTime] = useState("");
    const [pickupAddress, setPickupAddress] = useState("");
    
    // Drops State - Array of objects
    const [drops, setDrops] = useState([{ id: Date.now(), date: "", time: "", address: "" }]);

    // Specs State
    const [commodity, setCommodity] = useState("");
    const [puNumber, setPuNumber] = useState("");
    const [temp, setTemp] = useState("");

    // Options State
    const [checkInLocs, setCheckInLocs] = useState([]);
    const [selectedCheckIn, setSelectedCheckIn] = useState("");
    const [routes, setRoutes] = useState([]);
    const [selectedRoute, setSelectedRoute] = useState("");

    // Output & Saved Formats State
    const [output, setOutput] = useState("");
    const [savedFormats, setSavedFormats] = useState([]);
    const [toast, setToast] = useState({ show: false, message: "", type: "success" });
    
    const fileInputRef = useRef(null);
    const outputRef = useRef(null);

    // Initialization
    useEffect(() => {
        if (sessionStorage.getItem("isAppAuthenticated") === "true") {
            setIsAuthenticated(true);
        }
        setCheckInLocs(JSON.parse(localStorage.getItem('saved_locs')) || []);
        setRoutes(JSON.parse(localStorage.getItem('saved_rts')) || []);
        setSavedFormats(JSON.parse(localStorage.getItem("saved_dispatch_formats")) || []);
    }, []);

    const showToast = (message, type = "success") => {
        setToast({ show: true, message, type });
        setTimeout(() => setToast({ show: false, message: "", type: "success" }), 3000);
    };

    const tryUnlock = () => {
        if (passwordInput === "0099") {
            sessionStorage.setItem("isAppAuthenticated", "true");
            setIsAuthenticated(true);
        } else {
            showToast("Incorrect Password", "error");
            setPasswordInput("");
        }
    };

    // Drop Handlers
    const addDrop = () => {
        setDrops([...drops, { id: Date.now(), date: "", time: "", address: "" }]);
    };

    const removeDrop = (idToRemove) => {
        setDrops(drops.filter(drop => drop.id !== idToRemove));
    };

    const updateDrop = (id, field, value) => {
        setDrops(drops.map(drop => drop.id === id ? { ...drop, [field]: value } : drop));
    };

    // Options Handlers
    const handleAddLoc = () => {
        const val = window.prompt("Enter new location:")?.toUpperCase();
        if (val) {
            let items = [...checkInLocs];
            if (!items.includes(val)) items.push(val);
            localStorage.setItem('saved_locs', JSON.stringify(items));
            setCheckInLocs(items);
            setSelectedCheckIn(val);
            showToast("Location Saved!");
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
            showToast("Route Saved!");
        }
    };

    // Generation Logic
    const generateDispatch = () => {
        let res = `Pickup: ${pickupDate} @ ${pickupTime.toUpperCase()}\n\nAddress:\n${pickupAddress}\n\n\n`;
        
        if (commodity.trim() !== "") res += `COMMODITY: ${commodity.trim().toUpperCase()}\n`;
        res += `PU# ${puNumber}\n`;
        if (temp.toUpperCase() !== "DRY") res += `TEMP: ${temp.toUpperCase()}\n`;
        res += `\n\n`;

        drops.forEach((drop, index) => {
            if (drops.length === 1) {
                res += `Drop: ${drop.date} @ ${drop.time.toUpperCase()}\n\nAddress:\n${drop.address}\n\n`;
            } else {
                res += `Drop ${index + 1}: ${drop.date} @ ${drop.time.toUpperCase()}\n\nAddress:\n${drop.address}\n\n`;
            }
        });

        res += `*CHECK IN: ${selectedCheckIn.toUpperCase()}*\n\n`;
        res += `*ROUTE: USE ${selectedRoute.toUpperCase()}*\n\n`;
        res += `*NOTE : USE LOAD LOCKS*\n\n`;
        res += `First Need trailer picture with open doors, then put seal on the trailer and send picture after pick up or there will be $1000 fine\n\n`;
        res += `NEED LOADING PPRS, SEAL PICTURE WHEN LOADED DO NOT MOVE WITHOUT SENDING THESE OR THERE WILL BE $500 FINE`;

        setOutput(res);
        setTimeout(() => {
            outputRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
        }, 100);
    };

    const copyOutput = () => {
        if (!output) return;
        navigator.clipboard.writeText(output).then(() => {
            showToast("Dispatch copied to clipboard!");
        });
    };

    const resetForm = () => {
        if (window.confirm("Clear all form data?")) {
            setPickupDate(""); setPickupTime(""); setPickupAddress("");
            setDrops([{ id: Date.now(), date: "", time: "", address: "" }]);
            setCommodity(""); setPuNumber(""); setTemp("");
            setSelectedCheckIn(""); setSelectedRoute("");
            setOutput("");
        }
    };

    // Formats Handlers
    const saveFormat = () => {
        const formatName = window.prompt("Enter Dispatch Format Name:");
        if (!formatName) return;

        const dropsData = drops.map(d => ({ dropAddress: d.address }));

        const data = {
            name: formatName,
            pickupAddress,
            drops: dropsData,
            dropAddress: drops[0]?.address || "",
            commodity,
            temp,
            checkIn: selectedCheckIn,
            route: selectedRoute
        };

        let localFormats = savedFormats.filter(item => item.name.toLowerCase() !== formatName.toLowerCase());
        localFormats.push(data);
        localStorage.setItem("saved_dispatch_formats", JSON.stringify(localFormats));
        setSavedFormats(localFormats);

        const blob = new Blob([JSON.stringify(data)], { type: "text/plain" });
        const a = document.createElement("a");
        a.href = URL.createObjectURL(blob); 
        a.download = `${formatName.replace(/\s+/g, '_')}_format.txt`; 
        a.click();
        
        showToast("Format saved successfully!");
    };

    const applyFormat = (data) => {
        setPickupAddress(data.pickupAddress || "");
        setCommodity(data.commodity || "");
        setTemp(data.temp || "");

        if (data.drops && data.drops.length > 0) {
            const newDrops = data.drops.map(d => ({ id: Date.now() + Math.random(), date: "", time: "", address: d.dropAddress || "" }));
            setDrops(newDrops);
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
        showToast(`Loaded format: ${data.name || 'File'}`);
    };

    const deleteFormat = (e, index) => {
        e.stopPropagation();
        const formatName = savedFormats[index].name;
        if (window.confirm(`Delete "${formatName}" shortcut?`)) {
            const updated = [...savedFormats];
            updated.splice(index, 1);
            setSavedFormats(updated);
            localStorage.setItem("saved_dispatch_formats", JSON.stringify(updated));
            showToast("Format deleted");
        }
    };

    const handleFileUpload = (e) => {
        const file = e.target.files[0];
        if (!file) return;
        const reader = new FileReader();
        reader.onload = (ev) => {
            try {
                const d = JSON.parse(ev.target.result);
                applyFormat(d);
            } catch (err) {
                showToast("Invalid format file", "error");
            }
        };
        reader.readAsText(file);
        e.target.value = null; // Reset input
    };

    // Render Auth Overlay if not authenticated
    if (!isAuthenticated) {
        return (
            <div className={styles.modalOverlay}>
                <div className={styles.loginCard}>
                    <span className="material-icons-round" style={{ fontSize: '48px', color: 'var(--primary)', marginBottom: '10px' }}>lock_outline</span>
                    <h2>System Access</h2>
                    <input 
                        type="password" 
                        className={`${styles.input} ${styles.loginInput}`}
                        placeholder="••••" 
                        autoFocus 
                        value={passwordInput}
                        onChange={(e) => setPasswordInput(e.target.value)}
                        onKeyPress={(e) => e.key === 'Enter' && tryUnlock()}
                    />
                    <button onClick={tryUnlock} className={styles.mainBtn} style={{ width: '100%', background: 'var(--text-main)' }}>
                        Unlock Dashboard
                    </button>
                </div>
            </div>
        );
    }

    return (
        <>
        <Head>
            <title>Load Dispatch</title>
        </Head>
            <div className={styles.bgMesh}>
                <div className={`${styles.blob} ${styles.blob1}`}></div>
                <div className={`${styles.blob} ${styles.blob2}`}></div>
                <div className={`${styles.blob} ${styles.blob3}`}></div>
            </div>

            <div className={styles.container}>
                <h1 className={styles.pageTitle}>
                    <span className={`material-icons-round ${styles.icon}`}>description</span>
                    Load Dispatch Information
                </h1>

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
                    <input type="file" ref={fileInputRef} className={styles.hidden} accept=".txt" onChange={handleFileUpload} />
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

            {/* Toast Notification */}
            <div className={`${styles.toast} ${toast.show ? styles.toastShow : ''} ${toast.type === 'error' ? styles.toastError : styles.toastSuccess}`}>
                <span className={`material-icons-round ${styles.icon}`}>
                    {toast.type === 'success' ? 'check_circle' : 'error_outline'}
                </span>
                <span>{toast.message}</span>
            </div>
        </>
    );
}