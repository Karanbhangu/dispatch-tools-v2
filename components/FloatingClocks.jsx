import React, { useState, useEffect, Fragment } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import styles from '../styles/FloatingClocks.module.css';

export default function FloatingClocks() {
    const [timezones, setTimezones] = useState([]);
    const [currentTime, setCurrentTime] = useState(new Date());

    useEffect(() => {
        const loadZones = () => {
            const saved = JSON.parse(localStorage.getItem('dispatch_timezones') || '[]');
            setTimezones(saved);
        };
        
        loadZones();
        window.addEventListener('preferencesUpdated', loadZones);
        
        const timer = setInterval(() => setCurrentTime(new Date()), 1000);
        
        return () => {
            clearInterval(timer);
            window.removeEventListener('preferencesUpdated', loadZones);
        };
    }, []);

    if (timezones.length === 0) return null;

    return (
        <motion.div 
            className={styles.clockDock}
            initial={{ y: 50, opacity: 0, x: '-50%', scale: 0.9 }}
            animate={{ y: 0, opacity: 1, x: '-50%', scale: 1 }}
            transition={{ type: "spring", stiffness: 400, damping: 25 }}
        >
            <AnimatePresence>
                {timezones.map((tz, index) => {
                    // Handle both new custom object format and old string format safely
                    const zoneId = typeof tz === 'object' ? tz.id : tz;
                    const displayName = typeof tz === 'object' ? tz.name : (tz.split('/')[1]?.replace('_', ' ') || tz);

                    const timeString = new Intl.DateTimeFormat('en-US', {
                        timeZone: zoneId, hour: '2-digit', minute: '2-digit', hour12: true
                    }).format(currentTime);

                    return (
                        <Fragment key={zoneId}>
                            <div className={styles.clockItem}>
                                <div className={styles.clockNameRow}>
                                    <span className={styles.pulseDot}></span>
                                    <span className={styles.clockName}>{displayName}</span>
                                </div>
                                <span className={styles.clockTime}>{timeString}</span>
                            </div>
                            {index < timezones.length - 1 && <div className={styles.divider}></div>}
                        </Fragment>
                    );
                })}
            </AnimatePresence>
        </motion.div>
    );
}
