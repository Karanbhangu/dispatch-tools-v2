import React from 'react';
import Head from 'next/head';
import Link from 'next/link';
import { motion } from 'framer-motion';
import styles from '../../styles/ToolsDashboard.module.css';

const IMAGE_TOOLS = [
    { 
        path: '/imageGrabber', 
        label: 'Image Grabber', 
        icon: 'content_paste', 
        desc: 'Instantly paste, preview, crop, and extract high-resolution images from your clipboard.', 
        color: '#10b981' 
    },
    { 
        path: '/images/removebg', 
        label: 'AI Background Eraser', 
        icon: 'auto_fix_high', 
        desc: 'Instantly remove backgrounds from truck photos, signatures, or documents using local AI.', 
        color: '#8b5cf6' 
    },
    // --- NEW ADD FONT TOOL ---
    { 
        path: '/images/addfont', 
        label: 'Add Font', 
        icon: 'font_download', 
        desc: 'Drag, drop, resize, and rotate multiple SVG fonts or stamps onto any image with zero quality loss.', 
        color: '#f59e0b' 
    }
];

const containerVariants = {
    hidden: { opacity: 0 },
    visible: { opacity: 1, transition: { staggerChildren: 0.1 } }
};

const cardVariants = {
    hidden: { opacity: 0, y: 20 },
    visible: { opacity: 1, y: 0, transition: { type: 'spring', stiffness: 300, damping: 24 } }
};

export default function ImageToolsSuite() {
    return (
        <>
            <Head>
                <title>Image Tools | Dispatch Pro</title>
            </Head>

            <div className={styles.pageWrapper}>
                <div className={styles.container}>
                    
                    <header className={styles.header}>
                        <div className={styles.iconBox} style={{ color: '#3b82f6' }}>
                            <span className="material-icons-round">image</span>
                        </div>
                        <div>
                            <h1 className={styles.pageTitle}>Image Suite</h1>
                            <p className={styles.pageSubtitle}>Powerful tools to handle BOLs, rate cons, and screenshots.</p>
                        </div>
                    </header>

                    <motion.div 
                        className={styles.grid}
                        variants={containerVariants}
                        initial="hidden"
                        animate="visible"
                    >
                        {IMAGE_TOOLS.map((tool, i) => (
                            <Link href={tool.path} key={i} passHref legacyBehavior>
                                <motion.a className={styles.card} variants={cardVariants}>
                                    <div className={styles.cardHeader}>
                                        <div className={styles.cardIconWrapper} style={{ color: tool.color, backgroundColor: `${tool.color}15` }}>
                                            <span className="material-icons-round" style={{ fontSize: '24px' }}>{tool.icon}</span>
                                        </div>
                                        <h2 className={styles.cardTitle}>{tool.label}</h2>
                                    </div>
                                    <p className={styles.cardDesc}>{tool.desc}</p>
                                    <div className={styles.cardAction} style={{ color: tool.color }}>
                                        Open Tool <span className="material-icons-round" style={{ fontSize: '18px' }}>arrow_forward</span>
                                    </div>
                                </motion.a>
                            </Link>
                        ))}
                    </motion.div>

                </div>
            </div>
        </>
    );
}
