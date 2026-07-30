import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/router';
import styles from '../styles/Navbar.module.css';

export default function Navbar() {
    const [isDarkMode, setIsDarkMode] = useState(false);
    const [isAuthenticated, setIsAuthenticated] = useState(false);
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
        // This instantly detects when any page unlocks the app and reveals the navbar
        const checkAuth = () => {
            const authStatus = sessionStorage.getItem("isAppAuthenticated") === "true";
            setIsAuthenticated(authStatus);
        };
        
        checkAuth(); // Check immediately on mount
        const authInterval = setInterval(checkAuth, 150); // Silent background check
        
        return () => clearInterval(authInterval); // Cleanup on unmount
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

    const getLinkClass = (path) => {
        return router.pathname === path ? styles.active : "";
    };

    // SYSTEM LOCK: Completely hide Navbar if not authenticated
    if (!isAuthenticated) return null;

    return (
        <div className={styles.navbarWrapper}>
            <nav className={styles.navbar}>
                <div className={styles.brand}>
                    <span className={`material-icons-round ${styles.brandIcon}`}>
                        local_shipping
                    </span>
                    Dispatch Pro
                </div>
                
                <div className={styles.rightContainer}>
                    <div className={styles.navLinks}>
                        <Link href="/" className={getLinkClass('/')}>Home</Link>
                        <Link href="/load" className={getLinkClass('/load')}>Load</Link>
                        <Link href="/drivers" className={getLinkClass('/drivers')}>Drivers</Link>
                        <Link href="/drivers2" className={getLinkClass('/drivers2')}>Drivers 2</Link>
                        <Link href="/delivery" className={getLinkClass('/delivery')}>Delivery</Link>
                        <Link href="/notes" className={getLinkClass('/notes')}>Notes</Link>
                        <Link href="/signature" className={getLinkClass('/signature')}>Signatures</Link>
                    </div>
                    
                    <button 
                        className={styles.themeToggle} 
                        onClick={toggleTheme} 
                        title="Toggle Theme"
                    >
                        <span className="material-icons-round">
                            {isDarkMode ? 'light_mode' : 'dark_mode'}
                        </span>
                    </button>
                </div>
            </nav>
        </div>
    );
}
