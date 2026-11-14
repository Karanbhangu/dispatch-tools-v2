import React from 'react';
import Head from 'next/head';
import Link from 'next/link';
import { motion } from 'framer-motion';
import styles from '../styles/ToolsDashboard.module.css';

const TOOL_CATEGORIES = [
    { 
        path: '/pdf', 
        label: 'PDF Suite', 
        icon: 'picture_as_pdf', 
        desc: 'Sign, annotate, merge, split, and convert your PDF documents securely in the browser.', 
        color: '#ef4444' 
    },
    { 
        path: '/images', 
        label: 'Image Tools', 
        icon: 'image_search', 
        desc: 'Grab, crop, edit, and manage images instantly from your clipboard.', 
        color: '#3b82f6' 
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

export default function ToolsDashboard() {
    return (
        <>
            <Head>
                <title>Tools | Dispatch Pro</title>
            </Head>

            <div className={styles.pageWrapper}>
                <div className={styles.container}>
                    
                    <header className={styles.header}>
                        <div className={styles.iconBox}>
                            <span className="material-icons-round">apps</span>
                        </div>
                        <div>
                            <h1 className={styles.pageTitle}>Dispatch Tools</h1>
                            <p className={styles.pageSubtitle}>Select a utility suite to get started.</p>
                        </div>
                    </header>

                    <motion.div 
                        className={styles.grid}
                        variants={containerVariants}
                        initial="hidden"
                        animate="visible"
                    >
                        {TOOL_CATEGORIES.map((tool, i) => (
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
                                        Open Suite <span className="material-icons-round" style={{ fontSize: '18px' }}>arrow_forward</span>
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
