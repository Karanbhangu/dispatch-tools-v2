import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/router';
import { AnimatePresence, motion, LayoutGroup } from 'framer-motion';
import styles from '../styles/Navbar.module.css';

const NAV_ITEMS = [
    { path: '/', label: 'Home', icon: 'home' },
    { path: '/load', label: 'Load', icon: 'add_box' },
    { path: '/drivers', label: 'Drivers', icon: 'local_shipping' },
    { path: '/delivery', label: 'Delivery', icon: 'route' },
    { path: '/notes', label: 'Notes', icon: 'edit_note' }, 
    { path: '/signature', label: 'Signatures', icon: 'draw' }
];

// --- SINGLE-RUN, LIGHTNING-FAST HOVER PHYSICS ---
const navIconVariants = {
    home: {
        idle: { scale: 1, y: 0 },
        // Single quick press and pop
        hover: { scale: [1, 0.8, 1.15, 1], y: [0, 2, -2, 0], transition: { duration: 0.35, ease: "easeInOut" } }
    },
    add_box: {
        idle: { scale: 1 },
        // Single quick drop/expand
        hover: { scale: [1, 1.25, 0.9, 1], transition: { duration: 0.35, ease: "easeInOut" } }
    },
    local_shipping: {
        idle: { x: 0, rotate: 0 },
        // Single drive forward and brake
        hover: { x: [0, 4, -1, 0], rotate: [0, 5, -5, 0], transition: { duration: 0.4, ease: "easeInOut" } }
    },
    route: {
        idle: { x: 0, y: 0 },
        // Single quick zigzag
        hover: { y: [0, -3, 2, 0], x: [0, 3, -2, 0], transition: { duration: 0.4, ease: "easeInOut" } }
    },
    edit_note: {
        idle: { rotate: 0, x: 0 },
        // Single fast scribble
        hover: { rotate: [0, -15, 15, -10, 0], x: [0, 2, -2, 1, 0], transition: { duration: 0.35, ease: "easeInOut" } }
    },
    draw: {
        idle: { x: 0, y: 0 },
        // Single sharp signature swipe
        hover: { x: [0, 6, -2, 3, 0], y: [0, -4, 2, -1, 0], transition: { duration: 0.35, ease: "easeInOut" } }
    }
};

// --- SINGLE-RUN ANIMATED TRUCK LOGO ---
const AnimatedTruckLogo = () => {
    return (
        <div className={styles.logoContainer}>
            <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" style={{ overflow: 'visible' }}>
                
                {/* Truck Body Group */}
                <motion.g 
                    variants={{
                        idle: { y: 0, x: 0, rotate: 0 },
                        // One single, powerful rev forward
                        hover: { y: [0, -1.5, 1, 0], x: [0, 3, -1, 0], rotate: [0, -3, 2, 0], transition: { duration: 0.4, ease: "easeInOut" } } 
                    }} 
                    style={{ transformOrigin: "bottom left" }}
                >
                    <rect x="1" y="5" width="11" height="11" rx="1.5" />
                    <path d="M12 9h4.5a1 1 0 0 1 .8.4l2.7 3.6a1 1 0 0 1 .2.6V16h-8.2" />
                    <line x1="12" y1="12.5" x2="16.5" y2="12.5" />
                </motion.g>
                
                {/* Wheels */}
                <motion.g 
                    variants={{ 
                        idle: { x: 0 },
                        hover: { x: [0, 3, -1, 0], transition: { duration: 0.4, ease: "easeInOut" } } 
                    }}
                >
                    <circle cx="5" cy="17" r="2.2" />
                    <circle cx="16" cy="17" r="2.2" />
                </motion.g>

                {/* Speed Lines that fire exactly ONCE on hover */}
                <motion.g variants={{ idle: { opacity: 0 }, hover: { opacity: 1 } }}>
                    <motion.line x1="-3" y1="7" x2="2" y2="7" 
                        variants={{ idle: { x: 0, opacity: 0 }, hover: { x: [0, -16], opacity: [0, 1, 0], transition: { duration: 0.35, ease: "easeOut" } } }} 
                    />
                    <motion.line x1="-5" y1="11" x2="-1" y2="11" 
                        variants={{ idle: { x: 0, opacity: 0 }, hover: { x: [0, -20], opacity: [0, 1, 0], transition: { duration: 0.35, delay: 0.05, ease: "easeOut" } } }} 
                    />
                    <motion.line x1="-2" y1="15" x2="2" y2="15" 
                        variants={{ idle: { x: 0, opacity: 0 }, hover: { x: [0, -14], opacity: [0, 1, 0], transition: { duration: 0.35, delay: 0.1, ease: "easeOut" } } }} 
                    />
                </motion.g>

            </svg>
        </div>
    );
};

