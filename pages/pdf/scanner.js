// pages/pdf/scanner.js
import React, { useState, useEffect, useRef } from 'react';
import Head from 'next/head';
import Link from 'next/link';
import { PDFDocument } from 'pdf-lib';
import styles from '../../styles/PdfScanner.module.css';

const FILTERS = [
    { id: 'bw', name: 'B&W Magic', icon: 'contrast' },
    { id: 'magic', name: 'Magic Color', icon: 'auto_fix_high' },
    { id: 'gray', name: 'Grayscale', icon: 'filter_b_and_w' },
    { id: 'original', name: 'Original', icon: 'image' }
];

export default function DocumentScanner() {
    const [imageFile, setImageFile] = useState(null);
    const [previewUrl, setPreviewUrl] = useState(null);
    const [isCvReady, setIsCvReady] = useState(false);
    
    // Processing States
    const [isProcessing, setIsProcessing] = useState(false);
    const [hasDetected, setHasDetected] = useState(false);
    const [activeFilter, setActiveFilter] = useState('bw');
    const [customFileName, setCustomFileName] = useState('Scanned_BOL');

    // Canvas Refs
    const rawImageRef = useRef(null); // Holds the hidden raw <img>
    const warpedCanvasRef = useRef(null); // Hidden canvas holding the cropped/flattened image
    const outputCanvasRef = useRef(null); // Visible canvas showing the final filtered result

    // 1. Load OpenCV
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
                window.cv.onRuntimeInitialized = () => setIsCvReady(true);
            };
            document.body.appendChild(script);
        };
        loadOpenCV();
    }, []);

    // 2. Handle Upload
    const handleFileUpload = (e) => {
        const file = e.target.files[0];
        if (!file || (!file.type.includes('image/jpeg') && !file.type.includes('image/png'))) {
            return alert('Please upload a JPG or PNG image.');
        }
        
        setImageFile(file);
        setPreviewUrl(URL.createObjectURL(file));
        setHasDetected(false);
        setActiveFilter('bw'); // Default to best filter
        setCustomFileName(`Scanned_${file.name.split('.')[0]}`);
        e.target.value = null; 
    };

    const clearImage = () => {
        setImageFile(null);
        setPreviewUrl(null);
        setHasDetected(false);
    };

    // 3. Helper: Sort 4 corners (Top-Left, Top-Right, Bottom-Right, Bottom-Left)
    const sortCorners = (pts) => {
        let cx = 0, cy = 0;
        pts.forEach(p => { cx += p.x; cy += p.y; });
        cx /= 4; cy /= 4;
        
        // Sort by angle from center point
        return pts.sort((a, b) => {
            return Math.atan2(a.y - cy, a.x - cx) - Math.atan2(b.y - cy, b.x - cx);
        });
    };

    // 4. STEP A: Auto-Crop & Perspective Transform (Runs once per image)
    const detectAndWarp = async () => {
        if (!isCvReady || !rawImageRef.current || !warpedCanvasRef.current) return;
        setIsProcessing(true);

        // Wait for image to naturally load in the DOM
        if (rawImageRef.current.complete === false) {
            await new Promise(r => { rawImageRef.current.onload = r; });
        }

        try {
            let src = window.cv.imread(rawImageRef.current);
            let gray = new window.cv.Mat();
            let blurred = new window.cv.Mat();
            let edged = new window.cv.Mat();

            // Find edges
            window.cv.cvtColor(src, gray, window.cv.COLOR_RGBA2GRAY, 0);
            window.cv.GaussianBlur(gray, blurred, new window.cv.Size(5, 5), 0, 0, window.cv.BORDER_DEFAULT);
            window.cv.Canny(blurred, edged, 75, 200);

            // Find contours
            let contours = new window.cv.MatVector();
            let hierarchy = new window.cv.Mat();
            window.cv.findContours(edged, contours, hierarchy, window.cv.RETR_LIST, window.cv.CHAIN_APPROX_SIMPLE);

            // Find the largest 4-point contour (the paper)
            let maxArea = 0;
            let bestApprox = null;

            for (let i = 0; i < contours.size(); ++i) {
                let cnt = contours.get(i);
                let area = window.cv.contourArea(cnt);
                if (area > 1000) {
                    let peri = window.cv.arcLength(cnt, true);
                    let approx = new window.cv.Mat();
                    window.cv.approxPolyDP(cnt, approx, 0.02 * peri, true);
                    
                    if (approx.rows === 4 && area > maxArea) {
                        bestApprox = approx.clone();
                        maxArea = area;
                    }
                    approx.delete();
                }
            }

            let warped = new window.cv.Mat();

            // If we successfully found a document shape, warp it.
            if (bestApprox) {
                let pts = [];
                for (let i = 0; i < 4; i++) {
                    pts.push({ x: bestApprox.data32S[i * 2], y: bestApprox.data32S[i * 2 + 1] });
                }
                
                let orderedPts = sortCorners(pts);
                let tl = orderedPts[0], tr = orderedPts[1], br = orderedPts[2], bl = orderedPts[3];

                // Calculate max width/height for new image
                let widthA = Math.hypot(br.x - bl.x, br.y - bl.y);
                let widthB = Math.hypot(tr.x - tl.x, tr.y - tl.y);
                let maxWidth = Math.max(widthA, widthB);

                let heightA = Math.hypot(tr.x - br.x, tr.y - br.y);
                let heightB = Math.hypot(tl.x - bl.x, tl.y - bl.y);
                let maxHeight = Math.max(heightA, heightB);

                let srcTri = window.cv.matFromArray(4, 1, window.cv.CV_32FC2, [
                    tl.x, tl.y, tr.x, tr.y, br.x, br.y, bl.x, bl.y
                ]);
                let dstTri = window.cv.matFromArray(4, 1, window.cv.CV_32FC2, [
                    0, 0, maxWidth - 1, 0, maxWidth - 1, maxHeight - 1, 0, maxHeight - 1
                ]);

                let M = window.cv.getPerspectiveTransform(srcTri, dstTri);
                window.cv.warpPerspective(src, warped, M, new window.cv.Size(maxWidth, maxHeight));

                srcTri.delete(); dstTri.delete(); M.delete(); bestApprox.delete();
            } else {
                // Fallback: If no document found, just use the original image
                warped = src.clone();
            }

            // Save warped image to hidden canvas for filters to read from
            window.cv.imshow(warpedCanvasRef.current, warped);

            // Cleanup
            src.delete(); gray.delete(); blurred.delete(); edged.delete();
            contours.delete(); hierarchy.delete(); warped.delete();
            
            setHasDetected(true);
            applyFilter('bw'); // Trigger initial filter
        } catch (error) {
            console.error("OpenCV Crop Error:", error);
            alert("Computer vision failed. Please try a clearer photo.");
            setIsProcessing(false);
        }
    };

    // 5. STEP B: Apply Selected Filter
    const applyFilter = (filterId) => {
        if (!isCvReady || !warpedCanvasRef.current || !outputCanvasRef.current) return;
        setActiveFilter(filterId);
        
        try {
            let src = window.cv.imread(warpedCanvasRef.current);
            let dst = new window.cv.Mat();

            if (filterId === 'original') {
                src.copyTo(dst);
            } 
            else if (filterId === 'gray') {
                window.cv.cvtColor(src, dst, window.cv.COLOR_RGBA2GRAY, 0);
            } 
            else if (filterId === 'magic') {
                // Boost Contrast and Brightness slightly
                window.cv.cvtColor(src, dst, window.cv.COLOR_RGBA2RGB, 0);
                window.cv.convertScaleAbs(dst, dst, 1.2, 10);
            } 
            else if (filterId === 'bw') {
                // The ultimate document filter: Adaptive Threshold
                window.cv.cvtColor(src, dst, window.cv.COLOR_RGBA2GRAY, 0);
                window.cv.adaptiveThreshold(dst, dst, 255, window.cv.ADAPTIVE_THRESH_GAUSSIAN_C, window.cv.THRESH_BINARY, 21, 10);
            }

            window.cv.imshow(outputCanvasRef.current, dst);
            src.delete(); dst.delete();
        } catch (error) {
            console.error("OpenCV Filter Error:", error);
        }
        setIsProcessing(false);
    };

    // Auto-run detection when an image is loaded
    useEffect(() => {
        if (imageFile && isCvReady) {
            detectAndWarp();
        }
    }, [imageFile, isCvReady]);

    // 6. Convert final Output Canvas to Standard US Letter PDF
    const saveAsPdf = async () => {
        if (!hasDetected || !outputCanvasRef.current) return;
        
        setIsProcessing(true);
        try {
            const finalDataUrl = outputCanvasRef.current.toDataURL('image/jpeg', 0.95);
            const res = await fetch(finalDataUrl);
            const imageBytes = await res.arrayBuffer();

            const pdfDoc = await PDFDocument.create();
            const pdfImage = await pdfDoc.embedJpg(imageBytes);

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
                            {!isCvReady ? 'Loading AI Engine...' : (imageFile ? 'Document Processed' : 'Awaiting Image')}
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
                                
                                <div className={styles.saveActions}>
                                    <input 
                                        type="text" 
                                        className={styles.fileNameInput} 
                                        value={customFileName} 
                                        onChange={(e) => setCustomFileName(e.target.value)} 
                                        placeholder="File Name"
                                    />
                                    <button className={styles.saveBtn} onClick={saveAsPdf} disabled={isProcessing || !hasDetected}>
                                        <span className="material-icons-round">picture_as_pdf</span>
                                        {isProcessing ? 'Saving...' : 'Save Document'}
                                    </button>
                                </div>
                            </>
                        )}
                    </div>
                </div>

                <div className={styles.workspace}>
                    {!imageFile ? (
                        <div className={styles.uploadZone}>
                            <span className="material-icons-round">document_scanner</span>
                            <p>Upload a messy, dark, or angled photo of a document.</p>
                            <span className={styles.subtext}>The engine will auto-crop and flatten it instantly.</span>
                        </div>
                    ) : (
                        <div className={styles.previewContainer}>
                            
                            {/* Hidden Image Source & Hidden Warped Buffer */}
                            <img src={previewUrl} ref={rawImageRef} alt="Raw" style={{ display: 'none' }} />
                            <canvas ref={warpedCanvasRef} style={{ display: 'none' }}></canvas>
                            
                            {/* Visual Output */}
                            <div className={styles.canvasWrapper} style={{ display: hasDetected ? 'block' : 'none' }}>
                                <canvas ref={outputCanvasRef} className={styles.outputCanvas}></canvas>
                                
                                {/* Filter Selector Dock */}
                                <div className={styles.filterDock}>
                                    {FILTERS.map(f => (
                                        <button 
                                            key={f.id} 
                                            className={`${styles.filterBtn} ${activeFilter === f.id ? styles.activeFilter : ''}`}
                                            onClick={() => applyFilter(f.id)}
                                        >
                                            <span className="material-icons-round">{f.icon}</span>
                                            {f.name}
                                        </button>
                                    ))}
                                </div>
                            </div>

                            {!hasDetected && (
                                <div className={styles.loadingStateLarge}>
                                    <span className="material-icons-round" style={{animation: 'spin 1.5s linear infinite'}}>sync</span>
                                    <span>Scanning boundaries & warping perspective...</span>
                                </div>
                            )}
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
}
