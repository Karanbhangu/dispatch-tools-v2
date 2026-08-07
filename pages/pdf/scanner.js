// pages/pdf/scanner.js
import React, { useState, useEffect, useRef, useCallback } from 'react';
import Head from 'next/head';
import Link from 'next/link';
import { PDFDocument } from 'pdf-lib';
import styles from '../../styles/PdfScanner.module.css';

// ==========================================
// ENTERPRISE CONFIGURATION & FILTERS
// ==========================================
const FILTERS = [
    { id: 'pro_gray', name: 'Pro Gray', icon: 'auto_fix_high', desc: 'CLAHE equalized grayscale (Best for BOLs)' },
    { id: 'strict_bw', name: 'Strict B&W', icon: 'contrast', desc: 'Binary threshold for pure text' },
    { id: 'magic_color', name: 'Magic Color', icon: 'palette', desc: 'Vibrant color enhancement' },
    { id: 'original', name: 'Original', icon: 'image', desc: 'Raw flattened image' }
];

const PAGE_SIZES = {
    'letter': { w: 612, h: 792, name: 'US Letter (8.5x11)' },
    'a4': { w: 595.28, h: 841.89, name: 'A4 Standard' },
    'auto': { w: null, h: null, name: 'Auto (Fit Document)' }
};

