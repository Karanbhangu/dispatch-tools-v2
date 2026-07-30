import React, { useState, useEffect } from 'react';
import Head from 'next/head';
import styles from '../styles/NewLoad.module.css';

export default function NewLoad() {
    // Auth State
    const [isAuthenticated, setIsAuthenticated] = useState(false);
    const [passwordInput, setPasswordInput] = useState("");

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
    
    // Dynamic Destinations Array
    const [destinations, setDestinations] = useState([{ id: Date.now(), value: "" }]);

    // Engine Output & Formats
    const [generatedData, setGeneratedData] = useState(null);
    const [clipboardRawData, setClipboardRawData] = useState("");
    const [savedFormats, setSavedFormats] = useState([]);
    
    // UI Feedback
    const [toast, setToast] = useState({ show: false, message: "", type: "success" });

    // Initialization
    useEffect(() => {
        if (sessionStorage.getItem("isAppAuthenticated") === "true") {
            setIsAuthenticated(true);
        }
        setSavedFormats(JSON.parse(localStorage.getItem("saved_load_formats")) || []);
    }, []);

    const showToast = (message, type = "success") => {
        setToast({ show: true, message, type });
        setTimeout(() => setToast({ show: false, message, type }), 3000);
    };

    const tryUnlock = () => {
        if (passwordInput === "0099") {
            sessionStorage.setItem("isAppAuthenticated", "true");
            setIsAuthenticated(true);
        } else {
            showToast("Incorrect PIN", "error");
            setPasswordInput("");
        }
    };

    // --- MULTI-DROP LOGIC ---
    const addDestination = () => {
        setDestinations([...destinations, { id: Date.now(), value: "" }]);
    };

    const removeDestination = (idToRemove) => {
        setDestinations(destinations.filter(dest => dest.id !== idToRemove));
    };

    const updateDestination = (id, val) => {
        setDestinations(destinations.map(dest => dest.id === id ? { ...dest, value: val } : dest));
    };

    // --- ENGINE LOGIC ---
    const handleGenerate = () => {
        let routeString = fromLocation.trim().toUpperCase();
        
        destinations.forEach((dest, index) => {
            const val = dest.value.trim().toUpperCase();
            if (val) {
                if (index === 0) {
                    routeString += ` -------->>>>>>>> ${val}`;
                } else {
                    routeString += ` ----->>> ${val}`;
                }
            }
        });

        // Tab-separated string specifically for pasting to sheets
        // Status, Truck, Driver, Trailer are explicitly empty strings
        const rawTab = [
            brokerLoad.trim(), 
            broker.trim().toUpperCase(), 
            rate.trim(), 
            routeString, 
            puDate.trim(), 
            puTime.trim().toUpperCase(), 
            delDate.trim(), 
            delDay.trim().toUpperCase(), 
            delTime.trim().toUpperCase(), 
            "", "", "", "", 
            temp.trim().toUpperCase() 
        ].join("\t");

        setClipboardRawData(rawTab);
        
        setGeneratedData({
            brokerLoad,
            broker: broker.toUpperCase(),
            rate,
            routeString,
            puDate,
            puTime: puTime.toUpperCase(),
            delDate,
            delDay: delDay.toUpperCase(),
            delTime: delTime.toUpperCase(),
            temp: temp.toUpperCase()
        });

        showToast("String generated successfully!");
    };

    const handleCopy = () => {
        if (!clipboardRawData) {
            showToast("Generate a load first!", "error");
            return;
        }
        navigator.clipboard.writeText(clipboardRawData).then(() => {
            showToast("Copied! Ready to paste into Sheets.");
        });
    };

    const handleClear = () => {
        if (window.confirm("Clear all form data?")) {
            setBrokerLoad(""); setBroker(""); setRate(""); setTemp("");
            setFromLocation(""); setPuDate(""); setPuTime("");
            setDelDate(""); setDelDay(""); setDelTime("");
            setDestinations([{ id: Date.now(), value: "" }]);
            setGeneratedData(null);
            setClipboardRawData("");
        }
    };

    // --- SAVE / LOAD FORMATS ---
    const saveFormat = () => {
        const formatName = window.prompt("Enter a name for this Load Format:");
        if (!formatName) return; 

        const toLocs = destinations.map(dest => dest.value.trim().toUpperCase());

        const data = {
            name: formatName,
            broker: broker.toUpperCase(),
            rate,
            from: fromLocation.toUpperCase(),
            tos: toLocs,
            temp: temp.toUpperCase()
        };

        let localFormats = savedFormats.filter(item => item.name.toLowerCase() !== formatName.toLowerCase());
        localFormats.push(data);
        
        localStorage.setItem("saved_load_formats", JSON.stringify(localFormats));
        setSavedFormats(localFormats);
        showToast("Format saved successfully!");
    };

    const applyFormat = (data) => {
        setBroker(data.broker || "");
        setRate(data.rate || "");
        setFromLocation(data.from || "");
        setTemp(data.temp || "");
        
        if (data.tos && data.tos.length > 0) {
            const loadedDestinations = data.tos.map(loc => ({ id: Date.now() + Math.random(), value: loc }));
            setDestinations(loadedDestinations);
        } else {
            setDestinations([{ id: Date.now(), value: "" }]);
        }
        
        showToast(`Loaded format: ${data.name}`);
    };

    const deleteFormat = (e, index) => {
        e.stopPropagation();
        const formatName = savedFormats[index].name;
        if (window.confirm(`Delete "${formatName}" format?`)) {
            const updated = [...savedFormats];
            updated.splice(index, 1);
            setSavedFormats(updated);
            localStorage.setItem("saved_load_formats", JSON.stringify(updated));
            showToast("Format deleted");
        }
    };

    // Render Auth Overlay
    if (!isAuthenticated) {
        return (
            <div className={styles.modalOverlay}>
                <div className={styles.loginCard}>
                    <span className="material-icons-round" style={{ fontSize: '48px', color: 'var(--primary, #4f46e5)', marginBottom: '10px', display: 'inline-block' }}>lock_outline</span>
                    <h2 style={{ fontFamily: '"Poppins", sans-serif', color: 'var(--text-main)' }}>Secure Access</h2>
                    <p style={{ color: 'var(--text-muted)', marginBottom: '24px', fontSize: '0.95rem' }}>Authentication required to enter.</p>
                    <input 
                        type="password" 
                        className={styles.loginInput}
                        placeholder="••••" 
                        maxLength={4} 
                        autoFocus 
                        value={passwordInput}
                        onChange={(e) => setPasswordInput(e.target.value)}
                        onKeyPress={(e) => e.key === 'Enter' && tryUnlock()}
                    />
                    <button onClick={tryUnlock} className={`${styles.btn} ${styles.btnPrimary}`} style={{ width: '100%' }}>
                        Unlock Dashboard
                    </button>
                </div>
            </div>
        );
    }

    return (
        <>
        <Head>
            <title>New Load</title>
        </Head>
        <div className={styles.pageWrapper}>
            <div className={styles.container}>
                <h1 className={styles.pageTitle}>
                    <span className={`material-icons-round ${styles.icon}`}>post_add</span>
                    Load Entry Pro
                </h1>

                <div className={styles.formRow}>
                    {/* Col 1: Basic Details */}
                    <div>
                        <h2 className={styles.sectionTitle}><span className={`material-icons-round ${styles.icon}`}>tag</span> Load Specs</h2>
                        <div className={styles.formGroup}>
                            <label className={styles.label}>Broker Load #</label>
                            <input type="text" className={styles.input} placeholder="e.g. 2642536" value={brokerLoad} onChange={(e) => setBrokerLoad(e.target.value)} />
                        </div>
                        <div className={styles.formGroup}>
                            <label className={styles.label}>Broker Name</label>
                            <input type="text" className={`${styles.input} ${styles.uppercase}`} placeholder="e.g. C.H. ROBINSON" value={broker} onChange={(e) => setBroker(e.target.value)} />
                        </div>
                        <div className={styles.formGroup}>
                            <label className={styles.label}>Rate</label>
                            <input type="text" className={styles.input} placeholder="e.g. $4,300" value={rate} onChange={(e) => setRate(e.target.value)} />
                        </div>
                        <div className={styles.formGroup}>
                            <label className={styles.label}>Temp/Dry</label>
                            <input type="text" className={`${styles.input} ${styles.uppercase}`} placeholder="e.g. 34F or DRY" value={temp} onChange={(e) => setTemp(e.target.value)} />
                        </div>
                    </div>

                    {/* Col 2: Pickup Routing */}
                    <div>
                        <h2 className={styles.sectionTitle}><span className={`material-icons-round ${styles.icon}`}>place</span> Pickup Location</h2>
                        <div className={styles.formGroup}>
                            <label className={styles.label}>From (Origin)</label>
                            <input type="text" className={`${styles.input} ${styles.uppercase}`} placeholder="e.g. NEW BERLIN, NY" value={fromLocation} onChange={(e) => setFromLocation(e.target.value)} />
                        </div>
                        <div className={styles.gridCols2}>
                            <div className={styles.formGroup}>
                                <label className={styles.label}>Pickup Date</label>
                                <input type="text" className={styles.input} placeholder="MM/DD/YYYY" value={puDate} onChange={(e) => setPuDate(e.target.value)} />
                            </div>
                            <div className={styles.formGroup}>
                                <label className={styles.label}>Pickup Time</label>
                                <input type="text" className={`${styles.input} ${styles.uppercase}`} placeholder="10:00 AM" value={puTime} onChange={(e) => setPuTime(e.target.value)} />
                            </div>
                        </div>
                    </div>

                    {/* Col 3: Delivery Routing (Multi-Drop) */}
                    <div>
                        <div className={styles.headerWithBtn}>
                            <h2 className={styles.sectionTitle}><span className={`material-icons-round ${styles.icon}`}>flag</span> Destinations</h2>
                            <button className={styles.btnInlineAdd} onClick={addDestination} title="Add another destination">
                                <span className="material-icons-round">add</span>
                            </button>
                        </div>
                        
                        <div>
                            {destinations.map((dest, index) => (
                                <div key={dest.id} className={`${styles.formGroup} ${styles.destItem}`}>
                                    <label className={styles.label}>To ({destinations.length === 1 ? 'Drop 1' : `Drop ${index + 1}`})</label>
                                    <input 
                                        type="text" 
                                        className={`${styles.input} ${styles.uppercase}`} 
                                        placeholder="e.g. TURLOCK, CA" 
                                        value={dest.value}
                                        onChange={(e) => updateDestination(dest.id, e.target.value)}
                                    />
                                    {index > 0 && (
                                        <button className={styles.removeDestBtn} onClick={() => removeDestination(dest.id)} title="Remove Destination">
                                            <span className="material-icons-round" style={{ fontSize: '16px' }}>close</span>
                                        </button>
                                    )}
                                </div>
                            ))}
                        </div>

                        <div className={styles.formGroup}>
                            <label className={styles.label}>Del Date</label>
                            <input type="text" className={styles.input} placeholder="MM/DD/YYYY" value={delDate} onChange={(e) => setDelDate(e.target.value)} />
                        </div>
                        <div className={styles.gridCols2}>
                            <div className={styles.formGroup}>
                                <label className={styles.label}>Del Day</label>
                                <input type="text" className={`${styles.input} ${styles.uppercase}`} placeholder="FRIDAY" value={delDay} onChange={(e) => setDelDay(e.target.value)} />
                            </div>
                            <div className={styles.formGroup}>
                                <label className={styles.label}>Del Time</label>
                                <input type="text" className={`${styles.input} ${styles.uppercase}`} placeholder="7:30 AM" value={delTime} onChange={(e) => setDelTime(e.target.value)} />
                            </div>
                        </div>
                    </div>
                </div>

                <div className={styles.buttonGroup}>
                    <button className={`${styles.btn} ${styles.btnAccent}`} onClick={handleGenerate}>
                        <span className="material-icons-round">bolt</span> Generate Load
                    </button>
                    <button className={`${styles.btn} ${styles.btnPrimary}`} onClick={handleCopy} disabled={!generatedData}>
                        <span className="material-icons-round">content_copy</span> Copy to Sheets
                    </button>
                    <button className={`${styles.btn} ${styles.btnPrimary}`} style={{ backgroundColor: 'var(--secondary)' }} onClick={saveFormat}>
                        <span className="material-icons-round">bookmark_add</span> Save Format
                    </button>
                    <button className={`${styles.btn} ${styles.btnSecondary}`} onClick={handleClear}>
                        <span className="material-icons-round">refresh</span> Clear Form
                    </button>
                </div>

                <div className={styles.savedFormatsSection}>
                    <h3><span className="material-icons-round">bookmarks</span> Saved Load Formats</h3>
                    <div className={styles.formatsContainer}>
                        {savedFormats.length === 0 ? (
                            <span style={{ fontSize: '13px', color: 'var(--text-muted)', fontStyle: 'italic' }}>No custom formats saved yet.</span>
                        ) : (
                            savedFormats.map((format, index) => (
                                <div key={index} className={styles.formatChip} onClick={() => applyFormat(format)}>
                                    <span className="material-icons-round" style={{ fontSize: '16px', color: 'var(--primary)' }}>bookmark</span>
                                    <span>{format.name}</span>
                                    <span className={`material-icons-round ${styles.deleteChipBtn}`} onClick={(e) => deleteFormat(e, index)}>cancel</span>
                                </div>
                            ))
                        )}
                    </div>
                </div>

                <div className={`${styles.outputbox} ${generatedData ? styles.outputboxVisible : ''}`}>
                    {generatedData && (
                        <table className={styles.minimalTable}>
                            <thead>
                                <tr>
                                    <th>Load</th><th>Broker</th><th>Rate</th><th>Route</th>
                                    <th>PU Date</th><th>PU Time</th><th>Del Date</th>
                                    <th>Del Day</th><th>Del Time</th>
                                    <th>Status</th><th>Truck</th><th>Driver</th><th>Trailer</th>
                                    <th>Temp</th>
                                </tr>
                            </thead>
                            <tbody>
                                <tr>
                                    <td>{generatedData.brokerLoad}</td>
                                    <td>{generatedData.broker}</td>
                                    <td>{generatedData.rate}</td>
                                    <td style={{ maxWidth: '250px', overflow: 'hidden', textOverflow: 'ellipsis' }} title={generatedData.routeString}>{generatedData.routeString}</td>
                                    <td>{generatedData.puDate}</td>
                                    <td>{generatedData.puTime}</td>
                                    <td>{generatedData.delDate}</td>
                                    <td>{generatedData.delDay}</td>
                                    <td>{generatedData.delTime}</td>
                                    <td><span style={{ color: 'var(--text-muted)', fontStyle: 'italic' }}>(blank)</span></td>
                                    <td><span style={{ color: 'var(--text-muted)', fontStyle: 'italic' }}>(blank)</span></td>
                                    <td><span style={{ color: 'var(--text-muted)', fontStyle: 'italic' }}>(blank)</span></td>
                                    <td><span style={{ color: 'var(--text-muted)', fontStyle: 'italic' }}>(blank)</span></td>
                                    <td><strong>{generatedData.temp}</strong></td>
                                </tr>
                            </tbody>
                        </table>
                    )}
                </div>
            </div>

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