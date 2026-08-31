import React, { useState, useRef, useEffect } from 'react';
import Head from 'next/head';
import Link from 'next/link';
import { PDFDocument } from 'pdf-lib';
import SignatureCanvas from 'react-signature-canvas';
import styles from '../../styles/pdf/PdfSign.module.css';

const FONTS = [
    { name: 'Caveat', family: "'Caveat', cursive" },
    { name: 'Pacifico', family: "'Pacifico', cursive" },
    { name: 'Dancing Script', family: "'Dancing Script', cursive" },
    { name: 'Great Vibes', family: "'Great Vibes', cursive" },
    { name: 'Satisfy', family: "'Satisfy', cursive" },
    { name: 'Homemade Apple', family: "'Homemade Apple', cursive" },
    { name: 'Yellowtail', family: "'Yellowtail', cursive" },
    { name: 'Kaushan Script', family: "'Kaushan Script', cursive" },
    { name: 'Marck Script', family: "'Marck Script', cursive" },
    { name: 'Tangerine', family: "'Tangerine', cursive" },
    { name: 'Alex Brush', family: "'Alex Brush', cursive" },
    { name: 'Parisienne', family: "'Parisienne', cursive" },
    { name: 'Cookie', family: "'Cookie', cursive" },
    { name: 'Sacramento', family: "'Sacramento', cursive" },
    { name: 'Handlee', family: "'Handlee', cursive" },
    { name: 'Rouge Script', family: "'Rouge Script', cursive" },
    { name: 'Allura', family: "'Allura', cursive" },
    { name: 'Qwigley', family: "'Qwigley', cursive" },
    { name: 'Pinyon Script', family: "'Pinyon Script', cursive" },
    { name: 'Rochester', family: "'Rochester', cursive" },
    { name: 'Mr Dafoe', family: "'Mr Dafoe', cursive" },
    { name: 'Arizonia', family: "'Arizonia', cursive" }
];

const COLORS = [
    { name: 'Black', hex: '#0f172a' },
    { name: 'Blue', hex: '#2563eb' },
    { name: 'Red', hex: '#dc2626' }
];

