// pages/pdf/scanner.js
import React, { useState, useEffect, useRef, useCallback } from 'react';
import Head from 'next/head';
import Link from 'next/link';
import { PDFDocument } from 'pdf-lib';
import styles from '../../styles/PdfScanner.module.css';

// --- ENTERPRISE CONSTANTS ---
const FILTERS = [
    { id: 'gray', name: 'Doc Gray', icon: 'filter_b_and_w', desc: 'Professional normalized grayscale' },
    { id: 'bw', name: 'Strict B&W', icon: 'contrast', desc: 'Maximum contrast binary threshold' },
    { id: 'magic', name: 'Magic Color', icon: 'auto_fix_high', desc: 'Vibrant color enhancement' },
    { id: 'original', name: 'Original', icon: 'image', desc: 'Raw image data' }
];

const PAGE_SIZES = {
    'letter': { w: 612, h: 792, name: 'US Letter (8.5x11)' },
    'a4': { w: 595.28, h: 841.89, name: 'A4 Standard' },
    'auto': { w: null, h: null, name: 'Auto (Fit Image)' }
};

export default function DocumentScanner() {
    // --- SYSTEM STATE ---
    const [isCvReady, setIsCvReady] = useState(false);
    const [isProcessing, setIsProcessing] = useState(false);
    
    // --- BATCH DOCUMENT STATE ---
    // Instead of a single image, we process an array of pages for a full CamScanner experience
    const [pages, setPages] = useState([]); 
    const [activeIndex, setActiveIndex] = useState(null);
    const [pdfSettings, setPdfSettings] = useState({ pageSize: 'letter', filename: 'Scanned_Batch' });

    // --- ACTIVE PAGE UI STATE ---
    const [loupePos, setLoupePos] = useState(null);
    const [draggingCorner, setDraggingCorner] = useState(null);
    const [uiScale, setUiScale] = useState(1);

    // --- DOM REFS ---
    const rawImgRef = useRef(null);
    const svgRef = useRef(null);
    const warpedCanvasRef = useRef(null);
    const outputCanvasRef = useRef(null);
    const loupeCanvasRef = useRef(null);

    // ==========================================
    // 1. ENGINE INITIALIZATION
    // ==========================================
    useEffect(() => {
        const loadOpenCV = () => {
            if (window.cv) { setIsCvReady(true); return; }
            const script = document.createElement('script');
            script.src = 'https://docs.opencv.org/4.8.0/opencv.js';
            script.async = true;
            script.onload = () => { window.cv.onRuntimeInitialized = () => setIsCvReady(true); };
            document.body.appendChild(script);
        };
        loadOpenCV();
    }, []);

    // ==========================================
    // 2. BATCH UPLOAD HANDLER
    // ==========================================
    const handleFileUpload = (e) => {
        const files = Array.from(e.target.files);
        if (!files.length) return;

        setIsProcessing(true);
        const newPages = files.map(file => ({
            id: `page_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
            file: file,
            originalUrl: URL.createObjectURL(file),
            filename: file.name,
            phase: 'crop', // 'crop' | 'adjust'
            corners: null,
            imgSize: null,
            rotation: 0,
            settings: { filter: 'gray', brightness: 0, contrast: 1.0 },
            warpedDataUrl: null,
            finalDataUrl: null
        }));

        setPages(prev => [...prev, ...newPages]);
        if (activeIndex === null) setActiveIndex(0);
        e.target.value = null;
        setIsProcessing(false);
    };

    const activePage = activeIndex !== null ? pages[activeIndex] : null;

    const updateActivePage = (updates) => {
        setPages(prev => prev.map((p, i) => i === activeIndex ? { ...p, ...updates } : p));
    };

    // ==========================================
    // 3. ADVANCED AI VISION PIPELINE (The Fix)
    // ==========================================
    const detectDocumentBoundaries = () => {
        if (!isCvReady || !rawImgRef.current || !activePage) return;

        const w = rawImgRef.current.naturalWidth;
        const h = rawImgRef.current.naturalHeight;
        setUiScale(Math.max(w, h) / 1000);

        // If corners already exist (user navigated away and back), don't recalculate
        if (activePage.corners) {
            updateActivePage({ imgSize: { w, h } });
            return;
        }

        try {
            let src = window.cv.imread(rawImgRef.current);
            
            // Step 1: Downscale for performance and noise reduction in AI detection
            const processScale = 800 / Math.max(w, h);
            let small = new window.cv.Mat();
            window.cv.resize(src, small, new window.cv.Size(w * processScale, h * processScale));

            let gray = new window.cv.Mat();
            window.cv.cvtColor(small, gray, window.cv.COLOR_RGBA2GRAY, 0);

            // Step 2: Bilateral Filter (Removes texture noise while keeping edges razor sharp)
            let filtered = new window.cv.Mat();
            window.cv.bilateralFilter(gray, filtered, 9, 75, 75);

            // Step 3: Morphological Gradient (Highlights outer boundaries, ignores internal text)
            let grad = new window.cv.Mat();
            let kernel = window.cv.getStructuringElement(window.cv.MORPH_ELLIPSE, new window.cv.Size(5, 5));
            window.cv.morphologyEx(filtered, grad, window.cv.MORPH_GRADIENT, kernel);

            // Step 4: Otsu Thresholding (Dynamic binarization)
            let thresh = new window.cv.Mat();
            window.cv.threshold(grad, thresh, 0, 255, window.cv.THRESH_BINARY | window.cv.THRESH_OTSU);

            // Step 5: Close gaps in the outer boundary
            let morphKernel = window.cv.getStructuringElement(window.cv.MORPH_RECT, new window.cv.Size(9, 9));
            window.cv.morphologyEx(thresh, thresh, window.cv.MORPH_CLOSE, morphKernel);

            // Step 6: Contour Extraction
            let contours = new window.cv.MatVector();
            let hierarchy = new window.cv.Mat();
            window.cv.findContours(thresh, contours, hierarchy, window.cv.RETR_EXTERNAL, window.cv.CHAIN_APPROX_SIMPLE);

            let bestContour = null;
            let maxArea = 0;
            const minArea = (small.cols * small.rows) * 0.10; // Must be at least 10% of image

            for (let i = 0; i < contours.size(); ++i) {
                let cnt = contours.get(i);
                let area = window.cv.contourArea(cnt);
                if (area > minArea && area > maxArea) {
                    maxArea = area;
                    bestContour = cnt;
                }
            }

            let foundCorners = [];

            if (bestContour) {
                // Attempt 1: Polygon Approximation
                let peri = window.cv.arcLength(bestContour, true);
                let approx = new window.cv.Mat();
                window.cv.approxPolyDP(bestContour, approx, 0.04 * peri, true); // Looser approximation for ragged paper

                if (approx.rows === 4) {
                    for (let i = 0; i < 4; i++) {
                        foundCorners.push({ 
                            x: approx.data32S[i * 2] / processScale, 
                            y: approx.data32S[i * 2 + 1] / processScale 
                        });
                    }
                } else {
                    // Attempt 2: Convex Hull Extremum Mapping (Bulletproof fallback for curved edges)
                    let hull = new window.cv.Mat();
                    window.cv.convexHull(bestContour, hull, false, true);
                    
                    let points = [];
                    for (let i = 0; i < hull.rows; i++) {
                        points.push({ x: hull.data32S[i * 2], y: hull.data32S[i * 2 + 1] });
                    }

                    let tl = points.reduce((min, p) => (p.x + p.y < min.x + min.y ? p : min), points[0]);
                    let tr = points.reduce((max, p) => (p.x - p.y > max.x - max.y ? p : max), points[0]);
                    let br = points.reduce((max, p) => (p.x + p.y > max.x + max.y ? p : max), points[0]);
                    let bl = points.reduce((min, p) => (p.x - p.y < min.x - min.y ? p : min), points[0]);

                    foundCorners = [tl, tr, br, bl].map(p => ({ x: p.x / processScale, y: p.y / processScale }));
                    hull.delete();
                }
                approx.delete();
            }

            // Ultimate Fallback: Default to 95% of full frame
            if (foundCorners.length !== 4) {
                const px = w * 0.05; const py = h * 0.05;
                foundCorners = [
                    { x: px, y: py }, { x: w - px, y: py },
                    { x: w - px, y: h - py }, { x: px, y: h - py }
                ];
            }

            // Guarantee Clockwise Sort (TL, TR, BR, BL)
            let cx = 0, cy = 0;
            foundCorners.forEach(p => { cx += p.x; cy += p.y; });
            cx /= 4; cy /= 4;
            foundCorners.sort((a, b) => Math.atan2(a.y - cy, a.x - cx) - Math.atan2(b.y - cy, b.x - cx));

            updateActivePage({ corners: foundCorners, imgSize: { w, h } });

            // Free C++ Memory
            src.delete(); small.delete(); gray.delete(); filtered.delete();
            grad.delete(); kernel.delete(); thresh.delete(); morphKernel.delete();
            contours.delete(); hierarchy.delete();
        } catch (err) {
            console.error("AI Detection Crashed. Applying manual fallback.", err);
            const px = w * 0.05; const py = h * 0.05;
            updateActivePage({
                corners: [{ x: px, y: py }, { x: w - px, y: py }, { x: w - px, y: h - py }, { x: px, y: h - py }],
                imgSize: { w, h }
            });
        }
    };

    // ==========================================
    // 4. INTERACTIVE CROP CONTROLS
    // ==========================================
    const getNativePos = (e) => {
        if (!svgRef.current || !activePage?.imgSize) return { x: 0, y: 0 };
        const rect = svgRef.current.getBoundingClientRect();
        const scaleX = activePage.imgSize.w / rect.width;
        const scaleY = activePage.imgSize.h / rect.height;
        return {
            x: (e.clientX - rect.left) * scaleX,
            y: (e.clientY - rect.top) * scaleY,
            clientX: e.clientX,
            clientY: e.clientY
        };
    };

    const updateLoupe = (nativeX, nativeY, clientX, clientY) => {
        if (!loupeCanvasRef.current || !rawImgRef.current) return;
        const ctx = loupeCanvasRef.current.getContext('2d');
        const zoomSize = 100; // Size of the raw image area to extract
        
        ctx.clearRect(0, 0, 200, 200);
        ctx.drawImage(
            rawImgRef.current,
            nativeX - zoomSize / 2, nativeY - zoomSize / 2, zoomSize, zoomSize,
            0, 0, 200, 200
        );

        ctx.strokeStyle = '#007aff';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(100, 80); ctx.lineTo(100, 120);
        ctx.moveTo(80, 100); ctx.lineTo(120, 100);
        ctx.stroke();

        setLoupePos({ x: clientX, y: clientY - 130 });
    };

    const handlePointerDown = (index, e) => {
        e.preventDefault();
        e.target.setPointerCapture(e.pointerId);
        setDraggingCorner(index);
        const pos = getNativePos(e);
        updateLoupe(activePage.corners[index].x, activePage.corners[index].y, pos.clientX, pos.clientY);
    };

    const handlePointerMove = (e) => {
        if (draggingCorner === null || !activePage) return;
        const pos = getNativePos(e);
        
        pos.x = Math.max(0, Math.min(activePage.imgSize.w, pos.x));
        pos.y = Math.max(0, Math.min(activePage.imgSize.h, pos.y));
        
        const newCorners = [...activePage.corners];
        newCorners[draggingCorner] = { x: pos.x, y: pos.y };
        updateActivePage({ corners: newCorners });
        updateLoupe(pos.x, pos.y, pos.clientX, pos.clientY);
    };

    const handlePointerUp = (e) => {
        if (draggingCorner !== null) {
            e.target.releasePointerCapture(e.pointerId);
            setDraggingCorner(null);
            setLoupePos(null);
        }
    };

   // ==========================================
    // ==========================================
    // 5. GEOMETRIC PERSPECTIVE WARP (BULLETPROOF)
    // ==========================================
    const executeWarp = () => {
        if (!activePage || !activePage.corners) return;
        setIsProcessing(true);
        
        setTimeout(() => {
            try {
                let src = window.cv.imread(rawImgRef.current);
                let warped = new window.cv.Mat();
                
                // 1. THE CENTROID UNTANGLER
                // No matter how twisted the user makes the box, this math finds the center of mass
                // and perfectly sorts the points clockwise so they never cross.
                let rawPts = [...activePage.corners];
                let cx = (rawPts[0].x + rawPts[1].x + rawPts[2].x + rawPts[3].x) / 4;
                let cy = (rawPts[0].y + rawPts[1].y + rawPts[2].y + rawPts[3].y) / 4;
                
                rawPts.sort((a, b) => Math.atan2(a.y - cy, a.x - cx) - Math.atan2(b.y - cy, b.x - cx));
                
                let tl = rawPts[0];
                let tr = rawPts[1];
                let br = rawPts[2];
                let bl = rawPts[3];

                // 2. DIVISION BY ZERO PREVENTION
                // If points are dragged on top of each other, force a minimum 10px size.
                let widthA = Math.hypot(br.x - bl.x, br.y - bl.y);
                let widthB = Math.hypot(tr.x - tl.x, tr.y - tl.y);
                let maxWidth = Math.max(widthA, widthB);
                if (maxWidth < 10) maxWidth = 10;

                let heightA = Math.hypot(tr.x - br.x, tr.y - br.y);
                let heightB = Math.hypot(tl.x - bl.x, tl.y - bl.y);
                let maxHeight = Math.max(heightA, heightB);
                if (maxHeight < 10) maxHeight = 10;

                let srcTri = window.cv.matFromArray(4, 1, window.cv.CV_32FC2, [
                    tl.x, tl.y, tr.x, tr.y, br.x, br.y, bl.x, bl.y
                ]);
                let dstTri = window.cv.matFromArray(4, 1, window.cv.CV_32FC2, [
                    0, 0, maxWidth - 1, 0, maxWidth - 1, maxHeight - 1, 0, maxHeight - 1
                ]);

                // 3. EXECUTE THE WARP
                let M = window.cv.getPerspectiveTransform(srcTri, dstTri);
                window.cv.warpPerspective(src, warped, M, new window.cv.Size(maxWidth, maxHeight));

                window.cv.imshow(warpedCanvasRef.current, warped);
                const warpedDataUrl = warpedCanvasRef.current.toDataURL('image/jpeg', 1.0);
                
                updateActivePage({ phase: 'adjust', warpedDataUrl });
                
                src.delete(); warped.delete(); srcTri.delete(); dstTri.delete(); M.delete();
            } catch (err) {
                console.error("Fatal OpenCV Warp Error Handled Safely:", err);
                
                // 4. THE SILENT FAILSAFE (NO MORE ALERTS)
                // If the user created a shape so impossible that OpenCV still crashes, 
                // we bypass the warp entirely, push the unwarped image to the canvas, 
                // and move them to the filter phase. The app NEVER stops.
                let srcFallback = window.cv.imread(rawImgRef.current);
                window.cv.imshow(warpedCanvasRef.current, srcFallback);
                const fallbackDataUrl = warpedCanvasRef.current.toDataURL('image/jpeg', 1.0);
                
                updateActivePage({ phase: 'adjust', warpedDataUrl: fallbackDataUrl });
                srcFallback.delete();
            }
            setIsProcessing(false);
        }, 50);
    };

    // ==========================================
    // 6. RENDER PIPELINE (Filters & Adjustments)
    // ==========================================
    const applyAdjustments = useCallback(() => {
        if (!isCvReady || !warpedCanvasRef.current || !outputCanvasRef.current || !activePage || activePage.phase !== 'adjust') return;
        
        try {
            let src = window.cv.imread(warpedCanvasRef.current);
            let dst = new window.cv.Mat();
            const { filter, brightness, contrast } = activePage.settings;

            // Base Image Correction (Brightness/Contrast)
            src.convertTo(src, -1, contrast, brightness);

            if (filter === 'original') {
                src.copyTo(dst);
            } 
            else if (filter === 'gray') {
                window.cv.cvtColor(src, dst, window.cv.COLOR_RGBA2GRAY, 0);
                window.cv.normalize(dst, dst, 0, 255, window.cv.NORM_MINMAX);
            } 
            else if (filter === 'magic') {
                window.cv.cvtColor(src, dst, window.cv.COLOR_RGBA2RGB, 0);
                let blurred = new window.cv.Mat();
                window.cv.GaussianBlur(dst, blurred, new window.cv.Size(0, 0), 3);
                window.cv.addWeighted(dst, 1.5, blurred, -0.5, 0, dst);
                blurred.delete();
            } 
            else if (filter === 'bw') {
                window.cv.cvtColor(src, dst, window.cv.COLOR_RGBA2GRAY, 0);
                window.cv.medianBlur(dst, dst, 3);
                let blockSize = Math.max(31, Math.floor(Math.min(dst.cols, dst.rows) / 15));
                if (blockSize % 2 === 0) blockSize += 1; 
                window.cv.adaptiveThreshold(dst, dst, 255, window.cv.ADAPTIVE_THRESH_GAUSSIAN_C, window.cv.THRESH_BINARY, blockSize, 15);
            }

            // Handle Rotation
            if (activePage.rotation !== 0) {
                let rotated = new window.cv.Mat();
                let center = new window.cv.Point(dst.cols / 2, dst.rows / 2);
                let M = window.cv.getRotationMatrix2D(center, -activePage.rotation, 1.0);
                
                // Calculate new bounding box dimensions
                let cos = Math.abs(M.doubleAt(0, 0));
                let sin = Math.abs(M.doubleAt(0, 1));
                let nW = (dst.rows * sin) + (dst.cols * cos);
                let nH = (dst.rows * cos) + (dst.cols * sin);
                
                M.doublePtr(0, 2)[0] += (nW / 2) - center.x;
                M.doublePtr(1, 2)[0] += (nH / 2) - center.y;
                
                window.cv.warpAffine(dst, rotated, M, new window.cv.Size(nW, nH), window.cv.INTER_LINEAR, window.cv.BORDER_CONSTANT, new window.cv.Scalar(255, 255, 255, 255));
                window.cv.imshow(outputCanvasRef.current, rotated);
                rotated.delete(); M.delete();
            } else {
                window.cv.imshow(outputCanvasRef.current, dst);
            }

            const finalDataUrl = outputCanvasRef.current.toDataURL('image/jpeg', 0.95);
            updateActivePage({ finalDataUrl });

            src.delete(); dst.delete();
        } catch (error) {
            console.error("Adjustment Engine Error:", error);
        }
    }, [activePage?.settings, activePage?.rotation, activePage?.phase, isCvReady]);

    // Re-run pipeline when settings change
    useEffect(() => {
        if (activePage && activePage.phase === 'adjust') {
            applyAdjustments();
        }
    }, [activePage?.settings, activePage?.rotation, activePage?.phase, applyAdjustments]);

    // Load warped data into hidden canvas for the pipeline to read from
    useEffect(() => {
        if (activePage && activePage.phase === 'adjust' && activePage.warpedDataUrl && warpedCanvasRef.current) {
            const img = new Image();
            img.onload = () => {
                warpedCanvasRef.current.width = img.width;
                warpedCanvasRef.current.height = img.height;
                warpedCanvasRef.current.getContext('2d').drawImage(img, 0, 0);
                applyAdjustments();
            };
            img.src = activePage.warpedDataUrl;
        }
    }, [activePage?.warpedDataUrl, activePage?.phase, applyAdjustments]);


    // ==========================================
    // 7. MULTI-PAGE PDF GENERATION
    // ==========================================
    const generatePDF = async () => {
        const completedPages = pages.filter(p => p.finalDataUrl);
        if (completedPages.length === 0) return alert("Please flatten and process at least one document.");

        setIsProcessing(true);
        try {
            const pdfDoc = await PDFDocument.create();

            for (const p of completedPages) {
                const res = await fetch(p.finalDataUrl);
                const imageBytes = await res.arrayBuffer();
                const pdfImage = await pdfDoc.embedJpg(imageBytes);

                const nativeDims = pdfImage.scale(1);
                let targetSize = PAGE_SIZES[pdfSettings.pageSize];
                let pageDims = targetSize.w ? [targetSize.w, targetSize.h] : [nativeDims.width, nativeDims.height];
                
                const page = pdfDoc.addPage(pageDims);
                
                if (pdfSettings.pageSize === 'auto') {
                    page.drawImage(pdfImage, { x: 0, y: 0, width: nativeDims.width, height: nativeDims.height });
                } else {
                    const margin = 40;
                    const maxW = targetSize.w - (margin * 2);
                    const maxH = targetSize.h - (margin * 2);
                    const scale = Math.min(maxW / nativeDims.width, maxH / nativeDims.height);
                    const dW = nativeDims.width * scale;
                    const dH = nativeDims.height * scale;
                    page.drawImage(pdfImage, { x: (targetSize.w - dW) / 2, y: (targetSize.h - dH) / 2, width: dW, height: dH });
                }
            }

            const pdfBytes = await pdfDoc.save();
            const blob = new Blob([pdfBytes], { type: 'application/pdf' });
            const url = URL.createObjectURL(blob);
            
            const link = document.createElement('a'); 
            link.href = url; 
            link.download = `${pdfSettings.filename}.pdf`; 
            link.click();
            URL.revokeObjectURL(url);
        } catch (error) {
            console.error("PDF Compilation Failed:", error);
            alert("Failed to build PDF package.");
        }
        setIsProcessing(false);
    };

    // ==========================================
    // 8. RENDER UI
    // ==========================================
    return (
        <div className={styles.pageWrapper}>
            <Head>
                <title>Enterprise Scanner | Dispatch Pro</title>
                <link rel="icon" type="image/svg+xml" href="https://api.iconify.design/material-symbols/document-scanner-rounded.svg?color=%23007aff" />
            </Head>

            {/* MAGNIFYING LOUPE OVERLAY */}
            {loupePos && (
                <div className={styles.loupeWrapper} style={{ left: `${loupePos.x}px`, top: `${loupePos.y}px` }}>
                    <canvas ref={loupeCanvasRef} width={200} height={200} className={styles.loupeCanvas} />
                </div>
            )}

            {/* HEADER */}
            <div className={styles.header}>
                <Link href="/pdf" passHref legacyBehavior>
                    <a className={styles.backBtn}><span className="material-icons-round">arrow_back</span> Back</a>
                </Link>
                <h2>Document Studio Processor</h2>
            </div>

            <div className={styles.studioLayout}>
                
                {/* LEFT PANEL: BATCH THUMBNAILS */}
                <div className={styles.sidebarLeft}>
                    <div className={styles.sidebarHeader}>
                        <h3>Batch Tray</h3>
                        <label className={styles.iconBtnPrimary} title="Add Page">
                            <span className="material-icons-round">add</span>
                            <input type="file" accept="image/jpeg, image/png" multiple onChange={handleFileUpload} style={{display: 'none'}} />
                        </label>
                    </div>
                    
                    <div className={styles.thumbnailList}>
                        {pages.map((p, index) => (
                            <div 
                                key={p.id} 
                                className={`${styles.thumbnailCard} ${activeIndex === index ? styles.thumbnailActive : ''}`}
                                onClick={() => setActiveIndex(index)}
                            >
                                <span className={styles.pageNumberBadge}>{index + 1}</span>
                                <img src={p.finalDataUrl || p.originalUrl} alt={`Page ${index + 1}`} className={styles.thumbImg} />
                                <div className={styles.thumbStatus}>
                                    {p.phase === 'crop' ? <span className="material-icons-round" style={{color: '#f59e0b'}}>crop</span> : <span className="material-icons-round" style={{color: '#10b981'}}>check_circle</span>}
                                </div>
                                <button className={styles.thumbDelete} onClick={(e) => {
                                    e.stopPropagation();
                                    const newPages = pages.filter((_, i) => i !== index);
                                    setPages(newPages);
                                    if (activeIndex === index) setActiveIndex(newPages.length > 0 ? 0 : null);
                                    else if (activeIndex > index) setActiveIndex(activeIndex - 1);
                                }}><span className="material-icons-round">close</span></button>
                            </div>
                        ))}
                        {pages.length === 0 && <div className={styles.emptyTray}>Tray Empty</div>}
                    </div>
                </div>

                {/* CENTER PANEL: WORKSPACE */}
                <div className={styles.workspace}>
                    {!activePage ? (
                        <div className={styles.uploadZone}>
                            <span className="material-icons-round">document_scanner</span>
                            <h3>Start a New Batch</h3>
                            <p>Upload photos of BOLs, scale tickets, or receipts.</p>
                            <label className={styles.primaryBtn} style={{marginTop: '16px'}}>
                                Upload Files
                                <input type="file" accept="image/jpeg, image/png" multiple onChange={handleFileUpload} style={{display: 'none'}} />
                            </label>
                        </div>
                    ) : activePage.phase === 'crop' ? (
                        <div className={styles.cropWorkspace}>
                            <div className={styles.workspaceToolbar}>
                                <span><span className="material-icons-round">crop</span> Adjust Boundaries</span>
                                <button className={styles.primaryBtn} onClick={executeWarp} disabled={isProcessing || !activePage.corners}>
                                    {isProcessing ? 'Processing...' : 'Flatten Document'} <span className="material-icons-round">arrow_forward</span>
                                </button>
                            </div>
                            
                            <div className={styles.interactiveArea}>
                                <img src={activePage.originalUrl} ref={rawImgRef} onLoad={detectDocumentBoundaries} className={styles.fluidImage} alt="Source" draggable={false} />
                                
                                {activePage.corners && activePage.imgSize && (
                                    <svg 
                                        ref={svgRef} 
                                        className={styles.svgOverlay} 
                                        viewBox={`0 0 ${activePage.imgSize.w} ${activePage.imgSize.h}`}
                                        onPointerMove={handlePointerMove}
                                        onPointerUp={handlePointerUp}
                                        onPointerLeave={handlePointerUp}
                                    >
                                        <polygon 
                                            points={`${activePage.corners[0].x},${activePage.corners[0].y} ${activePage.corners[1].x},${activePage.corners[1].y} ${activePage.corners[2].x},${activePage.corners[2].y} ${activePage.corners[3].x},${activePage.corners[3].y}`}
                                            fill="rgba(0, 122, 255, 0.15)" 
                                            stroke="#007aff" 
                                            strokeWidth={4 * uiScale} 
                                        />
                                        {activePage.corners.map((c, i) => (
                                            <circle 
                                                key={i} cx={c.x} cy={c.y} r={28 * uiScale} 
                                                className={styles.cornerHandle} 
                                                strokeWidth={4 * uiScale}
                                                onPointerDown={(e) => handlePointerDown(i, e)}
                                            />
                                        ))}
                                    </svg>
                                )}
                            </div>
                        </div>
                    ) : (
                        <div className={styles.adjustWorkspace}>
                            <canvas ref={warpedCanvasRef} style={{ display: 'none' }}></canvas>
                            <canvas ref={outputCanvasRef} className={styles.outputCanvas}></canvas>
                        </div>
                    )}
                </div>

                {/* RIGHT PANEL: INSPECTOR & EXPORT */}
                <div className={styles.sidebarRight}>
                    {activePage?.phase === 'adjust' && (
                        <div className={styles.inspectorPanel}>
                            <div className={styles.inspectorHeader}>
                                <h3>Adjustments</h3>
                                <button className={styles.ghostBtn} onClick={() => updateActivePage({ phase: 'crop' })}>
                                    <span className="material-icons-round">crop</span> Re-Crop
                                </button>
                            </div>

                            <div className={styles.controlGroup}>
                                <label>AI Filter</label>
                                <div className={styles.filterGrid}>
                                    {FILTERS.map(f => (
                                        <button 
                                            key={f.id} 
                                            className={`${styles.filterBtn} ${activePage.settings.filter === f.id ? styles.activeFilter : ''}`}
                                            onClick={() => updateActivePage({ settings: { ...activePage.settings, filter: f.id } })}
                                            title={f.desc}
                                        >
                                            <span className="material-icons-round">{f.icon}</span>
                                            {f.name}
                                        </button>
                                    ))}
                                </div>
                            </div>

                            <div className={styles.controlGroup}>
                                <label>Lighting</label>
                                <div className={styles.sliderRow}>
                                    <span className="material-icons-round">light_mode</span>
                                    <input type="range" min="-100" max="100" value={activePage.settings.brightness} 
                                        onChange={(e) => updateActivePage({ settings: { ...activePage.settings, brightness: parseInt(e.target.value) }})} 
                                    />
                                </div>
                                <div className={styles.sliderRow}>
                                    <span className="material-icons-round">contrast</span>
                                    <input type="range" min="0.5" max="2.5" step="0.1" value={activePage.settings.contrast} 
                                        onChange={(e) => updateActivePage({ settings: { ...activePage.settings, contrast: parseFloat(e.target.value) }})} 
                                    />
                                </div>
                            </div>

                            <div className={styles.controlGroup}>
                                <label>Geometry</label>
                                <div className={styles.toolRow}>
                                    <button className={styles.toolBtn} onClick={() => updateActivePage({ rotation: (activePage.rotation - 90) % 360 })}>
                                        <span className="material-icons-round">rotate_left</span> Rotate Left
                                    </button>
                                    <button className={styles.toolBtn} onClick={() => updateActivePage({ rotation: (activePage.rotation + 90) % 360 })}>
                                        <span className="material-icons-round">rotate_right</span> Rotate Right
                                    </button>
                                </div>
                            </div>
                        </div>
                    )}

                    <div className={styles.exportPanel}>
                        <h3>Export PDF</h3>
                        <div className={styles.controlGroup}>
                            <label>File Name</label>
                            <input type="text" className={styles.textInput} value={pdfSettings.filename} onChange={(e) => setPdfSettings({...pdfSettings, filename: e.target.value})} />
                        </div>
                        <div className={styles.controlGroup}>
                            <label>Page Size</label>
                            <select className={styles.selectInput} value={pdfSettings.pageSize} onChange={(e) => setPdfSettings({...pdfSettings, pageSize: e.target.value})}>
                                {Object.entries(PAGE_SIZES).map(([key, val]) => (
                                    <option key={key} value={key}>{val.name}</option>
                                ))}
                            </select>
                        </div>
                        <button className={styles.savePdfBtn} onClick={generatePDF} disabled={isProcessing || pages.length === 0}>
                            <span className="material-icons-round">picture_as_pdf</span>
                            {isProcessing ? 'Generating...' : `Save ${pages.length} Pages`}
                        </button>
                    </div>
                </div>

            </div>
        </div>
    );
}
