// pages/image-edit.js
import React, { useState, useEffect, useRef } from 'react';
import Head from 'next/head';
import Link from 'next/link';
import styles from '../styles/ImageEdit.module.css';

export default function ImageEditor() {
    const [isCvReady, setIsCvReady] = useState(false);
    const [imageLoaded, setImageLoaded] = useState(false);
    const [activeTool, setActiveTool] = useState('pan'); // pan, heal, stamp, crop
    const [customFileName, setCustomFileName] = useState('Edited_Image');

    // Canvas Refs
    const containerRef = useRef(null);
    const baseCanvasRef = useRef(null);
    const interactionCanvasRef = useRef(null); // Used for drawing masks or crop boxes

    // --- State for Heal Tool ---
    const [isDrawing, setIsDrawing] = useState(false);
    const [brushSize, setBrushSize] = useState(15);
    const [hasMask, setHasMask] = useState(false);

    // --- State for Stamp Tool ---
    const [stampImg, setStampImg] = useState(null);
    const [stampPos, setStampPos] = useState({ x: 50, y: 50 });
    const [isDraggingStamp, setIsDraggingStamp] = useState(false);
    const [blendMode, setBlendMode] = useState('multiply'); // multiply, darken, normal

    // --- State for Crop Tool ---
    const [cropRect, setCropRect] = useState(null); // {x, y, w, h}
    const [cropStart, setCropStart] = useState(null);

    // Load OpenCV.js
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

    // Load Base Image
    const handleBaseUpload = (e) => {
        const file = e.target.files[0];
        if (!file) return;
        
        const reader = new FileReader();
        reader.onload = (event) => {
            const img = new Image();
            img.onload = () => {
                const canvas = baseCanvasRef.current;
                const iCanvas = interactionCanvasRef.current;
                canvas.width = img.width;
                canvas.height = img.height;
                iCanvas.width = img.width;
                iCanvas.height = img.height;
                
                const ctx = canvas.getContext('2d');
                ctx.drawImage(img, 0, 0);
                setImageLoaded(true);
                setCustomFileName(`Edited_${file.name.split('.')[0]}`);
            };
            img.src = event.target.result;
        };
        reader.readAsDataURL(file);
        e.target.value = null;
    };

    // Load Stamp Snippet
    const handleStampUpload = (e) => {
        const file = e.target.files[0];
        if (!file) return;
        
        const reader = new FileReader();
        reader.onload = (event) => {
            const img = new Image();
            img.onload = () => {
                setStampImg(img);
                setActiveTool('stamp');
            };
            img.src = event.target.result;
        };
        reader.readAsDataURL(file);
        e.target.value = null;
    };

    // Coordinate Math: Maps visual mouse position to actual canvas pixels
    const getMousePos = (e) => {
        const canvas = interactionCanvasRef.current;
        const rect = canvas.getBoundingClientRect();
        const scaleX = canvas.width / rect.width;
        const scaleY = canvas.height / rect.height;
        return {
            x: (e.clientX - rect.left) * scaleX,
            y: (e.clientY - rect.top) * scaleY
        };
    };

    // --- MOUSE EVENT HANDLERS ---
    const handleMouseDown = (e) => {
        const pos = getMousePos(e);

        if (activeTool === 'heal') {
            setIsDrawing(true);
            const ctx = interactionCanvasRef.current.getContext('2d');
            ctx.lineCap = 'round';
            ctx.lineJoin = 'round';
            ctx.lineWidth = brushSize;
            ctx.strokeStyle = 'rgba(239, 68, 68, 0.7)'; // Red mask overlay
            ctx.beginPath();
            ctx.moveTo(pos.x, pos.y);
        } 
        else if (activeTool === 'crop') {
            setCropStart(pos);
            setCropRect({ x: pos.x, y: pos.y, w: 0, h: 0 });
        }
        else if (activeTool === 'stamp' && stampImg) {
            // Check if clicking inside stamp
            if (pos.x >= stampPos.x && pos.x <= stampPos.x + stampImg.width &&
                pos.y >= stampPos.y && pos.y <= stampPos.y + stampImg.height) {
                setIsDraggingStamp(true);
            }
        }
    };

    const handleMouseMove = (e) => {
        const pos = getMousePos(e);

        if (activeTool === 'heal' && isDrawing) {
            const ctx = interactionCanvasRef.current.getContext('2d');
            ctx.lineTo(pos.x, pos.y);
            ctx.stroke();
            setHasMask(true);
        }
        else if (activeTool === 'crop' && cropStart) {
            const w = pos.x - cropStart.x;
            const h = pos.y - cropStart.y;
            setCropRect({ x: cropStart.x, y: cropStart.y, w: w, h: h });
            
            // Draw crop box
            const ctx = interactionCanvasRef.current.getContext('2d');
            ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height);
            ctx.fillStyle = 'rgba(0, 0, 0, 0.5)';
            ctx.fillRect(0, 0, ctx.canvas.width, ctx.canvas.height);
            ctx.clearRect(cropStart.x, cropStart.y, w, h);
            ctx.strokeStyle = '#007aff';
            ctx.lineWidth = 2;
            ctx.strokeRect(cropStart.x, cropStart.y, w, h);
        }
        else if (activeTool === 'stamp' && isDraggingStamp) {
            setStampPos({
                x: pos.x - stampImg.width / 2,
                y: pos.y - stampImg.height / 2
            });
        }
    };

    const handleMouseUp = () => {
        setIsDrawing(false);
        setCropStart(null);
        setIsDraggingStamp(false);
    };

    // --- APPLY ACTIONS ---

    const applyHeal = () => {
        if (!isCvReady || !hasMask) return;
        
        try {
            // 1. Create a pure black canvas to generate the OpenCV mask
            const maskCanvas = document.createElement('canvas');
            maskCanvas.width = baseCanvasRef.current.width;
            maskCanvas.height = baseCanvasRef.current.height;
            const mCtx = maskCanvas.getContext('2d');
            mCtx.fillStyle = 'black';
            mCtx.fillRect(0, 0, maskCanvas.width, maskCanvas.height);
            
            // Draw the user's interaction canvas over it, forcing the red strokes to pure white
            const iCtx = interactionCanvasRef.current.getContext('2d');
            const imgData = iCtx.getImageData(0, 0, maskCanvas.width, maskCanvas.height);
            for (let i = 0; i < imgData.data.length; i += 4) {
                if (imgData.data[i + 3] > 0) { // If pixel is drawn (alpha > 0)
                    imgData.data[i] = 255;     // R
                    imgData.data[i + 1] = 255; // G
                    imgData.data[i + 2] = 255; // B
                    imgData.data[i + 3] = 255; // A
                }
            }
            mCtx.putImageData(imgData, 0, 0);

            // 2. Read into OpenCV
            const src = window.cv.imread(baseCanvasRef.current);
            const maskRGBA = window.cv.imread(maskCanvas);
            const mask = new window.cv.Mat();
            window.cv.cvtColor(maskRGBA, mask, window.cv.COLOR_RGBA2GRAY, 0); // Mask MUST be 1-channel grayscale
            
            const dst = new window.cv.Mat();

            // 3. Telea Inpainting Algorithm (Fills in the white mask area using surrounding pixels)
            window.cv.inpaint(src, mask, dst, 3, window.cv.INPAINT_TELEA);
            
            // 4. Render back to base canvas
            window.cv.imshow(baseCanvasRef.current, dst);
            
            // Cleanup
            src.delete(); maskRGBA.delete(); mask.delete(); dst.delete();
            iCtx.clearRect(0, 0, maskCanvas.width, maskCanvas.height);
            setHasMask(false);
        } catch (error) {
            console.error("Heal Error:", error);
            alert("Healing failed.");
        }
    };

    const applyStamp = () => {
        if (!stampImg) return;
        const ctx = baseCanvasRef.current.getContext('2d');
        ctx.globalCompositeOperation = blendMode; // multiply drops white bg, darken blends darks
        ctx.drawImage(stampImg, stampPos.x, stampPos.y);
        ctx.globalCompositeOperation = 'source-over'; // reset
        
        setStampImg(null);
        setActiveTool('pan');
    };

    const applyCrop = () => {
        if (!cropRect || cropRect.w === 0) return;
        
        // Normalize negative width/height if dragged backwards
        const x = cropRect.w < 0 ? cropRect.x + cropRect.w : cropRect.x;
        const y = cropRect.h < 0 ? cropRect.y + cropRect.h : cropRect.y;
        const w = Math.abs(cropRect.w);
        const h = Math.abs(cropRect.h);

        const ctx = baseCanvasRef.current.getContext('2d');
        const iCtx = interactionCanvasRef.current.getContext('2d');
        
        // Extract sliced data
        const imageData = ctx.getImageData(x, y, w, h);
        
        // Resize canvases
        baseCanvasRef.current.width = w;
        baseCanvasRef.current.height = h;
        interactionCanvasRef.current.width = w;
        interactionCanvasRef.current.height = h;
        
        // Put data back
        ctx.putImageData(imageData, 0, 0);
        iCtx.clearRect(0, 0, w, h);
        
        setCropRect(null);
        setActiveTool('pan');
    };

    const downloadImage = () => {
        const url = baseCanvasRef.current.toDataURL('image/jpeg', 0.95);
        const link = document.createElement('a');
        link.href = url;
        link.download = `${customFileName}.jpg`;
        link.click();
    };

    return (
        <div className={styles.pageWrapper}>
            <Head>
                <title>Advanced Image Studio | Dispatch Pro</title>
                <link rel="icon" type="image/svg+xml" href="https://api.iconify.design/material-symbols/brush-rounded.svg?color=%23007aff" />
            </Head>

            <div className={styles.header}>
                <Link href="/pdf" passHref legacyBehavior>
                    <a className={styles.backBtn}><span className="material-icons-round">arrow_back</span> Back</a>
                </Link>
                <h2>Advanced Image Studio</h2>
            </div>

            <div className={styles.mainGrid}>
                
                {/* LEFT PANEL: Tool Dock */}
                <div className={styles.panelLeft}>
                    {!imageLoaded ? (
                        <div className={styles.toolSection}>
                            <h3>1. Start Project</h3>
                            <label className={styles.primaryBtn}>
                                <span className="material-icons-round">upload</span> Upload Base Image
                                <input type="file" accept="image/*" onChange={handleBaseUpload} style={{display: 'none'}} />
                            </label>
                        </div>
                    ) : (
                        <>
                            <div className={styles.toolSection}>
                                <h3>Tools</h3>
                                
                                <button className={`${styles.toolBtn} ${activeTool === 'pan' ? styles.activeTool : ''}`} onClick={() => setActiveTool('pan')}>
                                    <span className="material-icons-round">pan_tool</span> View & Pan
                                </button>
                                
                                <button className={`${styles.toolBtn} ${activeTool === 'crop' ? styles.activeTool : ''}`} onClick={() => setActiveTool('crop')}>
                                    <span className="material-icons-round">crop</span> Crop Document
                                </button>
                                {activeTool === 'crop' && cropRect && (
                                    <button className={styles.actionBtn} onClick={applyCrop}>Apply Crop</button>
                                )}

                                <button className={`${styles.toolBtn} ${activeTool === 'heal' ? styles.activeTool : ''}`} onClick={() => setActiveTool('heal')}>
                                    <span className="material-icons-round">healing</span> Spot Heal
                                </button>
                                {activeTool === 'heal' && (
                                    <div className={styles.subToolPanel}>
                                        <div className={styles.sliderRow}>
                                            <span>Brush Size</span>
                                            <input type="range" min="5" max="100" value={brushSize} onChange={(e) => setBrushSize(e.target.value)} />
                                        </div>
                                        <button className={styles.actionBtn} onClick={applyHeal} disabled={!hasMask || !isCvReady}>
                                            {isCvReady ? 'Erase Selection' : 'Loading AI...'}
                                        </button>
                                        <button className={styles.ghostBtn} onClick={() => { interactionCanvasRef.current.getContext('2d').clearRect(0,0,interactionCanvasRef.current.width,interactionCanvasRef.current.height); setHasMask(false); }}>Clear Mask</button>
                                    </div>
                                )}

                                <button className={`${styles.toolBtn} ${activeTool === 'stamp' ? styles.activeTool : ''}`} onClick={() => document.getElementById('stampUpload').click()}>
                                    <span className="material-icons-round">layers</span> Overlap Snippet
                                </button>
                                <input id="stampUpload" type="file" accept="image/*" onChange={handleStampUpload} style={{display: 'none'}} />
                                
                                {activeTool === 'stamp' && stampImg && (
                                    <div className={styles.subToolPanel}>
                                        <label>Blend Mode (Drops Background)</label>
                                        <select className={styles.selectInput} value={blendMode} onChange={(e) => setBlendMode(e.target.value)}>
                                            <option value="multiply">Multiply (Best for Text)</option>
                                            <option value="darken">Darken</option>
                                            <option value="source-over">Normal (Opaque)</option>
                                        </select>
                                        <button className={styles.actionBtn} onClick={applyStamp}>Paste & Blend</button>
                                        <button className={styles.ghostBtn} onClick={() => setStampImg(null)}>Cancel</button>
                                    </div>
                                )}
                            </div>

                            <div className={styles.toolSection} style={{marginTop: 'auto'}}>
                                <input type="text" className={styles.fileNameInput} value={customFileName} onChange={(e) => setCustomFileName(e.target.value)} />
                                <button className={styles.primaryBtn} onClick={downloadImage} style={{width: '100%', marginTop: '8px'}}>
                                    <span className="material-icons-round">download</span> Save JPG
                                </button>
                            </div>
                        </>
                    )}
                </div>

                {/* RIGHT PANEL: Workspace */}
                <div className={styles.panelRight}>
                    <div className={styles.workspace} ref={containerRef}>
                        {!imageLoaded ? (
                            <div className={styles.emptyState}>
                                <span className="material-icons-round">image</span>
                                <p>Upload a document to start editing.</p>
                            </div>
                        ) : (
                            <div className={styles.canvasContainer}>
                                {/* 1. Base Image Layer */}
                                <canvas ref={baseCanvasRef} className={styles.baseCanvas} />
                                
                                {/* 2. Floating Stamp Layer */}
                                {stampImg && activeTool === 'stamp' && (
                                    <img 
                                        src={stampImg.src} 
                                        alt="Stamp"
                                        style={{
                                            position: 'absolute',
                                            left: stampPos.x, top: stampPos.y,
                                            pointerEvents: 'none',
                                            mixBlendMode: blendMode, // Previews the blend mode via CSS before baking it to canvas
                                            boxShadow: '0 0 0 2px #007aff border-box'
                                        }}
                                    />
                                )}

                                {/* 3. Interaction Overlay (Drawing Mask or Crop Box) */}
                                <canvas 
                                    ref={interactionCanvasRef} 
                                    className={styles.interactionCanvas}
                                    style={{ cursor: activeTool === 'pan' ? 'grab' : activeTool === 'crop' ? 'crosshair' : 'pointer' }}
                                    onMouseDown={handleMouseDown}
                                    onMouseMove={handleMouseMove}
                                    onMouseUp={handleMouseUp}
                                    onMouseLeave={handleMouseUp}
                                />
                            </div>
                        )}
                    </div>
                </div>

            </div>
        </div>
    );
}