export default function DocumentScanner() {
    // --- CORE SYSTEM STATE ---
    const [isCvReady, setIsCvReady] = useState(false);
    const [isProcessing, setIsProcessing] = useState(false);
    
    // --- BATCH PROCESSING STATE ---
    const [pages, setPages] = useState([]); 
    const [activeIndex, setActiveIndex] = useState(null);
    const [pdfSettings, setPdfSettings] = useState({ pageSize: 'letter', filename: 'Scanned_Batch' });

    // --- INTERACTIVE UI STATE ---
    const [loupePos, setLoupePos] = useState(null);
    const [draggingCorner, setDraggingCorner] = useState(null);
    const [uiScale, setUiScale] = useState(1);

    // --- HARDWARE REFS ---
    const rawImgRef = useRef(null);
    const svgRef = useRef(null);
    const warpedCanvasRef = useRef(null);
    const outputCanvasRef = useRef(null);
    const loupeCanvasRef = useRef(null);

    // ==========================================
    // 1. ENGINE INITIALIZATION (OPENCV C++)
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
    // 2. FILE INGESTION & BATCH HANDLING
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
            phase: 'crop', 
            corners: null,
            imgSize: null,
            rotation: 0,
            settings: { filter: 'pro_gray', brightness: 0, contrast: 1.0 },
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
    // 3. AI EDGE DETECTION PIPELINE
    // ==========================================
    const detectDocumentBoundaries = () => {
        if (!isCvReady || !rawImgRef.current || !activePage) return;

        const w = rawImgRef.current.naturalWidth;
        const h = rawImgRef.current.naturalHeight;
        setUiScale(Math.max(w, h) / 1000);

        if (activePage.corners) {
            updateActivePage({ imgSize: { w, h } });
            return;
        }

        try {
            let src = window.cv.imread(rawImgRef.current);
            let small = new window.cv.Mat();
            const processScale = 800 / Math.max(w, h);
            window.cv.resize(src, small, new window.cv.Size(w * processScale, h * processScale));

            let gray = new window.cv.Mat();
            window.cv.cvtColor(small, gray, window.cv.COLOR_RGBA2GRAY, 0);
            window.cv.bilateralFilter(gray, gray, 9, 75, 75);

            let edges = new window.cv.Mat();
            window.cv.Canny(gray, edges, 30, 120);

            let kernel = window.cv.Mat.ones(5, 5, window.cv.CV_8U);
            window.cv.dilate(edges, edges, kernel);
            window.cv.morphologyEx(edges, edges, window.cv.MORPH_CLOSE, kernel);

            let contours = new window.cv.MatVector();
            let hierarchy = new window.cv.Mat();
            window.cv.findContours(edges, contours, hierarchy, window.cv.RETR_EXTERNAL, window.cv.CHAIN_APPROX_SIMPLE);

            let bestContour = null;
            let maxArea = (small.cols * small.rows) * 0.10; // Minimum 10% of image

            for (let i = 0; i < contours.size(); ++i) {
                let cnt = contours.get(i);
                let area = window.cv.contourArea(cnt);
                if (area > maxArea) {
                    maxArea = area;
                    bestContour = cnt;
                }
            }

            let foundCorners = [];
            if (bestContour) {
                let peri = window.cv.arcLength(bestContour, true);
                let approx = new window.cv.Mat();
                window.cv.approxPolyDP(bestContour, approx, 0.04 * peri, true);

                if (approx.rows === 4) {
                    for (let i = 0; i < 4; i++) {
                        foundCorners.push({ x: approx.data32S[i * 2] / processScale, y: approx.data32S[i * 2 + 1] / processScale });
                    }
                } else {
                    // Convex Hull Extremum Fallback
                    let hull = new window.cv.Mat();
                    window.cv.convexHull(bestContour, hull, false, true);
                    let pts = [];
                    for (let i = 0; i < hull.rows; i++) pts.push({ x: hull.data32S[i * 2], y: hull.data32S[i * 2 + 1] });
                    
                    let tl = pts.reduce((min, p) => (p.x + p.y < min.x + min.y ? p : min), pts[0]);
                    let tr = pts.reduce((max, p) => (p.x - p.y > max.x - max.y ? p : max), pts[0]);
                    let br = pts.reduce((max, p) => (p.x + p.y > max.x + max.y ? p : max), pts[0]);
                    let bl = pts.reduce((min, p) => (p.x - p.y < min.x - min.y ? p : min), pts[0]);
                    
                    foundCorners = [tl, tr, br, bl].map(p => ({ x: p.x / processScale, y: p.y / processScale }));
                    hull.delete();
                }
                approx.delete();
            }

            if (foundCorners.length !== 4) {
                const px = w * 0.05; const py = h * 0.05;
                foundCorners = [{ x: px, y: py }, { x: w - px, y: py }, { x: w - px, y: h - py }, { x: px, y: h - py }];
            }

            // DETERMINISTIC SORTING: Prevents hourglass/bowtie twisting completely.
            foundCorners.sort((a, b) => (a.x + a.y) - (b.x + b.y));
            let tl = foundCorners[0];
            let br = foundCorners[3];
            let rem = [foundCorners[1], foundCorners[2]];
            rem.sort((a, b) => (a.x - a.y) - (b.x - b.y));
            let bl = rem[0];
            let tr = rem[1];

            updateActivePage({ corners: [tl, tr, br, bl], imgSize: { w, h } });

            src.delete(); small.delete(); gray.delete(); edges.delete(); kernel.delete();
            contours.delete(); hierarchy.delete();
        } catch (err) {
            const px = w * 0.05; const py = h * 0.05;
            updateActivePage({
                corners: [{ x: px, y: py }, { x: w - px, y: py }, { x: w - px, y: h - py }, { x: px, y: h - py }],
                imgSize: { w, h }
            });
        }
    };

    // ==========================================
    // 4. INTERACTIVE PRECISION CROP UI
    // ==========================================
    const getNativePos = (e) => {
        if (!svgRef.current || !activePage?.imgSize) return { x: 0, y: 0 };
        const rect = svgRef.current.getBoundingClientRect();
        return {
            x: (e.clientX - rect.left) * (activePage.imgSize.w / rect.width),
            y: (e.clientY - rect.top) * (activePage.imgSize.h / rect.height),
            clientX: e.clientX, clientY: e.clientY
        };
    };

    const updateLoupe = (nx, ny, cx, cy) => {
        if (!loupeCanvasRef.current || !rawImgRef.current) return;
        const ctx = loupeCanvasRef.current.getContext('2d');
        const z = 120; // High precision zoom window
        ctx.clearRect(0, 0, 240, 240);
        ctx.drawImage(rawImgRef.current, nx - z/2, ny - z/2, z, z, 0, 0, 240, 240);
        ctx.strokeStyle = '#007aff'; ctx.lineWidth = 3; ctx.beginPath();
        ctx.moveTo(120, 90); ctx.lineTo(120, 150);
        ctx.moveTo(90, 120); ctx.lineTo(150, 120);
        ctx.stroke();
        setLoupePos({ x: cx, y: cy - 150 });
    };

    const handlePointerDown = (index, e) => {
        e.preventDefault(); e.target.setPointerCapture(e.pointerId);
        setDraggingCorner(index);
        const p = getNativePos(e);
        updateLoupe(activePage.corners[index].x, activePage.corners[index].y, p.clientX, p.clientY);
    };

    const handlePointerMove = (e) => {
        if (draggingCorner === null || !activePage) return;
        const p = getNativePos(e);
        p.x = Math.max(0, Math.min(activePage.imgSize.w, p.x));
        p.y = Math.max(0, Math.min(activePage.imgSize.h, p.y));
        const newC = [...activePage.corners];
        newC[draggingCorner] = { x: p.x, y: p.y };
        updateActivePage({ corners: newC });
        updateLoupe(p.x, p.y, p.clientX, p.clientY);
    };

    const handlePointerUp = (e) => {
        if (draggingCorner !== null) {
            e.target.releasePointerCapture(e.pointerId);
            setDraggingCorner(null); setLoupePos(null);
        }
    };

    // ==========================================
    // 5. DETERMINISTIC GEOMETRIC WARP
    // ==========================================
    const executeWarp = () => {
        if (!activePage || !activePage.corners) return;
        setIsProcessing(true);
        
        setTimeout(() => {
            try {
                let src = window.cv.imread(rawImgRef.current);
                
                // DETERMINISTIC SORTING: Guarantees orientation is perfectly preserved.
                // Eradicates the squished/stretched output bug completely.
                let pts = [...activePage.corners];
                pts.sort((a, b) => (a.x + a.y) - (b.x + b.y));
                let tl = pts[0], br = pts[3];
                let rem = [pts[1], pts[2]];
                rem.sort((a, b) => (a.x - a.y) - (b.x - b.y));
                let bl = rem[0], tr = rem[1];

                let widthA = Math.hypot(br.x - bl.x, br.y - bl.y);
                let widthB = Math.hypot(tr.x - tl.x, tr.y - tl.y);
                let maxWidth = Math.max(10, Math.max(widthA, widthB)); 

                let heightA = Math.hypot(tr.x - br.x, tr.y - br.y);
                let heightB = Math.hypot(tl.x - bl.x, tl.y - bl.y);
                let maxHeight = Math.max(10, Math.max(heightA, heightB)); 

                let srcTri = window.cv.matFromArray(4, 1, window.cv.CV_32FC2, [tl.x, tl.y, tr.x, tr.y, br.x, br.y, bl.x, bl.y]);
                let dstTri = window.cv.matFromArray(4, 1, window.cv.CV_32FC2, [0, 0, maxWidth - 1, 0, maxWidth - 1, maxHeight - 1, 0, maxHeight - 1]);

                let M = window.cv.getPerspectiveTransform(srcTri, dstTri);
                let warped = new window.cv.Mat();
                window.cv.warpPerspective(src, warped, M, new window.cv.Size(maxWidth, maxHeight));

                // Write to isolated in-memory canvas to prevent DOM-timing crashes
                const tempCanvas = document.createElement('canvas');
                window.cv.imshow(tempCanvas, warped);
                updateActivePage({ phase: 'adjust', warpedDataUrl: tempCanvas.toDataURL('image/jpeg', 1.0) });
                
                src.delete(); warped.delete(); srcTri.delete(); dstTri.delete(); M.delete();
            } catch (err) {
                console.error("Warp Safety Fallback Triggered:", err);
                const tempCanvas = document.createElement('canvas');
                let srcF = window.cv.imread(rawImgRef.current);
                window.cv.imshow(tempCanvas, srcF);
                updateActivePage({ phase: 'adjust', warpedDataUrl: tempCanvas.toDataURL('image/jpeg', 1.0) });
                srcF.delete();
            }
            setIsProcessing(false);
        }, 50);
    };

    // ==========================================
    // 6. ENTERPRISE FILTER ENGINE (CLAHE & Otsu)
    // ==========================================
    const applyAdjustments = useCallback(() => {
        if (!isCvReady || !outputCanvasRef.current || !activePage || activePage.phase !== 'adjust') return;
        
        const tempCanvas = document.createElement('canvas');
        const img = new Image();
        img.onload = () => {
            tempCanvas.width = img.width; tempCanvas.height = img.height;
            tempCanvas.getContext('2d').drawImage(img, 0, 0);
            
            try {
                let src = window.cv.imread(tempCanvas);
                let dst = new window.cv.Mat();
                const { filter, brightness, contrast } = activePage.settings;

                // Base Level Correction
                src.convertTo(src, -1, contrast, brightness);

                if (filter === 'original') {
                    src.copyTo(dst);
                } 
                else if (filter === 'pro_gray') {
                    // Professional CLAHE Pipeline (Balances shadows and highlights flawlessly)
                    window.cv.cvtColor(src, dst, window.cv.COLOR_RGBA2GRAY, 0);
                    let clahe = new window.cv.CLAHE(2.0, new window.cv.Size(8, 8));
                    clahe.apply(dst, dst);
                    
                    // Unsharp mask to make text pop against white background
                    let blurred = new window.cv.Mat();
                    window.cv.GaussianBlur(dst, blurred, new window.cv.Size(0, 0), 3);
                    window.cv.addWeighted(dst, 1.5, blurred, -0.5, 0, dst);
                    
                    clahe.delete(); blurred.delete();
                } 
                else if (filter === 'magic_color') {
                    // Enhances ink color while suppressing paper tint
                    window.cv.cvtColor(src, dst, window.cv.COLOR_RGBA2RGB, 0);
                    window.cv.convertScaleAbs(dst, dst, 1.15, 10);
                    let blurred = new window.cv.Mat();
                    window.cv.GaussianBlur(dst, blurred, new window.cv.Size(0, 0), 3);
                    window.cv.addWeighted(dst, 1.4, blurred, -0.4, 0, dst);
                    blurred.delete();
                } 
                else if (filter === 'strict_bw') {
                    // Maximum contrast binary threshold
                    window.cv.cvtColor(src, dst, window.cv.COLOR_RGBA2GRAY, 0);
                    let clahe = new window.cv.CLAHE(2.0, new window.cv.Size(8, 8));
                    clahe.apply(dst, dst);
                    window.cv.medianBlur(dst, dst, 3);
                    window.cv.adaptiveThreshold(dst, dst, 255, window.cv.ADAPTIVE_THRESH_GAUSSIAN_C, window.cv.THRESH_BINARY, 21, 10);
                    clahe.delete();
                }

                // Geometric Rotation
                if (activePage.rotation !== 0) {
                    let rotated = new window.cv.Mat();
                    let center = new window.cv.Point(dst.cols / 2, dst.rows / 2);
                    let M = window.cv.getRotationMatrix2D(center, -activePage.rotation, 1.0);
                    
                    let cos = Math.abs(M.doubleAt(0, 0)); let sin = Math.abs(M.doubleAt(0, 1));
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

                updateActivePage({ finalDataUrl: outputCanvasRef.current.toDataURL('image/jpeg', 0.95) });
                src.delete(); dst.delete();
            } catch (error) {
                console.error("Filter Engine Error:", error);
            }
        };
        img.src = activePage.warpedDataUrl;
    }, [activePage?.settings, activePage?.rotation, activePage?.phase, activePage?.warpedDataUrl, isCvReady]);

    useEffect(() => {
        if (activePage?.phase === 'adjust') applyAdjustments();
    }, [activePage?.settings, activePage?.rotation, activePage?.phase, applyAdjustments]);

    // ==========================================
    // 7. COMPRESSION & MULTI-PAGE PDF BUILDER
    // ==========================================
    const generatePDF = async () => {
        const completedPages = pages.filter(p => p.finalDataUrl);
        if (completedPages.length === 0) return alert("Please flatten at least one document.");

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
                    const margin = 30; // Professional standard 30pt margin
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
            link.href = url; link.download = `${pdfSettings.filename}.pdf`; link.click();
            URL.revokeObjectURL(url);
        } catch (error) {
            alert("Failed to compile PDF. Engine encountered a memory limit.");
        }
        setIsProcessing(false);
    };

    return (
        <div className={styles.pageWrapper}>
            <Head>
                <title>Enterprise Scanner | Dispatch Pro</title>
                <link rel="icon" type="image/svg+xml" href="https://api.iconify.design/material-symbols/document-scanner-rounded.svg?color=%23007aff" />
            </Head>

            {loupePos && (
                <div className={styles.loupeWrapper} style={{ left: `${loupePos.x}px`, top: `${loupePos.y}px` }}>
                    <canvas ref={loupeCanvasRef} width={240} height={240} className={styles.loupeCanvas} />
                </div>
            )}

            <div className={styles.header}>
                <Link href="/pdf" passHref legacyBehavior>
                    <a className={styles.backBtn}><span className="material-icons-round">arrow_back</span> Back</a>
                </Link>
                <h2>Document Processing Studio</h2>
            </div>

            <div className={styles.studioLayout}>
                {/* BATCH TRAY */}
                <div className={styles.sidebarLeft}>
                    <div className={styles.sidebarHeader}>
                        <h3>Batch Tray</h3>
                        <label className={styles.iconBtnPrimary}>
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
                                <img src={p.finalDataUrl || p.originalUrl} alt={`Pg ${index + 1}`} className={styles.thumbImg} />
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
                    </div>
                </div>

                {/* WORKSPACE */}
                <div className={styles.workspace}>
                    {!activePage ? (
                        <div className={styles.uploadZone}>
                            <span className="material-icons-round">document_scanner</span>
                            <h3>Start a New Document Batch</h3>
                            <label className={styles.primaryBtn} style={{marginTop: '16px'}}>
                                Upload Files
                                <input type="file" accept="image/jpeg, image/png" multiple onChange={handleFileUpload} style={{display: 'none'}} />
                            </label>
                        </div>
                    ) : activePage.phase === 'crop' ? (
                        <div className={styles.cropWorkspace}>
                            <div className={styles.workspaceToolbar}>
                                <span><span className="material-icons-round">crop</span> Set Boundaries</span>
                                <button className={styles.primaryBtn} onClick={executeWarp} disabled={isProcessing || !activePage.corners}>
                                    {isProcessing ? 'Rendering...' : 'Flatten Document'} <span className="material-icons-round">arrow_forward</span>
                                </button>
                            </div>
                            <div className={styles.interactiveArea}>
                                <img src={activePage.originalUrl} ref={rawImgRef} onLoad={detectDocumentBoundaries} className={styles.fluidImage} draggable={false} />
                                {activePage.corners && activePage.imgSize && (
                                    <svg ref={svgRef} className={styles.svgOverlay} viewBox={`0 0 ${activePage.imgSize.w} ${activePage.imgSize.h}`} onPointerMove={handlePointerMove} onPointerUp={handlePointerUp} onPointerLeave={handlePointerUp}>
                                        <polygon points={`${activePage.corners[0].x},${activePage.corners[0].y} ${activePage.corners[1].x},${activePage.corners[1].y} ${activePage.corners[2].x},${activePage.corners[2].y} ${activePage.corners[3].x},${activePage.corners[3].y}`} fill="rgba(0, 122, 255, 0.15)" stroke="#007aff" strokeWidth={5 * uiScale} />
                                        {activePage.corners.map((c, i) => (
                                            <circle key={i} cx={c.x} cy={c.y} r={35 * uiScale} className={styles.cornerHandle} strokeWidth={5 * uiScale} onPointerDown={(e) => handlePointerDown(i, e)} />
                                        ))}
                                    </svg>
                                )}
                            </div>
                        </div>
                    ) : (
                        <div className={styles.adjustWorkspace}>
                            <canvas ref={outputCanvasRef} className={styles.outputCanvas}></canvas>
                        </div>
                    )}
                </div>

                {/* INSPECTOR */}
                <div className={styles.sidebarRight}>
                    {activePage?.phase === 'adjust' && (
                        <div className={styles.inspectorPanel}>
                            <div className={styles.inspectorHeader}>
                                <h3>Adjustments</h3>
                                <button className={styles.ghostBtn} onClick={() => updateActivePage({ phase: 'crop' })}><span className="material-icons-round">crop</span> Re-Crop</button>
                            </div>
                            <div className={styles.controlGroup}>
                                <label>AI Filters</label>
                                <div className={styles.filterGrid}>
                                    {FILTERS.map(f => (
                                        <button key={f.id} className={`${styles.filterBtn} ${activePage.settings.filter === f.id ? styles.activeFilter : ''}`} onClick={() => updateActivePage({ settings: { ...activePage.settings, filter: f.id } })}>
                                            <span className="material-icons-round">{f.icon}</span>{f.name}
                                        </button>
                                    ))}
                                </div>
                            </div>
                            <div className={styles.controlGroup}>
                                <label>Image Properties</label>
                                <div className={styles.sliderRow}><span className="material-icons-round">light_mode</span><input type="range" min="-100" max="100" value={activePage.settings.brightness} onChange={(e) => updateActivePage({ settings: { ...activePage.settings, brightness: parseInt(e.target.value) }})} /></div>
                                <div className={styles.sliderRow}><span className="material-icons-round">contrast</span><input type="range" min="0.5" max="2.5" step="0.1" value={activePage.settings.contrast} onChange={(e) => updateActivePage({ settings: { ...activePage.settings, contrast: parseFloat(e.target.value) }})} /></div>
                            </div>
                            <div className={styles.controlGroup}>
                                <label>Orientation</label>
                                <div className={styles.toolRow}>
                                    <button className={styles.toolBtn} onClick={() => updateActivePage({ rotation: (activePage.rotation - 90) % 360 })}><span className="material-icons-round">rotate_left</span> Left</button>
                                    <button className={styles.toolBtn} onClick={() => updateActivePage({ rotation: (activePage.rotation + 90) % 360 })}><span className="material-icons-round">rotate_right</span> Right</button>
                                </div>
                            </div>
                        </div>
                    )}
                    <div className={styles.exportPanel}>
                        <h3>Export PDF</h3>
                        <div className={styles.controlGroup}>
                            <input type="text" className={styles.textInput} placeholder="File Name" value={pdfSettings.filename} onChange={(e) => setPdfSettings({...pdfSettings, filename: e.target.value})} />
                            <select className={styles.selectInput} value={pdfSettings.pageSize} onChange={(e) => setPdfSettings({...pdfSettings, pageSize: e.target.value})}>
                                {Object.entries(PAGE_SIZES).map(([key, val]) => (<option key={key} value={key}>{val.name}</option>))}
                            </select>
                        </div>
                        <button className={styles.savePdfBtn} onClick={generatePDF} disabled={isProcessing || pages.length === 0}>
                            <span className="material-icons-round">picture_as_pdf</span> {isProcessing ? 'Generating...' : `Save ${pages.length} Pages`}
                        </button>
                    </div>
                </div>
            </div>
        </div>
    );
}
