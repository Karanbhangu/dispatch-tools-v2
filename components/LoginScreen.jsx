import React from 'react';
import { motion } from 'framer-motion';
import styles from '../styles/extras/LoginScreen.module.css';

// Pure background drifting icons (no chunky text capsules)
const DRIFTING_ICONS = [
    { icon: 'local_shipping', top: '15%', left: '12%', duration: '14s', delay: '0s' },
    { icon: 'description', top: '75%', left: '18%', duration: '18s', delay: '2s' },
    { icon: 'mail', top: '35%', left: '75%', duration: '16s', delay: '1s' },
    { icon: 'inventory_2', top: '65%', left: '80%', duration: '20s', delay: '3s' },
    { icon: 'alt_route', top: '20%', left: '45%', duration: '15s', delay: '4s' },
    { icon: 'badge', top: '85%', left: '50%', duration: '17s', delay: '2.5s' },
];

export default function LoginScreen({ passwordInput, setPasswordInput, tryUnlock }) {
    return (
        <motion.div 
            className={styles.loginWrapper}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.4 }}
        >
            {/* LEFT PANEL: Clean Branding & Drifting Icons */}
            <div className={styles.brandPanel}>
                <div className={styles.brandBackgroundPattern}></div>
                
                {/* Floating Background Light Icons */}
                <div className={styles.animationLayer}>
                    {DRIFTING_ICONS.map((item, i) => (
                        <div 
                            key={i} 
                            className={styles.driftingIconWrapper}
                            style={{ 
                                top: item.top, 
                                left: item.left, 
                                animationDuration: item.duration,
                                animationDelay: item.delay
                            }}
                        >
                            <span className={`material-icons-round ${styles.driftingIcon}`}>{item.icon}</span>
                        </div>
                    ))}
                </div>
                
                <div className={styles.brandHeader}>
                    <span className="material-icons-round" style={{ fontSize: '28px', color: '#007aff' }}>
                        local_shipping
                    </span>
                    <span className={styles.brandName}>Dispatch Pro</span>
                </div>

                <div className={styles.brandContent}>
                    <h1 className={styles.headline}>Dispatch Pro - All your dispatch needs in one place.</h1>
                    <ul className={styles.featureList}>
                        <li><span className="material-icons-round">bolt</span> Generate Dispatches</li>
                        <li><span className="material-icons-round">description</span> Track Notes</li>
                        <li><span className="material-icons-round">mail</span> Make Mails</li>
                    </ul>
                </div>

                <div className={styles.brandFooter}>
                    <span>Internal Fleet Operations</span>
                </div>
            </div>

            {/* RIGHT PANEL: Balanced, Comfortable Form */}
            <div className={styles.formPanel}>
                <div className={styles.formContainer}>
                    <div className={styles.mobileBrandHeader}>
                        <span className="material-icons-round" style={{ fontSize: '28px', color: '#007aff' }}>local_shipping</span>
                        <span className={styles.brandName}>Dispatch Pro</span>
                    </div>

                    <h2>Sign In</h2>
                    <p className={styles.formSubtitle}>Enter your 4-digit PIN to access the system.</p>

                    <div className={styles.inputGroup}>
                        <label className={styles.inputLabel}>Terminal ID</label>
                        <div className={styles.inputWrapper}>
                            <span className={`material-icons-round ${styles.inputIcon}`}>corporate_fare</span>
                            <input 
                                type="text" 
                                value="East Dispatch" 
                                readOnly 
                                disabled
                                className={styles.dummyInput}
                            />
                        </div>
                    </div>

                    <div className={styles.inputGroup}>
                        <label className={styles.inputLabel}>PIN Code</label>
                        <div className={styles.inputWrapper}>
                            <span className={`material-icons-round ${styles.inputIcon}`}>lock</span>
                            <input 
                                type="password" 
                                placeholder="••••"
                                maxLength={4}
                                autoFocus
                                value={passwordInput}
                                onChange={(e) => setPasswordInput(e.target.value)}
                                onKeyPress={(e) => e.key === 'Enter' && tryUnlock()}
                                className={styles.activeInput}
                            />
                        </div>
                    </div>

                    <button className={styles.submitBtn} onClick={tryUnlock}>
                        UNLOCK <span className="material-icons-round" style={{ fontSize: '18px' }}>arrow_forward</span>
                    </button>
                </div>
            </div>
        </motion.div>
    );
}
