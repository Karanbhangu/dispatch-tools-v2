import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/router';
import { AnimatePresence, motion, LayoutGroup } from 'framer-motion';
import styles from '../styles/Navbar.module.css';

const NAV_ITEMS = [
    { path: '/', label: 'Home', icon: 'home' },
    { path: '/load', label: 'Load', icon: 'add_box' },
    { path: '/drivers', label: 'Drivers', icon: 'local_shipping' },
    { path: '/delivery', label: 'Delivery', icon: 'calendar_view_week' },
    { path: '/notes', label: 'Notes', icon: 'edit_note' }, 
    { path: '/signature', label: 'Signatures', icon: 'draw' }
];

// --- CUSTOM ANIMATED MINIMAL LOGO ---
const AnimatedTruckLogo = () => {
    return (
        <motion.div 
            className={styles.logoContainer}
            initial="idle"
            animate="idle"
            whileHover="hover"
        >
            <motion.svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                {/* Truck Body (Cab + Trailer) with idle bounce */}
                <motion.path 
                    d="M3 6h10v10H3z M13 6h4l3 4v6h-7" 
                    variants={{
                        idle: { y: [0, -0.5, 0], transition: { repeat: Infinity, duration: 1.5, ease: "easeInOut" } },
                        hover: { y: 0, x: 1, transition: { duration: 0.2 } }
                    }}
                />
                {/* Wheels */}
                <circle cx="6" cy="16" r="2" />
                <circle cx="17" cy="16" r="2" />
                
                {/* Dynamic Speed Lines (Only visible on hover) */}
                <motion.g 
                    variants={{
                        idle: { opacity: 0 },
                        hover: { opacity: 1 }
                    }}
                >
                    <motion.line x1="-2" y1="10" x2="2" y2="10" 
                        animate={{ x: [0, -6], opacity: [1, 0] }} 
                        transition={{ repeat: Infinity, duration: 0.5, ease: "linear" }} 
                    />
                    <motion.line x1="-4" y1="14" x2="1" y2="14" 
                        animate={{ x: [0, -8], opacity: [1, 0] }} 
                        transition={{ repeat: Infinity, duration: 0.6, delay: 0.2, ease: "linear" }} 
                    />
                </motion.g>
            </motion.svg>
        </motion.div>
    );
};

export default function Navbar({ userName, terminalId, onLogout }) {
    const [isDarkMode, setIsDarkMode] = useState(false);
    const [hoveredPath, setHoveredPath] = useState(null);
    const [isUserMenuOpen, setIsUserMenuOpen] = useState(false);
    const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
    const router = useRouter();

    // Generate Initials for Avatar (e.g., "John Doe" -> "JD")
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

    // Close mobile menu on route change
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
                    <a className={styles.brand}>
                        <AnimatedTruckLogo />
                        <span className={styles.brandText}>Dispatch Pro</span>
                    </a>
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
                    {/* Theme Toggle */}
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

                    {/* Desktop User Profile Dropdown */}
                    <div className={styles.userMenuContainer} onMouseEnter={() => setIsUserMenuOpen(true)} onMouseLeave={() => setIsUserMenuOpen(false)}>
                        <button className={styles.avatarBtn}>
                            {getInitials(userName)}
                        </button>
                        
                        <AnimatePresence>
                            {isUserMenuOpen && (
                                <motion.div className={styles.userDropdown} initial={{ opacity: 0, y: 10, scale: 0.95 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: 10, scale: 0.95 }} transition={{ duration: 0.2 }}>
                                    
                                    {/* High-End Account Card Header */}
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

                    {/* Mobile Hamburger Button */}
                    <button className={styles.hamburgerBtn} onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}>
                        <motion.span animate={{ rotate: isMobileMenuOpen ? 90 : 0 }} className="material-icons-round">
                            {isMobileMenuOpen ? 'close' : 'menu'}
                        </motion.span>
                    </button>
                </div>
            </motion.nav>

            {/* Mobile Full-Width Menu Overlay */}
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
