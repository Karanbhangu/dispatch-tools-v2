import React, { useState, useEffect, useCallback } from 'react';
import Head from 'next/head';
import Image from 'next/image';
import { toast } from 'sonner';
import { motion, AnimatePresence } from 'framer-motion';
import styles from '../styles/ImageGrabber.module.css';

export default function ImageGrabber() {
    const [imageSrc, setImageSrc] = useState(null);
    const [isDragging, setIsDragging] = useState(false);
    const [fileName, setFileName] = useState("");

    // --- PASTE LISTENER ---
    useEffect(() => {
        const handlePaste = (e) => {
            const clipboardData = e.clipboardData || window.clipboardData;
            if (!clipboardData) return;
            
            const items = clipboardData.items;
            let imageFound = false;

            for (let i = 0; i < items.length; i++) {
                const item = items[i];
                if (item.kind === 'file' && item.type.startsWith('image/')) {
                    const blob = item.getAsFile();
                    const url = URL.createObjectURL(blob);
                    setImageSrc(url);
                    setFileName(`dispatch-image-${Date.now()}.png`);
                    toast.success("Image pasted successfully! ✨");
                    imageFound = true;
                    break;
                }
            }
            
            if (!imageFound && clipboardData.getData('text') === "") {
                toast.error("No image found in clipboard.");
            }
        };

        window.addEventListener('paste', handlePaste);
        return () => window.removeEventListener('paste', handlePaste);
    }, []);

    // --- DRAG & DROP HANDLERS ---
    const onDragOver = useCallback((e) => {
        e.preventDefault();
        setIsDragging(true);
    }, []);

    const onDragLeave = useCallback((e) => {
        e.preventDefault();
        setIsDragging(false);
    }, []);

    const onDrop = useCallback((e) => {
        e.preventDefault();
        setIsDragging(false);

        const files = e.dataTransfer.files;
        if (files && files.length > 0) {
            const file = files[0];
            if (file.type.startsWith('image/')) {
                const url = URL.createObjectURL(file);
                setImageSrc(url);
                setFileName(file.name);
                toast.success("Image dropped successfully! ✨");
            } else {
                toast.error("Please drop a valid image file.");
            }
        }
    }, []);

    // --- ACTIONS ---
    const handleDownload = () => {
        if (!imageSrc) return;
        const a = document.createElement('a');
        a.href = imageSrc;
        a.download = fileName || `grabbed-image-${Date.now()}.png`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        toast.success("Download started!");
    };

    const handleClear = () => {
        setImageSrc(null);
        setFileName("");
    };

    return (
        <>
            <Head>
                <title>Image Grabber | Dispatch Pro</title>
                <link rel="icon" type="image/svg+xml" href="https://api.iconify.design/material-symbols/image-search-rounded.svg?color=%23007aff" />
            </Head>

            <div className={styles.pageWrapper}>
                <div className={styles.container}>
                    
                    <header className={styles.header}>
                        <div className={styles.headerTitles}>
                            <div className={styles.iconBox}>
                                <span className="material-icons-round">image_search</span>
                            </div>
                            <div>
                                <h1 className={styles.pageTitle}>Image Grabber</h1>
                                <p className={styles.pageSubtitle}>Press <kbd>Ctrl+V</kbd> or <kbd>⌘+V</kbd> anywhere to instantly preview and download an image.</p>
                            </div>
                        </div>
                    </header>

                    <div className={styles.mainGrid}>
                        <AnimatePresence mode="wait">
                            {!imageSrc ? (
                                <motion.div 
                                    key="dropzone"
                                    initial={{ opacity: 0, scale: 0.95 }}
                                    animate={{ opacity: 1, scale: 1 }}
                                    exit={{ opacity: 0, scale: 0.95, y: -20 }}
                                    transition={{ duration: 0.2 }}
                                    className={`${styles.dropzone} ${isDragging ? styles.dropzoneActive : ''}`}
                                    onDragOver={onDragOver}
                                    onDragLeave={onDragLeave}
                                    onDrop={onDrop}
                                >
                                    <div className={styles.dropzoneInner}>
                                        <div className={styles.dropIconWrapper}>
                                            <span className="material-icons-round">content_paste</span>
                                        </div>
                                        <h2>Paste or Drop Image Here</h2>
                                        <p>Simply copy an image from any website or tool and paste it directly onto this page.</p>
                                    </div>
                                </motion.div>
                            ) : (
                                <motion.div 
                                    key="preview"
                                    initial={{ opacity: 0, y: 20 }}
                                    animate={{ opacity: 1, y: 0 }}
                                    exit={{ opacity: 0, scale: 0.95 }}
                                    transition={{ duration: 0.3 }}
                                    className={styles.previewCard}
                                >
                                    <div className={styles.previewHeader}>
                                        <div className={styles.fileNameWrapper}>
                                            <span className="material-icons-round">image</span>
                                            <input 
                                                type="text" 
                                                value={fileName} 
                                                onChange={(e) => setFileName(e.target.value)} 
                                                className={styles.fileNameInput}
                                                placeholder="Enter filename..."
                                            />
                                        </div>
                                        <button className={styles.btnIconSmall} onClick={handleClear} title="Clear Image">
                                            <span className="material-icons-round">close</span>
                                        </button>
                                    </div>

                                    <div className={styles.imageWrapper}>
                                        <Image 
                                            src={imageSrc} 
                                            alt="Pasted preview" 
                                            fill
                                            unoptimized
                                            style={{ objectFit: 'contain' }}
                                        />
                                    </div>

                                    <div className={styles.previewActions}>
                                        <button className={styles.btnSecondary} onClick={handleClear}>
                                            <span className="material-icons-round">delete_outline</span> Discard
                                        </button>
                                        <button className={styles.btnPrimary} onClick={handleDownload}>
                                            <span className="material-icons-round">download</span> Download Image
                                        </button>
                                    </div>
                                </motion.div>
                            )}
                        </AnimatePresence>
                    </div>

                </div>
            </div>
        </>
    );
}
