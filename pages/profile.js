import React, { useState, useEffect } from 'react';
import Head from 'next/head';
import { toast } from 'sonner';
import { motion, AnimatePresence } from 'framer-motion';
import styles from '../styles/Profile.module.css';

const AVAILABLE_ZONES = [
    { id: "America/New_York", label: "US Eastern (EST)" },
    { id: "America/Chicago", label: "US Central (CST)" },
    { id: "America/Denver", label: "US Mountain (MST)" },
    { id: "America/Phoenix", label: "US Arizona (No DST)" },
    { id: "America/Los_Angeles", label: "US Pacific (PST)" },
    { id: "America/Anchorage", label: "US Alaska (AKST)" },
    { id: "Pacific/Honolulu", label: "US Hawaii (HST)" },
    { id: "Asia/Kolkata", label: "India (IST)" }
];

const AVAILABLE_ROUTES = [
    { path: '/', name: 'Home / Dashboard' },
    { path: '/load', name: 'Load Generator' },
    { path: '/drivers', name: 'Drivers List' },
    { path: '/drivers2', name: 'Drivers Data 2' },
    { path: '/delivery', name: 'Delivery Board' },
];

export default function Profile() {
    const [config, setConfig] = useState({
        displayName: '',
        welcomeMessage: '',
        terminalId: '',
        landingPage: '/',
        themeMode: 'light',
        selectedZones: [] // Array of { id, name }
    });

    // Custom Timezone Modal State
    const [zoneModal, setZoneModal] = useState({ isOpen: false, zoneObj: null });
    const [customZoneName, setCustomZoneName] = useState("");

    useEffect(() => {
        // Upgrade old string arrays to object arrays automatically
        let savedZones = JSON.parse(localStorage.getItem('dispatch_timezones') || '[]');
        savedZones = savedZones.map(z => typeof z === 'string' ? { id: z, name: z.split('/')[1] } : z);

        setConfig({
            displayName: localStorage.getItem('dispatcher_name') || '',
            welcomeMessage: localStorage.getItem('dispatch_welcome') || '',
            terminalId: localStorage.getItem('dispatch_terminal') || '',
            landingPage: localStorage.getItem('dispatch_landing') || '/',
            themeMode: localStorage.getItem('app_theme') || 'light',
            selectedZones: savedZones
        });
    }, []);

    const updateConfig = (key, value) => {
        setConfig(prev => ({ ...prev, [key]: value }));
    };

    const handleZoneClick = (zone) => {
        const isAlreadyActive = config.selectedZones.some(z => z.id === zone.id);
        
        if (isAlreadyActive) {
            // Remove it
            updateConfig('selectedZones', config.selectedZones.filter(z => z.id !== zone.id));
        } else {
            // Prompt for custom name
            if (config.selectedZones.length >= 4) return toast.error("Maximum 4 clocks allowed");
            setCustomZoneName(zone.label.split(' ')[0] + " Time"); // default suggestion
            setZoneModal({ isOpen: true, zoneObj: zone });
        }
    };

    const confirmCustomZone = (e) => {
        e.preventDefault();
        const finalName = customZoneName.trim() || zoneModal.zoneObj.label.split(' ')[0];
        updateConfig('selectedZones', [...config.selectedZones, { id: zoneModal.zoneObj.id, name: finalName }]);
        setZoneModal({ isOpen: false, zoneObj: null });
    };

    const handleSave = () => {
        localStorage.setItem('dispatcher_name', config.displayName);
        localStorage.setItem('dispatch_welcome', config.welcomeMessage);
        localStorage.setItem('dispatch_terminal', config.terminalId);
        localStorage.setItem('dispatch_landing', config.landingPage);
        localStorage.setItem('dispatch_timezones', JSON.stringify(config.selectedZones));
        
        localStorage.setItem('app_theme', config.themeMode);
        if (config.themeMode === 'dark') {
            document.body.classList.add('dark');
            document.documentElement.classList.add('dark');
        } else {
            document.body.classList.remove('dark');
            document.documentElement.classList.remove('dark');
        }

        window.dispatchEvent(new Event('preferencesUpdated'));
        toast.success("Preferences saved successfully!");
    };

    const handleReset = async () => {
        if(confirm("This will wipe all local data and preferences. Continue?")) {
            localStorage.clear();
            await fetch('/api/logout');
            window.location.href = '/'; 
        }
    };

    return (
        <div className={styles.pageWrapper}>
            <Head><title>Profile Settings | Dispatch Pro</title><link rel="icon" type="image/svg+xml" href="https://api.iconify.design/material-symbols/account-circle-rounded.svg?color=%23007aff" /></Head>

            {/* CUSTOM TIMEZONE NAME MODAL */}
            <AnimatePresence>
                {zoneModal.isOpen && (
                    <motion.div 
                        className={styles.modalOverlay}
                        initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
                    >
                        <motion.div 
                            className={styles.modalBox}
                            initial={{ scale: 0.9, y: 20 }} animate={{ scale: 1, y: 0 }} exit={{ scale: 0.9, y: 20 }}
                        >
                            <h3>Name this Clock</h3>
                            <p>Give this timezone a custom label for your dock (e.g. "Chicago Hub" or "Boss").</p>
                            <form onSubmit={confirmCustomZone}>
                                <input 
                                    autoFocus type="text" className={styles.input} 
                                    value={customZoneName} onChange={e => setCustomZoneName(e.target.value)} 
                                    maxLength={12} placeholder="Max 12 characters"
                                />
                                <div className={styles.modalActions}>
                                    <button type="button" onClick={() => setZoneModal({isOpen: false, zoneObj: null})} className={styles.cancelBtn}>Cancel</button>
                                    <button type="submit" className={styles.saveBtn} style={{width: 'auto'}}>Add Clock</button>
                                </div>
                            </form>
                        </motion.div>
                    </motion.div>
                )}
            </AnimatePresence>
            
            <motion.div className={styles.container} initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }}>
                <div className={styles.header}>
                    <div className={styles.headerText}>
                        <h1>System Preferences</h1>
                        <p>Customize your dispatch command center</p>
                    </div>
                </div>

                <div className={styles.grid}>
                    {/* SECTION: IDENTITY */}
                    <div className={styles.card}>
                        <div className={styles.cardHeader}>
                            <span className="material-icons-round">badge</span>
                            <h3>Identity & Workspace</h3>
                        </div>
                        <div className={styles.inputGroup}>
                            <label>Display Name</label>
                            <input type="text" className={styles.input} value={config.displayName} onChange={e => updateConfig('displayName', e.target.value)} />
                        </div>
                        <div className={styles.inputGroup}>
                            <label>Custom Welcome Message</label>
                            <input type="text" className={styles.input} placeholder="e.g. Let's move some freight" value={config.welcomeMessage} onChange={e => updateConfig('welcomeMessage', e.target.value)} />
                        </div>
                        <div className={styles.inputGroup}>
                            <label>Terminal ID / Region</label>
                            <input type="text" className={styles.input} value={config.terminalId} onChange={e => updateConfig('terminalId', e.target.value)} />
                        </div>
                    </div>

                    {/* SECTION: APP BEHAVIOR */}
                    <div className={styles.card}>
                        <div className={styles.cardHeader}>
                            <span className="material-icons-round">tune</span>
                            <h3>App Behavior</h3>
                        </div>
                        <div className={styles.inputGroup}>
                            <label>Default Landing Page</label>
                            <select className={styles.input} value={config.landingPage} onChange={e => updateConfig('landingPage', e.target.value)}>
                                {AVAILABLE_ROUTES.map(r => <option key={r.path} value={r.path}>{r.name}</option>)}
                            </select>
                        </div>
                        <div className={styles.inputGroup}>
                            <label>System Theme</label>
                            <select className={styles.input} value={config.themeMode} onChange={e => updateConfig('themeMode', e.target.value)}>
                                <option value="light">Light Mode</option>
                                <option value="dark">Dark Mode</option>
                            </select>
                        </div>
                    </div>

                    {/* SECTION: TIMEZONES */}
                    <div className={`${styles.card} ${styles.fullWidthCard}`}>
                        <div className={styles.cardHeader}>
                            <span className="material-icons-round">public</span>
                            <h3>Global Clocks (Select up to 4)</h3>
                        </div>
                        
                        {/* Display Active Clocks */}
                        {config.selectedZones.length > 0 && (
                            <div className={styles.activeClocksRow}>
                                {config.selectedZones.map(sz => (
                                    <div key={sz.id} className={styles.activeClockChip} onClick={() => handleZoneClick({id: sz.id})}>
                                        <span className={styles.clockChipName}>{sz.name}</span>
                                        <span className="material-icons-round">close</span>
                                    </div>
                                ))}
                            </div>
                        )}

                        <div className={styles.zoneGrid}>
                            {AVAILABLE_ZONES.map(zone => {
                                const isActive = config.selectedZones.some(z => z.id === zone.id);
                                if (isActive) return null; // Hide from available pool if active
                                return (
                                    <div key={zone.id} onClick={() => handleZoneClick(zone)} className={styles.zoneChip}>
                                        <span className="material-icons-round" style={{ fontSize: '18px' }}>add_circle_outline</span>
                                        {zone.label}
                                    </div>
                                )
                            })}
                        </div>
                    </div>

                    {/* SECTION: DATA MANAGEMENT */}
                    <div className={`${styles.card} ${styles.fullWidthCard} ${styles.dangerZone}`}>
                        <div className={styles.cardHeader}>
                            <span className="material-icons-round" style={{color: '#ef4444', background: 'rgba(239, 68, 68, 0.1)'}}>warning</span>
                            <h3 style={{color: '#ef4444'}}>Danger Zone</h3>
                        </div>
                        <div className={styles.actionRow}>
                            <div className={styles.actionDesc}>
                                <strong>Factory Reset</strong>
                                <span>Wipe all data from this device and return to default settings. Cannot be undone.</span>
                            </div>
                            <button className={styles.dangerBtn} onClick={handleReset}>
                                <span className="material-icons-round">delete_forever</span> Wipe Data
                            </button>
                        </div>
                    </div>
                </div>
            </motion.div>

            <motion.div className={styles.stickySaveBar} initial={{ y: 100 }} animate={{ y: 0 }} transition={{ delay: 0.2, type: 'spring' }}>
                <div className={styles.saveContainer}>
                    <span>Unsaved changes will be lost if you leave.</span>
                    <button className={styles.saveBtn} onClick={handleSave}>
                        <span className="material-icons-round">save</span> Save Preferences
                    </button>
                </div>
            </motion.div>
        </div>
    );
}
