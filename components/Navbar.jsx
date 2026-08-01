import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/router';
import { AnimatePresence, motion, LayoutGroup } from 'framer-motion';
import styles from '../styles/Navbar.module.css';

const NAV_ITEMS = [
    { path: '/', label: 'Home', icon: 'home' },
    { path: '/load', label: 'Load', icon: 'upload_file' },
    { path: '/drivers', label: 'Drivers', icon: 'badge' },
    { path: '/drivers2', label: 'Drivers 2', icon: 'groups' },
    { path: '/delivery', label: 'Delivery', icon: 'inventory_2' },
    { path: '/notes', label: 'Notes', icon: 'description' }, 
    { path: '/signature', label: 'Signatures', icon: 'draw' }
];

export default function Navbar({ userName, terminalId, onLogout }) {
    const [isDarkMode, setIsDarkMode] = useState(false);
    const [hoveredPath, setHoveredPath] = useState(null);
    const [isUserMenuOpen, setIsUserMenuOpen] = useState(false);
    const router = useRouter();

    useEffect(() => {
        const checkTheme = () => {
            const savedTheme = localStorage.getItem("app_theme") || "light";
            setIsDarkMode(savedTheme === "dark");
        };
        checkTheme();
        window.addEventListener('preferencesUpdated', checkTheme);
        return () => window.removeEventListener('preferencesUpdated', checkTheme);
    }, []);

    const toggleTheme = () => {
        const newTheme = !isDarkMode ? "dark" : "light";
        setIsDarkMode(!isDarkMode);
        
        if (newTheme === "dark") {
            document.body.classList.add("dark");
            document.documentElement.classList.add("dark");
        } else {
            document.body.classList.remove("dark");
            document.documentElement.classList.remove("dark");
        }
        localStorage.setItem("app_theme", newTheme);
        window.dispatchEvent(new Event('preferencesUpdated'));
    };

    return (
        <div className={styles.navbarWrapper}>
            <motion.nav 
                layout 
                className={styles.dynamicIsland}
                transition={{ type: "spring", stiffness: 400, damping: 30 }}
            >
                <div className={styles.brand}>
                    <span className={`material-icons-round ${styles.brandIcon}`}>local_shipping</span>
                    <span className={styles.brandText}>Dispatch Pro</span>
                </div>
                
                <LayoutGroup>
                    <div className={styles.islandTabs}>
                        {NAV_ITEMS.map((item) => {
                            const isActive = router.pathname === item.path;
                            const isHovered = hoveredPath === item.path;
                            const showText = isActive || isHovered;

                            return (
                                <Link href={item.path} key={item.path} passHref legacyBehavior>
                                    <motion.a
                                        layout
                                        className={`${styles.islandItem} ${isActive ? styles.activeItem : ''}`}
                                        onMouseEnter={() => setHoveredPath(item.path)}
                                        onMouseLeave={() => setHoveredPath(null)}
                                        whileTap={{ scale: 0.92 }}
                                    >
                                        {isActive && (
                                            <motion.div layoutId="active-blob" className={styles.activeBlob} transition={{ type: "spring", stiffness: 400, damping: 30 }} />
                                        )}
                                        <motion.span layout className={`material-icons-round ${styles.islandIcon}`}>{item.icon}</motion.span>
                                        <AnimatePresence initial={false}>
                                            {showText && (
                                                <motion.div
                                                    layout
                                                    className={styles.labelWrapper}
                                                    initial={{ width: 0, opacity: 0 }} animate={{ width: "auto", opacity: 1 }} exit={{ width: 0, opacity: 0 }}
                                                    transition={{ type: "spring", stiffness: 400, damping: 32 }}
                                                >
                                                    <span className={styles.islandLabel}>{item.label}</span>
                                                </motion.div>
                                            )}
                                        </AnimatePresence>
                                    </motion.a>
                                </Link>
                            );
                        })}
                    </div>
                </LayoutGroup>
                
                <div className={styles.divider}></div>

                {/* Right Side Controls */}
                <div className={styles.userSection}>
                    <button className={styles.fancySwitch} onClick={toggleTheme} title="Toggle Theme">
                        <motion.div className={styles.switchTrack} animate={{ backgroundColor: isDarkMode ? 'rgba(255,255,255,0.1)' : 'rgba(0,0,0,0.06)' }} transition={{ duration: 0.3 }}>
                            <motion.div className={styles.switchKnob} animate={{ x: isDarkMode ? 28 : 0, backgroundColor: isDarkMode ? '#1d1d1f' : '#ffffff' }} transition={{ type: "spring", stiffness: 500, damping: 35 }}>
                                <AnimatePresence mode="popLayout" initial={false}>
                                    <motion.span key={isDarkMode ? 'dark' : 'light'} initial={{ scale: 0.5, opacity: 0, rotate: -90 }} animate={{ scale: 1, opacity: 1, rotate: 0 }} exit={{ scale: 0.5, opacity: 0, rotate: 90 }} transition={{ duration: 0.2 }} className={`material-icons-round ${styles.switchIcon}`} style={{ color: isDarkMode ? '#ffffff' : '#007aff' }}>
                                        {isDarkMode ? 'dark_mode' : 'light_mode'}
                                    </motion.span>
                                </AnimatePresence>
                            </motion.div>
                        </motion.div>
                    </button>

                    <div className={styles.userMenuContainer} onMouseEnter={() => setIsUserMenuOpen(true)} onMouseLeave={() => setIsUserMenuOpen(false)}>
                        <button className={styles.userIconBtn}>
                            <span className="material-icons-round" style={{ fontSize: '22px' }}>person</span>
                        </button>
                        
                        <AnimatePresence>
                            {isUserMenuOpen && (
                                <motion.div className={styles.userDropdown} initial={{ opacity: 0, y: 10, scale: 0.95 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: 10, scale: 0.95 }} transition={{ duration: 0.2 }}>
                                    
                                    <div className={styles.dropdownHeader}>
                                        <div style={{ fontSize: '1rem', fontWeight: '700' }}>{userName || "Dispatcher"}</div>
                                        <div style={{ fontSize: '0.8rem', color: 'var(--text-muted, #64748b)', marginTop: '2px' }}>{terminalId || "Main Hub"}</div>
                                    </div>
                                    
                                    {/* PROPER LINK TO PROFILE PAGE */}
                                    <Link href="/profile" passHref legacyBehavior>
                                        <a className={styles.dropdownItem} onClick={() => setIsUserMenuOpen(false)}>
                                            <span className="material-icons-round">manage_accounts</span> Profile Settings
                                        </a>
                                    </Link>
                                    
                                    <button className={`${styles.dropdownItem} ${styles.logoutBtn}`} onClick={onLogout}>
                                        <span className="material-icons-round">logout</span> Logout
                                    </button>
                                </motion.div>
                            )}
                        </AnimatePresence>
                    </div>
                </div>
            </motion.nav>
        </div>
    );
}
