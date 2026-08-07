// pages/pdf/scanner.js
import React, { useState, useEffect, useRef } from 'react';
import Head from 'next/head';
import Link from 'next/link';
import { PDFDocument } from 'pdf-lib';
import styles from '../../styles/PdfScanner.module.css';

const FILTERS = [
    { id: 'gray', name: 'Document Gray', icon: 'filter_b_and_w' },
    { id: 'bw', name: 'Strict B&W', icon: 'contrast' },
    { id: 'magic', name: 'Magic Color', icon: 'auto_fix_high' },
    { id: 'original', name: 'Original', icon: 'image' }
];

export default function DocumentScanner() {
    const [isCvReady, setIsCvReady] = useState(false);
    const [imageFile, setImageFile] = useState(null);
    const [previewUrl, setPreviewUrl] = useState(null);
    const [customFileName, setCustomFileName] = useState('Scanned_BOL');
    const [isProcessing, setIsProcessing] = useState(false);

    // Workflow Phases: 'upload' -> 'crop' -> 'filter'
    const [phase, setPhase] = useState('upload'); 
    const [activeFilter, setActiveFilter] = useState('gray');

    // Image & Selection State
    const [imgSize, setImgSize] = useState({ w: 0, h: 0 });
    const [corners, setCorners] = useState([]); // [{x,y}, {x,y}, {x,y}, {x,y}]
    const [draggingCorner, setDraggingCorner] = useState(null);
    const [loupePos, setLoupePos] = useState(null); // Magnifier Position

    const rawImgRef = useRef(null);
    const svgRef = useRef(null);
    const warpedCanvasRef = useRef(null);
    const outputCanvasRef = useRef(null);
    const loupeCanvasRef = useRef(null);

    // 1. Load OpenCV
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

    // 2. Handle File Upload
    const handleFileUpload = (e) => {
        const file = e.target.files[0];
        if (!file) return;
        setImageFile(file);
        setPreviewUrl(URL.createObjectURL(file));
        setCustomFileName(`Scanned_${file.name.split('.')[0]}`);
        setPhase('crop'); 
        e.target.value = null; 
    };

    const resetApp = () => {
        setImageFile(null);
        setPreviewUrl(null);
        setPhase('upload');
        setCorners([]);
        setLoupePos(null);
    };

    // 3. ROBUST AI DETECTION ENGINE (Morphological Closing + Extremum Bounding)
    const handleImageLoad = () => {
        if (!isCvReady || !rawImgRef.current) return;
        
        const w = rawImgRef.current.naturalWidth;
        const h = rawImgRef.current.naturalHeight;
        setImgSize({ w, h });

        try {
            let src = window.cv.imread(rawImgRef.current);
            let gray = new window.cv.Mat();
            let blurred = new window.cv.Mat();
            let morph = new window.cv.Mat();
            let thresh = new window.cv.Mat();

            // Convert to grayscale & blur
            window.cv.cvtColor(src, gray, window.cv.COLOR_RGBA2GRAY, 0);
            window.cv.GaussianBlur(gray, blurred, new window.cv.Size(5, 5), 0, 0, window.cv.BORDER_DEFAULT);

            // Morphological Closing: Closes text lines and table grid gaps
            let kernel = window.cv.Mat.ones(9, 9, window.cv.CV_8U);
            window.cv.morphologyEx(blurred, morph, window.cv.MORPH_CLOSE, kernel);

            // Edge Detection & Dilation to reinforce solid outer paper contour
            window.cv.Canny(morph, thresh, 30, 120);
            let dilateKernel = window.cv.Mat.ones(5, 5, window.cv.CV_8U);
            window.cv.dilate(thresh, thresh, dilateKernel);

            let contours = new window.cv.MatVector();
            let hierarchy = new window.cv.Mat();
            window.cv.findContours(thresh, contours, hierarchy, window.cv.RETR_EXTERNAL, window.cv.CHAIN_APPROX_SIMPLE);

            let maxArea = 0;
            let bestContour = null;

            // Find the largest external contour that covers a realistic document area
            for (let i = 0; i < contours.size(); ++i) {
                let cnt = contours.get(i);
                let area = window.cv.contourArea(cnt);
                if (area > (w * h * 0.15) && area > maxArea) { // Must be at least 15% of frame
                    maxArea = area;
                    bestContour = cnt;
                }
            }

            let foundCorners = [];

            if (bestContour) {
                // Try 4-point polygon approximation first
                let peri = window.cv.arcLength(bestContour, true);
                let approx = new window.cv.Mat();
                window.cv.approxPolyDP(bestContour, approx, 0.02 * peri, true);

                if (approx.rows === 4) {
                    for (let i = 0; i < 4; i++) {
                        foundCorners.push({ x: approx.data32S[i * 2], y: approx.data32S[i * 2 + 1] });
                    }
                } else {
                    // Fallback to Extremum Bounding Box (TL, TR, BR, BL via Coordinate Sums)
                    let points = [];
                    for (let i = 0; i < bestContour.rows; i++) {
                        points.push({ x: bestContour.data32S[i * 2], y: bestContour.data32S[i * 2 + 1] });
                    }

                    let tl = points.reduce((min, p) => (p.x + p.y < min.x + min.y ? p : min), points[0]);
                    let tr = points.reduce((max, p) => (p.x - p.y > max.x - max.y ? p : max), points[0]);
                    let br = points.reduce((max, p) => (p.x + p.y > max.x + max.y ? p : max), points[0]);
                    let bl = points.reduce((min, p) => (p.x - p.y < min.x - min.y ? p : min), points[0]);

                    foundCorners = [tl, tr, br, bl];
                }
                approx.delete();
            }

            // Fallback if no clean document is detected: Default to full frame with 3% padding
            if (foundCorners.length !== 4) {
                const px = w * 0.03; const py = h * 0.03;
                foundCorners = [
                    { x: px, y: py }, { x: w - px, y: py },
                    { x: w - px, y: h - py }, { x: px, y: h - py }
                ];
            }

            // Guarantee Clockwise Order: Top-Left, Top-Right, Bottom-Right, Bottom-Left
            let cx = 0, cy = 0;
            foundCorners.forEach(p => { cx += p.x; cy += p.y; });
            cx /= 4; cy /= 4;
            foundCorners.sort((a, b) => Math.atan2(a.y - cy, a.x - cx) - Math.atan2(b.y - cy, b.x - cx));

            setCorners(foundCorners);

            // Cleanup memory
            src.delete(); gray.delete(); blurred.delete(); morph.delete(); 
            thresh.delete(); kernel.delete(); dilateKernel.delete();
            contours.delete(); hierarchy.delete();
        } catch (err) {
            console.error("Detection Error, applying full frame fallback:", err);
            const px = w * 0.03; const py = h * 0.03;
            setCorners([
                { x: px, y: py }, { x: w - px, y: py },
                { x: w - px, y: h - py }, { x: px, y: h - py }
            ]);
        }
    };

    // 4. INTERACTIVE DRAG & MAGNIFYING LOUPE
    const getNativePos = (e) => {
        const rect = svgRef.current.getBoundingClientRect();
        const scaleX = imgSize.w / rect.width;
        const scaleY = imgSize.h / rect.height;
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
        const zoomSize = 80; // Box region from native image
        
        ctx.clearRect(0, 0, 160, 160);
        ctx.drawImage(
            rawImgRef.current,
            nativeX - zoomSize / 2, nativeY - zoomSize / 2, zoomSize, zoomSize,
            0, 0, 160, 160
        );

        // Crosshair line in loupe center
        ctx.strokeStyle = '#007aff';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(80, 60); ctx.lineTo(80, 100);
        ctx.moveTo(60, 80); ctx.lineTo(100, 80);
        ctx.stroke();

        setLoupePos({ x: clientX, y: clientY - 110 }); // Float loupe above finger/cursor
    };

    const handlePointerDown = (index, e) => {
        e.preventDefault();
        e.target.setPointerCapture(e.pointerId);
        setDraggingCorner(index);

        const pos = getNativePos(e);
        updateLoupe(corners[index].x, corners[index].y, pos.clientX, pos.clientY);
    };

    const handlePointerMove = (e) => {
        if (draggingCorner === null) return;
        const pos = getNativePos(e);
        
        pos.x = Math.max(0, Math.min(imgSize.w, pos.x));
        pos.y = Math.max(0, Math.min(imgSize.h, pos.y));
        
        setCorners(prev => {
            const newC = [...prev];
            newC[draggingCorner] = { x: pos.x, y: pos.y };
            return newC;
        });

        updateLoupe(pos.x, pos.y, pos.clientX, pos.clientY);
    };

    const handlePointerUp = (e) => {
        if (draggingCorner !== null) {
            e.target.releasePointerCapture(e.pointerId);
            setDraggingCorner(null);
            setLoupePos(null);
        }
    };

    // 5. WARP & PERSPECTIVE TRANSFORM
    const executeWarp = () => {
        setIsProcessing(true);
        setTimeout(() => {
            try {
                let src = window.cv.imread(rawImgRef.current);
                let warped = new window.cv.Mat();

                let tl = corners[0], tr = corners[1], br = corners[2], bl = corners[3];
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

                window.cv.imshow(warpedCanvasRef.current, warped);
                
                src.delete(); warped.delete(); srcTri.delete(); dstTri.delete(); M.delete();
                
                setPhase('filter');
                applyFilter('gray'); // Apply default clean document gray
            } catch (err) {
                console.error("Warp failed", err);
                alert("Failed to warp perspective. Please re-adjust corners.");
            }
            setIsProcessing(false);
        }, 50);
    };

    // 6. FILTERS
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
                window.cv.normalize(dst, dst, 0, 255, window.cv.NORM_MINMAX);
                window.cv.convertScaleAbs(dst, dst, 1.2, -15);
            } 
            else if (filterId === 'magic') {
                window.cv.cvtColor(src, dst, window.cv.COLOR_RGBA2RGB, 0);
                window.cv.convertScaleAbs(src, dst, 1.3, 15);
                let blurred = new window.cv.Mat();
                window.cv.GaussianBlur(dst, blurred, new window.cv.Size(0, 0), 3);
                window.cv.addWeighted(dst, 1.5, blurred, -0.5, 0, dst);
                blurred.delete();
            } 
            else if (filterId === 'bw') {
                window.cv.cvtColor(src, dst, window.cv.COLOR_RGBA2GRAY, 0);
                window.cv.medianBlur(dst, dst, 3);
                let blockSize = Math.max(31, Math.floor(Math.min(dst.cols, dst.rows) / 15));
                if (blockSize % 2 === 0) blockSize += 1; 
                window.cv.adaptiveThreshold(dst, dst, 255, window.cv.ADAPTIVE_THRESH_GAUSSIAN_C, window.cv.THRESH_BINARY, blockSize, 15);
            }

            window.cv.imshow(outputCanvasRef.current, dst);
            src.delete(); dst.delete();
        } catch (error) {
            console.error("Filter Error:", error);
        }
    };

    // 7. SAVE TO PDF
    const saveAsPdf = async () => {
        if (!outputCanvasRef.current) return;
        setIsProcessing(true);
        try {
            const finalDataUrl = outputCanvasRef.current.toDataURL('image/jpeg', 0.95);
            const res = await fetch(finalDataUrl);
            const imageBytes = await res.arrayBuffer();

            const pdfDoc = await PDFDocument.create();
            const pdfImage = await pdfDoc.embedJpg(imageBytes);

            const PAGE_WIDTH = 612; const PAGE_HEIGHT = 792; const PAGE_MARGIN = 40;
            const { width: nativeWidth, height: nativeHeight } = pdfImage.scale(1);
            const maxWidth = PAGE_WIDTH - (PAGE_MARGIN * 2);
            const maxHeight = PAGE_HEIGHT - (PAGE_MARGIN * 2);
            
            const scale = Math.min(maxWidth / nativeWidth, maxHeight / nativeHeight);
            const drawWidth = nativeWidth * scale;
            const drawHeight = nativeHeight * scale;
            
            const page = pdfDoc.addPage([PAGE_WIDTH, PAGE_HEIGHT]);
            page.drawImage(pdfImage, {
                x: (PAGE_WIDTH - drawWidth) / 2, y: (PAGE_HEIGHT - drawHeight) / 2,
                width: drawWidth, height: drawHeight,
            });

            const pdfBytesSaved = await pdfDoc.save();
            const blob = new Blob([pdfBytesSaved], { type: 'application/pdf' });
            const url = URL.createObjectURL(blob);
            
            const finalName = customFileName.toLowerCase().endsWith('.pdf') ? customFileName : `${customFileName || 'Scanned_Document'}.pdf`;
            const link = document.createElement('a'); link.href = url; link.download = finalName; link.click();
            URL.revokeObjectURL(url);
        } catch (error) {
            alert("Failed to save as PDF.");
        }
        setIsProcessing(false);
    };

    // Dynamic Sizing for Interactive SVG Overlay
    const uiScale = Math.max(imgSize.w, imgSize.h) / 1000;
    const handleRadius = 22 * uiScale;
    const strokeWidth = 3.5 * uiScale;

    return (
        <div className={styles.pageWrapper}>
            <Head>
                <title>Magic Scanner | Dispatch Pro</title>
                <link rel="icon" type="image/svg+xml" href="https://api.iconify.design/material-symbols/document-scanner-rounded.svg?color=%23007aff" />
            </Head>

            {/* --- MAGNIFYING LOUPE GLASS --- */}
            {loupePos && (
                <div 
                    className={styles.loupeWrapper} 
                    style={{ left: `${loupePos.x}px`, top: `${loupePos.y}px` }}
                >
                    <canvas ref={loupeCanvasRef} width={160} height={160} className={styles.loupeCanvas} />
                </div>
            )}

            <div className={styles.header}>
                <Link href="/pdf" passHref legacyBehavior>
                    <a className={styles.backBtn}><span className="material-icons-round">arrow_back</span> Back</a>
                </Link>
                <h2>Magic Document Scanner</h2>
            </div>

            <div className={styles.mainContainer}>
                
                {/* --- TOP BAR --- */}
                <div className={styles.topBar}>
                    <div className={styles.statusGroup}>
                        <span className="material-icons-round" style={{color: '#8b5cf6'}}>document_scanner</span>
                        <span className={styles.statusText}>
                            {!isCvReady ? 'Loading AI Engine...' : (phase === 'upload' ? 'Awaiting Image' : phase === 'crop' ? 'Adjust Boundaries' : 'Apply Filters')}
                        </span>
                    </div>
                    
                    <div className={styles.actionsGroup}>
                        {phase === 'upload' ? (
                            <label className={styles.primaryBtn} style={{opacity: !isCvReady ? 0.5 : 1, cursor: !isCvReady ? 'not-allowed' : 'pointer'}}>
                                <span className="material-icons-round">add_a_photo</span> Upload Photo
                                <input type="file" accept="image/jpeg, image/png" onChange={handleFileUpload} style={{display: 'none'}} disabled={!isCvReady} />
                            </label>
                        ) : phase === 'crop' ? (
                            <>
                                <button className={styles.textBtnDanger} onClick={resetApp}>Cancel</button>
                                <button className={styles.primaryBtn} onClick={executeWarp} disabled={isProcessing || corners.length < 4}>
                                    {isProcessing ? 'Flattening...' : 'Flatten Document'} <span className="material-icons-round">arrow_forward</span>
                                </button>
                            </>
                        ) : (
                            <>
                                <button className={styles.ghostBtn} onClick={() => setPhase('crop')}>
                                    <span className="material-icons-round">crop</span> Adjust Crop
                                </button>
                                <div className={styles.saveActions}>
                                    <input type="text" className={styles.fileNameInput} value={customFileName} onChange={(e) => setCustomFileName(e.target.value)} />
                                    <button className={styles.saveBtn} onClick={saveAsPdf} disabled={isProcessing}>
                                        <span className="material-icons-round">picture_as_pdf</span> {isProcessing ? 'Saving...' : 'Save Document'}
                                    </button>
                                </div>
                            </>
                        )}
                    </div>
                </div>

                {/* --- WORKSPACE --- */}
                <div className={styles.workspace}>
                    {phase === 'upload' && (
                        <div className={styles.uploadZone}>
                            <span className="material-icons-round">document_scanner</span>
                            <p>Upload a messy, dark, or angled photo of a document.</p>
                            <span className={styles.subtext}>The AI will auto-detect the outer boundaries and let you fine-tune the corners.</span>
                        </div>
                    )}

                    {phase === 'crop' && previewUrl && (
                        <div className={styles.cropContainer}>
                            <p className={styles.instructionText}>Drag handles to align corners with document edges.</p>
                            <div className={styles.interactiveArea}>
                                <img src={previewUrl} ref={rawImgRef} onLoad={handleImageLoad} className={styles.fluidImage} alt="Crop Source" draggable={false} />
                                
                                {corners.length === 4 && (
                                    <svg 
                                        ref={svgRef} 
                                        className={styles.svgOverlay} 
                                        viewBox={`0 0 ${imgSize.w} ${imgSize.h}`}
                                        onPointerMove={handlePointerMove}
                                        onPointerUp={handlePointerUp}
                                        onPointerLeave={handlePointerUp}
                                    >
                                        <polygon 
                                            points={`${corners[0].x},${corners[0].y} ${corners[1].x},${corners[1].y} ${corners[2].x},${corners[2].y} ${corners[3].x},${corners[3].y}`}
                                            fill="rgba(0, 122, 255, 0.2)" 
                                            stroke="#007aff" 
                                            strokeWidth={strokeWidth} 
                                        />
                                        {corners.map((c, i) => (
                                            <circle 
                                                key={i} cx={c.x} cy={c.y} r={handleRadius} 
                                                className={styles.cornerHandle} 
                                                strokeWidth={strokeWidth}
                                                onPointerDown={(e) => handlePointerDown(i, e)}
                                            />
                                        ))}
                                    </svg>
                                )}
                            </div>
                        </div>
                    )}

                    {phase === 'filter' && (
                        <div className={styles.previewContainer}>
                            <canvas ref={warpedCanvasRef} style={{ display: 'none' }}></canvas>
                            
                            <div className={styles.canvasWrapper}>
                                <canvas ref={outputCanvasRef} className={styles.outputCanvas}></canvas>
                                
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
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
}
