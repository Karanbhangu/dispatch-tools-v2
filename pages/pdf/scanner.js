// pages/pdf/scanner.js
import React, { useState, useEffect, useRef } from 'react';
import Head from 'next/head';
import Link from 'next/link';
import { PDFDocument } from 'pdf-lib';
import styles from '../../styles/PdfScanner.module.css';

export default function DocumentScanner() {
    const [imageFile, setImageFile] = useState(null);
    const [previewUrl, setPreviewUrl] = useState(null);
    const [isCvReady, setIsCvReady] = useState(false);
    const [isEnhanced, setIsEnhanced] = useState(false);
    const [isProcessing, setIsProcessing] = useState(false);
    const [customFileName, setCustomFileName] = useState('Scanned_BOL');

    const imageRef = useRef(null);
    const canvasRef = useRef(null);

    // Load OpenCV.js WebAssembly Engine
    useEffect(() => {
        const loadOpenCV = () => {
            if (window.cv) {
                setIsCvReady(true);
                return;
            }
            const script = document.createElement('script');
            script.src = 'https://docs.opencv.org/4.8.0/opencv.js';
            script.async = true;
            script.onload = () => {
                window.cv.onRuntimeInitialized = () => {
                    setIsCvReady(true);
                };
            };
            document.body.appendChild(script);
        };
        loadOpenCV();
    }, []);

    const handleFileUpload = (e) => {
        const file = e.target.files[0];
        if (!file || (!file.type.includes('image/jpeg') && !file.type.includes('image/png'))) {
            return alert('Please upload a JPG or PNG image.');
        }
        
        setImageFile(file);
        setPreviewUrl(URL.createObjectURL(file));
        setIsEnhanced(false);
        setCustomFileName(`Scanned_${file.name.split('.')[0]}`);
        
        // Clear previous canvas
        if (canvasRef.current) {
            const ctx = canvasRef.current.getContext('2d');
            ctx.clearRect(0, 0, canvasRef.current.width, canvasRef.current.height);
        }
        e.target.value = null; 
    };

    const clearImage = () => {
        setImageFile(null);
        setPreviewUrl(null);
        setIsEnhanced(false);
    };

    // The CamScanner Engine
    const applyMagicEnhance = () => {
        if (!isCvReady || !imageRef.current || !canvasRef.current) return;
        
        setIsProcessing(true);
        try {
            // Read the raw image pixels into OpenCV memory
            const src = window.cv.imread(imageRef.current);
            const dst = new window.cv.Mat();
            
            // 1. Convert to pure Grayscale
            window.cv.cvtColor(src, src, window.cv.COLOR_RGBA2GRAY, 0);
            
            // 2. Adaptive Thresholding (Erases shadows, makes background white & text black)
            // Block Size: 21, Constant: 10
            window.cv.adaptiveThreshold(
                src, 
                dst, 
                255, 
                window.cv.ADAPTIVE_THRESH_GAUSSIAN_C, 
                window.cv.THRESH_BINARY, 
                21, 
                10
            );
            
            // Draw the enhanced pixels onto our HTML5 Canvas
            window.cv.imshow(canvasRef.current, dst);
            
            // Free C++ memory
            src.delete();
            dst.delete();
            setIsEnhanced(true);
        } catch (error) {
            console.error("OpenCV Processing Error:", error);
            alert("Failed to enhance the image.");
        }
        setIsProcessing(false);
    };

    // Convert the Canvas to a standard US Letter PDF
    const saveAsPdf = async () => {
        if (!isEnhanced || !canvasRef.current) return;
        
        setIsProcessing(true);
        try {
            // Extract the enhanced image as a Base64 JPG
            const enhancedDataUrl = canvasRef.current.toDataURL('image/jpeg', 0.95);
            const res = await fetch(enhancedDataUrl);
            const imageBytes = await res.arrayBuffer();

            const pdfDoc = await PDFDocument.create();
            const pdfImage = await pdfDoc.embedJpg(imageBytes);

            // US Letter Dimensions
            const PAGE_WIDTH = 612;
            const PAGE_HEIGHT = 792;
            const PAGE_MARGIN = 40;

            const { width: nativeWidth, height: nativeHeight } = pdfImage.scale(1);
            const maxWidth = PAGE_WIDTH - (PAGE_MARGIN * 2);
            const maxHeight = PAGE_HEIGHT - (PAGE_MARGIN * 2);
            
            const scale = Math.min(maxWidth / nativeWidth, maxHeight / nativeHeight);
            const drawWidth = nativeWidth * scale;
            const drawHeight = nativeHeight * scale;
            
            const page = pdfDoc.addPage([PAGE_WIDTH, PAGE_HEIGHT]);
            page.drawImage(pdfImage, {
                x: (PAGE_WIDTH - drawWidth) / 2,
                y: (PAGE_HEIGHT - drawHeight) / 2,
                width: drawWidth,
                height: drawHeight,
            });

            const pdfBytesSaved = await pdfDoc.save();
            const blob = new Blob([pdfBytesSaved], { type: 'application/pdf' });
            const url = URL.createObjectURL(blob);
            
            const finalName = customFileName.toLowerCase().endsWith('.pdf') ? customFileName : `${customFileName || 'Scanned_Document'}.pdf`;

            const link = document.createElement('a');
            link.href = url;
            link.download = finalName;
            link.click();
            URL.revokeObjectURL(url);
        } catch (error) {
            console.error("PDF Saving Error:", error);
            alert("Failed to save as PDF.");
        }
        setIsProcessing(false);
    };

    return (
        <div className={styles.pageWrapper}>
            <Head>
                <title>Magic Scanner | Dispatch Pro</title>
                <link rel="icon" type="image/svg+xml" href="https://api.iconify.design/material-symbols/document-scanner-rounded.svg?color=%23007aff" />
            </Head>

            <div className={styles.header}>
                <Link href="/pdf" passHref legacyBehavior>
                    <a className={styles.backBtn}><span className="material-icons-round">arrow_back</span> Back</a>
                </Link>
                <h2>Magic Document Scanner</h2>
            </div>

            <div className={styles.mainContainer}>
                <div className={styles.topBar}>
                    <div className={styles.statusGroup}>
                        <span className="material-icons-round" style={{color: '#8b5cf6'}}>document_scanner</span>
                        <span className={styles.statusText}>
                            {!isCvReady ? 'Loading Engine...' : (imageFile ? 'Image Loaded' : 'Awaiting Image')}
                        </span>
                    </div>
                    
                    <div className={styles.actionsGroup}>
                        {!imageFile ? (
                            <label className={styles.primaryBtn} style={{opacity: !isCvReady ? 0.5 : 1, cursor: !isCvReady ? 'not-allowed' : 'pointer'}}>
                                <span className="material-icons-round">add_a_photo</span> Upload Photo
                                <input type="file" accept="image/jpeg, image/png" onChange={handleFileUpload} style={{display: 'none'}} disabled={!isCvReady} />
                            </label>
                        ) : (
                            <>
                                <button className={styles.textBtnDanger} onClick={clearImage}>Clear</button>
                                
                                {!isEnhanced ? (
                                    <button className={styles.enhanceBtn} onClick={applyMagicEnhance} disabled={isProcessing}>
                                        <span className="material-icons-round">auto_fix_high</span> 
                                        {isProcessing ? 'Processing...' : 'Magic Enhance'}
                                    </button>
                                ) : (
                                    <div className={styles.saveActions}>
                                        <input 
                                            type="text" 
                                            className={styles.fileNameInput} 
                                            value={customFileName} 
                                            onChange={(e) => setCustomFileName(e.target.value)} 
                                            placeholder="File Name"
                                        />
                                        <button className={styles.saveBtn} onClick={saveAsPdf} disabled={isProcessing}>
                                            <span className="material-icons-round">picture_as_pdf</span>
                                            {isProcessing ? 'Saving...' : 'Save as PDF'}
                                        </button>
                                    </div>
                                )}
                            </>
                        )}
                    </div>
                </div>

                <div className={styles.workspace}>
                    {!imageFile ? (
                        <div className={styles.uploadZone}>
                            <span className="material-icons-round">document_scanner</span>
                            <p>Upload a dark or shadowy photo of a document.</p>
                            <span className={styles.subtext}>The engine will automatically enhance it to pure black and white.</span>
                        </div>
                    ) : (
                        <div className={styles.previewContainer}>
                            {/* Hidden Image Source for OpenCV to read from */}
                            <img 
                                src={previewUrl} 
                                ref={imageRef} 
                                alt="Raw Upload" 
                                style={{ display: 'none' }} 
                            />
                            
                            {/* Output Canvas */}
                            <div className={styles.canvasWrapper} style={{ display: isEnhanced ? 'block' : 'none' }}>
                                <div className={styles.badge}>Enhanced Result</div>
                                <canvas ref={canvasRef} className={styles.outputCanvas}></canvas>
                            </div>

                            {/* Raw Preview */}
                            {!isEnhanced && (
                                <div className={styles.rawPreviewWrapper}>
                                    <div className={styles.badge}>Raw Photo</div>
                                    <img src={previewUrl} alt="Raw Preview" className={styles.rawImg} />
                                </div>
                            )}
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
}
