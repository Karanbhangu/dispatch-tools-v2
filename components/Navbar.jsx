import React, { useEffect, useState, useContext } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/router';
import { AnimatePresence, motion, LayoutGroup } from 'framer-motion';
import { ChatContext } from './ChatContext'; 
import styles from '../styles/Navbar.module.css';

// Added unique vibrant colors to every single Nav Item
const NAV_ITEMS = [
    { path: '/', label: 'Home', icon: 'home', color: '#007aff' }, // Blue
    { path: '/load', label: 'Load', icon: 'add_box', color: '#10b981' }, // Green
    { path: '/drivers', label: 'Drivers', icon: 'local_shipping', color: '#f59e0b' }, // Orange
    { path: '/delivery', label: 'Delivery', icon: 'route', color: '#8b5cf6' }, // Purple
    { 
        path: '/notes', 
        label: 'Notes & Sign', 
        icon: 'edit_document',
        color: '#ec4899', // Pink
        subItems: [
            { path: '/notes', label: 'Secure Notes', icon: 'edit_note', color: '#ec4899' },
            { path: '/signature', label: 'Signatures', icon: 'draw', color: '#f59e0b' }
        ]
    },
    { path: '/chat', label: 'Chat', icon: 'forum', color: '#06b6d4' }, // Cyan
    { 
        path: '/pdf', 
        label: 'PDF Suite', 
        icon: 'picture_as_pdf',
        color: '#ef4444', // Red
        subItems: [
            { path: '/pdf/annotate', label: 'Edit & Annotate', icon: 'text_fields', color: '#8b5cf6' },
            { path: '/pdf/merge', label: 'Merge Documents', icon: 'call_merge', color: '#10b981' },
            { path: '/pdf/split', label: 'Split Pages', icon: 'call_split', color: '#f59e0b' },
            { path: '/pdf/jpg-to-pdf', label: 'JPG to PDF', icon: 'photo_library', color: '#ec4899' },
            { path: '/pdf/pdf-to-jpg', label: 'PDF to JPG', icon: 'image', color: '#06b6d4' }
        ]
    }
];

const AnimatedTruckLogo = () => {
    return (
        <div className={styles.logoContainer}>
            <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" style={{ overflow: 'visible' }}>
                <motion.g variants={{ idle: { y: [0, -1, 0], rotate: 0, transition: { repeat: Infinity, duration: 1.5, ease: "easeInOut" } }, hover: { y: [-0.5, 0.5, -0.5, 0.5], x: [1.5, 2, 1.5, 2], rotate: [-1.5, -2.5, -1.5, -2.5], transition: { repeat: Infinity, duration: 0.15 } } }} style={{ transformOrigin: "bottom left" }}>
                    <rect x="1" y="5" width="11" height="11" rx="1.5" />
                    <path d="M12 9h4.5a1 1 0 0 1 .8.4l2.7 3.6a1 1 0 0 1 .2.6V16h-8.2" />
                    <line x1="12" y1="12.5" x2="16.5" y2="12.5" />
                </motion.g>
                <motion.g variants={{ idle: { x: 0 }, hover: { x: 1.5, transition: { duration: 0.1 } } }}>
                    <circle cx="5" cy="17" r="2.2" />
                    <circle cx="16" cy="17" r="2.2" />
                </motion.g>
                <motion.g variants={{ idle: { opacity: 0 }, hover: { opacity: 1 } }}>
                    <motion.line x1="-3" y1="7" x2="2" y2="7" animate={{ x: [0, -16], opacity: [1, 0] }} transition={{ repeat: Infinity, duration: 0.2, ease: "linear" }} />
                    <motion.line x1="-5" y1="11" x2="-1" y2="11" animate={{ x: [0, -20], opacity: [1, 0] }} transition={{ repeat: Infinity, duration: 0.15, delay: 0.1, ease: "linear" }} />
                    <motion.line x1="-2" y1="15" x2="2" y2="15" animate={{ x: [0, -14], opacity: [1, 0] }} transition={{ repeat: Infinity, duration: 0.25, delay: 0.05, ease: "linear" }} />
                </motion.g>
            </svg>
        </div>
    );
};

