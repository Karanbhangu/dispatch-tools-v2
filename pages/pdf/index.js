import React from 'react';
import Head from 'next/head';
import Link from 'next/link';
import { motion } from 'framer-motion';
import styles from '../../styles/pdf/PdfHub.module.css';

const PDF_TOOLS = [
    { 
        id: 'sign', 
        title: 'Sign & Stamp', 
        desc: 'Draw digital signatures, save presets, and stamp them securely onto rate confirmations or BOLs.', 
        icon: 'draw', 
        gradient: 'linear-gradient(135deg, #3b82f6, #1d4ed8)',
        path: '/pdf/sign' 
    },
    { 
        id: 'annotate', 
        title: 'Edit & Annotate', 
        desc: 'Add text overlays, fill out forms, or draw redaction blocks over old prices.', 
        icon: 'text_fields', 
        gradient: 'linear-gradient(135deg, #8b5cf6, #6d28d9)',
        path: '/pdf/annotate' 
    },
    { 
        id: 'merge', 
        title: 'Merge Documents', 
        desc: 'Combine multiple PDFs into a single, continuous master file for easier dispatching.', 
        icon: 'call_merge', 
        gradient: 'linear-gradient(135deg, #10b981, #047857)',
        path: '/pdf/merge' 
    },
    { 
        id: 'split', 
        title: 'Split Pages', 
        desc: 'Extract specific pages from large broker manifests to send directly to drivers.', 
        icon: 'call_split', 
        gradient: 'linear-gradient(135deg, #f59e0b, #b45309)',
        path: '/pdf/split' 
    },
    { 
        id: 'crop', 
        title: 'Crop & Rearrange', 
        desc: 'Crop document margins, rearrange page orders, and remove unwanted pages from your PDFs.', 
        icon: 'crop', 
        gradient: 'linear-gradient(135deg, #14b8a6, #0f766e)',
        path: '/pdf/crop' 
    },
    { 
        id: 'jpg-to-pdf', 
        title: 'JPG to PDF', 
        desc: 'Upload multiple images or photos of receipts and convert them into a single PDF document.', 
        icon: 'photo_library', 
        gradient: 'linear-gradient(135deg, #ec4899, #be185d)',
        path: '/pdf/jpg-to-pdf' 
    },
    { 
        id: 'pdf-to-jpg', 
        title: 'PDF to JPG', 
        desc: 'Extract high-resolution JPG images from any PDF document for portal uploads.', 
        icon: 'image', 
        gradient: 'linear-gradient(135deg, #06b6d4, #0891b2)',
        path: '/pdf/pdf-to-jpg' 
    }
];

const containerVariants = {
    hidden: { opacity: 0 },
    show: {
        opacity: 1,
        transition: { staggerChildren: 0.1 }
    }
};

const cardVariants = {
    hidden: { opacity: 0, y: 20 },
    show: { 
        opacity: 1, y: 0, 
        transition: { type: "spring", stiffness: 300, damping: 24 } 
    }
};

export default function PdfHub() {
    return (
        <>
            <Head>
                <title>PDF Suite | Dispatch Pro</title>
                <meta name="viewport" content="width=device-width, initial-scale=1" />
                <link rel="icon" type="image/svg+xml" href="https://api.iconify.design/material-symbols/picture-as-pdf-rounded.svg?color=%23007aff" />
            </Head>

            <div className={styles.hubWrapper}>
                <div className={styles.bgBlobLeft}></div>
                <div className={styles.bgBlobRight}></div>

                <div className={styles.contentContainer}>
                    
                    <motion.div 
                        className={styles.headerSection}
                        initial={{ opacity: 0, y: -20 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ duration: 0.5, ease: "easeOut" }}
                    >
                        <div className={styles.headerIcon}>
                            <span className="material-icons-round">picture_as_pdf</span>
                        </div>
                        <h1>Document Engine</h1>
                        <p>A full suite of local, browser-based PDF utilities. No server uploads required.</p>
                    </motion.div>

                    <motion.div 
                        className={styles.gridContainer}
                        variants={containerVariants}
                        initial="hidden"
                        animate="show"
                    >
                        {PDF_TOOLS.map((tool) => (
                            <Link href={tool.path} key={tool.id} passHref legacyBehavior>
                                <motion.a 
                                    className={styles.toolCard}
                                    variants={cardVariants}
                                    whileHover={{ y: -6, scale: 1.02 }}
                                    whileTap={{ scale: 0.98 }}
                                >
                                    <div className={styles.cardGlow} style={{ background: tool.gradient }}></div>
                                    <div className={styles.iconWrapper} style={{ background: tool.gradient }}>
                                        <span className="material-icons-round">{tool.icon}</span>
                                    </div>
                                    <div className={styles.cardContent}>
                                        <h3>{tool.title}</h3>
                                        <p>{tool.desc}</p>
                                    </div>
                                    <div className={styles.cardArrow}>
                                        <span className="material-icons-round">arrow_forward</span>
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
