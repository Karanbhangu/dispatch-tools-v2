// pages/pdf/annotate.js
import React, { useState, useRef, useEffect } from 'react';
import Head from 'next/head';
import Link from 'next/link';
import { PDFDocument, rgb } from 'pdf-lib';
import styles from '../../styles/PdfAnnotate.module.css';

const COLORS = [
    { name: 'Black', hex: '#0f172a', rgb: [15/255, 23/255, 42/255] },
    { name: 'Red', hex: '#dc2626', rgb: [220/255, 38/255, 38/255] },
    { name: 'Blue', hex: '#2563eb', rgb: [37/255, 99/255, 235/255] },
    { name: 'White', hex: '#ffffff', rgb: [1, 1, 1] } // Useful for covering things up
];

export default function AnnotatePdf() {
    const [pdfFile, setPdfFile] = useState(null);
    const [pdfBytes, setPdfBytes] = useState(null);
    const [customFileName, setCustomFileName] = useState('');
    const [renderedPages, setRenderedPages] = useState([]);
    const [isRendering, setIsRendering] = useState(false);
    const [isProcessing, setIsProcessing] = useState(false);
    
    const [currentPage, setCurrentPage] = useState(1);
    
    // Annotations Array (Holds text and whiteout blocks)
    const [annotations, setAnnotations] = useState([]);
    
    // Interaction State
    const [selectedAnnId, setSelectedAnnId] = useState(null);
    const [draggingId, setDraggingId] = useState(null);
    const [dragOffset, setDragOffset] = useState({ x: 0, y: 0 });
    
    const scrollContainerRef = useRef(null);
    const pageRefs = useRef([]);

    // Initialize Global PDF.js Worker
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

    // Drag Logic
    useEffect(() => {
        const handleMouseMove = (e) => {
            if (!draggingId) return;
            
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
        };
        const handleMouseUp = () => setDraggingId(null);

        if (draggingId) {
            window.addEventListener('mousemove', handleMouseMove);
            window.addEventListener('mouseup', handleMouseUp);
        }
        return () => {
            window.removeEventListener('mousemove', handleMouseMove);
            window.removeEventListener('mouseup', handleMouseUp);
        };
    }, [draggingId, dragOffset, annotations]);

    // Add New Elements
    const addText = () => {
        const newId = Date.now();
        setAnnotations(prev => [...prev, {
            id: newId, type: 'text', pageIndex: currentPage - 1, 
            x: 50, y: 50, 
            textValue: 'New Text', fontSize: 16, color: COLORS[0]
        }]);
        setSelectedAnnId(newId);
    };

    const addWhiteout = () => {
        const newId = Date.now();
        setAnnotations(prev => [...prev, {
            id: newId, type: 'whiteout', pageIndex: currentPage - 1, 
            x: 50, y: 50, 
            width: 150, height: 30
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

    // Stamping Engine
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

                if (ann.type === 'whiteout') {
                    const actualW = ann.width * scaleX;
                    const actualH = ann.height * scaleY;
                    const actualY = height - (ann.y * scaleY) - actualH; 

                    targetPage.drawRectangle({
                        x: actualX, y: actualY,
                        width: actualW, height: actualH,
                        color: rgb(1, 1, 1), // Pure white
                    });
                } else if (ann.type === 'text') {
                    // PDF-lib draws text from the bottom baseline, so we need to adjust Y slightly
                    const actualFontSize = ann.fontSize * scaleY;
                    const actualY = height - (ann.y * scaleY) - (actualFontSize * 0.8);

                    targetPage.drawText(ann.textValue, {
                        x: actualX,
                        y: actualY,
                        size: actualFontSize,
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
                <link rel="icon" href="data:image/svg+xml,<svg xmlns=%22http://www.w3.org/2000/svg%22 viewBox=%220 0 100 100%22><text y=%22.9em%22 font-size=%2290%22 font-family=%22'Material Icons Round', sans-serif%22>text_fields</text></svg>" />
            </Head>

            <div className={styles.header}>
                <Link href="/pdf" passHref legacyBehavior>
                    <a className={styles.backBtn}><span className="material-icons-round">arrow_back</span> Back</a>
                </Link>
                <h2>Edit & Annotate</h2>
            </div>

            <div className={styles.mainGrid}>
                
                {/* LEFT PANEL */}
                <div className={styles.panelLeft}>
                    
                    {selectedAnn ? (
                        <div className={styles.editMenuActive}>
                            <div className={styles.editMenuHeader}>
                                <h3 className={styles.panelTitle} style={{border: 'none', padding: 0}}>
                                    {selectedAnn.type === 'text' ? 'Edit Text' : 'Edit Whiteout'}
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
                                            <span className={styles.colorLabel}>Color:</span>
                                            <div className={styles.colorDots}>
                                                {COLORS.map(color => (
                                                    <button 
                                                        key={color.name}
                                                        className={`${styles.colorDot} ${selectedAnn.color.name === color.name ? styles.activeColor : ''}`}
                                                        style={{ backgroundColor: color.hex, border: color.name === 'White' ? '1px solid #cbd5e1' : 'none' }}
                                                        onClick={() => updateAnnotation(selectedAnn.id, { color: color })}
                                                    />
                                                ))}
                                            </div>
                                        </div>
                                    </>
                                )}

                                {selectedAnn.type === 'whiteout' && (
                                    <>
                                        <div className={styles.sliderRow}>
                                            <div className={styles.sliderHeader}>
                                                <span>Width</span>
                                                <span>{selectedAnn.width}px</span>
                                            </div>
                                            <input 
                                                type="range" min="20" max="600" 
                                                value={selectedAnn.width} 
                                                onChange={(e) => updateAnnotation(selectedAnn.id, { width: parseInt(e.target.value) })}
                                                className={styles.rangeSlider}
                                            />
                                        </div>
                                        <div className={styles.sliderRow}>
                                            <div className={styles.sliderHeader}>
                                                <span>Height</span>
                                                <span>{selectedAnn.height}px</span>
                                            </div>
                                            <input 
                                                type="range" min="10" max="400" 
                                                value={selectedAnn.height} 
                                                onChange={(e) => updateAnnotation(selectedAnn.id, { height: parseInt(e.target.value) })}
                                                className={styles.rangeSlider}
                                            />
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
                                    <span className="material-icons-round">title</span> Add Text
                                </button>
                                <button className={styles.secondaryBtn} onClick={addWhiteout}>
                                    <span className="material-icons-round">format_paint</span> Add Whiteout Box
                                </button>
                            </div>
                            <div className={styles.infoBox}>
                                <span className="material-icons-round">lightbulb</span>
                                <p>To change an old rate, drop a <strong>Whiteout Box</strong> over it, then place a new <strong>Text</strong> block on top.</p>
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
                        <div className={styles.scrollWrapper} ref={scrollContainerRef} onScroll={handleScroll} onClick={(e) => { if (e.target === e.currentTarget) setSelectedAnnId(null); }}>
                            
                            {renderedPages.map((pageDataUrl, index) => (
                                <div key={index} className={styles.pageContainer} ref={el => pageRefs.current[index] = el} onClick={() => setSelectedAnnId(null)}>
                                    <img src={pageDataUrl} alt={`Page ${index + 1}`} className={styles.documentBg} draggable={false} />
                                    
                                    {annotations.filter(ann => ann.pageIndex === index).map(ann => {
                                        const isSelected = selectedAnnId === ann.id;
                                        
                                        return (
                                            <div 
                                                key={ann.id}
                                                className={`${styles.draggableAnn} ${isSelected ? styles.selectedAnn : ''} ${ann.type === 'whiteout' ? styles.whiteoutBlock : ''}`}
                                                style={{ 
                                                    left: `${ann.x}px`, top: `${ann.y}px`, 
                                                    width: ann.type === 'whiteout' ? `${ann.width}px` : 'auto', 
                                                    height: ann.type === 'whiteout' ? `${ann.height}px` : 'auto', 
                                                    zIndex: draggingId === ann.id ? 50 : (isSelected ? 40 : 10),
                                                    cursor: draggingId === ann.id ? 'grabbing' : 'grab'
                                                }}
                                                onMouseDown={(e) => {
                                                    e.stopPropagation();
                                                    setSelectedAnnId(ann.id);
                                                    const rect = e.currentTarget.getBoundingClientRect();
                                                    setDragOffset({ x: e.clientX - rect.left, y: e.clientY - rect.top });
                                                    setDraggingId(ann.id);
                                                }}
                                            >
                                                {ann.type === 'text' && (
                                                    <span style={{ fontSize: `${ann.fontSize}px`, color: ann.color.hex, whiteSpace: 'pre-wrap', lineHeight: 1.2 }}>
                                                        {ann.textValue || ' '}
                                                    </span>
                                                )}
                                                
                                                {isSelected && (
                                                    <button className={styles.deleteAnnBtn} onClick={(e) => { e.stopPropagation(); removeAnnotation(ann.id); }}>
                                                        <span className="material-icons-round">close</span>
                                                    </button>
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
