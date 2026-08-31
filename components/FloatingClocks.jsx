import React, { useState, useEffect, Fragment } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import styles from '../styles/extras/FloatingClocks.module.css';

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
        <div className={styles.clockDock}>
            <AnimatePresence>
                {timezones.map((tz) => {
                    const zoneId = typeof tz === 'object' ? tz.id : tz;
                    const displayName = typeof tz === 'object' ? tz.name : (tz.split('/')[1]?.replace('_', ' ') || tz);

                    const timeString = new Intl.DateTimeFormat('en-US', {
                        timeZone: zoneId, hour: '2-digit', minute: '2-digit', hour12: true
                    }).format(currentTime);

                    return (
                        <motion.div 
                            key={zoneId}
                            initial={{ opacity: 0, x: 50, scale: 0.9 }}
                            animate={{ opacity: 1, x: 0, scale: 1 }}
                            exit={{ opacity: 0, x: 50, scale: 0.9 }}
                            transition={{ type: "spring", stiffness: 400, damping: 25 }}
                            className={styles.clockCard}
                        >
                            <div className={styles.clockNameRow}>
                                <span className={styles.pulseDot}></span>
                                <span className={styles.clockName}>{displayName}</span>
                            </div>
                            <span className={styles.clockTime}>{timeString}</span>
                        </motion.div>
                    );
                })}
            </AnimatePresence>
        </div>
    );
}
