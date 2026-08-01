import React, { useState, useEffect } from 'react';
import Head from 'next/head';
import { toast } from 'sonner';
import { motion } from 'framer-motion';
import styles from '../styles/Profile.module.css';

const AVAILABLE_ZONES = [
    { id: "America/New_York", label: "US Eastern (EST/EDT)" },
    { id: "America/Chicago", label: "US Central (CST/CDT)" },
    { id: "America/Denver", label: "US Mountain (MST/MDT)" },
    { id: "America/Phoenix", label: "US Arizona (No DST)" },
    { id: "America/Los_Angeles", label: "US Pacific (PST/PDT)" },
    { id: "America/Anchorage", label: "US Alaska (AKST/AKDT)" },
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
    // Consolidated State Object for cleaner management
    const [config, setConfig] = useState({
        displayName: '',
        welcomeMessage: '',
        terminalId: '',
        landingPage: '/',
        themeMode: 'light',
        selectedZones: [],
        dateFormat: 'MM/DD/YYYY',
        distanceUnit: 'mi',
        weightUnit: 'lbs',
        autoRefresh: '60',
        tableDensity: 'comfortable',
        quickSignature: 'Drive safe,\nDispatch Team'
    });

    useEffect(() => {
        // Load all saved settings on mount
        setConfig({
            displayName: localStorage.getItem('dispatcher_name') || '',
            welcomeMessage: localStorage.getItem('dispatch_welcome') || 'Welcome back',
            terminalId: localStorage.getItem('dispatch_terminal') || 'Main Hub',
            landingPage: localStorage.getItem('dispatch_landing') || '/',
            themeMode: localStorage.getItem('app_theme') || 'light',
            selectedZones: JSON.parse(localStorage.getItem('dispatch_timezones') || '[]'),
            dateFormat: localStorage.getItem('dispatch_date_fmt') || 'MM/DD/YYYY',
            distanceUnit: localStorage.getItem('dispatch_dist') || 'mi',
            weightUnit: localStorage.getItem('dispatch_weight') || 'lbs',
            autoRefresh: localStorage.getItem('dispatch_refresh') || '60',
            tableDensity: localStorage.getItem('dispatch_density') || 'comfortable',
            quickSignature: localStorage.getItem('dispatch_signature') || 'Drive safe,\nDispatch Team'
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
        localStorage.setItem('dispatcher_name', config.displayName || 'Dispatcher');
        localStorage.setItem('dispatch_welcome', config.welcomeMessage || 'Welcome back');
        localStorage.setItem('dispatch_terminal', config.terminalId || 'Main Hub');
        localStorage.setItem('dispatch_landing', config.landingPage);
        localStorage.setItem('dispatch_timezones', JSON.stringify(config.selectedZones));
        localStorage.setItem('dispatch_date_fmt', config.dateFormat);
        localStorage.setItem('dispatch_dist', config.distanceUnit);
        localStorage.setItem('dispatch_weight', config.weightUnit);
        localStorage.setItem('dispatch_refresh', config.autoRefresh);
        localStorage.setItem('dispatch_density', config.tableDensity);
        localStorage.setItem('dispatch_signature', config.quickSignature);
        
        // Apply Theme Instantly
        localStorage.setItem('app_theme', config.themeMode);
        if (config.themeMode === 'dark') {
            document.body.classList.add('dark');
            document.documentElement.classList.add('dark');
        } else {
            document.body.classList.remove('dark');
            document.documentElement.classList.remove('dark');
        }

        // Fire custom event to update globally
        window.dispatchEvent(new Event('preferencesUpdated'));
        toast.success("Profile preferences saved!");
    };

    const handleExport = () => {
        const backup = { ...localStorage };
        const blob = new Blob([JSON.stringify(backup, null, 2)], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `DispatchPro_Backup_${new Date().toISOString().split('T')[0]}.json`;
        a.click();
        toast.success("Data exported successfully");
    };

    const handleReset = async () => {
        if(confirm("CRITICAL WARNING: This will wipe all local data and preferences. Continue?")) {
            localStorage.clear();
            await fetch('/api/logout');
            window.location.href = '/'; 
        }
    };

    return (
        <div className={styles.pageWrapper}>
            <Head><title>Profile Settings | Dispatch Pro</title></Head>
            
            <motion.div 
                className={styles.container}
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
            >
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
                            <input type="text" className={styles.input} value={config.welcomeMessage} onChange={e => updateConfig('welcomeMessage', e.target.value)} />
                        </div>
                        <div className={styles.inputGroup}>
                            <label>Terminal ID / Region</label>
                            <input type="text" className={styles.input} value={config.terminalId} onChange={e => updateConfig('terminalId', e.target.value)} />
                        </div>
                        <div className={styles.inputGroup}>
                            <label>Default Email Signature</label>
                            <textarea className={styles.textarea} value={config.quickSignature} onChange={e => updateConfig('quickSignature', e.target.value)} rows={3} />
                        </div>
                    </div>

                    {/* SECTION: LOCALIZATION */}
                    <div className={styles.card}>
                        <div className={styles.cardHeader}>
                            <span className="material-icons-round">language</span>
                            <h3>Localization & Units</h3>
                        </div>
                        <div className={styles.rowInputs}>
                            <div className={styles.inputGroup}>
                                <label>Distance</label>
                                <select className={styles.input} value={config.distanceUnit} onChange={e => updateConfig('distanceUnit', e.target.value)}>
                                    <option value="mi">Miles (mi)</option>
                                    <option value="km">Kilometers (km)</option>
                                </select>
                            </div>
                            <div className={styles.inputGroup}>
                                <label>Weight</label>
                                <select className={styles.input} value={config.weightUnit} onChange={e => updateConfig('weightUnit', e.target.value)}>
                                    <option value="lbs">Pounds (lbs)</option>
                                    <option value="kgs">Kilograms (kg)</option>
                                </select>
                            </div>
                        </div>
                        <div className={styles.inputGroup}>
                            <label>Date Format</label>
                            <select className={styles.input} value={config.dateFormat} onChange={e => updateConfig('dateFormat', e.target.value)}>
                                <option value="MM/DD/YYYY">MM/DD/YYYY (US)</option>
                                <option value="DD/MM/YYYY">DD/MM/YYYY (Global)</option>
                                <option value="YYYY-MM-DD">YYYY-MM-DD (ISO)</option>
                            </select>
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
                        <div className={styles.rowInputs}>
                            <div className={styles.inputGroup}>
                                <label>Data Refresh Rate</label>
                                <select className={styles.input} value={config.autoRefresh} onChange={e => updateConfig('autoRefresh', e.target.value)}>
                                    <option value="30">30 Seconds</option>
                                    <option value="60">1 Minute</option>
                                    <option value="300">5 Minutes</option>
                                    <option value="manual">Manual Only</option>
                                </select>
                            </div>
                            <div className={styles.inputGroup}>
                                <label>Table Density</label>
                                <select className={styles.input} value={config.tableDensity} onChange={e => updateConfig('tableDensity', e.target.value)}>
                                    <option value="comfortable">Comfortable</option>
                                    <option value="compact">Compact</option>
                                </select>
                            </div>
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
                                    <div 
                                        key={zone.id} 
                                        onClick={() => toggleZone(zone.id)}
                                        className={`${styles.zoneChip} ${isActive ? styles.zoneActive : ''}`}
                                    >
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
                                <span>Download all notes, configurations, and cached data as a JSON file.</span>
                            </div>
                            <button className={styles.exportBtn} onClick={handleExport}>
                                <span className="material-icons-round">download</span> Export Data
                            </button>
                        </div>
                        <div className={styles.divider}></div>
                        <div className={styles.actionRow}>
                            <div className={styles.actionDesc}>
                                <strong style={{ color: '#ef4444' }}>Factory Reset</strong>
                                <span>Wipe all data from this device and return to default settings. Cannot be undone.</span>
                            </div>
                            <button className={styles.dangerBtn} onClick={handleReset}>
                                <span className="material-icons-round">delete_forever</span> Wipe Data
                            </button>
                        </div>
                    </div>
                </div>
            </motion.div>

            {/* STICKY SAVE BAR */}
            <motion.div 
                className={styles.stickySaveBar}
                initial={{ y: 100 }} animate={{ y: 0 }} transition={{ delay: 0.2, type: 'spring' }}
            >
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
