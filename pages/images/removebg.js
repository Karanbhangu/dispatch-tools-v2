import React, { useState, useCallback } from 'react';
import Head from 'next/head';
import Image from 'next/image';
import { toast } from 'sonner';
import { motion, AnimatePresence } from 'framer-motion';
import styles from '../../styles/images/RemoveBg.module.css';

export default function RemoveBackgroundTool() {
    const [originalImage, setOriginalImage] = useState(null);
    const [processedImage, setProcessedImage] = useState(null);
    
    const [isProcessing, setIsProcessing] = useState(false);
    const [progressText, setProgressText] = useState("");
    const [isDragging, setIsDragging] = useState(false);
    const [fileName, setFileName] = useState("");

    const handleFileUpload = async (file) => {
        if (!file || !file.type.startsWith('image/')) {
            return toast.error("Please upload a valid image file.");
        }

        const objectUrl = URL.createObjectURL(file);
        setOriginalImage(objectUrl);
        setFileName(file.name.replace(/\.[^/.]+$/, "")); 
        setProcessedImage(null);
        
        processImage(objectUrl);
    };

    const processImage = async (imageUrl) => {
        setIsProcessing(true);
        setProgressText("Initializing AI Engine...");

        try {
            // 1. First, we import the raw ONNX engine and tell it EXACTLY where its engine files are
            // This stops it from looking in Next.js's /_next/static/chunks/ folder and throwing a 404
            const ort = await import('onnxruntime-web');
            const absoluteLocalPath = `${window.location.origin}/imgly-data/`;
            
            ort.env.wasm.wasmPaths = absoluteLocalPath;
            ort.env.wasm.numThreads = 1; // Fixes the WebAssembly multi-threading warning

            // 2. Now we import Imgly, which will inherit the ONNX configuration we just set
            const { removeBackground } = await import('@imgly/background-removal');

            setProgressText("Analyzing image & masking subject...");
            
            const blob = await removeBackground(imageUrl, {
                // Pointing to our completely self-hosted brain files
                publicPath: absoluteLocalPath,
                progress: (key, current, total) => {
                    if (key.includes('fetch')) {
                        const percent = Math.round((current / total) * 100);
                        setProgressText(`Loading AI Model... ${percent}%`);
                    } else {
                        setProgressText("Erasing background...");
                    }
                }
            });

            const resultUrl = URL.createObjectURL(blob);
            setProcessedImage(resultUrl);
            toast.success("Background erased successfully! ✨");
        } catch (error) {
            console.error("BG Removal Error:", error);
            toast.error("Failed to process image. See console for details.");
            setOriginalImage(null);
        } finally {
            setIsProcessing(false);
            setProgressText("");
        }
    };

    const onDragOver = useCallback((e) => { e.preventDefault(); setIsDragging(true); }, []);
    const onDragLeave = useCallback((e) => { e.preventDefault(); setIsDragging(false); }, []);
    const onDrop = useCallback((e) => {
        e.preventDefault();
        setIsDragging(false);
        if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
            handleFileUpload(e.dataTransfer.files[0]);
        }
    }, []);

    const handleDownload = () => {
        if (!processedImage) return;
        const a = document.createElement('a');
        a.href = processedImage;
        a.download = `${fileName}-transparent.png`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        toast.success("Download started!");
    };

    const resetTool = () => {
        setOriginalImage(null);
        setProcessedImage(null);
        setFileName("");
    };

    return (
        <>
            <Head>
                <title>Background Remover | Dispatch Pro</title>
                <link rel="icon" type="image/svg+xml" href="https://api.iconify.design/material-symbols/auto-fix-high.svg?color=%238b5cf6" />
            </Head>

            <div className={styles.pageWrapper}>
                <div className={styles.container}>
                    
                    <header className={styles.header}>
                        <div className={styles.headerTitles}>
                            <div className={styles.iconBox}>
                                <span className="material-icons-round">auto_fix_high</span>
                            </div>
                            <div>
                                <h1 className={styles.pageTitle}>AI Background Eraser</h1>
                                <p className={styles.pageSubtitle}>100% private. Runs entirely on your device using WebAssembly.</p>
                            </div>
                        </div>
                        {originalImage && (
                            <div className={styles.headerActions}>
                                <button className={styles.btnSecondary} onClick={resetTool} disabled={isProcessing}>
                                    Start Over
                                </button>
                                <button className={styles.btnPrimary} onClick={handleDownload} disabled={!processedImage || isProcessing}>
                                    <span className="material-icons-round">download</span> Download PNG
                                </button>
                            </div>
                        )}
                    </header>

                    <div className={styles.workspace}>
                        {!originalImage ? (
                            <div 
                                className={`${styles.dropzone} ${isDragging ? styles.dropzoneActive : ''}`}
                                onDragOver={onDragOver}
                                onDragLeave={onDragLeave}
                                onDrop={onDrop}
                                onClick={() => document.getElementById('image-upload').click()}
                            >
                                <div className={styles.dropzoneInner}>
                                    <div className={styles.dropIconWrapper}>
                                        <span className="material-icons-round">wallpaper</span>
                                    </div>
                                    <h2>Drop Image Here</h2>
                                    <p>Select any photo to instantly erase its background.</p>
                                    <input 
                                        id="image-upload" type="file" accept="image/*" style={{ display: 'none' }}
                                        onChange={(e) => {
                                            if(e.target.files.length > 0) {
                                                handleFileUpload(e.target.files[0]);
                                                e.target.value = null; 
                                            }
                                        }}
                                    />
                                </div>
                            </div>
                        ) : (
                            <div className={styles.resultContainer}>
                                <AnimatePresence mode="wait">
                                    {isProcessing ? (
                                        <motion.div 
                                            key="processing"
                                            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
                                            className={styles.processingCard}
                                        >
                                            <div className={styles.blurBackdrop}>
                                                <Image src={originalImage} alt="Original" fill style={{ objectFit: 'contain', opacity: 0.3, filter: 'blur(8px)' }} unoptimized />
                                            </div>
                                            
                                            <div className={styles.loadingSpinnerWrapper}>
                                                <div className={styles.spinner}></div>
                                                <h3>{progressText}</h3>
                                                <p>This runs locally. It may take a few seconds on older devices.</p>
                                            </div>
                                        </motion.div>
                                    ) : processedImage ? (
                                        <motion.div 
                                            key="result"
                                            initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }}
                                            className={styles.previewCard}
                                        >
                                            <div className={styles.checkerboardBg}>
                                                <Image src={processedImage} alt="Transparent Result" fill unoptimized style={{ objectFit: 'contain' }} />
                                            </div>
                                        </motion.div>
                                    ) : null}
                                </AnimatePresence>
                            </div>
                        )}
                    </div>
                </div>
            </div>
        </>
    );
}
