// pages/image-edit.js
import React, { useState, useEffect, useRef, useCallback } from 'react';
import Head from 'next/head';
import Link from 'next/link';
import styles from '../styles/ImageEdit.module.css';

export default function ImageEditor() {
    const [isCvReady, setIsCvReady] = useState(false);
    const [baseImageSrc, setBaseImageSrc] = useState(null); 
    const [imageLoaded, setImageLoaded] = useState(false);
    const [activeTool, setActiveTool] = useState('pan'); 
    const [customFileName, setCustomFileName] = useState('Edited_Image');

    // --- History Engine (Undo) ---
    const [history, setHistory] = useState([]);

    // --- Workspace Engine (Zoom & Pan) ---
    const [zoom, setZoom] = useState(1);
    const [pan, setPan] = useState({ x: 0, y: 0 });
    const [isPanning, setIsPanning] = useState(false);

    // Canvas Refs
    const containerRef = useRef(null);
    const baseCanvasRef = useRef(null);
    const interactionCanvasRef = useRef(null); 

    // --- State for Heal Tool ---
    const [isDrawing, setIsDrawing] = useState(false);
    const [brushSize, setBrushSize] = useState(25);
    const [mousePos, setMousePos] = useState(null); 

    // --- State for Stamp Tool ---
    const [stampImg, setStampImg] = useState(null);
    const [stampPos, setStampPos] = useState({ x: 50, y: 50 });
    const [isDraggingStamp, setIsDraggingStamp] = useState(false);
    const [blendMode, setBlendMode] = useState('multiply'); 

    // --- State for Crop Tool ---
    const [cropRect, setCropRect] = useState(null); 
    const [cropStart, setCropStart] = useState(null);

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

    // Ctrl+Z Undo Listener
    useEffect(() => {
        const handleKeyDown = (e) => {
            if ((e.ctrlKey || e.metaKey) && e.key === 'z') {
                e.preventDefault();
                undo();
            }
        };
        window.addEventListener('keydown', handleKeyDown);
        return () => window.removeEventListener('keydown', handleKeyDown);
    }, [history]);

    const saveState = () => {
        if (!baseCanvasRef.current) return;
        setHistory(prev => [...prev, baseCanvasRef.current.toDataURL('image/png')]);
    };

    const undo = () => {
        setHistory(prev => {
            if (prev.length === 0) return prev;
            const newHistory = [...prev];
            const lastState = newHistory.pop();
            
            const img = new Image();
            img.onload = () => {
                const ctx = baseCanvasRef.current.getContext('2d');
                baseCanvasRef.current.width = img.width;
                baseCanvasRef.current.height = img.height;
                interactionCanvasRef.current.width = img.width;
                interactionCanvasRef.current.height = img.height;
                ctx.clearRect(0, 0, baseCanvasRef.current.width, baseCanvasRef.current.height);
                ctx.drawImage(img, 0, 0);
            };
            img.src = lastState;
            
            return newHistory;
        });
    };

    useEffect(() => {
        if (baseImageSrc && baseCanvasRef.current && interactionCanvasRef.current) {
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
                setHistory([]); // Clear history on new image
                setZoom(1);
                setPan({ x: 0, y: 0 });
            };
            img.src = baseImageSrc;
        }
    }, [baseImageSrc, imageLoaded]);

    const handleBaseUpload = (e) => {
        const file = e.target.files[0];
        if (!file) return;
        setCustomFileName(`Edited_${file.name.split('.')[0]}`);
        const reader = new FileReader();
        reader.onload = (event) => {
            setBaseImageSrc(event.target.result);
            setImageLoaded(true); 
        };
        reader.readAsDataURL(file);
        e.target.value = null;
    };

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

    // Coordinate Math: CSS Transforms (Scale) automatically updates getBoundingClientRect!
    const getNativePos = (e) => {
        const canvas = interactionCanvasRef.current;
        const rect = canvas.getBoundingClientRect();
        const scaleX = canvas.width / rect.width;
        const scaleY = canvas.height / rect.height;
        return {
            x: (e.clientX - rect.left) * scaleX,
            y: (e.clientY - rect.top) * scaleY,
            visualX: e.clientX - rect.left, 
            visualY: e.clientY - rect.top
        };
    };

    // --- WORKSPACE ZOOM & PAN ---
    const handleWheel = (e) => {
        if (!imageLoaded) return;
        // Scroll to zoom
        const scaleAmount = -e.deltaY * 0.002;
        setZoom(prev => Math.min(Math.max(0.2, prev + scaleAmount), 5));
    };

    // --- MOUSE EVENT HANDLERS ---
    const handleMouseDown = (e) => {
        const pos = getNativePos(e);

        if (activeTool === 'pan' || e.button === 1 || e.shiftKey) { // Middle click or shift+drag to pan anywhere
            setIsPanning(true);
            return;
        }

        if (activeTool === 'heal') {
            saveState(); // Save history right before drawing starts
            setIsDrawing(true);
            const ctx = interactionCanvasRef.current.getContext('2d');
            ctx.lineCap = 'round';
            ctx.lineJoin = 'round';
            ctx.lineWidth = brushSize;
            ctx.strokeStyle = 'rgba(239, 68, 68, 1)'; 
            ctx.beginPath();
            ctx.moveTo(pos.x, pos.y);
        } 
        else if (activeTool === 'crop') {
            setCropStart(pos);
            setCropRect({ x: pos.x, y: pos.y, w: 0, h: 0 });
        }
        else if (activeTool === 'stamp' && stampImg) {
            if (pos.x >= stampPos.x && pos.x <= stampPos.x + stampImg.width &&
                pos.y >= stampPos.y && pos.y <= stampPos.y + stampImg.height) {
                setIsDraggingStamp(true);
            }
        }
    };

    const handleMouseMove = (e) => {
        if (isPanning) {
            setPan(prev => ({ x: prev.x + e.movementX, y: prev.y + e.movementY }));
            return;
        }

        const pos = getNativePos(e);
        setMousePos(pos); 

        if (activeTool === 'heal' && isDrawing) {
            const ctx = interactionCanvasRef.current.getContext('2d');
            ctx.lineTo(pos.x, pos.y);
            ctx.stroke();
        }
        else if (activeTool === 'crop' && cropStart) {
            const w = pos.x - cropStart.x;
            const h = pos.y - cropStart.y;
            setCropRect({ x: cropStart.x, y: cropStart.y, w: w, h: h });
            
            const ctx = interactionCanvasRef.current.getContext('2d');
            ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height);
            ctx.fillStyle = 'rgba(0, 0, 0, 0.6)';
            ctx.fillRect(0, 0, ctx.canvas.width, ctx.canvas.height);
            ctx.clearRect(cropStart.x, cropStart.y, w, h);
            ctx.strokeStyle = '#007aff';
            ctx.lineWidth = 3 / zoom; // Keep stroke width visually consistent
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
        setIsPanning(false);
        setCropStart(null);
        setIsDraggingStamp(false);

        // INSTANT HEAL ON MOUSE UP
        if (activeTool === 'heal' && isDrawing) {
            setIsDrawing(false);
            applyHeal();
        }
    };

    // --- APPLY ACTIONS ---

    const applyHeal = () => {
        if (!isCvReady) return;
        
        try {
            // 1. Bulletproof Binary Mask Generation
            const maskCanvas = document.createElement('canvas');
            maskCanvas.width = baseCanvasRef.current.width;
            maskCanvas.height = baseCanvasRef.current.height;
            const mCtx = maskCanvas.getContext('2d');
            
            // Fill black
            mCtx.fillStyle = 'black';
            mCtx.fillRect(0, 0, maskCanvas.width, maskCanvas.height);
            
            // Draw strokes
            const iCtx = interactionCanvasRef.current.getContext('2d');
            mCtx.drawImage(interactionCanvasRef.current, 0, 0);

            // Read into OpenCV
            const src = window.cv.imread(baseCanvasRef.current);
            const maskRGBA = window.cv.imread(maskCanvas);
            const mask = new window.cv.Mat();
            
            // Convert to grayscale AND force strict binary to prevent anti-aliasing crashes
            window.cv.cvtColor(maskRGBA, mask, window.cv.COLOR_RGBA2GRAY, 0); 
            window.cv.threshold(mask, mask, 10, 255, window.cv.THRESH_BINARY);
            
            const dst = new window.cv.Mat();
            const aiRadius = Math.min(Math.max(3, Math.floor(brushSize / 2)), 20);

            // Telea Inpainting
            window.cv.inpaint(src, mask, dst, aiRadius, window.cv.INPAINT_TELEA);
            
            window.cv.imshow(baseCanvasRef.current, dst);
            
            src.delete(); maskRGBA.delete(); mask.delete(); dst.delete();
            iCtx.clearRect(0, 0, maskCanvas.width, maskCanvas.height);
        } catch (error) {
            console.error("Heal Error:", error);
            alert("Computer Vision healing failed. Mask processing error.");
            // Pop history if failed so we don't save a corrupted state
            setHistory(prev => prev.slice(0, -1)); 
        }
    };

    const applyStamp = () => {
        if (!stampImg) return;
        saveState();
        
        const ctx = baseCanvasRef.current.getContext('2d');
        ctx.globalCompositeOperation = blendMode; 
        ctx.drawImage(stampImg, stampPos.x, stampPos.y);
        ctx.globalCompositeOperation = 'source-over'; 
        
        setStampImg(null);
        setActiveTool('pan');
    };

    const applyCrop = () => {
        if (!cropRect || cropRect.w === 0) return;
        saveState();

        const x = cropRect.w < 0 ? cropRect.x + cropRect.w : cropRect.x;
        const y = cropRect.h < 0 ? cropRect.y + cropRect.h : cropRect.y;
        const w = Math.abs(cropRect.w);
        const h = Math.abs(cropRect.h);

        const ctx = baseCanvasRef.current.getContext('2d');
        const iCtx = interactionCanvasRef.current.getContext('2d');
        
        const imageData = ctx.getImageData(x, y, w, h);
        
        baseCanvasRef.current.width = w;
        baseCanvasRef.current.height = h;
        interactionCanvasRef.current.width = w;
        interactionCanvasRef.current.height = h;
        
        ctx.putImageData(imageData, 0, 0);
        iCtx.clearRect(0, 0, w, h);
        
        setCropRect(null);
        setActiveTool('pan');
    };

    const downloadImage = () => {
        const url = baseCanvasRef.current.toDataURL('image/jpeg', 1.0);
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
                
                {imageLoaded && (
                    <div className={styles.topActions}>
                        <button className={styles.iconBtn} onClick={undo} disabled={history.length === 0} title="Undo (Ctrl+Z)">
                            <span className="material-icons-round">undo</span>
                        </button>
                        <div className={styles.zoomControls}>
                            <button onClick={() => setZoom(prev => Math.max(0.2, prev - 0.2))}><span className="material-icons-round">remove</span></button>
                            <span>{Math.round(zoom * 100)}%</span>
                            <button onClick={() => setZoom(prev => Math.min(5, prev + 0.2))}><span className="material-icons-round">add</span></button>
                            <button onClick={() => { setZoom(1); setPan({x:0, y:0}); }} title="Reset View"><span className="material-icons-round">fit_screen</span></button>
                        </div>
                    </div>
                )}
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
                            {!isCvReady && <p style={{color: '#8b5cf6', fontSize: '0.85rem', fontWeight: 600}}>Loading OpenCV AI Engine...</p>}
                        </div>
                    ) : (
                        <>
                            <div className={styles.toolSection}>
                                <h3>Professional Tools</h3>
                                
                                <button className={`${styles.toolBtn} ${activeTool === 'pan' ? styles.activeTool : ''}`} onClick={() => setActiveTool('pan')}>
                                    <span className="material-icons-round">pan_tool</span> View & Pan
                                </button>
                                
                                <button className={`${styles.toolBtn} ${activeTool === 'heal' ? styles.activeTool : ''}`} onClick={() => setActiveTool('heal')}>
                                    <span className="material-icons-round">healing</span> AI Spot Heal
                                </button>
                                {activeTool === 'heal' && (
                                    <div className={styles.subToolPanel}>
                                        <div className={styles.sliderRow}>
                                            <span>Brush Size: {brushSize}px</span>
                                            <input type="range" min="10" max="150" value={brushSize} onChange={(e) => setBrushSize(parseInt(e.target.value))} />
                                        </div>
                                        <p className={styles.hintText}>Click and drag over a smudge to instantly heal it.</p>
                                    </div>
                                )}

                                <button className={`${styles.toolBtn} ${activeTool === 'crop' ? styles.activeTool : ''}`} onClick={() => setActiveTool('crop')}>
                                    <span className="material-icons-round">crop</span> Crop Document
                                </button>
                                {activeTool === 'crop' && cropRect && (
                                    <button className={styles.actionBtn} onClick={applyCrop}>Slice & Apply Crop</button>
                                )}

                                <button className={`${styles.toolBtn} ${activeTool === 'stamp' ? styles.activeTool : ''}`} onClick={() => document.getElementById('stampUpload').click()}>
                                    <span className="material-icons-round">layers</span> Overlap Snippet
                                </button>
                                <input id="stampUpload" type="file" accept="image/*" onChange={handleStampUpload} style={{display: 'none'}} />
                                
                                {activeTool === 'stamp' && stampImg && (
                                    <div className={styles.subToolPanel}>
                                        <label>Blend Mode</label>
                                        <select className={styles.selectInput} value={blendMode} onChange={(e) => setBlendMode(e.target.value)}>
                                            <option value="multiply">Multiply (Perfect for Text/Signatures)</option>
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
                                <button className={styles.primaryBtn} onClick={downloadImage} style={{width: '100%', marginTop: '8px', background: '#10b981'}}>
                                    <span className="material-icons-round">download</span> Download High-Res JPG
                                </button>
                            </div>
                        </>
                    )}
                </div>

                {/* RIGHT PANEL: Workspace */}
                <div 
                    className={styles.panelRight} 
                    ref={containerRef}
                    onWheel={handleWheel}
                    style={{ cursor: isPanning || activeTool === 'pan' ? 'grab' : 'default' }}
                >
                    <div className={styles.workspace}>
                        {!imageLoaded ? (
                            <div className={styles.emptyState}>
                                <span className="material-icons-round">image</span>
                                <p>Upload a document to start professional editing.</p>
                            </div>
                        ) : (
                            <div 
                                className={styles.canvasContainer}
                                style={{ 
                                    transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`,
                                    transformOrigin: 'center center',
                                    transition: isPanning ? 'none' : 'transform 0.1s ease-out'
                                }}
                            >
                                
                                <canvas ref={baseCanvasRef} className={styles.baseCanvas} />
                                
                                {stampImg && activeTool === 'stamp' && (
                                    <img 
                                        src={stampImg.src} 
                                        alt="Stamp"
                                        style={{
                                            position: 'absolute',
                                            left: `${(stampPos.x / baseCanvasRef.current.width) * 100}%`, 
                                            top: `${(stampPos.y / baseCanvasRef.current.height) * 100}%`,
                                            width: `${(stampImg.width / baseCanvasRef.current.width) * 100}%`,
                                            pointerEvents: 'none',
                                            mixBlendMode: blendMode, 
                                            boxShadow: `0 0 0 ${2 / zoom}px #007aff border-box`
                                        }}
                                    />
                                )}

                                <canvas 
                                    ref={interactionCanvasRef} 
                                    className={styles.interactionCanvas}
                                    style={{ 
                                        cursor: isPanning || activeTool === 'pan' ? 'grabbing' : 
                                                activeTool === 'crop' ? 'crosshair' : 
                                                activeTool === 'heal' ? 'none' : 'crosshair' 
                                    }}
                                    onMouseDown={handleMouseDown}
                                    onMouseMove={handleMouseMove}
                                    onMouseUp={handleMouseUp}
                                    onMouseLeave={handleMouseUp}
                                />

                                {activeTool === 'heal' && mousePos && !isPanning && (
                                    <div 
                                        style={{
                                            position: 'absolute',
                                            left: mousePos.visualX,
                                            top: mousePos.visualY,
                                            width: brushSize * (interactionCanvasRef.current.getBoundingClientRect().width / interactionCanvasRef.current.width),
                                            height: brushSize * (interactionCanvasRef.current.getBoundingClientRect().height / interactionCanvasRef.current.height),
                                            transform: 'translate(-50%, -50%)',
                                            borderRadius: '50%',
                                            border: `${2 / zoom}px solid #ef4444`,
                                            backgroundColor: 'rgba(239, 68, 68, 0.2)',
                                            pointerEvents: 'none',
                                            zIndex: 20
                                        }}
                                    />
                                )}
                            </div>
                        )}
                    </div>
                </div>

            </div>
        </div>
    );
}
