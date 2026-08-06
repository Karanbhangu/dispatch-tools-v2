// pages/pdf/merge.js
import React, { useState, useRef, useEffect } from 'react';
import Head from 'next/head';
import Link from 'next/link';
import { PDFDocument } from 'pdf-lib';
import styles from '../../styles/PdfMerge.module.css';

const FILE_COLORS = ['#3b82f6', '#8b5cf6', '#10b981', '#f59e0b', '#ec4899', '#14b8a6'];

export default function MergePdf() {
    const [uploadedFiles, setUploadedFiles] = useState([]);
    const [storyboard, setStoryboard] = useState([]);
    const [customFileName, setCustomFileName] = useState('Merged_Manifest');
    const [isProcessing, setIsProcessing] = useState(false);
    const [isRendering, setIsRendering] = useState(false);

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
                    id: fileId,
                    name: file.name,
                    bytes: arrayBuffer,
                    color: colorHex
                });

                const loadingTask = pdfjsLib.getDocument({ data: arrayBuffer.slice(0) });
                const pdf = await loadingTask.promise;
                
                for (let i = 1; i <= pdf.numPages; i++) {
                    const page = await pdf.getPage(i);
                    const viewport = page.getViewport({ scale: 0.5 });
                    const canvas = document.createElement('canvas');
                    const ctx = canvas.getContext('2d');
                    canvas.height = viewport.height;
                    canvas.width = viewport.width;
                    
                    await page.render({ canvasContext: ctx, viewport }).promise;
                    
                    newStoryboard.push({
                        id: `page_${fileId}_${i}`,
                        fileId: fileId,
                        originalPageIndex: i - 1,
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
        e.target.value = null; 
    };

    const removeFile = (fileId) => {
        setUploadedFiles(prev => prev.filter(f => f.id !== fileId));
        setStoryboard(prev => prev.filter(p => p.fileId !== fileId));
    };

    const removePage = (pageId) => {
        setStoryboard(prev => prev.filter(p => p.id !== pageId));
    };

    const handleDragStart = (e, index) => {
        dragItem.current = index;
        e.dataTransfer.effectAllowed = 'move';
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

    const mergeDocuments = async () => {
        if (storyboard.length === 0) return alert('No pages to merge.');
        
        setIsProcessing(true);
        try {
            const mergedPdf = await PDFDocument.create();
            const loadedDocs = {};
            
            for (const file of uploadedFiles) {
                loadedDocs[file.id] = await PDFDocument.load(file.bytes.slice(0));
            }

            for (const page of storyboard) {
                const sourcePdf = loadedDocs[page.fileId];
                const [copiedPage] = await mergedPdf.copyPages(sourcePdf, [page.originalPageIndex]);
                mergedPdf.addPage(copiedPage);
            }

            const pdfBytesSaved = await mergedPdf.save();
            const blob = new Blob([pdfBytesSaved], { type: 'application/pdf' });
            const url = URL.createObjectURL(blob);
            
            const finalName = customFileName.toLowerCase().endsWith('.pdf') ? customFileName : `${customFileName || 'Merged_Document'}.pdf`;

            const link = document.createElement('a');
            link.href = url;
            link.download = finalName;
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
            <Head>
    <title>Merge PDFs | Dispatch Pro</title>
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <link rel="icon" href="data:image/svg+xml,<svg xmlns=%22http://www.w3.org/2000/svg%22 viewBox=%220 0 100 100%22><text y=%22.9em%22 font-size=%2290%22 font-family=%22'Material Icons Round', sans-serif%22>call_merge</text></svg>" />
</Head>

            <div className={styles.header}>
                <Link href="/pdf" passHref legacyBehavior>
                    <a className={styles.backBtn}><span className="material-icons-round">arrow_back</span> Back</a>
                </Link>
                <h2>Document Merger</h2>
            </div>

            <div className={styles.mainGrid}>
                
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

                <div className={styles.panelRight}>
                    <div className={styles.rightHeader}>
                        <h3 className={styles.panelTitle} style={{ border: 'none', padding: 0 }}>
                            2. Visual Storyboard
                        </h3>
                        
                        <div className={styles.headerActions}>
                            <span className={styles.pageCount}>{storyboard.length} Total Pages</span>
                            
                            {storyboard.length > 0 && (
                                <div className={styles.saveActions}>
                                    <input 
                                        type="text" 
                                        className={styles.fileNameInput} 
                                        value={customFileName} 
                                        onChange={(e) => setCustomFileName(e.target.value)} 
                                        placeholder="File Name"
                                    />
                                    <button 
                                        className={styles.mergeBtn} 
                                        onClick={mergeDocuments} 
                                        disabled={isProcessing}
                                    >
                                        {isProcessing ? 'Merging...' : 'Compile & Download'}
                                    </button>
                                </div>
                            )}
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