export default function SignAndStamp() {
    const [pdfFile, setPdfFile] = useState(null);
    const [pdfBytes, setPdfBytes] = useState(null);
    const [customFileName, setCustomFileName] = useState('');
    const [renderedPages, setRenderedPages] = useState([]);
    const [isRendering, setIsRendering] = useState(false);
    const [isProcessing, setIsProcessing] = useState(false);
    
    const [currentPage, setCurrentPage] = useState(1);
    const [signMode, setSignMode] = useState('type');
    const [typedText, setTypedText] = useState('');
    const [selectedFont, setSelectedFont] = useState(FONTS[0]);
    const [selectedColor, setSelectedColor] = useState(COLORS[0]);
    
    const [activeSignatures, setActiveSignatures] = useState([]);
    const [selectedSigId, setSelectedSigId] = useState(null);
    
    // Drag & Resize State
    const [draggingId, setDraggingId] = useState(null);
    const [dragOffset, setDragOffset] = useState({ x: 0, y: 0 });
    const [resizing, setResizing] = useState(null);
    
    const sigCanvasRef = useRef(null);
    const scrollContainerRef = useRef(null);
    const pageRefs = useRef([]);

    useEffect(() => {
        const savedName = localStorage.getItem("dispatcher_name");
        if (savedName) setTypedText(savedName);

        const link = document.createElement('link');
        link.href = 'https://fonts.googleapis.com/css2?family=Alex+Brush&family=Allura&family=Arizonia&family=Caveat:wght@700&family=Cookie&family=Dancing+Script:wght@700&family=Great+Vibes&family=Handlee&family=Homemade+Apple&family=Kaushan+Script&family=Marck+Script&family=Mr+Dafoe&family=Pacifico&family=Parisienne&family=Pinyon+Script&family=Qwigley&family=Rochester&family=Rouge+Script&family=Sacramento&family=Satisfy&family=Tangerine:wght@700&family=Yellowtail&display=swap';
        link.rel = 'stylesheet';
        document.head.appendChild(link);
        return () => document.head.removeChild(link);
    }, []);

    const handleFileUpload = async (e) => {
        const file = e.target.files[0];
        if (!file || file.type !== 'application/pdf') return alert('Please upload a valid PDF.');
        
        setPdfFile(file);
        setCustomFileName(`Signed_${file.name}`);
        const arrayBuffer = await file.arrayBuffer();
        setPdfBytes(arrayBuffer);
        setActiveSignatures([]);
        setSelectedSigId(null);

        setIsRendering(true);
        try {
            const pdfjsLib = await import('pdfjs-dist');
            pdfjsLib.GlobalWorkerOptions.workerSrc = `https://cdnjs.cloudflare.com/ajax/libs/pdf.js/${pdfjsLib.version}/pdf.worker.min.mjs`;
            
            const loadingTask = pdfjsLib.getDocument({ data: arrayBuffer.slice(0) });
            const pdf = await loadingTask.promise;
            
            const pages = [];
            for (let i = 1; i <= pdf.numPages; i++) {
                const page = await pdf.getPage(i);
                const viewport = page.getViewport({ scale: 2.0 });
                const canvas = document.createElement('canvas');
                const ctx = canvas.getContext('2d');
                canvas.height = viewport.height;
                canvas.width = viewport.width;
                await page.render({ canvasContext: ctx, viewport }).promise;
                pages.push(canvas.toDataURL('image/jpeg', 0.8));
            }
            setRenderedPages(pages);
            setCurrentPage(1);
        } catch (error) {
            console.error("Load error:", error);
            alert("Failed to render PDF document.");
        }
        setIsRendering(false);
    };

    const handleScroll = () => {
        if (!scrollContainerRef.current) return;
        const containerTop = scrollContainerRef.current.getBoundingClientRect().top;
        
        let closestPage = 1;
        let minDistance = Infinity;

        pageRefs.current.forEach((pageEl, index) => {
            if (!pageEl) return;
            const rect = pageEl.getBoundingClientRect();
            const distance = Math.abs(rect.top - containerTop);
            if (distance < minDistance) {
                minDistance = distance;
                closestPage = index + 1;
            }
        });
        
        if (currentPage !== closestPage) setCurrentPage(closestPage);
    };

    // Unified Mouse Movement for Dragging & Resizing
    useEffect(() => {
        const handleMouseMove = (e) => {
            if (resizing) {
                const sig = activeSignatures.find(s => s.id === resizing.id);
                if (!sig) return;

                const deltaX = e.clientX - resizing.startX;
                let newWidth = resizing.startWidth;

                // Scale based on which handle is pulled
                if (resizing.handle === 'br' || resizing.handle === 'tr') {
                    newWidth = resizing.startWidth + deltaX;
                } else {
                    newWidth = resizing.startWidth - deltaX;
                }

                if (newWidth < 60) newWidth = 60; // Hard minimum width limit

                const newScale = newWidth / sig.baseWidth;
                const newHeight = sig.baseWidth * newScale * sig.aspect;
                const oldHeight = resizing.startWidth * sig.aspect;
                
                let newX = resizing.sigX;
                let newY = resizing.sigY;

                // Adjust X/Y to keep opposite corner anchored
                if (resizing.handle === 'bl' || resizing.handle === 'tl') {
                    newX = resizing.sigX + (resizing.startWidth - newWidth);
                }
                if (resizing.handle === 'tr' || resizing.handle === 'tl') {
                    newY = resizing.sigY + (oldHeight - newHeight);
                }

                setActiveSignatures(prev => prev.map(s => s.id === resizing.id ? { ...s, scale: newScale, x: newX, y: newY } : s));
                return;
            }

            if (draggingId) {
                const sig = activeSignatures.find(s => s.id === draggingId);
                if (!sig) return;
                
                const pageContainer = pageRefs.current[sig.pageIndex];
                if (!pageContainer) return;
                
                const rect = pageContainer.getBoundingClientRect();
                let newX = e.clientX - rect.left - dragOffset.x;
                let newY = e.clientY - rect.top - dragOffset.y;
                
                const currentWidth = sig.baseWidth * sig.scale;
                const currentHeight = (sig.baseWidth * sig.scale) * sig.aspect;
                
                if (newX < 0) newX = 0;
                if (newY < 0) newY = 0;
                if (newX + currentWidth > rect.width) newX = rect.width - currentWidth;
                if (newY + currentHeight > rect.height) newY = rect.height - currentHeight;
                
                setActiveSignatures(prev => prev.map(s => s.id === draggingId ? { ...s, x: newX, y: newY } : s));
            }
        };

        const handleMouseUp = () => {
            setDraggingId(null);
            setResizing(null);
        };

        if (draggingId || resizing) {
            window.addEventListener('mousemove', handleMouseMove);
            window.addEventListener('mouseup', handleMouseUp);
        }
        return () => {
            window.removeEventListener('mousemove', handleMouseMove);
            window.removeEventListener('mouseup', handleMouseUp);
        };
    }, [draggingId, dragOffset, resizing, activeSignatures]);

    const handleResizeStart = (e, sigId, handle) => {
        e.stopPropagation();
        const sig = activeSignatures.find(s => s.id === sigId);
        setResizing({
            id: sigId,
            handle,
            startX: e.clientX,
            startY: e.clientY,
            startWidth: sig.baseWidth * sig.scale,
            sigX: sig.x,
            sigY: sig.y
        });
        setSelectedSigId(sigId);
    };

    const getCenterCoordinates = (aspectRatio, defaultWidth = 200) => {
        const pageContainer = pageRefs.current[currentPage - 1];
        let x = 50, y = 50; // Fallback
        if (pageContainer) {
            const rect = pageContainer.getBoundingClientRect();
            x = (rect.width / 2) - (defaultWidth / 2);
            y = (rect.height / 2) - ((defaultWidth * aspectRatio) / 2);
        }
        return { x, y };
    };

    const generateTypedCanvasUrl = (text, font, colorHex, thickness) => {
        const fontSize = 80;
        const ctx = document.createElement('canvas').getContext('2d');
        const isBold = thickness > 1; // Normal weight default
        ctx.font = `${isBold ? 'bold' : 'normal'} ${fontSize}px ${font.family}`;
        
        const textWidth = ctx.measureText(text).width;
        const boxHeight = 110; 

        const trimmedCanvas = document.createElement('canvas');
        trimmedCanvas.width = textWidth + 30; 
        trimmedCanvas.height = boxHeight; 
        const tCtx = trimmedCanvas.getContext('2d');
        
        tCtx.font = `${isBold ? 'bold' : 'normal'} ${fontSize}px ${font.family}`;
        tCtx.fillStyle = colorHex;
        tCtx.textBaseline = 'middle';
        
        if (thickness > 1) {
            tCtx.lineWidth = thickness * 1.2;
            tCtx.strokeStyle = colorHex;
            tCtx.strokeText(text, 15, boxHeight / 2);
        }
        tCtx.fillText(text, 15, boxHeight / 2);

        return { url: trimmedCanvas.toDataURL('image/png'), aspect: boxHeight / trimmedCanvas.width };
    };

    const saveDrawnSignature = () => {
        if (sigCanvasRef.current.isEmpty()) return alert('Please draw a signature first.');
        const canvas = sigCanvasRef.current.getTrimmedCanvas();
        const aspect = canvas.height / canvas.width;
        
        const { x, y } = getCenterCoordinates(aspect, 180);
        
        const newId = Date.now();
        setActiveSignatures(prev => [...prev, {
            id: newId, url: canvas.toDataURL('image/png'), pageIndex: currentPage - 1, 
            x, y, baseWidth: 180, scale: 1, aspect: aspect,
            meta: { mode: 'draw' } 
        }]);
        setSelectedSigId(newId);
        sigCanvasRef.current.clear(); 
    };

    const saveTypedSignature = () => {
        if (!typedText.trim()) return alert('Please type a signature first.');
        // DEFAULT TO THICKNESS 1 (Not Bold)
        const { url, aspect } = generateTypedCanvasUrl(typedText, selectedFont, selectedColor.hex, 1);
        
        const { x, y } = getCenterCoordinates(aspect, 200);

        const newId = Date.now();
        setActiveSignatures(prev => [...prev, {
            id: newId, url: url, pageIndex: currentPage - 1, 
            x, y, baseWidth: 200, scale: 1, aspect: aspect,
            meta: { mode: 'type', text: typedText, font: selectedFont, colorHex: selectedColor.hex, thickness: 1 }
        }]);
        setSelectedSigId(newId);
    };

    const removeSignature = (id) => {
        setActiveSignatures(prev => prev.filter(s => s.id !== id));
        if (selectedSigId === id) setSelectedSigId(null);
    };

    const handleThicknessChange = (e) => {
        const newThickness = parseInt(e.target.value);
        setActiveSignatures(prev => prev.map(sig => {
            if (sig.id !== selectedSigId || sig.meta.mode !== 'type') return sig;
            
            const { url, aspect } = generateTypedCanvasUrl(sig.meta.text, sig.meta.font, sig.meta.colorHex, newThickness);
            return { ...sig, url, aspect, meta: { ...sig.meta, thickness: newThickness } };
        }));
    };

    const applySignature = async () => {
        if (!pdfBytes) return alert('Missing PDF.');
        if (activeSignatures.length === 0) return alert('Please generate and position at least one signature.');
        
        setIsProcessing(true);
        try {
            const pdfDoc = await PDFDocument.load(pdfBytes.slice(0));
            const pages = pdfDoc.getPages();
            
            for (const sig of activeSignatures) {
                const pngImage = await pdfDoc.embedPng(sig.url);
                const targetPage = pages[sig.pageIndex];
                const { width, height } = targetPage.getSize();
                
                const pageContainer = pageRefs.current[sig.pageIndex];
                const visualWidth = pageContainer.clientWidth;
                const visualHeight = pageContainer.clientHeight;
                
                const scaleX = width / visualWidth;
                const scaleY = height / visualHeight;
                
                const finalVisualWidth = sig.baseWidth * sig.scale;
                const finalVisualHeight = finalVisualWidth * sig.aspect;
                
                const actualSigWidth = finalVisualWidth * scaleX;
                const actualSigHeight = finalVisualHeight * scaleY;
                
                const actualX = sig.x * scaleX;
                const actualY = height - (sig.y * scaleY) - actualSigHeight; 

                targetPage.drawImage(pngImage, { x: actualX, y: actualY, width: actualSigWidth, height: actualSigHeight });
            }

            const pdfBytesSaved = await pdfDoc.save();
            const blob = new Blob([pdfBytesSaved], { type: 'application/pdf' });
            const url = URL.createObjectURL(blob);
            
            const finalName = customFileName.toLowerCase().endsWith('.pdf') ? customFileName : `${customFileName || 'Signed_Document'}.pdf`;

            const link = document.createElement('a');
            link.href = url;
            link.download = finalName;
            link.click();
            URL.revokeObjectURL(url);
        } catch (error) {
            console.error("PDF Stamp Error:", error);
            alert(`Failed to sign PDF: ${error.message}`);
        }
        setIsProcessing(false);
    };

    const selectedSig = activeSignatures.find(s => s.id === selectedSigId);

    return (
        <div className={styles.pageWrapper}>
            <Head>
                <title>Sign & Stamp | Dispatch Pro</title>
                <link rel="icon" type="image/svg+xml" href="https://api.iconify.design/material-symbols/draw-rounded.svg?color=%23007aff" />
            </Head>

            <div className={styles.headerGroup}>
                <h1 className={styles.pageTitle}>
                    <span className={`material-icons-round ${styles.icon}`}>draw</span>
                    PDF Sign & Stamp
                </h1>
                <Link href="/pdf" passHref legacyBehavior>
                    <a className={styles.btnSecondary}><span className="material-icons-round">arrow_back</span> Back to Tools</a>
                </Link>
            </div>

            <div className={styles.mainLayout}>
                {/* LEFT: PDF VIEWER PANE */}
                <div className={styles.pdfViewerPane}>
                    <div className={styles.paneHeader}>
                        <h3><span className="material-icons-round">visibility</span> Document Workspace</h3>
                        {renderedPages.length > 0 && (
                            <span className={styles.pageText}>Page {currentPage} of {renderedPages.length}</span>
                        )}
                    </div>
                    
                    {renderedPages.length === 0 ? (
                        <div className={styles.emptyStateContainer}>
                            <div className={styles.uploadZone}>
                                {isRendering ? (
                                    <>
                                        <span className="material-icons-round" style={{animation: 'spin 1.5s linear infinite'}}>sync</span>
                                        <p>Rendering Document...</p>
                                    </>
                                ) : (
                                    <>
                                        <span className="material-icons-round">upload_file</span>
                                        <p>Upload Rate Confirmation or BOL</p>
                                        <input type="file" accept="application/pdf" onChange={handleFileUpload} />
                                    </>
                                )}
                            </div>
                        </div>
                    ) : (
                        <div className={styles.scrollWrapper} ref={scrollContainerRef} onScroll={handleScroll} onClick={(e) => { if (e.target === e.currentTarget) setSelectedSigId(null); }}>
                            {activeSignatures.length === 0 && <div className={styles.hintBannerSticky}>Generate a signature on the right. You can add as many as you need.</div>}
                            
                            {renderedPages.map((pageDataUrl, index) => (
                                <div key={index} className={styles.pageContainer} ref={el => pageRefs.current[index] = el} onClick={() => setSelectedSigId(null)}>
                                    <img src={pageDataUrl} alt={`Page ${index + 1}`} className={styles.documentBg} draggable={false} />
                                    
                                    {activeSignatures.filter(sig => sig.pageIndex === index).map(sig => {
                                        const currentWidth = sig.baseWidth * sig.scale;
                                        const currentHeight = currentWidth * sig.aspect;
                                        const isSelected = selectedSigId === sig.id;
                                        
                                        return (
                                            <div 
                                                key={sig.id}
                                                className={`${styles.draggableSignatureWrapper} ${isSelected ? styles.selectedSig : ''}`}
                                                style={{ left: `${sig.x}px`, top: `${sig.y}px`, width: `${currentWidth}px`, height: `${currentHeight}px`, zIndex: draggingId === sig.id ? 50 : (isSelected ? 40 : 10) }}
                                                onClick={(e) => { e.stopPropagation(); setSelectedSigId(sig.id); }}
                                            >
                                                <img 
                                                    src={sig.url} alt="Signature" className={styles.sigImg}
                                                    style={{ cursor: draggingId === sig.id ? 'grabbing' : 'grab' }}
                                                    onMouseDown={(e) => {
                                                        e.stopPropagation();
                                                        setSelectedSigId(sig.id);
                                                        const rect = e.currentTarget.getBoundingClientRect();
                                                        setDragOffset({ x: e.clientX - rect.left, y: e.clientY - rect.top });
                                                        setDraggingId(sig.id);
                                                    }}
                                                    draggable={false}
                                                />
                                                {isSelected && (
                                                    <>
                                                        <div className={`${styles.resizeHandle} ${styles.tl}`} onMouseDown={(e) => handleResizeStart(e, sig.id, 'tl')} />
                                                        <div className={`${styles.resizeHandle} ${styles.tr}`} onMouseDown={(e) => handleResizeStart(e, sig.id, 'tr')} />
                                                        <div className={`${styles.resizeHandle} ${styles.bl}`} onMouseDown={(e) => handleResizeStart(e, sig.id, 'bl')} />
                                                        <div className={`${styles.resizeHandle} ${styles.br}`} onMouseDown={(e) => handleResizeStart(e, sig.id, 'br')} />
                                                        <button className={styles.deleteSigBtn} onClick={(e) => { e.stopPropagation(); removeSignature(sig.id); }}>
                                                            <span className="material-icons-round">close</span>
                                                        </button>
                                                    </>
                                                )}
                                            </div>
                                        );
                                    })}
                                </div>
                            ))}
                        </div>
                    )}
                </div>

                {/* RIGHT: TOOLS PANE */}
                <div className={styles.formPane}>
                    
                    {/* EXPORT PANEL */}
                    <div className={styles.container} style={{ marginBottom: '24px' }}>
                        <h2 className={styles.sectionTitle} style={{ borderBottom: 'none', marginBottom: '16px' }}>
                            <span className={`material-icons-round ${styles.icon}`}>save</span> Export Settings
                        </h2>
                        <div className={styles.formGroup}>
                            <label className={styles.label}>Save As File Name</label>
                            <input 
                                type="text" 
                                className={styles.input} 
                                value={customFileName} 
                                onChange={(e) => setCustomFileName(e.target.value)} 
                                placeholder="Signed_Document.pdf"
                                disabled={!pdfFile}
                            />
                        </div>
                        <button 
                            className={`${styles.btn} ${styles.btnAccent}`} 
                            style={{ width: '100%', padding: '14px' }}
                            onClick={applySignature} 
                            disabled={!pdfFile || activeSignatures.length === 0 || isProcessing}
                        >
                            {isProcessing ? 'Processing...' : `Apply ${activeSignatures.length} Signature(s) & Save PDF`}
                        </button>
                    </div>

                    {/* SIGNATURE GENERATOR */}
                    <div className={styles.container}>
                        <h2 className={styles.sectionTitle} style={{ borderBottom: 'none', marginBottom: '16px' }}>
                            <span className={`material-icons-round ${styles.icon}`}>draw</span> Generate Signature
                        </h2>
                        
                        {selectedSig && selectedSig.meta.mode === 'type' ? (
                            <div className={styles.editMenuActive}>
                                <div className={styles.headerWithBtn}>
                                    <h3 style={{fontSize:'1rem', margin:0, color:'var(--text-main)'}}>Edit Boldness</h3>
                                    <button className={styles.btnIconSmall} onClick={() => setSelectedSigId(null)}><span className="material-icons-round">close</span></button>
                                </div>
                                <div className={styles.formGroup}>
                                    <div style={{display:'flex', justifyContent:'space-between', marginBottom:'8px'}}>
                                        <label className={styles.label} style={{margin:0}}>Thickness Level</label>
                                        <span style={{fontSize:'0.85rem', fontWeight:'600', color:'var(--primary)'}}>{selectedSig.meta.thickness}</span>
                                    </div>
                                    <input 
                                        type="range" min="1" max="5" 
                                        value={selectedSig.meta.thickness} 
                                        onChange={handleThicknessChange}
                                        className={styles.rangeSlider}
                                    />
                                </div>
                                <button className={`${styles.btn} ${styles.btnDangerSolid}`} onClick={() => removeSignature(selectedSig.id)} style={{width:'100%'}}>
                                    Remove Selected Signature
                                </button>
                            </div>
                        ) : (
                            <>
                                <div className={styles.modeToggle}>
                                    <button className={signMode === 'type' ? styles.activeMode : ''} onClick={() => setSignMode('type')}>Type Name</button>
                                    <button className={signMode === 'draw' ? styles.activeMode : ''} onClick={() => setSignMode('draw')}>Draw</button>
                                </div>

                                <div className={styles.formGroup} style={{ marginTop: '16px' }}>
                                    <label className={styles.label}>Ink Color</label>
                                    <div className={styles.colorDots}>
                                        {COLORS.map(color => (
                                            <button 
                                                key={color.name}
                                                className={`${styles.colorDot} ${selectedColor.name === color.name ? styles.activeColor : ''}`}
                                                style={{ backgroundColor: color.hex }}
                                                onClick={() => setSelectedColor(color)}
                                                title={color.name}
                                            />
                                        ))}
                                    </div>
                                </div>

                                {signMode === 'draw' ? (
                                    <div className={styles.drawContainer}>
                                        <SignatureCanvas 
                                            ref={sigCanvasRef} 
                                            penColor={selectedColor.hex} 
                                            canvasProps={{ className: styles.sigPad }} 
                                        />
                                        <div className={styles.sigActions}>
                                            <button onClick={() => sigCanvasRef.current?.clear()} className={`${styles.btn} ${styles.btnSecondary}`} style={{flex: 1}}>Clear Pad</button>
                                            <button onClick={saveDrawnSignature} className={`${styles.btn} ${styles.btnPrimary}`} style={{flex: 2}}>Add to PDF</button>
                                        </div>
                                    </div>
                                ) : (
                                    <div className={styles.typeContainer}>
                                        <input type="text" placeholder="Type name..." value={typedText} onChange={(e) => setTypedText(e.target.value)} className={styles.input} style={{fontSize:'1.1rem', padding:'16px'}}/>
                                        <div className={styles.fontGrid}>
                                            {FONTS.map(font => (
                                                <button 
                                                    key={font.name} 
                                                    className={`${styles.fontBtn} ${selectedFont.name === font.name ? styles.activeFont : ''}`} 
                                                    style={{ fontFamily: font.family, color: selectedColor.hex }} 
                                                    onClick={() => setSelectedFont(font)}
                                                >
                                                    {font.name}
                                                </button>
                                            ))}
                                        </div>
                                        <button onClick={saveTypedSignature} className={`${styles.btn} ${styles.btnPrimary}`} style={{width: '100%', padding:'14px', marginTop:'16px'}}>Add to PDF</button>
                                    </div>
                                )}
                            </>
                        )}
                    </div>
                </div>
            </div>
        </div>
    );
}
