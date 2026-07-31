import React from 'react';
import { motion } from 'framer-motion';
import styles from '../styles/LoginScreen.module.css';

export default function LoginScreen({ passwordInput, setPasswordInput, tryUnlock }) {
    return (
        <motion.div 
            className={styles.loginWrapper}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.4 }}
        >
            {/* LEFT PANEL: Branding & Marketing */}
            <div className={styles.brandPanel}>
                <div className={styles.brandBackgroundPattern}></div>
                
                <div className={styles.brandHeader}>
                    <span className="material-icons-round" style={{ fontSize: '28px', color: '#007aff' }}>
                        local_shipping
                    </span>
                    <span className={styles.brandName}>Dispatch Pro</span>
                </div>

                <div className={styles.brandContent}>
                    <h4 className={styles.eyebrow}>AI FREIGHT OPERATIONS</h4>
                    <h1 className={styles.headline}>Every load, every truck, <br/>one clear board.</h1>
                    <p className={styles.subhead}>
                        Dispatch, accounting, and safety teams run the whole fleet from a single workspace — with intelligent matching and live ETAs surfaced automatically.
                    </p>
                </div>

                <div className={styles.statsRow}>
                    <div className={styles.statBlock}>
                        <h3>2,400+</h3>
                        <p>loads moved weekly</p>
                    </div>
                    <div className={styles.statBlock}>
                        <h3>98.2%</h3>
                        <p>on-time ETA accuracy</p>
                    </div>
                    <div className={styles.statBlock}>
                        <h3>11hrs</h3>
                        <p>saved per dispatcher / wk</p>
                    </div>
                </div>
            </div>

            {/* RIGHT PANEL: The Form */}
            <div className={styles.formPanel}>
                <div className={styles.formContainer}>
                    <h2>Sign in to your account</h2>
                    <p className={styles.formSubtitle}>Welcome back. Pick up right where your fleet left off.</p>

                    <div className={styles.inputGroup}>
                        <div className={styles.inputWrapper}>
                            <span className={`material-icons-round ${styles.inputIcon}`}>person</span>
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
                        <div className={styles.inputWrapper}>
                            <span className={`material-icons-round ${styles.inputIcon}`}>lock</span>
                            <input 
                                type="password" 
                                placeholder="Enter your 4-digit PIN"
                                maxLength={4}
                                autoFocus
                                value={passwordInput}
                                onChange={(e) => setPasswordInput(e.target.value)}
                                onKeyPress={(e) => e.key === 'Enter' && tryUnlock()}
                                className={styles.activeInput}
                            />
                        </div>
                    </div>

                    <div className={styles.forgotPassword}>
                        <span>Forgot password?</span>
                    </div>

                    <button className={styles.submitBtn} onClick={tryUnlock}>
                        SIGN IN <span className="material-icons-round" style={{ fontSize: '18px' }}>arrow_forward</span>
                    </button>

                    <div className={styles.footerLinks}>
                        <span>Privacy</span>
                        <span className={styles.dot}>•</span>
                        <span>Terms of Service</span>
                        <span className={styles.dot}>•</span>
                        <span>© 2026 Dispatch Pro. All rights reserved.</span>
                    </div>
                </div>
            </div>
        </motion.div>
    );
}
