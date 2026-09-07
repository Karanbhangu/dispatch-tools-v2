import React, { useState, useRef, useEffect } from 'react';
import Head from 'next/head';
import Link from 'next/link';
import { PDFDocument, degrees } from 'pdf-lib';
import styles from '../../styles/pdf/PdfMerge.module.css';

const FILE_COLORS = ['#3b82f6', '#8b5cf6', '#10b981', '#f59e0b', '#ec4899', '#14b8a6'];

export default function MergePdf() {
    const [uploadedFiles, setUploadedFiles] = useState([]);
    const [storyboard, setStoryboard] = useState([]);
    const [customFileName, setCustomFileName] = useState('');
    const [isProcessing, setIsProcessing] = useState(false);
    const [isRendering, setIsRendering] = useState(false);

    // Cropping Engine State
    const [cropTargetId, setCropTargetId] = useState(null);
    const [cropStart, setCropStart] = useState(null);
    const [cropCurrent, setCropCurrent] = useState(null);
    const cropContainerRef = useRef(null);

    const dragItem = useRef();
    const dragOverItem = useRef();

    useEffect(() => {
        import('pdfjs-dist').then(pdfjsLib => {
            pdfjsLib.GlobalWorkerOptions.workerSrc = `https://cdnjs.cloudflare.com/ajax/libs/pdf.js/${pdfjsLib.version}/pdf.worker.min.mjs`;
        });
    }, []);

    const handleFileUpload = async (e) => {
        const files = Array.from(e.target.files);
        if (!files.length) return;

        setIsRendering(true);
        try {
            const pdfjsLib = await import('pdfjs-dist');
            let newUploadedFiles = [...uploadedFiles];
            let newStoryboard = [...storyboard];

            for (const file of files) {
                if (file.type !== 'application/pdf') continue;

                const fileId = `file_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
                const colorHex = FILE_COLORS[newUploadedFiles.length % FILE_COLORS.length];
                const arrayBuffer = await file.arrayBuffer();
                
                newUploadedFiles.push({
                    id: fileId, name: file.name, bytes: arrayBuffer, color: colorHex
                });

                const loadingTask = pdfjsLib.getDocument({ data: arrayBuffer.slice(0) });
                const pdf = await loadingTask.promise;
                
                for (let i = 1; i <= pdf.numPages; i++) {
                    const page = await pdf.getPage(i);
                    const viewport = page.getViewport({ scale: 1.5 }); 
                    const canvas = document.createElement('canvas');
                    const ctx = canvas.getContext('2d');
                    canvas.height = viewport.height;
                    canvas.width = viewport.width;
                    
                    await page.render({ canvasContext: ctx, viewport }).promise;
                    
                    newStoryboard.push({
                        id: `page_${fileId}_${i}_${Date.now()}`,
                        fileId: fileId,
                        originalPageIndex: i - 1,
                        displayNumber: i,
                        previewUrl: canvas.toDataURL('image/jpeg', 0.8),
                        color: colorHex,
                        rotation: 0, 
                        cropBox: null 
                    });
                }
            }
            if (!customFileName) setCustomFileName('Merged_Manifest');
            setUploadedFiles(newUploadedFiles);
            setStoryboard(newStoryboard);
        } catch (error) {
            console.error("Error processing PDFs:", error);
            alert("Failed to read one or more PDF files.");
        }
        setIsRendering(false);
        e.target.value = null; 
    };

    const removeFile = (fileId) => {
        setUploadedFiles(prev => prev.filter(f => f.id !== fileId));
        setStoryboard(prev => prev.filter(p => p.fileId !== fileId));
    };

    const removePage = (pageId) => {
        setStoryboard(prev => prev.filter(p => p.id !== pageId));
    };

    const rotatePage = (pageId) => {
        setStoryboard(prev => prev.map(p => p.id === pageId ? { ...p, rotation: (p.rotation + 90) % 360 } : p));
    };

    const duplicatePage = (pageId) => {
        const idx = storyboard.findIndex(p => p.id === pageId);
        if (idx === -1) return;
        const pageToCopy = storyboard[idx];
        const newPage = { ...pageToCopy, id: `page_dup_${Date.now()}_${Math.random().toString(36).substr(2, 5)}` };
        
        const newStoryboard = [...storyboard];
        newStoryboard.splice(idx + 1, 0, newPage);
        setStoryboard(newStoryboard);
    };

    // --- Drag & Drop Methods ---
    const handleDragStart = (e, index) => {
        dragItem.current = index;
        e.dataTransfer.effectAllowed = 'move';
        setTimeout(() => { if (e.target) e.target.style.opacity = '0.4'; }, 0);
    };

    const handleDragEnter = (e, index) => { dragOverItem.current = index; };

    const handleDragEnd = (e) => {
        e.target.style.opacity = '1';
        if (dragItem.current === undefined || dragOverItem.current === undefined) return;
        if (dragItem.current === dragOverItem.current) return;
        
        const newStoryboard = [...storyboard];
        const draggedItemContent = newStoryboard[dragItem.current];
        
        newStoryboard.splice(dragItem.current, 1);
        newStoryboard.splice(dragOverItem.current, 0, draggedItemContent);
        
        dragItem.current = null;
        dragOverItem.current = null;
        setStoryboard(newStoryboard);
    };

    // --- Cropping Engine ---
    const startCropping = (pageId) => { setCropTargetId(pageId); };
    const cancelCrop = () => { setCropTargetId(null); setCropStart(null); setCropCurrent(null); };

    const handleCropMouseDown = (e) => {
        if (!cropContainerRef.current) return;
        const rect = cropContainerRef.current.getBoundingClientRect();
        const x = ((e.clientX - rect.left) / rect.width) * 100;
        const y = ((e.clientY - rect.top) / rect.height) * 100;
        setCropStart({ x, y });
        setCropCurrent({ x, y });
    };

    const handleCropMouseMove = (e) => {
        if (!cropStart || !cropContainerRef.current) return;
        const rect = cropContainerRef.current.getBoundingClientRect();
        let x = ((e.clientX - rect.left) / rect.width) * 100;
        let y = ((e.clientY - rect.top) / rect.height) * 100;
        x = Math.max(0, Math.min(100, x));
        y = Math.max(0, Math.min(100, y));
        setCropCurrent({ x, y });
    };

    const handleCropMouseUp = () => {
        if (!cropStart || !cropCurrent) return;
        if (Math.abs(cropStart.x - cropCurrent.x) < 2 || Math.abs(cropStart.y - cropCurrent.y) < 2) {
            setCropStart(null); setCropCurrent(null); return; 
        }
        
        const x = Math.min(cropStart.x, cropCurrent.x);
        const y = Math.min(cropStart.y, cropCurrent.y);
        const width = Math.abs(cropStart.x - cropCurrent.x);
        const height = Math.abs(cropStart.y - cropCurrent.y);

        setStoryboard(prev => prev.map(p => p.id === cropTargetId ? { ...p, cropBox: { x, y, width, height } } : p));
        setCropTargetId(null);
        setCropStart(null);
        setCropCurrent(null);
    };

    const resetCrop = (e, pageId) => {
        e.stopPropagation();
        setStoryboard(prev => prev.map(p => p.id === pageId ? { ...p, cropBox: null } : p));
    };

    const getCropRect = () => {
        if (!cropStart || !cropCurrent) return null;
        return {
            left: `${Math.min(cropStart.x, cropCurrent.x)}%`, top: `${Math.min(cropStart.y, cropCurrent.y)}%`,
            width: `${Math.abs(cropStart.x - cropCurrent.x)}%`, height: `${Math.abs(cropStart.y - cropCurrent.y)}%`
        };
    };

    // --- Final Build Engine ---
    const mergeDocuments = async () => {
        if (storyboard.length === 0) return alert('No pages to merge.');
        
        setIsProcessing(true);
        try {
            const mergedPdf = await PDFDocument.create();
            const loadedDocs = {};
            
            const uniqueFileIds = [...new Set(storyboard.map(p => p.fileId))];
            for (const fId of uniqueFileIds) {
                const fileObj = uploadedFiles.find(f => f.id === fId);
                if (fileObj) {
                    loadedDocs[fId] = await PDFDocument.load(fileObj.bytes.slice(0));
                }
            }

            for (const page of storyboard) {
                const sourcePdf = loadedDocs[page.fileId];
                const srcPage = sourcePdf.getPage(page.originalPageIndex);
                const { width, height } = srcPage.getSize();
                
                // Keep the document standardized by creating a new blank page of the original size
                const newPage = mergedPdf.addPage([width, height]);

                if (page.cropBox) {
                    // Extract precise crop coordinates
                    const pdfW = (page.cropBox.width / 100) * width;
                    const pdfH = (page.cropBox.height / 100) * height;
                    const pdfX = (page.cropBox.x / 100) * width;
                    const pdfY = height - ((page.cropBox.y / 100) * height) - pdfH;

                    // Embed only the cropped area
                    const embeddedPage = await mergedPdf.embedPage(srcPage, {
                        left: pdfX, bottom: pdfY, right: pdfX + pdfW, top: pdfY + pdfH
                    });

                    // Draw the cropped segment exactly in the center of the standard page
                    newPage.drawPage(embeddedPage, {
                        x: (width / 2) - (pdfW / 2),
                        y: (height / 2) - (pdfH / 2),
                        width: pdfW, height: pdfH
                    });
                } else {
                    const embeddedPage = await mergedPdf.embedPage(srcPage);
                    newPage.drawPage(embeddedPage, {
                        x: 0, y: 0, width: width, height: height
                    });
                }

                // Apply rotation
                if (page.rotation > 0) {
                    newPage.setRotation(degrees(page.rotation));
                }
            }

            const pdfBytesSaved = await mergedPdf.save();
            const blob = new Blob([pdfBytesSaved], { type: 'application/pdf' });
            const url = URL.createObjectURL(blob);
            
            const finalName = customFileName.toLowerCase().endsWith('.pdf') ? customFileName : `${customFileName || 'Merged_Document'}.pdf`;

            const link = document.createElement('a');
            link.href = url; link.download = finalName; link.click(); URL.revokeObjectURL(url);
        } catch (error) {
            console.error("Merge Error:", error);
            alert(`Failed to merge PDFs: ${error.message}`);
        }
        setIsProcessing(false);
    };

    const cropTargetPage = storyboard.find(p => p.id === cropTargetId);
    const cropOverlayRect = getCropRect();

    return (
        <div className={styles.pageWrapper}>
            <Head>
                <title>Advanced Merge & Build | Dispatch Pro</title>
                <link rel="icon" type="image/svg+xml" href="https://api.iconify.design/material-symbols/call-merge-rounded.svg?color=%23007aff" />
            </Head>

            <div className={styles.header}>
                <Link href="/pdf" passHref legacyBehavior>
                    <a className={styles.backBtn}><span className="material-icons-round">arrow_back</span> Back to Tools</a>
                </Link>
                <h2>Advanced Document Merger</h2>
            </div>

            <div className={styles.mainGrid}>
                
                {/* LEFT: FILE INGESTION */}
                <div className={styles.panelLeft}>
                    <h3 className={styles.panelTitle}>1. Upload Files</h3>
                    
                    <div className={styles.uploadZone}>
                        {isRendering ? (
                            <div className={styles.loadingState}>
                                <span className="material-icons-round" style={{animation: 'spin 1.5s linear infinite'}}>sync</span>
                                <span>Ripping Pages...</span>
                            </div>
                        ) : (
                            <>
                                <span className="material-icons-round">cloud_upload</span>
                                <p>Drag & Drop PDFs here</p>
                                <input type="file" accept="application/pdf" multiple onChange={handleFileUpload} />
                            </>
                        )}
                    </div>

                    <div className={styles.fileList}>
                        {uploadedFiles.map((file, idx) => (
                            <div key={file.id} className={styles.fileItem} style={{ borderLeftColor: file.color }}>
                                <div className={styles.fileInfo}>
                                    <span className={styles.fileBadge} style={{ backgroundColor: file.color }}>{idx + 1}</span>
                                    <span className={styles.fileName}>{file.name}</span>
                                </div>
                                <button className={styles.iconBtnDanger} onClick={() => removeFile(file.id)} title="Remove File">
                                    <span className="material-icons-round">close</span>
                                </button>
                            </div>
                        ))}
                        {uploadedFiles.length === 0 && (
                            <div className={styles.emptyFiles}>No documents loaded.</div>
                        )}
                    </div>
                </div>

                {/* RIGHT: THE STORYBOARD */}
                <div className={styles.panelRight}>
                    <div className={styles.rightHeader}>
                        <h3 className={styles.panelTitle} style={{ border: 'none', padding: 0 }}>
                            2. Visual Storyboard
                        </h3>
                        
                        <div className={styles.headerActions}>
                            <span className={styles.pageCount}>{storyboard.length} Pages</span>
                            
                            {storyboard.length > 0 && (
                                <div className={styles.saveActions}>
                                    <input 
                                        type="text" 
                                        className={styles.fileNameInput} 
                                        value={customFileName} 
                                        onChange={(e) => setCustomFileName(e.target.value)} 
                                        placeholder="Merged_Manifest.pdf"
                                    />
                                    <button 
                                        className={styles.mergeBtn} 
                                        onClick={mergeDocuments} 
                                        disabled={isProcessing}
                                    >
                                        <span className="material-icons-round">build</span>
                                        {isProcessing ? 'Merging...' : 'Compile Document'}
                                    </button>
                                </div>
                            )}
                        </div>
                    </div>
                    
                    <div className={styles.storyboardWrapper}>
                        {storyboard.length === 0 ? (
                            <div className={styles.emptyStoryboard}>
                                <div className={styles.emptyIconBg}>
                                    <span className="material-icons-round">view_carousel</span>
                                </div>
                                <h4>Your Storyboard is Empty</h4>
                                <p>Upload PDFs on the left to view and organize pages here.</p>
                                <span>Drag to reorder • Duplicate • Rotate • Crop</span>
                            </div>
                        ) : (
                            <div className={styles.pageGrid}>
                                {storyboard.map((page, index) => {
                                    let clipStyle = {};
                                    if (page.cropBox) {
                                        const { x, y, width, height } = page.cropBox;
                                        clipStyle = { clipPath: `inset(${y}% ${100 - (x + width)}% ${100 - (y + height)}% ${x}%)` };
                                    }

                                    return (
                                        <div 
                                            key={page.id} 
                                            className={styles.pageCard}
                                            draggable
                                            onDragStart={(e) => handleDragStart(e, index)}
                                            onDragEnter={(e) => handleDragEnter(e, index)}
                                            onDragEnd={handleDragEnd}
                                            onDragOver={(e) => e.preventDefault()}
                                        >
                                            <div className={styles.pageHeader} style={{ backgroundColor: page.color }}>
                                                <span className={styles.pageLabel}>Pg {page.displayNumber}</span>
                                                <button className={styles.pageDeleteBtn} onClick={() => removePage(page.id)} title="Remove Page">
                                                    <span className="material-icons-round">close</span>
                                                </button>
                                            </div>
                                            
                                            <div className={styles.thumbnailContainer}>
                                                <img 
                                                    src={page.previewUrl} 
                                                    alt={`Page ${page.displayNumber}`} 
                                                    className={styles.pageThumbnail} 
                                                    style={{ transform: `rotate(${page.rotation}deg)`, ...clipStyle }}
                                                    draggable={false} 
                                                />
                                                {page.cropBox && (
                                                    <button className={styles.cropResetBadge} onClick={(e) => resetCrop(e, page.id)} title="Remove Crop">
                                                        <span className="material-icons-round">crop_free</span> Cropped
                                                    </button>
                                                )}
                                                <div className={styles.pageIndexBadge}>{index + 1}</div>
                                                
                                                {/* Hover Action Menu */}
                                                <div className={styles.cardActionsHover}>
                                                    <button onClick={() => rotatePage(page.id)} title="Rotate 90°"><span className="material-icons-round">rotate_right</span></button>
                                                    <button onClick={() => duplicatePage(page.id)} title="Duplicate Page"><span className="material-icons-round">content_copy</span></button>
                                                    <button onClick={() => startCropping(page.id)} title="Crop Page"><span className="material-icons-round">crop</span></button>
                                                </div>
                                            </div>
                                        </div>
                                    );
                                })}
                            </div>
                        )}
                    </div>
                </div>
            </div>

            {/* FULL SCREEN CROP MODAL */}
            {cropTargetPage && (
                <div className={styles.cropModalOverlay}>
                    <div className={styles.cropModalHeader}>
                        <div style={{display: 'flex', flexDirection: 'column'}}>
                            <h3>Precision Crop: Page {cropTargetPage.displayNumber}</h3>
                            <span style={{fontSize: '0.9rem', color: '#cbd5e1'}}>Draw a box over the area you want to keep. The content will be centered on a full-size page.</span>
                        </div>
                        <div style={{display: 'flex', gap: '12px'}}>
                            <button className={`${styles.btn} ${styles.btnSecondary}`} onClick={cancelCrop}>Close Editor</button>
                        </div>
                    </div>
                    
                    <div className={styles.cropModalBody}>
                        <div 
                            className={styles.cropWorkspace}
                            ref={cropContainerRef}
                            onMouseDown={handleCropMouseDown}
                            onMouseMove={handleCropMouseMove}
                            onMouseUp={handleCropMouseUp}
                            onMouseLeave={handleCropMouseUp}
                        >
                            <img 
                                src={cropTargetPage.previewUrl} 
                                alt="Crop target" 
                                className={styles.cropTargetImg}
                                style={{ transform: `rotate(${cropTargetPage.rotation}deg)` }}
                                draggable={false}
                            />
                            <div className={styles.cropDarkenOverlay} />
                            
                            {!cropStart && cropTargetPage.cropBox && (
                                <div 
                                    className={styles.cropSelectionFixed} 
                                    style={{
                                        left: `${cropTargetPage.cropBox.x}%`, top: `${cropTargetPage.cropBox.y}%`,
                                        width: `${cropTargetPage.cropBox.width}%`, height: `${cropTargetPage.cropBox.height}%`
                                    }}
                                />
                            )}

                            {cropOverlayRect && (
                                <div className={styles.cropSelectionActive} style={cropOverlayRect}>
                                    <div className={styles.cropHandle} style={{top: -5, left: -5, cursor: 'nwse-resize'}}/>
                                    <div className={styles.cropHandle} style={{top: -5, right: -5, cursor: 'nesw-resize'}}/>
                                    <div className={styles.cropHandle} style={{bottom: -5, left: -5, cursor: 'nesw-resize'}}/>
                                    <div className={styles.cropHandle} style={{bottom: -5, right: -5, cursor: 'nwse-resize'}}/>
                                </div>
                            )}
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
