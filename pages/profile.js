import React, { useState, useEffect } from 'react';
import Head from 'next/head';
import { toast } from 'sonner';
import { motion } from 'framer-motion';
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
        selectedZones: [],
        quickSignature: ''
    });

    useEffect(() => {
        setConfig({
            displayName: localStorage.getItem('dispatcher_name') || '',
            welcomeMessage: localStorage.getItem('dispatch_welcome') || '',
            terminalId: localStorage.getItem('dispatch_terminal') || '',
            landingPage: localStorage.getItem('dispatch_landing') || '/',
            themeMode: localStorage.getItem('app_theme') || 'light',
            selectedZones: JSON.parse(localStorage.getItem('dispatch_timezones') || '[]'),
            quickSignature: localStorage.getItem('dispatch_signature') || ''
        });
    }, []);

    const updateConfig = (key, value) => {
        setConfig(prev => ({ ...prev, [key]: value }));
    };

    const toggleZone = (zoneId) => {
        const current = config.selectedZones;
        if (current.includes(zoneId)) {
            updateConfig('selectedZones', current.filter(z => z !== zoneId));
        } else {
            if (current.length >= 4) return toast.error("Maximum 4 clocks allowed");
            updateConfig('selectedZones', [...current, zoneId]);
        }
    };

    const handleSave = () => {
        localStorage.setItem('dispatcher_name', config.displayName);
        localStorage.setItem('dispatch_welcome', config.welcomeMessage);
        localStorage.setItem('dispatch_terminal', config.terminalId);
        localStorage.setItem('dispatch_landing', config.landingPage);
        localStorage.setItem('dispatch_timezones', JSON.stringify(config.selectedZones));
        localStorage.setItem('dispatch_signature', config.quickSignature);
        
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

    const handleExport = () => {
        const backup = { ...localStorage };
        const blob = new Blob([JSON.stringify(backup, null, 2)], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `DispatchPro_Backup.json`;
        a.click();
        toast.success("Data exported successfully");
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
            <Head><title>Profile Settings | Dispatch Pro</title></Head>
            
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
                        <div className={styles.inputGroup}>
                            <label>Default Email Signature</label>
                            <textarea className={styles.textarea} value={config.quickSignature} onChange={e => updateConfig('quickSignature', e.target.value)} rows={3} />
                        </div>
                    </div>

                    {/* SECTION: TIMEZONES */}
                    <div className={`${styles.card} ${styles.fullWidthCard}`}>
                        <div className={styles.cardHeader}>
                            <span className="material-icons-round">public</span>
                            <h3>Global Clocks (Select up to 4)</h3>
                        </div>
                        <div className={styles.zoneGrid}>
                            {AVAILABLE_ZONES.map(zone => {
                                const isActive = config.selectedZones.includes(zone.id);
                                return (
                                    <div key={zone.id} onClick={() => toggleZone(zone.id)} className={`${styles.zoneChip} ${isActive ? styles.zoneActive : ''}`}>
                                        <span className="material-icons-round" style={{ fontSize: '18px' }}>
                                            {isActive ? 'check_circle' : 'add_circle_outline'}
                                        </span>
                                        {zone.label}
                                    </div>
                                )
                            })}
                        </div>
                    </div>

                    {/* SECTION: DATA MANAGEMENT */}
                    <div className={`${styles.card} ${styles.fullWidthCard} ${styles.dangerZone}`}>
                        <div className={styles.cardHeader}>
                            <span className="material-icons-round">storage</span>
                            <h3>Data Management</h3>
                        </div>
                        <div className={styles.actionRow}>
                            <div className={styles.actionDesc}>
                                <strong>Export Local Data</strong>
                                <span>Download all notes and configurations.</span>
                            </div>
                            <button className={styles.exportBtn} onClick={handleExport}>
                                <span className="material-icons-round">download</span> Export Data
                            </button>
                        </div>
                        <div className={styles.divider}></div>
                        <div className={styles.actionRow}>
                            <div className={styles.actionDesc}>
                                <strong style={{ color: '#ef4444' }}>Factory Reset</strong>
                                <span>Wipe all data from this device and return to default settings.</span>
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