export default function Navbar({ userName, terminalId, onLogout }) {
    const [isDarkMode, setIsDarkMode] = useState(false);
    const [hoveredPath, setHoveredPath] = useState(null);
    const [activeDropdown, setActiveDropdown] = useState(null);
    const [isUserMenuOpen, setIsUserMenuOpen] = useState(false);
    const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
    const [expandedMobileMenu, setExpandedMobileMenu] = useState({});
    
    const router = useRouter();
    const chatCtx = useContext(ChatContext);
    const unreadCount = chatCtx?.unreadCount || 0;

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

    const toggleMobileExpand = (path, e) => {
        e.preventDefault();
        e.stopPropagation();
        setExpandedMobileMenu(prev => ({ ...prev, [path]: !prev[path] }));
    };

    return (
        <div className={styles.navbarWrapper}>
            <motion.nav layout className={styles.dynamicIsland} transition={{ type: "spring", stiffness: 400, damping: 30 }}>
                <Link href="/" passHref legacyBehavior>
                    <motion.a className={styles.brand} initial="idle" animate="idle" whileHover="hover">
                        <AnimatedTruckLogo />
                        <span className={styles.brandText}>Dispatch Pro</span>
                    </motion.a>
                </Link>
                
                <LayoutGroup>
                    <div className={styles.islandTabs}>
                        {NAV_ITEMS.map((item) => {
                            const isActive = (router.pathname.startsWith(item.path) && (item.path !== '/' || router.pathname === '/')) ||
                                             (item.subItems && item.subItems.some(sub => router.pathname.startsWith(sub.path)));
                            
                            const isHovered = hoveredPath === item.path;
                            const showText = isActive || isHovered;
                            const hasDropdown = !!item.subItems;

                            return (
                                /* THE FIX: Added 'layout' prop here so the container animates fluidly without leaving gaps */
                                <motion.div 
                                    layout
                                    key={item.path} 
                                    className={styles.navItemContainer}
                                    onMouseEnter={() => {
                                        setHoveredPath(item.path);
                                        if (hasDropdown) setActiveDropdown(item.path);
                                    }}
                                    onMouseLeave={() => {
                                        setHoveredPath(null);
                                        if (hasDropdown) setActiveDropdown(null);
                                    }}
                                >
                                    <Link href={item.path} passHref legacyBehavior>
                                        <motion.a
                                            className={`${styles.islandItem} ${isActive ? styles.activeItem : ''}`}
                                            whileTap={{ scale: 0.92 }}
                                        >
                                            {/* Dynamic Colored Background Pill */}
                                            {isActive && (
                                                <motion.div 
                                                    layoutId="active-blob" 
                                                    className={styles.activeBlob} 
                                                    style={{ backgroundColor: item.color, boxShadow: `0 4px 12px ${item.color}4D` }}
                                                    transition={{ type: "spring", stiffness: 400, damping: 30 }} 
                                                />
                                            )}
                                            
                                            {/* Dynamic Colored Icon */}
                                            <motion.span 
                                                layout 
                                                className={`material-icons-round ${styles.islandIcon}`} 
                                                style={{ 
                                                    position: 'relative', 
                                                    color: isActive ? '#ffffff' : (isHovered ? item.color : undefined)
                                                }}
                                            >
                                                {item.icon}
                                                {item.path === '/chat' && unreadCount > 0 && (
                                                    <span style={{ position: 'absolute', top: '-6px', right: '-8px', width: '16px', height: '16px', backgroundColor: '#ef4444', borderRadius: '50%', border: '2px solid var(--card-bg)', color: 'white', fontSize: '9px', fontWeight: 'bold', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                                                        {unreadCount > 9 ? '9+' : unreadCount}
                                                    </span>
                                                )}
                                            </motion.span>

                                            <motion.div className={styles.labelWrapper} animate={{ width: showText ? "auto" : 0, opacity: showText ? 1 : 0 }} transition={{ type: "spring", stiffness: 400, damping: 32 }}>
                                                <span className={styles.islandLabel}>
                                                    {item.label}
                                                    {hasDropdown && <span className="material-icons-round" style={{ fontSize: '14px', marginLeft: '4px', verticalAlign: 'middle' }}>expand_more</span>}
                                                </span>
                                            </motion.div>
                                        </motion.a>
                                    </Link>

                                    {/* DROPDOWN MENU */}
                                    {hasDropdown && (
                                        <AnimatePresence>
                                            {activeDropdown === item.path && (
                                                <motion.div 
                                                    className={styles.navDropdown}
                                                    initial={{ opacity: 0, y: 15, scale: 0.95 }}
                                                    animate={{ opacity: 1, y: 0, scale: 1 }}
                                                    exit={{ opacity: 0, y: 10, scale: 0.95 }}
                                                    transition={{ duration: 0.2, ease: "easeOut" }}
                                                >
                                                    {item.subItems.map((sub, idx) => (
                                                        <Link href={sub.path} key={idx} passHref legacyBehavior>
                                                            <a className={styles.navDropdownItem} onClick={() => setActiveDropdown(null)}>
                                                                <div className={styles.navDropdownIconWrapper} style={{ backgroundColor: `${sub.color}15`, color: sub.color }}>
                                                                    <span className="material-icons-round" style={{ fontSize: '18px' }}>{sub.icon}</span>
                                                                </div>
                                                                <span className={styles.navDropdownLabel}>{sub.label}</span>
                                                            </a>
                                                        </Link>
                                                    ))}
                                                </motion.div>
                                            )}
                                        </AnimatePresence>
                                    )}
                                </motion.div>
                            );
                        })}
                    </div>
                </LayoutGroup>
                
                <div className={styles.divider}></div>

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
                        <button className={styles.avatarBtn}>{getInitials(userName)}</button>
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
                                        <Link href="/profile" passHref legacyBehavior><a className={styles.dropdownItem} onClick={() => setIsUserMenuOpen(false)}><span className="material-icons-round">settings</span> Profile Settings</a></Link>
                                        <button className={`${styles.dropdownItem} ${styles.logoutBtn}`} onClick={onLogout}><span className="material-icons-round">logout</span> Log Out</button>
                                    </div>
                                </motion.div>
                            )}
                        </AnimatePresence>
                    </div>

                    <button className={styles.hamburgerBtn} onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}>
                        <motion.span animate={{ rotate: isMobileMenuOpen ? 90 : 0 }} className="material-icons-round">{isMobileMenuOpen ? 'close' : 'menu'}</motion.span>
                    </button>
                </div>
            </motion.nav>

            {/* MOBILE MENU WITH DYNAMIC COLORS */}
            <AnimatePresence>
                {isMobileMenuOpen && (
                    <motion.div className={styles.mobileMenu} initial={{ opacity: 0, y: -20 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -20 }} transition={{ type: "spring", stiffness: 400, damping: 30 }}>
                        {NAV_ITEMS.map((item) => {
                            const isActive = (router.pathname.startsWith(item.path) && (item.path !== '/' || router.pathname === '/')) ||
                                             (item.subItems && item.subItems.some(sub => router.pathname.startsWith(sub.path)));

                            return (
                                <div key={item.path} className={styles.mobileMenuBlock}>
                                    <Link href={item.path} passHref legacyBehavior>
                                        <a 
                                            className={`${styles.mobileMenuItem} ${isActive ? styles.mobileMenuActive : ''}`}
                                            style={ isActive ? { backgroundColor: `${item.color}1A`, color: item.color } : {} }
                                        >
                                            <span className="material-icons-round" style={{ color: item.color }}>{item.icon}</span>
                                            {item.label}
                                            {item.subItems && (
                                                <button className={styles.mobileExpandBtn} onClick={(e) => toggleMobileExpand(item.path, e)}>
                                                    <span className="material-icons-round">{expandedMobileMenu[item.path] ? 'expand_less' : 'expand_more'}</span>
                                                </button>
                                            )}
                                            {item.path === '/chat' && unreadCount > 0 && (
                                                <span style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', width: '20px', height: '20px', background: '#ef4444', color: 'white', borderRadius: '50%', marginLeft: '8px', fontSize: '11px', fontWeight: 'bold' }}>
                                                    {unreadCount > 9 ? '9+' : unreadCount}
                                                </span>
                                            )}
                                        </a>
                                    </Link>
                                    
                                    {/* Mobile Nested Items */}
                                    {item.subItems && expandedMobileMenu[item.path] && (
                                        <motion.div 
                                            className={styles.mobileSubMenu}
                                            initial={{ opacity: 0, height: 0 }}
                                            animate={{ opacity: 1, height: 'auto' }}
                                            exit={{ opacity: 0, height: 0 }}
                                        >
                                            {item.subItems.map((sub, idx) => (
                                                <Link href={sub.path} key={idx} passHref legacyBehavior>
                                                    <a className={styles.mobileSubMenuItem}>
                                                        <span className="material-icons-round" style={{ color: sub.color }}>{sub.icon}</span>
                                                        {sub.label}
                                                    </a>
                                                </Link>
                                            ))}
                                        </motion.div>
                                    )}
                                </div>
                            );
                        })}
                        <div className={styles.mobileDivider}></div>
                        <Link href="/profile" passHref legacyBehavior><a className={styles.mobileMenuItem}><span className="material-icons-round">settings</span> Profile Settings</a></Link>
                        <button className={`${styles.mobileMenuItem} ${styles.mobileLogout}`} onClick={onLogout}><span className="material-icons-round">logout</span> Log Out</button>
                    </motion.div>
                )}
            </AnimatePresence>
        </div>
    );
}
