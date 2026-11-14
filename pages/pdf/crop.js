import React, { useState, useEffect, useRef } from 'react';
import Head from 'next/head';
import ReactCrop from 'react-image-crop';
import { toast } from 'sonner';
import { motion, AnimatePresence } from 'framer-motion';
import { PDFDocument } from 'pdf-lib';
import * as pdfjsLib from 'pdfjs-dist';
import styles from '../../styles/pdf/Crop.module.css';

// FIX 1: Version-agnostic worker string. V4+ requires .mjs, older versions require .js
if (typeof window !== 'undefined') {
    const isV4 = pdfjsLib.version && pdfjsLib.version.startsWith('4');
    pdfjsLib.GlobalWorkerOptions.workerSrc = `https://cdnjs.cloudflare.com/ajax/libs/pdf.js/${pdfjsLib.version}/pdf.worker.min.${isV4 ? 'mjs' : 'js'}`;
}

export default function PdfCropRearrange() {
    const [originalFile, setOriginalFile] = useState(null);
    const [pages, setPages] = useState([]);
    const [isProcessing, setIsProcessing] = useState(false);
    
    // Drag & Drop reordering state
    const [draggedIdx, setDraggedIdx] = useState(null);
    const [isDraggingOverDropzone, setIsDraggingOverDropzone] = useState(false);

    // Cropping Modal State
    const [croppingIdx, setCroppingIdx] = useState(null);
    const [crop, setCrop] = useState(undefined);

    // --- 1. LOAD & PARSE PDF THUMBNAILS ---
    const handleFileUpload = async (file) => {
        if (!file || file.type !== 'application/pdf') {
            return toast.error("Please upload a valid PDF file.");
        }
        
        setIsProcessing(true);
        setOriginalFile(file);

        try {
            // FIX 2: Strictly type the array buffer. pdfjs-dist violently rejects raw array buffers in Next.js now.
            const arrayBuffer = await file.arrayBuffer();
            const typedArray = new Uint8Array(arrayBuffer);
            
            const pdf = await pdfjsLib.getDocument({ data: typedArray }).promise;
            const totalPages = pdf.numPages;
            
            const extractedPages = [];
            
            for (let i = 1; i <= totalPages; i++) {
                const page = await pdf.getPage(i);
                // Scale 1.5 gives a nice sharp thumbnail without crashing the browser's memory
                const viewport = page.getViewport({ scale: 1.5 }); 
                const canvas = document.createElement('canvas');
                const ctx = canvas.getContext('2d');
                canvas.width = viewport.width;
                canvas.height = viewport.height;
                
                await page.render({ canvasContext: ctx, viewport }).promise;
                
                extractedPages.push({
                    id: `page-${i}-${Date.now()}`,
                    originalIndex: i - 1, // pdf-lib uses 0-based indexing
                    thumbnail: canvas.toDataURL('image/jpeg', 0.8),
                    cropBox: null // Will store percentage coordinates {x, y, width, height}
                });
            }
            
            setPages(extractedPages);
            toast.success(`Loaded ${totalPages} pages successfully.`);
        } catch (err) {
            console.error("PDF Parsing Error:", err);
            toast.error("Failed to read PDF document. Please try again.");
            setOriginalFile(null);
        }
        setIsProcessing(false);
    };

    // --- 2. DRAG & DROP REORDERING ---
    const onDragStart = (e, index) => {
        setDraggedIdx(index);
        e.dataTransfer.effectAllowed = "move";
        // Ghost image workaround for cleaner look
        const ghost = document.createElement('div');
        ghost.style.opacity = '0';
        document.body.appendChild(ghost);
        e.dataTransfer.setDragImage(ghost, 0, 0);
        setTimeout(() => document.body.removeChild(ghost), 0);
    };

    const onDragEnter = (e, index) => {
        e.preventDefault();
        if (draggedIdx === null || draggedIdx === index) return;
        
        const newPages = [...pages];
        const draggedItem = newPages[draggedIdx];
        newPages.splice(draggedIdx, 1);
        newPages.splice(index, 0, draggedItem);
        
        setDraggedIdx(index);
        setPages(newPages);
    };

    // --- 3. PAGE ACTIONS ---
    const removePage = (e, index) => {
        e.stopPropagation();
        const updated = [...pages];
        updated.splice(index, 1);
        setPages(updated);
    };

    const initiateCrop = (e, index) => {
        e.stopPropagation();
        setCroppingIdx(index);
        // Load existing crop box if they already cropped it
        setCrop(pages[index].cropBox || undefined);
    };

    const applyCrop = () => {
        if (croppingIdx !== null) {
            const updated = [...pages];
            // Store the percentage crop to remain resolution independent
            updated[croppingIdx].cropBox = crop; 
            setPages(updated);
        }
        setCroppingIdx(null);
        setCrop(undefined);
    };

    // --- 4. EXPORT ENGINE (PDF-LIB) ---
    const exportPdf = async () => {
        if (!originalFile || pages.length === 0) return;
        
        setIsProcessing(true);
        try {
            const originalPdfBytes = await originalFile.arrayBuffer();
            const pdfDoc = await PDFDocument.load(originalPdfBytes);
            const newPdfDoc = await PDFDocument.create();

            // Extract the rearranged sequence of original indices
            const originalIndices = pages.map(p => p.originalIndex);
            
            // Copy pages exactly in the new order
            const copiedPages = await newPdfDoc.copyPages(pdfDoc, originalIndices);

            copiedPages.forEach((page, index) => {
                const pageState = pages[index];
                
                // If a crop was applied, calculate the raw PDF coordinates
                if (pageState.cropBox && pageState.cropBox.width > 0 && pageState.cropBox.height > 0) {
                    const { x, y, width, height } = pageState.cropBox; // Percentages (0 - 100)
                    const pdfWidth = page.getWidth();
                    const pdfHeight = page.getHeight();

                    // Convert percentages back to actual PDF points
                    const cropWidth = (width / 100) * pdfWidth;
                    const cropHeight = (height / 100) * pdfHeight;
                    const cropX = (x / 100) * pdfWidth;
                    
                    // PDF coordinate system origin (0,0) is BOTTOM-LEFT. 
                    // ReactCrop origin is TOP-LEFT. We must invert the Y axis.
                    const cropY = pdfHeight - (((y + height) / 100) * pdfHeight);

                    page.setCropBox(cropX, cropY, cropWidth, cropHeight);
                }
                newPdfDoc.addPage(page);
            });

            // Save and trigger download
            const pdfBytes = await newPdfDoc.save();
            const blob = new Blob([pdfBytes], { type: 'application/pdf' });
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = `dispatch-rearranged-${Date.now()}.pdf`;
            a.click();
            toast.success("PDF Exported Successfully! 🎉");
        } catch (err) {
            console.error("Export Error:", err);
            toast.error("Failed to export the updated PDF.");
        }
        setIsProcessing(false);
    };

    return (
        <>
            <Head>
                <title>Crop & Rearrange PDF | Dispatch Pro</title>
            </Head>

            <div className={styles.pageWrapper}>
                <div className={styles.container}>
                    
                    <header className={styles.header}>
                        <div className={styles.headerTitles}>
                            <div className={styles.iconBox}>
                                <span className="material-icons-round">crop</span>
                            </div>
                            <div>
                                <h1 className={styles.pageTitle}>Crop & Rearrange</h1>
                                <p className={styles.pageSubtitle}>Drag to reorder pages, click to crop, or remove unwanted pages entirely.</p>
                            </div>
                        </div>
                        {pages.length > 0 && (
                            <div className={styles.headerActions}>
                                <button className={styles.btnSecondary} onClick={() => { setPages([]); setOriginalFile(null); }}>
                                    Start Over
                                </button>
                                <button className={styles.btnPrimary} onClick={exportPdf} disabled={isProcessing || pages.length === 0}>
                                    {isProcessing ? <span className="material-icons-round" style={{animation: 'spin 1s linear infinite'}}>autorenew</span> : <span className="material-icons-round">save_alt</span>}
                                    Export PDF
                                </button>
                            </div>
                        )}
                    </header>

                    <div className={styles.workspace}>
                        {!originalFile ? (
                            <div 
                                className={`${styles.dropzone} ${isDraggingOverDropzone ? styles.dropzoneActive : ''}`}
                                onDragOver={(e) => { e.preventDefault(); setIsDraggingOverDropzone(true); }}
                                onDragLeave={(e) => { e.preventDefault(); setIsDraggingOverDropzone(false); }}
                                onDrop={(e) => {
                                    e.preventDefault();
                                    setIsDraggingOverDropzone(false);
                                    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
                                        handleFileUpload(e.dataTransfer.files[0]);
                                    }
                                }}
                            >
                                <div className={styles.dropzoneInner}>
                                    <div className={styles.dropIconWrapper}>
                                        <span className="material-icons-round">upload_file</span>
                                    </div>
                                    <h2>Drag & Drop PDF Here</h2>
                                    <p>Or click to browse your files.</p>
                                    <input 
                                        type="file" 
                                        accept="application/pdf" 
                                        className={styles.fileInput}
                                        onChange={(e) => handleFileUpload(e.target.files[0])}
                                    />
                                </div>
                            </div>
                        ) : (
                            <div className={styles.pagesGrid}>
                                <AnimatePresence>
                                    {pages.map((page, index) => (
                                        <motion.div
                                            key={page.id}
                                            layout
                                            initial={{ opacity: 0, scale: 0.8 }}
                                            animate={{ opacity: 1, scale: draggedIdx === index ? 1.05 : 1, zIndex: draggedIdx === index ? 10 : 1 }}
                                            exit={{ opacity: 0, scale: 0.5 }}
                                            transition={{ type: "spring", stiffness: 300, damping: 25 }}
                                            className={`${styles.pageCard} ${draggedIdx === index ? styles.isDragging : ''}`}
                                            draggable
                                            onDragStart={(e) => onDragStart(e, index)}
                                            onDragEnter={(e) => onDragEnter(e, index)}
                                            onDragEnd={() => setDraggedIdx(null)}
                                            onDragOver={(e) => e.preventDefault()}
                                        >
                                            <div className={styles.pageNumberBadge}>{index + 1}</div>
                                            
                                            {/* Show a badge if this page has active crop coordinates */}
                                            {page.cropBox && page.cropBox.width > 0 && (
                                                <div className={styles.croppedBadge}>
                                                    <span className="material-icons-round">crop</span> Cropped
                                                </div>
                                            )}

                                            {/* eslint-disable-next-line @next/next/no-img-element */}
                                            <img src={page.thumbnail} alt={`Page ${index + 1}`} className={styles.pageThumbnail} />
                                            
                                            <div className={styles.pageHoverOverlay}>
                                                <button className={styles.overlayBtn} onClick={(e) => initiateCrop(e, index)} title="Crop Page">
                                                    <span className="material-icons-round">crop</span>
                                                </button>
                                                <button className={`${styles.overlayBtn} ${styles.overlayBtnDanger}`} onClick={(e) => removePage(e, index)} title="Delete Page">
                                                    <span className="material-icons-round">delete_outline</span>
                                                </button>
                                            </div>
                                        </motion.div>
                                    ))}
                                </AnimatePresence>
                            </div>
                        )}
                    </div>

                    {/* --- CROP MODAL --- */}
                    <AnimatePresence>
                        {croppingIdx !== null && (
                            <div className={styles.modalOverlay}>
                                <motion.div 
                                    className={styles.cropModal}
                                    initial={{ opacity: 0, y: 20, scale: 0.95 }}
                                    animate={{ opacity: 1, y: 0, scale: 1 }}
                                    exit={{ opacity: 0, y: 20, scale: 0.95 }}
                                    transition={{ duration: 0.2 }}
                                >
                                    <div className={styles.modalHeader}>
                                        <h2>Crop Page {croppingIdx + 1}</h2>
                                        <button className={styles.btnIconSmall} onClick={() => { setCroppingIdx(null); setCrop(undefined); }}><span className="material-icons-round">close</span></button>
                                    </div>
                                    
                                    <div className={styles.cropWorkspace}>
                                        <ReactCrop 
                                            crop={crop} 
                                            onChange={(_, percentCrop) => setCrop(percentCrop)} 
                                            className={styles.reactCropContainer}
                                        >
                                            {/* eslint-disable-next-line @next/next/no-img-element */}
                                            <img 
                                                src={pages[croppingIdx].thumbnail} 
                                                alt="Crop Target" 
                                                className={styles.cropTargetImg}
                                            />
                                        </ReactCrop>
                                    </div>

                                    <div className={styles.modalActions}>
                                        <button className={styles.btnSecondary} onClick={() => { setCroppingIdx(null); setCrop(undefined); }}>Cancel</button>
                                        <button className={styles.btnSecondary} onClick={() => setCrop(undefined)}>Clear Crop</button>
                                        <button className={styles.btnPrimary} onClick={applyCrop}>Apply Crop</button>
                                    </div>
                                </motion.div>
                            </div>
                        )}
                    </AnimatePresence>

                </div>
            </div>
        </>
    );
}
