import React, { useState } from 'react';
import Head from 'next/head';
import { toast } from 'sonner';
import { motion } from 'framer-motion';
import styles from '../styles/LoadInfo.module.css';

export default function LoadInfo() {
    // --- STATE ---
    const [companyName, setCompanyName] = useState("");
    
    const [puLoc, setPuLoc] = useState("");
    const [puDate, setPuDate] = useState(""); // Now stores YYYY-MM-DD from calendar
    const [puTime, setPuTime] = useState("");

    const [delLoc, setDelLoc] = useState("");
    const [delDate, setDelDate] = useState(""); // Now stores YYYY-MM-DD from calendar
    const [delTime, setDelTime] = useState("");

    const [commodity, setCommodity] = useState("");
    const [temp, setTemp] = useState("");
    const [rate, setRate] = useState("");

    // Helper to make native calendar dates look normal (MM/DD/YYYY)
    const formatDate = (dateString) => {
        if (!dateString) return "";
        const [year, month, day] = dateString.split('-');
        if (year && month && day) {
            return `${month}/${day}/${year}`;
        }
        return dateString;
    };

    // --- WHATSAPP GENERATOR ---
    const generateWhatsAppText = () => {
        const company = companyName ? companyName.trim().toUpperCase() : "[COMPANY NAME]";
        let text = `🚚 *NEW LOAD FROM ${company}*\n\n`;
        
        text += `📍 *PICKUP:* ${puLoc.trim().toUpperCase() || "[Location]"}\n`;
        text += `📅 ${formatDate(puDate) || "[Date]"} @ ⏰ ${puTime.toUpperCase() || "[Time]"}\n\n`;
        
        text += `📍 *DELIVERY:* ${delLoc.trim().toUpperCase() || "[Location]"}\n`;
        text += `📅 ${formatDate(delDate) || "[Date]"} @ ⏰ ${delTime.toUpperCase() || "[Time]"}\n\n`;
        
        text += `📦 *COMMODITY:* ${commodity.trim().toUpperCase() || "[Commodity]"} @ ${temp.trim().toUpperCase() || "[Temp]"}\n`;
        text += `💰 *RATE:* $${rate || "[Rate]"}`;

        return text;
    };

    const handleCopy = () => {
        const text = generateWhatsAppText();
        navigator.clipboard.writeText(text).then(() => {
            toast.success("Message copied for WhatsApp! ✨");
        }).catch(() => {
            toast.error("Failed to copy message.");
        });
    };

    const handleClear = () => {
        if(window.confirm("Clear all load info?")) {
            setCompanyName("");
            setPuLoc(""); setPuDate(""); setPuTime("");
            setDelLoc(""); setDelDate(""); setDelTime("");
            setCommodity(""); setTemp(""); setRate("");
        }
    };

    return (
        <>
            <Head>
                <title>Load Info Generator | Dispatch Pro</title>
                <link rel="icon" type="image/svg+xml" href="https://api.iconify.design/material-symbols/mark-chat-read-rounded.svg?color=%23007aff" />
            </Head>

            <div className={styles.pageWrapper}>
                <div className={styles.topHeader}>
                    <div className={styles.headerTitles}>
                        <div className={styles.iconBox}><span className="material-icons-round">share</span></div>
                        <div>
                            <h1 className={styles.pageTitle}>Load Info Generator</h1>
                            <p className={styles.pageSubtitle}>Quickly format load details for WhatsApp dispatching.</p>
                        </div>
                    </div>
                    <div className={styles.headerActions}>
                        <button onClick={handleClear} className={styles.btnSecondary}>
                            <span className="material-icons-round" style={{ fontSize: "18px" }}>refresh</span> Clear Form
                        </button>
                        <button onClick={handleCopy} className={styles.btnWhatsApp}>
                            <span className="material-icons-round" style={{ fontSize: "18px" }}>chat</span> Copy to WhatsApp
                        </button>
                    </div>
                </div>

                <div className={styles.mainGrid}>
                    
                    {/* LEFT PANEL: INPUT FORM */}
                    <motion.div 
                        className={styles.inputPanel}
                        initial={{ opacity: 0, x: -20 }} animate={{ opacity: 1, x: 0 }} transition={{ duration: 0.3 }}
                    >
                        {/* GENERAL INFO SECTION */}
                        <div className={styles.formSection}>
                            <h2 className={styles.sectionTitle}><span className="material-icons-round">business</span> General Info</h2>
                            <div className={styles.formGroup}>
                                <label className={styles.label}>Broker / Company Name</label>
                                <input type="text" className={`${styles.input} ${styles.uppercase}`} placeholder="e.g. TQL, CH ROBINSON" value={companyName} onChange={(e) => setCompanyName(e.target.value)} />
                            </div>
                        </div>

                        {/* PICKUP SECTION */}
                        <div className={styles.formSection}>
                            <h2 className={styles.sectionTitle}><span className="material-icons-round">trip_origin</span> Pickup Details</h2>
                            <div className={styles.formGroup}>
                                <label className={styles.label}>Location</label>
                                <input type="text" className={`${styles.input} ${styles.uppercase}`} placeholder="e.g. M TOWNSHIP, NJ" value={puLoc} onChange={(e) => setPuLoc(e.target.value)} />
                            </div>
                            <div className={styles.formRow}>
                                <div className={styles.formGroup}>
                                    <label className={styles.label}>Date</label>
                                    {/* Using native HTML5 Calendar picker */}
                                    <input type="date" className={styles.input} value={puDate} onChange={(e) => setPuDate(e.target.value)} />
                                </div>
                                <div className={styles.formGroup}>
                                    <label className={styles.label}>Time</label>
                                    <input type="text" className={`${styles.input} ${styles.uppercase}`} placeholder="e.g. 8 AM" value={puTime} onChange={(e) => setPuTime(e.target.value)} />
                                </div>
                            </div>
                        </div>

                        {/* DELIVERY SECTION */}
                        <div className={styles.formSection}>
                            <h2 className={styles.sectionTitle}><span className="material-icons-round">location_on</span> Delivery Details</h2>
                            <div className={styles.formGroup}>
                                <label className={styles.label}>Location</label>
                                <input type="text" className={`${styles.input} ${styles.uppercase}`} placeholder="e.g. VINELAND, NJ" value={delLoc} onChange={(e) => setDelLoc(e.target.value)} />
                            </div>
                            <div className={styles.formRow}>
                                <div className={styles.formGroup}>
                                    <label className={styles.label}>Date</label>
                                    {/* Using native HTML5 Calendar picker */}
                                    <input type="date" className={styles.input} value={delDate} onChange={(e) => setDelDate(e.target.value)} />
                                </div>
                                <div className={styles.formGroup}>
                                    <label className={styles.label}>Time</label>
                                    <input type="text" className={`${styles.input} ${styles.uppercase}`} placeholder="e.g. 1 PM" value={delTime} onChange={(e) => setDelTime(e.target.value)} />
                                </div>
                            </div>
                        </div>

                        {/* COMMODITY & RATE SECTION */}
                        <div className={styles.formSection} style={{ borderBottom: 'none', paddingBottom: 0, marginBottom: 0 }}>
                            <h2 className={styles.sectionTitle}><span className="material-icons-round">inventory_2</span> Load Specs & Rate</h2>
                            <div className={styles.formGroup}>
                                <label className={styles.label}>Commodity</label>
                                <input type="text" className={`${styles.input} ${styles.uppercase}`} placeholder="e.g. PRODUCE" value={commodity} onChange={(e) => setCommodity(e.target.value)} />
                            </div>
                            <div className={styles.formRow}>
                                <div className={styles.formGroup}>
                                    <label className={styles.label}>Temperature</label>
                                    <input type="text" className={`${styles.input} ${styles.uppercase}`} placeholder="e.g. 34F or DRY" value={temp} onChange={(e) => setTemp(e.target.value)} />
                                </div>
                                <div className={styles.formGroup}>
                                    <label className={styles.label}>Rate ($)</label>
                                    <div className={styles.rateInputWrapper}>
                                        <span className={styles.rateCurrency}>$</span>
                                        <input type="text" className={`${styles.input} ${styles.rateInput}`} placeholder="1500" value={rate} onChange={(e) => setRate(e.target.value)} />
                                    </div>
                                </div>
                            </div>
                        </div>
                    </motion.div>

                    {/* RIGHT PANEL: LIVE WHATSAPP PREVIEW */}
                    <motion.div 
                        className={styles.previewPanel}
                        initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} transition={{ duration: 0.3, delay: 0.1 }}
                    >
                        <div className={styles.previewHeader}>
                            <h2 className={styles.sectionTitle} style={{ borderBottom: 'none', margin: 0 }}>
                                <span className="material-icons-round" style={{color: '#25D366'}}>whatsapp</span> 
                                Live Preview
                            </h2>
                        </div>
                        
                        <div className={styles.whatsappChatArea}>
                            <div className={styles.whatsappDateWrapper}>
                                <span className={styles.whatsappDate}>Today</span>
                            </div>
                            
                            <div className={styles.whatsappBubble}>
                                <div className={styles.whatsappText}>
                                    🚚 <strong>NEW LOAD FROM {companyName.toUpperCase() || <span className={styles.placeholder}>[COMPANY]</span>}</strong><br/><br/>
                                    📍 <strong>PICKUP:</strong> {puLoc.toUpperCase() || <span className={styles.placeholder}>[Location]</span>}<br/>
                                    📅 {formatDate(puDate) || <span className={styles.placeholder}>[Date]</span>} @ ⏰ {puTime.toUpperCase() || <span className={styles.placeholder}>[Time]</span>}<br/><br/>
                                    📍 <strong>DELIVERY:</strong> {delLoc.toUpperCase() || <span className={styles.placeholder}>[Location]</span>}<br/>
                                    📅 {formatDate(delDate) || <span className={styles.placeholder}>[Date]</span>} @ ⏰ {delTime.toUpperCase() || <span className={styles.placeholder}>[Time]</span>}<br/><br/>
                                    📦 <strong>COMMODITY:</strong> {commodity.toUpperCase() || <span className={styles.placeholder}>[Commodity]</span>} @ {temp.toUpperCase() || <span className={styles.placeholder}>[Temp]</span>}<br/>
                                    💰 <strong>RATE:</strong> ${rate || <span className={styles.placeholder}>[Rate]</span>}
                                </div>
                                <div className={styles.whatsappTime}>
                                    {new Date().toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'})} 
                                    <span className="material-icons-round" style={{fontSize: '14px', marginLeft: '4px', color: '#53bdeb'}}>done_all</span>
                                </div>
                            </div>
                        </div>

                        <button onClick={handleCopy} className={styles.btnBigWhatsApp}>
                            Copy Message
                        </button>
                    </motion.div>

                </div>
            </div>
        </>
    );
}