export default function Navbar({ userName, terminalId, onLogout }) {
    const [isDarkMode, setIsDarkMode] = useState(false);
    const [hoveredPath, setHoveredPath] = useState(null);
    const [isUserMenuOpen, setIsUserMenuOpen] = useState(false);
    const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
    const router = useRouter();

    const getInitials = (name) => {
        if (!name) return "DP";
        const parts = name.split(" ");
        return parts.length > 1 ? (parts[0][0] + parts[1][0]).toUpperCase() : name.substring(0, 2).toUpperCase();
    };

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

    useEffect(() => {
        setIsMobileMenuOpen(false);
    }, [router.pathname]);

    return (
        <div className={styles.navbarWrapper}>
            <motion.nav 
                layout 
                className={styles.dynamicIsland}
                transition={{ type: "spring", stiffness: 400, damping: 30 }}
            >
                {/* Brand & Animated Logo */}
                <Link href="/" passHref legacyBehavior>
                    <motion.a 
                        className={styles.brand}
                        initial="idle"
                        animate="idle"
                        whileHover="hover"
                    >
                        <AnimatedTruckLogo />
                        <span className={styles.brandText}>Dispatch Pro</span>
                    </motion.a>
                </Link>
                
                {/* Desktop Tabs */}
                <LayoutGroup>
                    <div className={styles.islandTabs}>
                        {NAV_ITEMS.map((item) => {
                            const isActive = router.pathname === item.path;
                            const isHovered = hoveredPath === item.path;
                            const showText = isActive || isHovered;

                            return (
                                <Link href={item.path} key={item.path} passHref legacyBehavior>
                                    <motion.a
                                        className={`${styles.islandItem} ${isActive ? styles.activeItem : ''}`}
                                        onMouseEnter={() => setHoveredPath(item.path)}
                                        onMouseLeave={() => setHoveredPath(null)}
                                        whileTap={{ scale: 0.92 }}
                                        initial="idle"
                                        animate="idle"
                                        whileHover="hover"
                                    >
                                        {isActive && (
                                            <motion.div layoutId="active-blob" className={styles.activeBlob} transition={{ type: "spring", stiffness: 400, damping: 30 }} />
                                        )}
                                        
                                        {/* SINGLE-RUN PURPOSEFUL HOVER ICON */}
                                        <motion.span 
                                            className={`material-icons-round ${styles.islandIcon}`}
                                            variants={navIconVariants[item.icon]}
                                        >
                                            {item.icon}
                                        </motion.span>

                                        {/* Pure Width Mask tied directly to state */}
                                        <motion.div
                                            className={styles.labelWrapper}
                                            animate={{ width: showText ? "auto" : 0, opacity: showText ? 1 : 0 }}
                                            transition={{ type: "spring", stiffness: 400, damping: 32 }}
                                        >
                                            <span className={styles.islandLabel}>{item.label}</span>
                                        </motion.div>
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
                        <button className={styles.avatarBtn}>
                            {getInitials(userName)}
                        </button>
                        
                        <AnimatePresence>
                            {isUserMenuOpen && (
                                <motion.div className={styles.userDropdown} initial={{ opacity: 0, y: 10, scale: 0.95 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: 10, scale: 0.95 }} transition={{ duration: 0.2 }}>
                                    
                                    <div className={styles.dropdownHeader}>
                                        <div className={styles.headerAvatar}>{getInitials(userName)}</div>
                                        <div className={styles.headerInfo}>
                                            <div className={styles.headerName}>{userName || "Dispatcher"}</div>
                                            <div className={styles.headerTerminal}>{terminalId || "Main Hub"}</div>
                                        </div>
                                    </div>
                                    
                                    <div className={styles.dropdownLinks}>
                                        <Link href="/profile" passHref legacyBehavior>
                                            <a className={styles.dropdownItem} onClick={() => setIsUserMenuOpen(false)}>
                                                <span className="material-icons-round">settings</span> Profile Settings
                                            </a>
                                        </Link>
                                        <button className={`${styles.dropdownItem} ${styles.logoutBtn}`} onClick={onLogout}>
                                            <span className="material-icons-round">logout</span> Log Out
                                        </button>
                                    </div>
                                </motion.div>
                            )}
                        </AnimatePresence>
                    </div>

                    <button className={styles.hamburgerBtn} onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}>
                        <motion.span animate={{ rotate: isMobileMenuOpen ? 90 : 0 }} className="material-icons-round">
                            {isMobileMenuOpen ? 'close' : 'menu'}
                        </motion.span>
                    </button>
                </div>
            </motion.nav>

            <AnimatePresence>
                {isMobileMenuOpen && (
                    <motion.div 
                        className={styles.mobileMenu}
                        initial={{ opacity: 0, y: -20 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -20 }}
                        transition={{ type: "spring", stiffness: 400, damping: 30 }}
                    >
                        {NAV_ITEMS.map((item) => (
                            <Link href={item.path} key={item.path} passHref legacyBehavior>
                                <a className={`${styles.mobileMenuItem} ${router.pathname === item.path ? styles.mobileMenuActive : ''}`}>
                                    <span className="material-icons-round">{item.icon}</span>
                                    {item.label}
                                </a>
                            </Link>
                        ))}
                        <div className={styles.mobileDivider}></div>
                        <Link href="/profile" passHref legacyBehavior>
                            <a className={styles.mobileMenuItem}>
                                <span className="material-icons-round">settings</span> Profile Settings
                            </a>
                        </Link>
                        <button className={`${styles.mobileMenuItem} ${styles.mobileLogout}`} onClick={onLogout}>
                            <span className="material-icons-round">logout</span> Log Out
                        </button>
                    </motion.div>
                )}
            </AnimatePresence>
        </div>
    );
}
