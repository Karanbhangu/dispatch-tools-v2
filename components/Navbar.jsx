import React, { useEffect, useState, useRef } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/router';
import { AnimatePresence, motion } from 'framer-motion';
import NProgress from 'nprogress';
import styles from '../styles/Navbar.module.css';

// The navigation map with dedicated icons
const NAV_ITEMS = [
    { path: '/', label: 'Home', icon: 'home' },
    { path: '/load', label: 'Load', icon: 'upload_file' },
    { path: '/drivers', label: 'Drivers', icon: 'badge' },
    { path: '/drivers2', label: 'Drivers 2', icon: 'groups' },
    { path: '/delivery', label: 'Delivery', icon: 'inventory_2' },
    { path: '/notes', label: 'Notes', icon: 'edit_document' },
    { path: '/signature', label: 'Signatures', icon: 'draw' }
];

export default function Navbar() {
    const [isDarkMode, setIsDarkMode] = useState(false);
    const [isAuthenticated, setIsAuthenticated] = useState(false);
    const [hoveredPath, setHoveredPath] = useState(null);
    const router = useRouter();

    useEffect(() => {
        // Theme initialization
        const savedTheme = localStorage.getItem("app_theme") || "light";
        if (savedTheme === "dark") {
            setIsDarkMode(true);
            document.body.classList.add("dark");
            document.documentElement.classList.add("dark");
        }

        // Background Auth Listener
        const checkAuth = () => {
            const authStatus = sessionStorage.getItem("isAppAuthenticated") === "true";
            setIsAuthenticated(authStatus);
        };
        
        checkAuth();
        const authInterval = setInterval(checkAuth, 150);
        
        return () => clearInterval(authInterval);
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
    };

    if (!isAuthenticated) return null;

    return (
        <div className={styles.navbarWrapper}>
            <motion.nav 
                layout 
                className={styles.navbar}
                transition={{ type: "spring", bounce: 0.15, duration: 0.5 }}
            >
                <div className={styles.brand}>
                    <span className={`material-icons-round ${styles.brandIcon}`}>
                        local_shipping
                    </span>
                    <span className={styles.brandText}>Dispatch Pro</span>
                </div>
                
                <div className={styles.rightContainer}>
                    {/* DYNAMIC DOCK */}
                    <motion.div layout className={styles.navLinksContainer}>
                        {NAV_ITEMS.map((item) => {
                            const isActive = router.pathname === item.path;
                            const isHovered = hoveredPath === item.path;

                            return (
                                <Link href={item.path} key={item.path} passHref legacyBehavior>
                                    <motion.a
                                        layout
                                        className={`${styles.navItem} ${isActive ? styles.active : ''}`}
                                        onMouseEnter={() => setHoveredPath(item.path)}
                                        onMouseLeave={() => setHoveredPath(null)}
                                        whileHover={{ scale: 1.05 }}
                                        whileTap={{ scale: 0.95 }}
                                        transition={{ type: "spring", bounce: 0.2, duration: 0.4 }}
                                    >
                                        {/* Background Liquid Indicator */}
                                        {isActive && (
                                            <motion.div
                                                layoutId="activeNavBackground"
                                                className={styles.activeBackground}
                                                transition={{ type: "spring", bounce: 0.2, duration: 0.6 }}
                                            />
                                        )}

                                        <motion.span layout className={`material-icons-round ${styles.navIcon}`}>
                                            {item.icon}
                                        </motion.span>

                                        {/* Expanding Text Label */}
                                        <AnimatePresence mode="popLayout">
                                            {(isActive || isHovered) && (
                                                <motion.span
                                                    layout
                                                    initial={{ opacity: 0, width: 0, paddingLeft: 0, filter: "blur(4px)" }}
                                                    animate={{ opacity: 1, width: "auto", paddingLeft: 6, filter: "blur(0px)" }}
                                                    exit={{ opacity: 0, width: 0, paddingLeft: 0, filter: "blur(4px)" }}
                                                    transition={{ type: "spring", bounce: 0.15, duration: 0.4 }}
                                                    className={styles.navLabel}
                                                >
                                                    {item.label}
                                                </motion.span>
                                            )}
                                        </AnimatePresence>
                                    </motion.a>
                                </Link>
                            );
                        })}
                    </motion.div>
                    
                    <div className={styles.divider}></div>

                    <button 
                        className={styles.themeToggle} 
                        onClick={toggleTheme} 
                        title="Toggle Theme"
                    >
                        <AnimatePresence mode="wait" initial={false}>
                            <motion.span 
                                key={isDarkMode ? 'dark' : 'light'}
                                initial={{ y: -20, opacity: 0, rotate: -90 }}
                                animate={{ y: 0, opacity: 1, rotate: 0 }}
                                exit={{ y: 20, opacity: 0, rotate: 90 }}
                                transition={{ duration: 0.2 }}
                                className="material-icons-round"
                            >
                                {isDarkMode ? 'light_mode' : 'dark_mode'}
                            </motion.span>
                        </AnimatePresence>
                    </button>
                </div>
            </motion.nav>
        </div>
    );
}
