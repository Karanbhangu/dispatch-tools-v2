import React, { useEffect, useState, useRef } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/router';
import { AnimatePresence, motion, LayoutGroup } from 'framer-motion';
import { Canvas, useFrame } from '@react-three/fiber';
import { MeshTransmissionMaterial, Environment, Sphere } from '@react-three/drei';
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

/* 
  =========================================
  3D LIQUID GLASS BLOB COMPONENT
  =========================================
*/
function LiquidGlassMesh({ isDarkMode }) {
    const meshRef = useRef();

    // Animates the glass droplet constantly, giving it a subtle breathing/liquid motion
    useFrame((state) => {
        const t = state.clock.getElapsedTime();
        meshRef.current.rotation.y = Math.sin(t / 2) * 0.15;
        meshRef.current.rotation.x = Math.cos(t / 2) * 0.15;
        meshRef.current.position.y = Math.sin(t * 3) * 0.05;
    });

    return (
        <>
            {/* Hidden lighting environment so the glass has something to reflect */}
            <Environment preset="city" />
            
            {/* The physical 3D shape, squashed into a pill */}
            <Sphere ref={meshRef} args={[1.2, 64, 64]} scale={[1.8, 0.7, 0.5]}>
                <MeshTransmissionMaterial
                    backside
                    samples={4}
                    thickness={2}
                    chromaticAberration={0.06} /* Adds the rainbow splitting effect at the edges */
                    anisotropy={0.1}
                    distortion={0.3} /* The liquid melting factor */
                    distortionScale={0.5}
                    temporalDistortion={0.1} /* Animates the internal distortion */
                    color={isDarkMode ? '#0a84ff' : '#007aff'}
                    transmission={1} /* 100% Glass */
                    roughness={0.15} /* Slight frostiness */
                    ior={1.5} /* Index of Refraction (standard glass) */
                />
            </Sphere>
        </>
    );
}

export default function Navbar() {
    const [isDarkMode, setIsDarkMode] = useState(false);
    const [isAuthenticated, setIsAuthenticated] = useState(false);
    const [hoveredPath, setHoveredPath] = useState(null);
    const router = useRouter();

    useEffect(() => {
        const savedTheme = localStorage.getItem("app_theme") || "light";
        if (savedTheme === "dark") {
            setIsDarkMode(true);
            document.body.classList.add("dark");
            document.documentElement.classList.add("dark");
        }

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
                className={styles.dynamicIsland}
                transition={{ type: "spring", stiffness: 400, damping: 30 }}
            >
                <div className={styles.brand}>
                    <span className={`material-icons-round ${styles.brandIcon}`}>
                        local_shipping
                    </span>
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
                                        {/* 3D WEBGL ACTIVE BLOB */}
                                        {isActive && (
                                            <motion.div
                                                layoutId="active-blob"
                                                className={styles.activeBlob}
                                                transition={{ type: "spring", stiffness: 400, damping: 30 }}
                                            >
                                                {/* The Canvas creates a WebGL context perfectly sized to the active tab */}
                                                <div style={{ position: 'absolute', inset: -20, pointerEvents: 'none' }}>
                                                    <Canvas camera={{ position: [0, 0, 4], fov: 40 }}>
                                                        <LiquidGlassMesh isDarkMode={isDarkMode} />
                                                    </Canvas>
                                                </div>
                                            </motion.div>
                                        )}

                                        <motion.span layout className={`material-icons-round ${styles.islandIcon}`}>
                                            {item.icon}
                                        </motion.span>

                                        {/* EXPANDING TEXT CONTAINER */}
                                        <AnimatePresence initial={false}>
                                            {showText && (
                                                <motion.div
                                                    layout
                                                    className={styles.labelWrapper}
                                                    initial={{ width: 0, opacity: 0 }}
                                                    animate={{ width: "auto", opacity: 1 }}
                                                    exit={{ width: 0, opacity: 0 }}
                                                    transition={{ type: "spring", stiffness: 400, damping: 32 }}
                                                >
                                                    <span className={styles.islandLabel}>
                                                        {item.label}
                                                    </span>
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

                {/* Tactile Switch */}
                <button 
                    className={styles.fancySwitch} 
                    onClick={toggleTheme} 
                    title="Toggle Theme"
                >
                    <motion.div 
                        className={styles.switchTrack}
                        animate={{ backgroundColor: isDarkMode ? 'rgba(255,255,255,0.1)' : 'rgba(0,0,0,0.06)' }}
                        transition={{ duration: 0.3 }}
                    >
                        <motion.div 
                            className={styles.switchKnob}
                            animate={{ 
                                x: isDarkMode ? 28 : 0,
                                backgroundColor: isDarkMode ? '#1d1d1f' : '#ffffff'
                            }}
                            transition={{ type: "spring", stiffness: 500, damping: 35 }}
                        >
                            <AnimatePresence mode="popLayout" initial={false}>
                                <motion.span 
                                    key={isDarkMode ? 'dark' : 'light'}
                                    initial={{ scale: 0.5, opacity: 0, rotate: -90 }}
                                    animate={{ scale: 1, opacity: 1, rotate: 0 }}
                                    exit={{ scale: 0.5, opacity: 0, rotate: 90 }}
                                    transition={{ duration: 0.2 }}
                                    className={`material-icons-round ${styles.switchIcon}`}
                                    style={{ color: isDarkMode ? '#ffffff' : '#007aff' }}
                                >
                                    {isDarkMode ? 'dark_mode' : 'light_mode'}
                                </motion.span>
                            </AnimatePresence>
                        </motion.div>
                    </motion.div>
                </button>
            </motion.nav>
        </div>
    );
}
