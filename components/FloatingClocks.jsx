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
            initial={{ y: 50, opacity: 0, x: '-50%' }}
            animate={{ y: 0, opacity: 1, x: '-50%' }}
            transition={{ type: "spring", stiffness: 400, damping: 30 }}
        >
            <AnimatePresence>
                {timezones.map((tz, index) => {
                    const timeString = new Intl.DateTimeFormat('en-US', {
                        timeZone: tz, hour: '2-digit', minute: '2-digit', hour12: true
                    }).format(currentTime);

                    const cleanName = tz.split('/')[1]?.replace('_', ' ') || tz;

                    return (
                        <Fragment key={tz}>
                            <div className={styles.clockItem}>
                                <span className={styles.clockName}>{cleanName}</span>
                                <span className={styles.clockTime}>{timeString}</span>
                            </div>
                            {/* Add a divider between clocks, but not after the last one */}
                            {index < timezones.length - 1 && <div className={styles.divider}></div>}
                        </Fragment>
                    );
                })}
            </AnimatePresence>
        </motion.div>
    );
}
