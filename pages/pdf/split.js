// pages/pdf/split.js
import React, { useState, useRef, useEffect } from 'react';
import Head from 'next/head';
import Link from 'next/link';
import { PDFDocument } from 'pdf-lib';
import styles from '../../styles/pdf/PdfSplit.module.css';

export default function SplitPdf() {
    const [pdfFile, setPdfFile] = useState(null);
    const [pdfBytes, setPdfBytes] = useState(null);
    const [customFileName, setCustomFileName] = useState('');
    
    // Array of page objects: { index, displayNum, previewUrl, selected }
    const [pages, setPages] = useState([]);
    const [isRendering, setIsRendering] = useState(false);
    const [isProcessing, setIsProcessing] = useState(false);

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
        setCustomFileName(`Extracted_${file.name}`);
        const arrayBuffer = await file.arrayBuffer();
        setPdfBytes(arrayBuffer);
        
        setIsRendering(true);
        try {
            const pdfjsLib = await import('pdfjs-dist');
            const loadingTask = pdfjsLib.getDocument({ data: arrayBuffer.slice(0) });
            const pdf = await loadingTask.promise;
            
            const newPages = [];
            for (let i = 1; i <= pdf.numPages; i++) {
                const page = await pdf.getPage(i);
                const viewport = page.getViewport({ scale: 0.5 }); // Low-res for grid
                const canvas = document.createElement('canvas');
                const ctx = canvas.getContext('2d');
                canvas.height = viewport.height;
                canvas.width = viewport.width;
                await page.render({ canvasContext: ctx, viewport }).promise;
                
                newPages.push({
                    index: i - 1, // 0-indexed for pdf-lib
                    displayNum: i,
                    previewUrl: canvas.toDataURL('image/jpeg', 0.8),
                    selected: false // Default to not selected
                });
            }
            setPages(newPages);
        } catch (error) {
            console.error("Load error:", error);
            alert("Failed to render PDF document.");
        }
        setIsRendering(false);
        e.target.value = null; 
    };

    const togglePageSelection = (indexToToggle) => {
        setPages(prev => prev.map(p => 
            p.index === indexToToggle ? { ...p, selected: !p.selected } : p
        ));
    };

    const selectAll = () => setPages(prev => prev.map(p => ({ ...p, selected: true })));
    const deselectAll = () => setPages(prev => prev.map(p => ({ ...p, selected: false })));

    const extractPages = async () => {
        const selectedPages = pages.filter(p => p.selected);
        if (selectedPages.length === 0) return alert('Please select at least one page to extract.');
        
        setIsProcessing(true);
        try {
            const sourcePdf = await PDFDocument.load(pdfBytes.slice(0));
            const newPdf = await PDFDocument.create();
            
            // Get array of original indices to copy
            const indicesToCopy = selectedPages.map(p => p.index);
            
            // Copy pages from original document
            const copiedPages = await newPdf.copyPages(sourcePdf, indicesToCopy);
            
            // Add them to the new document
            copiedPages.forEach(page => newPdf.addPage(page));

            const pdfBytesSaved = await newPdf.save();
            const blob = new Blob([pdfBytesSaved], { type: 'application/pdf' });
            const url = URL.createObjectURL(blob);
            
            const finalName = customFileName.toLowerCase().endsWith('.pdf') ? customFileName : `${customFileName || 'Extracted_Pages'}.pdf`;

            const link = document.createElement('a');
            link.href = url;
            link.download = finalName;
            link.click();
            URL.revokeObjectURL(url);
        } catch (error) {
            console.error("Split Error:", error);
            alert(`Failed to extract pages: ${error.message}`);
        }
        setIsProcessing(false);
    };

    const selectedCount = pages.filter(p => p.selected).length;

    return (
        <div className={styles.pageWrapper}>
            <Head>
                <title>Split & Extract | Dispatch Pro</title>
                <link rel="icon" type="image/svg+xml" href="https://api.iconify.design/material-symbols/call-split-rounded.svg?color=%23007aff" />
            </Head>

            <div className={styles.header}>
                <Link href="/pdf" passHref legacyBehavior>
                    <a className={styles.backBtn}><span className="material-icons-round">arrow_back</span> Back</a>
                </Link>
                <h2>Split & Extract Pages</h2>
            </div>

            <div className={styles.mainContainer}>
                
                <div className={styles.topBar}>
                    <div className={styles.fileStatus}>
                        {pdfFile ? (
                            <>
                                <span className="material-icons-round" style={{color: '#3b82f6'}}>description</span>
                                <span className={styles.fileName}>{pdfFile.name}</span>
                                <span className={styles.pageCountBadge}>{pages.length} Pages</span>
                            </>
                        ) : (
                            <span className={styles.placeholderText}>Upload a PDF to get started</span>
                        )}
                    </div>
                    
                    {pages.length > 0 && (
                        <div className={styles.actionsGroup}>
                            <button className={styles.textBtn} onClick={selectAll}>Select All</button>
                            <button className={styles.textBtn} onClick={deselectAll}>Clear</button>
                            
                            <div className={styles.saveActions}>
                                <input 
                                    type="text" 
                                    className={styles.fileNameInput} 
                                    value={customFileName} 
                                    onChange={(e) => setCustomFileName(e.target.value)} 
                                    placeholder="File Name"
                                />
                                <button 
                                    className={styles.extractBtn} 
                                    onClick={extractPages} 
                                    disabled={isProcessing || selectedCount === 0}
                                >
                                    {isProcessing ? 'Processing...' : `Extract ${selectedCount} Page${selectedCount !== 1 ? 's' : ''}`}
                                </button>
                            </div>
                        </div>
                    )}
                </div>

                <div className={styles.workspace}>
                    {pages.length === 0 ? (
                        <div className={styles.uploadZone}>
                            {isRendering ? (
                                <div className={styles.loadingState}>
                                    <span className="material-icons-round" style={{animation: 'spin 1.5s linear infinite'}}>sync</span>
                                    <span>Rendering Pages...</span>
                                </div>
                            ) : (
                                <>
                                    <span className="material-icons-round">upload_file</span>
                                    <p>Upload a massive PDF to rip specific pages out</p>
                                    <input type="file" accept="application/pdf" onChange={handleFileUpload} />
                                </>
                            )}
                        </div>
                    ) : (
                        <div className={styles.gridContainer}>
                            {pages.map((page) => (
                                <div 
                                    key={page.index} 
                                    className={`${styles.pageCard} ${page.selected ? styles.selectedCard : ''}`}
                                    onClick={() => togglePageSelection(page.index)}
                                >
                                    <div className={styles.checkOverlay}>
                                        {page.selected && <span className="material-icons-round">check_circle</span>}
                                    </div>
                                    <img src={page.previewUrl} alt={`Page ${page.displayNum}`} className={styles.pageThumbnail} draggable={false} />
                                    <div className={styles.pageNumberBadge}>Pg {page.displayNum}</div>
                                </div>
                            ))}
                        </div>
                    )}
                </div>

            </div>
        </div>
    );
}
