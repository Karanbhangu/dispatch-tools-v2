import React, { useState, useRef, useEffect } from 'react';
import Head from 'next/head';
import Link from 'next/link';
import { PDFDocument, rgb } from 'pdf-lib';
import styles from '../../styles/pdf/PdfAnnotate.module.css';

const COLORS = [
    { name: 'Black', hex: '#0f172a', rgb: [15/255, 23/255, 42/255] },
    { name: 'Red', hex: '#dc2626', rgb: [220/255, 38/255, 38/255] },
    { name: 'Blue', hex: '#2563eb', rgb: [37/255, 99/255, 235/255] }
];

const hexToRgbArr = (hex) => {
    let r = 0, g = 0, b = 0;
    if (hex.length === 7) {
        r = parseInt(hex.slice(1, 3), 16) / 255;
        g = parseInt(hex.slice(3, 5), 16) / 255;
        b = parseInt(hex.slice(5, 7), 16) / 255;
    }
    return [r, g, b];
};

export default function AnnotatePdf() {
    const [pdfFile, setPdfFile] = useState(null);
    const [pdfBytes, setPdfBytes] = useState(null);
    const [customFileName, setCustomFileName] = useState('');
    const [renderedPages, setRenderedPages] = useState([]);
    const [isRendering, setIsRendering] = useState(false);
    const [isProcessing, setIsProcessing] = useState(false);
    
    const [currentPage, setCurrentPage] = useState(1);
    
    // Annotations Array
    const [annotations, setAnnotations] = useState([]);
    
    // Interaction State
    const [selectedAnnId, setSelectedAnnId] = useState(null);
    const [draggingId, setDraggingId] = useState(null);
    const [dragOffset, setDragOffset] = useState({ x: 0, y: 0 });
    const [resizing, setResizing] = useState(null);
    
    const scrollContainerRef = useRef(null);
    const pageRefs = useRef([]);

    useEffect(() => {
        import('pdfjs-dist').then(pdfjsLib => {
            pdfjsLib.GlobalWorkerOptions.workerSrc = `https://cdnjs.cloudflare.com/ajax/libs/pdf.js/${pdfjsLib.version}/pdf.worker.min.mjs`;
        });
    }, []);

    const handleFileUpload = async (e) => {
        const file = e.target.files[0];
        if (!file || file.type !== 'application/pdf') return alert('Please upload a valid PDF.');
        
        setPdfFile(file);
        setCustomFileName(`Edited_${file.name}`);
        const arrayBuffer = await file.arrayBuffer();
        setPdfBytes(arrayBuffer);
        setAnnotations([]);
        setSelectedAnnId(null);

        setIsRendering(true);
        try {
            const pdfjsLib = await import('pdfjs-dist');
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

    // Unified Drag & Resize Logic
    useEffect(() => {
        const handleMouseMove = (e) => {
            if (resizing) {
                const ann = annotations.find(a => a.id === resizing.id);
                if (!ann) return;

                const deltaX = e.clientX - resizing.startX;
                const deltaY = e.clientY - resizing.startY;

                let newWidth = resizing.startWidth;
                let newHeight = resizing.startHeight;
                let newX = resizing.annX;
                let newY = resizing.annY;

                if (resizing.handle.includes('r')) newWidth = resizing.startWidth + deltaX;
                if (resizing.handle.includes('l')) {
                    newWidth = resizing.startWidth - deltaX;
                    newX = resizing.annX + deltaX;
                }
                if (resizing.handle.includes('b')) newHeight = resizing.startHeight + deltaY;
                if (resizing.handle.includes('t')) {
                    newHeight = resizing.startHeight - deltaY;
                    newY = resizing.annY + deltaY;
                }

                // Minimum constraints
                if (newWidth < 20) { newWidth = 20; if (resizing.handle.includes('l')) newX = resizing.annX + resizing.startWidth - 20; }
                if (newHeight < 10) { newHeight = 10; if (resizing.handle.includes('t')) newY = resizing.annY + resizing.startHeight - 10; }

                setAnnotations(prev => prev.map(a => a.id === resizing.id ? { ...a, width: newWidth, height: newHeight, x: newX, y: newY } : a));
                return;
            }

            if (draggingId) {
                const ann = annotations.find(a => a.id === draggingId);
                if (!ann) return;
                
                const pageContainer = pageRefs.current[ann.pageIndex];
                if (!pageContainer) return;
                
                const rect = pageContainer.getBoundingClientRect();
                let newX = e.clientX - rect.left - dragOffset.x;
                let newY = e.clientY - rect.top - dragOffset.y;
                
                if (newX < 0) newX = 0;
                if (newY < 0) newY = 0;
                
                setAnnotations(prev => prev.map(a => a.id === draggingId ? { ...a, x: newX, y: newY } : a));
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
    }, [draggingId, dragOffset, resizing, annotations]);

    const handleResizeStart = (e, id, handle) => {
        e.stopPropagation();
        e.preventDefault();
        const ann = annotations.find(a => a.id === id);
        setResizing({
            id, handle,
            startX: e.clientX, startY: e.clientY,
            startWidth: ann.width, startHeight: ann.height,
            annX: ann.x, annY: ann.y
        });
        setSelectedAnnId(id);
    };

    const addText = () => {
        const newId = Date.now();
        setAnnotations(prev => [...prev, {
            id: newId, type: 'text', pageIndex: currentPage - 1, 
            x: 50, y: 50, 
            textValue: 'New Text', fontSize: 16, color: COLORS[0]
        }]);
        setSelectedAnnId(newId);
    };

    const addCoverUp = () => {
        const newId = Date.now();
        setAnnotations(prev => [...prev, {
            id: newId, type: 'coverup', pageIndex: currentPage - 1, 
            x: 50, y: 50, 
            width: 150, height: 30, colorHex: '#ffffff'
        }]);
        setSelectedAnnId(newId);
    };

    const removeAnnotation = (id) => {
        setAnnotations(prev => prev.filter(a => a.id !== id));
        if (selectedAnnId === id) setSelectedAnnId(null);
    };

    const updateAnnotation = (id, updates) => {
        setAnnotations(prev => prev.map(a => a.id === id ? { ...a, ...updates } : a));
    };

    const handleEyedropper = async (id) => {
        if (!window.EyeDropper) {
            alert("Your browser does not support the Eyedropper API. Please use the color picker input.");
            return;
        }
        try {
            const eyeDropper = new window.EyeDropper();
            const result = await eyeDropper.open();
            updateAnnotation(id, { colorHex: result.sRGBHex });
        } catch (e) {
            // User canceled eyedropper
        }
    };

    const applyAnnotations = async () => {
        if (!pdfBytes) return alert('Missing PDF.');
        
        setIsProcessing(true);
        try {
            const pdfDoc = await PDFDocument.load(pdfBytes.slice(0));
            const pages = pdfDoc.getPages();
            
            for (const ann of annotations) {
                const targetPage = pages[ann.pageIndex];
                const { width, height } = targetPage.getSize();
                
                const pageContainer = pageRefs.current[ann.pageIndex];
                const visualWidth = pageContainer.clientWidth;
                const visualHeight = pageContainer.clientHeight;
                
                const scaleX = width / visualWidth;
                const scaleY = height / visualHeight;
                const actualX = ann.x * scaleX;

                if (ann.type === 'coverup') {
                    const actualW = ann.width * scaleX;
                    const actualH = ann.height * scaleY;
                    const actualY = height - (ann.y * scaleY) - actualH; 
                    
                    const rgbColor = hexToRgbArr(ann.colorHex);

                    targetPage.drawRectangle({
                        x: actualX, y: actualY,
                        width: actualW, height: actualH,
                        color: rgb(rgbColor[0], rgbColor[1], rgbColor[2]),
                    });
                } else if (ann.type === 'text') {
                    const actualFontSize = ann.fontSize * scaleY;
                    const actualY = height - (ann.y * scaleY) - (actualFontSize * 0.8);

                    targetPage.drawText(ann.textValue, {
                        x: actualX, y: actualY, size: actualFontSize,
                        color: rgb(ann.color.rgb[0], ann.color.rgb[1], ann.color.rgb[2])
                    });
                }
            }

            const pdfBytesSaved = await pdfDoc.save();
            const blob = new Blob([pdfBytesSaved], { type: 'application/pdf' });
            const url = URL.createObjectURL(blob);
            
            const finalName = customFileName.toLowerCase().endsWith('.pdf') ? customFileName : `${customFileName || 'Edited_Document'}.pdf`;

            const link = document.createElement('a');
            link.href = url;
            link.download = finalName;
            link.click();
            URL.revokeObjectURL(url);
        } catch (error) {
            console.error("PDF Edit Error:", error);
            alert(`Failed to edit PDF: ${error.message}`);
        }
        setIsProcessing(false);
    };

    const selectedAnn = annotations.find(a => a.id === selectedAnnId);

    return (
        <div className={styles.pageWrapper}>
            <Head>
                <title>Edit & Annotate | Dispatch Pro</title>
                <link rel="icon" type="image/svg+xml" href="https://api.iconify.design/material-symbols/text-fields-rounded.svg?color=%23007aff" />
            </Head>

            <div className={styles.header}>
                <Link href="/pdf" passHref legacyBehavior>
                    <a className={styles.backBtn}><span className="material-icons-round">arrow_back</span> Back to Tools</a>
                </Link>
                <h2>Edit & Annotate</h2>
            </div>

            <div className={styles.mainGrid}>
                
                {/* LEFT PANEL: Context Menu */}
                <div className={styles.panelLeft}>
                    {selectedAnn ? (
                        <div className={styles.editMenuActive}>
                            <div className={styles.editMenuHeader}>
                                <h3 className={styles.panelTitle} style={{border: 'none', padding: 0}}>
                                    {selectedAnn.type === 'text' ? 'Edit Text Layer' : 'Edit Cover-Up Box'}
                                </h3>
                                <button className={styles.iconBtn} onClick={() => setSelectedAnnId(null)}><span className="material-icons-round">close</span></button>
                            </div>
                            
                            <div className={styles.controlsGroup}>
                                {selectedAnn.type === 'text' && (
                                    <>
                                        <div className={styles.inputGroup}>
                                            <label>Text Content</label>
                                            <textarea 
                                                className={styles.textArea} 
                                                value={selectedAnn.textValue}
                                                onChange={(e) => updateAnnotation(selectedAnn.id, { textValue: e.target.value })}
                                            />
                                        </div>
                                        <div className={styles.sliderRow}>
                                            <div className={styles.sliderHeader}>
                                                <span>Font Size</span>
                                                <span>{selectedAnn.fontSize}px</span>
                                            </div>
                                            <input 
                                                type="range" min="8" max="72" 
                                                value={selectedAnn.fontSize} 
                                                onChange={(e) => updateAnnotation(selectedAnn.id, { fontSize: parseInt(e.target.value) })}
                                                className={styles.rangeSlider}
                                            />
                                        </div>
                                        <div className={styles.colorSelector}>
                                            <span className={styles.colorLabel}>Text Color:</span>
                                            <div className={styles.colorDots}>
                                                {COLORS.map(color => (
                                                    <button 
                                                        key={color.name}
                                                        className={`${styles.colorDot} ${selectedAnn.color.name === color.name ? styles.activeColor : ''}`}
                                                        style={{ backgroundColor: color.hex }}
                                                        onClick={() => updateAnnotation(selectedAnn.id, { color: color })}
                                                    />
                                                ))}
                                            </div>
                                        </div>
                                    </>
                                )}

                                {selectedAnn.type === 'coverup' && (
                                    <>
                                        <div className={styles.infoBox}>
                                            <span className="material-icons-round">color_lens</span>
                                            <p>Use the Eyedropper tool to sample the exact background color of your document to make seamless cover-ups.</p>
                                        </div>
                                        <div className={styles.colorSelector} style={{marginTop: '10px'}}>
                                            <span className={styles.colorLabel}>Background Color:</span>
                                            <div style={{display: 'flex', gap: '10px', alignItems: 'center'}}>
                                                <input 
                                                    type="color" 
                                                    value={selectedAnn.colorHex} 
                                                    onChange={(e) => updateAnnotation(selectedAnn.id, { colorHex: e.target.value })}
                                                    className={styles.nativeColorInput}
                                                />
                                                <button className={styles.eyedropperBtn} onClick={() => handleEyedropper(selectedAnn.id)}>
                                                    <span className="material-icons-round">colorize</span> Sample Color
                                                </button>
                                            </div>
                                        </div>
                                    </>
                                )}
                                
                                <button className={styles.dangerBtn} onClick={() => removeAnnotation(selectedAnn.id)}>
                                    <span className="material-icons-round">delete</span> Remove Element
                                </button>
                            </div>
                        </div>
                    ) : (
                        <>
                            <h3 className={styles.panelTitle}>1. Tools</h3>
                            <div className={styles.toolButtons}>
                                <button className={styles.primaryBtn} onClick={addText}>
                                    <span className="material-icons-round">title</span> Add Text Layer
                                </button>
                                <button className={styles.secondaryBtn} onClick={addCoverUp}>
                                    <span className="material-icons-round">format_paint</span> Add Cover-Up Box
                                </button>
                            </div>
                            <div className={styles.infoBox}>
                                <span className="material-icons-round">lightbulb</span>
                                <p>To alter an old rate or name, drop a <strong>Cover-Up Box</strong> over it and sample the background color, then place a new <strong>Text Layer</strong> on top.</p>
                            </div>
                        </>
                    )}
                </div>

                {/* RIGHT PANEL: Workspace */}
                <div className={styles.panelRight}>
                    <div className={styles.rightHeader}>
                        <h3 className={styles.panelTitle} style={{ border: 'none', padding: 0 }}>
                            {pdfFile ? pdfFile.name : '2. Document Workspace'}
                        </h3>
                        
                        {renderedPages.length > 0 && (
                            <div className={styles.pagination}>
                                <span className={styles.pageText}>Viewing Page {currentPage} of {renderedPages.length}</span>
                            </div>
                        )}

                        {pdfFile && (
                            <div className={styles.saveActions}>
                                <input 
                                    type="text" 
                                    className={styles.fileNameInput} 
                                    value={customFileName} 
                                    onChange={(e) => setCustomFileName(e.target.value)} 
                                    placeholder="File Name"
                                />
                                <button className={styles.stampBtn} onClick={applyAnnotations} disabled={isProcessing}>
                                    {isProcessing ? 'Processing...' : `Save Document`}
                                </button>
                            </div>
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
                        <div 
                            className={styles.scrollWrapper} 
                            ref={scrollContainerRef} 
                            onScroll={handleScroll} 
                            onMouseDown={(e) => { 
                                // Unselect if clicking strictly on the scrolling background
                                if (e.target === e.currentTarget) setSelectedAnnId(null); 
                            }}
                        >
                            {renderedPages.map((pageDataUrl, index) => (
                                <div 
                                    key={index} 
                                    className={styles.pageContainer} 
                                    ref={el => pageRefs.current[index] = el} 
                                    onMouseDown={(e) => {
                                        // Unselect if clicking on the document image or the container
                                        if (e.target.tagName === 'IMG' || e.target === e.currentTarget) {
                                            setSelectedAnnId(null);
                                        }
                                    }}
                                >
                                    <img src={pageDataUrl} alt={`Page ${index + 1}`} className={styles.documentBg} draggable={false} />
                                    
                                    {annotations.filter(ann => ann.pageIndex === index).map(ann => {
                                        const isSelected = selectedAnnId === ann.id;
                                        
                                        return (
                                            <div 
                                                key={ann.id}
                                                className={`${styles.draggableAnn} ${isSelected ? styles.selectedAnn : ''} ${ann.type === 'coverup' ? styles.coverupBlock : ''}`}
                                                style={{ 
                                                    left: `${ann.x}px`, top: `${ann.y}px`, 
                                                    width: ann.type === 'coverup' ? `${ann.width}px` : 'auto', 
                                                    height: ann.type === 'coverup' ? `${ann.height}px` : 'auto', 
                                                    backgroundColor: ann.type === 'coverup' ? ann.colorHex : 'transparent',
                                                    zIndex: draggingId === ann.id ? 50 : (isSelected ? 40 : 10),
                                                    cursor: draggingId === ann.id ? 'grabbing' : 'grab'
                                                }}
                                                onClick={(e) => e.stopPropagation()} // Stop bubbling on click
                                                onMouseDown={(e) => {
                                                    e.stopPropagation();
                                                    e.preventDefault();
                                                    setSelectedAnnId(ann.id);
                                                    const rect = e.currentTarget.getBoundingClientRect();
                                                    setDragOffset({ x: e.clientX - rect.left, y: e.clientY - rect.top });
                                                    setDraggingId(ann.id);
                                                }}
                                            >
                                                {ann.type === 'text' && (
                                                    <span style={{ fontSize: `${ann.fontSize}px`, color: ann.color.hex, whiteSpace: 'pre-wrap', lineHeight: 1.2, display: 'block' }}>
                                                        {ann.textValue || ' '}
                                                    </span>
                                                )}
                                                
                                                {isSelected && (
                                                    <>
                                                        <button 
                                                            className={styles.deleteAnnBtn} 
                                                            onMouseDown={(e) => { e.stopPropagation(); removeAnnotation(ann.id); }}
                                                        >
                                                            <span className="material-icons-round">close</span>
                                                        </button>
                                                        {ann.type === 'coverup' && (
                                                            <>
                                                                <div className={`${styles.resizeHandle} ${styles.tl}`} onMouseDown={(e) => handleResizeStart(e, ann.id, 'tl')} />
                                                                <div className={`${styles.resizeHandle} ${styles.tr}`} onMouseDown={(e) => handleResizeStart(e, ann.id, 'tr')} />
                                                                <div className={`${styles.resizeHandle} ${styles.bl}`} onMouseDown={(e) => handleResizeStart(e, ann.id, 'bl')} />
                                                                <div className={`${styles.resizeHandle} ${styles.br}`} onMouseDown={(e) => handleResizeStart(e, ann.id, 'br')} />
                                                            </>
                                                        )}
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
                
            </div>
        </div>
    );
}
