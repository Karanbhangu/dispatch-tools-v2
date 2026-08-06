// pages/pdf/merge.js
import React, { useState, useRef, useEffect } from 'react';
import Head from 'next/head';
import Link from 'next/link';
import { PDFDocument } from 'pdf-lib';
import styles from '../../styles/PdfMerge.module.css';

// Badge colors to visually distinguish which file a page came from
const FILE_COLORS = ['#3b82f6', '#8b5cf6', '#10b981', '#f59e0b', '#ec4899', '#14b8a6'];

export default function MergePdf() {
    const [uploadedFiles, setUploadedFiles] = useState([]); // Stores raw files & bytes
    const [storyboard, setStoryboard] = useState([]); // Stores individual pages for the grid
    const [isProcessing, setIsProcessing] = useState(false);
    const [isRendering, setIsRendering] = useState(false);

    // Drag & Drop Refs for the Storyboard
    const dragItem = useRef();
    const dragOverItem = useRef();

    // Initialize Global PDF.js Worker
    useEffect(() => {
        import('pdfjs-dist').then(pdfjsLib => {
            pdfjsLib.GlobalWorkerOptions.workerSrc = `https://cdnjs.cloudflare.com/ajax/libs/pdf.js/${pdfjsLib.version}/pdf.worker.min.mjs`;
        });
    }, []);

    // 1. Process Uploaded File and Rip Pages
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
                    id: fileId,
                    name: file.name,
                    bytes: arrayBuffer,
                    color: colorHex
                });

                // Load into PDF.js to generate thumbnails
                const loadingTask = pdfjsLib.getDocument({ data: arrayBuffer.slice(0) });
                const pdf = await loadingTask.promise;
                
                for (let i = 1; i <= pdf.numPages; i++) {
                    const page = await pdf.getPage(i);
                    const viewport = page.getViewport({ scale: 0.5 }); // Low-res for quick grid thumbnails
                    const canvas = document.createElement('canvas');
                    const ctx = canvas.getContext('2d');
                    canvas.height = viewport.height;
                    canvas.width = viewport.width;
                    
                    await page.render({ canvasContext: ctx, viewport }).promise;
                    
                    newStoryboard.push({
                        id: `page_${fileId}_${i}`,
                        fileId: fileId,
                        originalPageIndex: i - 1, // pdf-lib is 0-indexed
                        displayNumber: i,
                        previewUrl: canvas.toDataURL('image/jpeg', 0.7),
                        color: colorHex
                    });
                }
            }

            setUploadedFiles(newUploadedFiles);
            setStoryboard(newStoryboard);
        } catch (error) {
            console.error("Error processing PDFs:", error);
            alert("Failed to read one or more PDF files.");
        }
        setIsRendering(false);
        // Reset file input so you can upload the same file again if needed
        e.target.value = null; 
    };

    // 2. Remove an entire file (and all its pages from the storyboard)
    const removeFile = (fileId) => {
        setUploadedFiles(prev => prev.filter(f => f.id !== fileId));
        setStoryboard(prev => prev.filter(p => p.fileId !== fileId));
    };

    // 3. Remove a single page from the storyboard
    const removePage = (pageId) => {
        setStoryboard(prev => prev.filter(p => p.id !== pageId));
    };

    // 4. Drag and Drop Handlers for Reordering
    const handleDragStart = (e, index) => {
        dragItem.current = index;
        e.dataTransfer.effectAllowed = 'move';
        // Make the dragged ghost image slightly transparent
        e.target.style.opacity = '0.4';
    };

    const handleDragEnter = (e, index) => {
        dragOverItem.current = index;
    };

    const handleDragEnd = (e) => {
        e.target.style.opacity = '1';
        if (dragItem.current === undefined || dragOverItem.current === undefined) return;
        
        const newStoryboard = [...storyboard];
        const draggedItemContent = newStoryboard[dragItem.current];
        
        newStoryboard.splice(dragItem.current, 1);
        newStoryboard.splice(dragOverItem.current, 0, draggedItemContent);
        
        dragItem.current = null;
        dragOverItem.current = null;
        setStoryboard(newStoryboard);
    };

    // 5. The Master Merging Engine
    const mergeDocuments = async () => {
        if (storyboard.length === 0) return alert('No pages to merge.');
        
        setIsProcessing(true);
        try {
            const mergedPdf = await PDFDocument.create();
            
            // Pre-load all required raw files into pdf-lib instances
            const loadedDocs = {};
            for (const file of uploadedFiles) {
                loadedDocs[file.id] = await PDFDocument.load(file.bytes.slice(0));
            }

            // Iterate through the storyboard array and extract pages in exact visual order
            for (const page of storyboard) {
                const sourcePdf = loadedDocs[page.fileId];
                // Extract the specific page
                const [copiedPage] = await mergedPdf.copyPages(sourcePdf, [page.originalPageIndex]);
                // Append it to our new master document
                mergedPdf.addPage(copiedPage);
            }

            const pdfBytesSaved = await mergedPdf.save();
            const blob = new Blob([pdfBytesSaved], { type: 'application/pdf' });
            const url = URL.createObjectURL(blob);
            
            const link = document.createElement('a');
            link.href = url;
            link.download = `Merged_Manifest_${Date.now()}.pdf`;
            link.click();
            URL.revokeObjectURL(url);
        } catch (error) {
            console.error("Merge Error:", error);
            alert(`Failed to merge PDFs: ${error.message}`);
        }
        setIsProcessing(false);
    };

    return (
        <div className={styles.pageWrapper}>
            <Head><title>Merge PDFs | Dispatch Pro</title></Head>

            <div className={styles.header}>
                <Link href="/pdf" passHref legacyBehavior>
                    <a className={styles.backBtn}><span className="material-icons-round">arrow_back</span> Back</a>
                </Link>
                <h2>Document Merger</h2>
            </div>

            <div className={styles.mainGrid}>
                
                {/* LEFT PANEL: File Management */}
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
                                <span className="material-icons-round">note_add</span>
                                <p>Click to add PDFs</p>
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
                                <button className={styles.iconBtnDanger} onClick={() => removeFile(file.id)}>
                                    <span className="material-icons-round">delete</span>
                                </button>
                            </div>
                        ))}
                        {uploadedFiles.length === 0 && (
                            <div className={styles.emptyFiles}>No documents loaded.</div>
                        )}
                    </div>
                </div>

                {/* RIGHT PANEL: Visual Storyboard */}
                <div className={styles.panelRight}>
                    <div className={styles.rightHeader}>
                        <h3 className={styles.panelTitle} style={{ border: 'none', padding: 0 }}>
                            2. Visual Storyboard
                        </h3>
                        
                        <div className={styles.headerActions}>
                            <span className={styles.pageCount}>{storyboard.length} Total Pages</span>
                            <button 
                                className={styles.mergeBtn} 
                                onClick={mergeDocuments} 
                                disabled={isProcessing || storyboard.length === 0}
                            >
                                {isProcessing ? 'Merging...' : 'Compile & Download'}
                            </button>
                        </div>
                    </div>
                    
                    <div className={styles.storyboardWrapper}>
                        {storyboard.length === 0 ? (
                            <div className={styles.emptyStoryboard}>
                                <span className="material-icons-round">grid_view</span>
                                <p>Upload PDFs to view and organize pages here.</p>
                                <span>Drag and drop to reorder. Click 'X' to remove blank pages.</span>
                            </div>
                        ) : (
                            <div className={styles.pageGrid}>
                                {storyboard.map((page, index) => (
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
                                            <button className={styles.pageDeleteBtn} onClick={() => removePage(page.id)}>
                                                <span className="material-icons-round">close</span>
                                            </button>
                                        </div>
                                        <img src={page.previewUrl} alt={`Page ${page.displayNumber}`} className={styles.pageThumbnail} draggable={false} />
                                        <div className={styles.pageIndexBadge}>{index + 1}</div>
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>
                </div>
                
            </div>
        </div>
    );
}
