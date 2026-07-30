"use client";

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/router';
import styles from '../styles/Navbar.module.css';

export default function Navbar() {
    const [isDarkMode, setIsDarkMode] = useState(false);
    const [mounted, setMounted] = useState(false);
    const router = useRouter(); // Access the current route

    useEffect(() => {
        setMounted(true);
        const savedTheme = localStorage.getItem("app_theme") || "light";
        if (savedTheme === "dark") {
            setIsDarkMode(true);
            document.body.classList.add("dark");
        }
    }, []);
    useEffect(() => {
        setMounted(true);
        const savedTheme = localStorage.getItem("app_theme") || "light";
        if (savedTheme === "dark") {
            setIsDarkMode(true);
            document.body.classList.add("dark");
            document.documentElement.classList.add("dark");
        }
    }, []);

    const toggleTheme = () => {
        const newTheme = !isDarkMode ? "dark" : "light";
        setIsDarkMode(!isDarkMode);
        
        if (newTheme === "dark") {
            document.body.classList.add("dark");
        } else {
            document.body.classList.remove("dark");
        }
        
        localStorage.setItem("app_theme", newTheme);
    };

    if (!mounted) return null;

    // Helper to dynamically assign the active class
    const getLinkClass = (path) => {
        return router.pathname === path ? styles.active : "";
    };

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