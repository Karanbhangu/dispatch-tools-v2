import React, { useState, useEffect, useCallback, useRef } from 'react';
import Head from 'next/head';
import Image from 'next/image';
import ReactCrop from 'react-image-crop';
import { toast } from 'sonner';
import { motion, AnimatePresence } from 'framer-motion';
import styles from '../../styles/images/ImageGrabber.module.css';

export default function ImageGrabber() {
    const [imageSrc, setImageSrc] = useState(null);
    const [isDragging, setIsDragging] = useState(false);
    const [fileName, setFileName] = useState("");

    // Cropper State
    const [isEditing, setIsEditing] = useState(false);
    const [crop, setCrop] = useState(); // Keeps track of the active drag box
    const [completedCrop, setCompletedCrop] = useState(null); // The final committed crop box
    const [isProcessing, setIsProcessing] = useState(false);
    
    const imgRef = useRef(null);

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
                    setIsEditing(false);
                    setCrop(undefined);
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
    const onDragOver = useCallback((e) => { e.preventDefault(); setIsDragging(true); }, []);
    const onDragLeave = useCallback((e) => { e.preventDefault(); setIsDragging(false); }, []);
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
                setIsEditing(false);
                setCrop(undefined);
                toast.success("Image dropped successfully! ✨");
            } else {
                toast.error("Please drop a valid image file.");
            }
        }
    }, []);

    // --- LOSSLESS IMAGE EXTRACTION ENGINE ---
    const getCroppedImg = async (image, pixelCrop) => {
        const canvas = document.createElement('canvas');
        const ctx = canvas.getContext('2d');

        if (!ctx) {
            throw new Error('No 2d context');
        }

        // Calculate scale ratios (Rendered size vs Original file size)
        const scaleX = image.naturalWidth / image.width;
        const scaleY = image.naturalHeight / image.height;
        
        const pixelRatio = window.devicePixelRatio || 1;

        // Set exact canvas size to the mathematical original resolution
        canvas.width = Math.floor(pixelCrop.width * scaleX * pixelRatio);
        canvas.height = Math.floor(pixelCrop.height * scaleY * pixelRatio);

        ctx.scale(pixelRatio, pixelRatio);
        ctx.imageSmoothingQuality = 'high';

        const cropX = pixelCrop.x * scaleX;
        const cropY = pixelCrop.y * scaleY;
        const cropWidth = pixelCrop.width * scaleX;
        const cropHeight = pixelCrop.height * scaleY;

        ctx.drawImage(
            image,
            cropX,
            cropY,
            cropWidth,
            cropHeight,
            0,
            0,
            cropWidth,
            cropHeight
        );

        return new Promise((resolve, reject) => {
            canvas.toBlob((blob) => {
                if (!blob) {
                    reject(new Error('Canvas is empty'));
                    return;
                }
                resolve(URL.createObjectURL(blob));
            }, 'image/png', 1.0);
        });
    };

    const handleApplyCrop = async () => {
        if (!completedCrop || !completedCrop.width || !completedCrop.height || !imgRef.current) {
            setIsEditing(false);
            return;
        }
        
        setIsProcessing(true);
        try {
            const croppedImageBlobUrl = await getCroppedImg(imgRef.current, completedCrop);
            setImageSrc(croppedImageBlobUrl);
            setIsEditing(false);
            setCrop(undefined);
            toast.success("Image cropped at full resolution! ✂️");
        } catch (e) {
            toast.error("Failed to crop image.");
            console.error(e);
        } finally {
            setIsProcessing(false);
        }
    };

    // --- ACTIONS ---
    const handleDownload = () => {
        if (!imageSrc) return;
        const a = document.createElement('a');
        a.href = imageSrc;
        a.download = fileName || `dispatch-image-${Date.now()}.png`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        toast.success("Download started!");
    };

    const handleClear = () => {
        setImageSrc(null);
        setFileName("");
        setIsEditing(false);
        setCrop(undefined);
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
                                <p className={styles.pageSubtitle}>
                                    Press <span className={styles.kbd}>Ctrl+V</span> or <span className={styles.kbd}>⌘+V</span> anywhere to preview, crop, and download.
                                </p>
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
                                    key="preview-editor"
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
                                                disabled={isEditing}
                                            />
                                        </div>
                                        <button className={styles.btnIconSmall} onClick={handleClear} title="Clear Image">
                                            <span className="material-icons-round">close</span>
                                        </button>
                                    </div>

                                    <div className={styles.imageWrapper}>
                                        {isEditing ? (
                                            <ReactCrop 
                                                crop={crop} 
                                                onChange={c => setCrop(c)} 
                                                onComplete={c => setCompletedCrop(c)}
                                                className={styles.reactCropWrapper}
                                            >
                                                {/* eslint-disable-next-line @next/next/no-img-element */}
                                                <img 
                                                    ref={imgRef}
                                                    src={imageSrc} 
                                                    alt="Crop target" 
                                                    className={styles.cropTargetImage}
                                                />
                                            </ReactCrop>
                                        ) : (
                                            <Image 
                                                src={imageSrc} 
                                                alt="Pasted preview" 
                                                fill
                                                unoptimized
                                                style={{ objectFit: 'contain' }}
                                            />
                                        )}
                                    </div>

                                    <div className={styles.previewActions}>
                                        {isEditing ? (
                                            <>
                                                <button className={styles.btnSecondary} onClick={() => setIsEditing(false)}>
                                                    Cancel
                                                </button>
                                                <button className={styles.btnPrimary} onClick={handleApplyCrop} disabled={isProcessing}>
                                                    {isProcessing ? "Processing..." : (
                                                        <><span className="material-icons-round">crop</span> Apply Crop</>
                                                    )}
                                                </button>
                                            </>
                                        ) : (
                                            <>
                                                <button className={styles.btnSecondary} onClick={() => setIsEditing(true)}>
                                                    <span className="material-icons-round">crop</span> Crop Image
                                                </button>
                                                <button className={styles.btnPrimary} onClick={handleDownload}>
                                                    <span className="material-icons-round">download</span> Download Image
                                                </button>
                                            </>
                                        )}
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
