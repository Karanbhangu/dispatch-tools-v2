// pages/pdf/pdf-to-jpg.js
import React, { useState, useEffect } from 'react';
import Head from 'next/head';
import Link from 'next/link';
import styles from '../../styles/pdf/PdfToJpg.module.css';

export default function PdfToJpg() {
    const [pdfFile, setPdfFile] = useState(null);
    const [customFileName, setCustomFileName] = useState('');
    const [images, setImages] = useState([]);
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
        // Remove .pdf extension for the base filename
        const baseName = file.name.replace(/\.pdf$/i, '');
        setCustomFileName(baseName);
        
        setIsRendering(true);
        try {
            const arrayBuffer = await file.arrayBuffer();
            const pdfjsLib = await import('pdfjs-dist');
            const loadingTask = pdfjsLib.getDocument({ data: arrayBuffer.slice(0) });
            const pdf = await loadingTask.promise;
            
            const newImages = [];
            for (let i = 1; i <= pdf.numPages; i++) {
                const page = await pdf.getPage(i);
                // Scale 2.5 provides a very high quality, crisp JPG suitable for portals
                const viewport = page.getViewport({ scale: 2.5 }); 
                const canvas = document.createElement('canvas');
                const ctx = canvas.getContext('2d');
                canvas.height = viewport.height;
                canvas.width = viewport.width;
                
                // Render page to canvas
                await page.render({ canvasContext: ctx, viewport }).promise;
                
                // Convert canvas to high-quality JPG
                newImages.push({
                    id: `page_${i}`,
                    pageNum: i,
                    url: canvas.toDataURL('image/jpeg', 0.95)
                });
            }
            setImages(newImages);
        } catch (error) {
            console.error("Extraction error:", error);
            alert("Failed to render PDF document.");
        }
        setIsRendering(false);
        e.target.value = null; 
    };

    const clearAll = () => {
        setPdfFile(null);
        setImages([]);
        setCustomFileName('');
    };

    const downloadSingle = (url, pageNum) => {
        const link = document.createElement('a');
        link.href = url;
        const prefix = customFileName || 'Document';
        link.download = `${prefix}_Page_${pageNum}.jpg`;
        link.click();
    };

    // Download multiple files with a slight delay to bypass browser spam blockers
    const downloadAll = async () => {
        if (images.length === 0) return;
        setIsProcessing(true);
        
        for (let i = 0; i < images.length; i++) {
            downloadSingle(images[i].url, images[i].pageNum);
            await new Promise(resolve => setTimeout(resolve, 300));
        }
        
        setIsProcessing(false);
    };

    return (
        <div className={styles.pageWrapper}>
            <Head>
                <title>PDF to JPG | Dispatch Pro</title>
                <link rel="icon" type="image/svg+xml" href="https://api.iconify.design/material-symbols/image-rounded.svg?color=%23007aff" />
            </Head>

            <div className={styles.header}>
                <Link href="/pdf" passHref legacyBehavior>
                    <a className={styles.backBtn}><span className="material-icons-round">arrow_back</span> Back</a>
                </Link>
                <h2>PDF to JPG Converter</h2>
            </div>

            <div className={styles.mainContainer}>
                
                <div className={styles.topBar}>
                    <div className={styles.fileStatus}>
                        {pdfFile ? (
                            <>
                                <span className="material-icons-round" style={{color: '#06b6d4'}}>picture_as_pdf</span>
                                <span className={styles.fileName}>{pdfFile.name}</span>
                                <span className={styles.pageCountBadge}>{images.length} Images</span>
                            </>
                        ) : (
                            <span className={styles.placeholderText}>Upload a PDF to extract images</span>
                        )}
                    </div>
                    
                    {images.length > 0 && (
                        <div className={styles.actionsGroup}>
                            <button className={styles.textBtnDanger} onClick={clearAll}>Clear All</button>
                            
                            <div className={styles.saveActions}>
                                <input 
                                    type="text" 
                                    className={styles.fileNameInput} 
                                    value={customFileName} 
                                    onChange={(e) => setCustomFileName(e.target.value)} 
                                    placeholder="File Prefix"
                                />
                                <button 
                                    className={styles.downloadAllBtn} 
                                    onClick={downloadAll} 
                                    disabled={isProcessing}
                                >
                                    <span className="material-icons-round">download</span>
                                    {isProcessing ? 'Downloading...' : 'Download All'}
                                </button>
                            </div>
                        </div>
                    )}
                </div>

                <div className={styles.workspace}>
                    {images.length === 0 ? (
                        <div className={styles.uploadZone}>
                            {isRendering ? (
                                <div className={styles.loadingState}>
                                    <span className="material-icons-round" style={{animation: 'spin 1.5s linear infinite'}}>sync</span>
                                    <span>Extracting High-Res Images...</span>
                                </div>
                            ) : (
                                <>
                                    <span className="material-icons-round">image</span>
                                    <p>Upload a PDF to split it into high-quality JPGs</p>
                                    <input type="file" accept="application/pdf" onChange={handleFileUpload} />
                                </>
                            )}
                        </div>
                    ) : (
                        <div className={styles.gridContainer}>
                            {images.map((img) => (
                                <div key={img.id} className={styles.imageCard}>
                                    <div className={styles.imageWrapper}>
                                        <img src={img.url} alt={`Page ${img.pageNum}`} className={styles.pageThumbnail} />
                                        <div className={styles.pageNumberBadge}>Pg {img.pageNum}</div>
                                    </div>
                                    <div className={styles.cardActions}>
                                        <button 
                                            className={styles.downloadSingleBtn} 
                                            onClick={() => downloadSingle(img.url, img.pageNum)}
                                        >
                                            <span className="material-icons-round">file_download</span> Download JPG
                                        </button>
                                    </div>
                                </div>
                            ))}
                        </div>
                    )}
                </div>

            </div>
        </div>
    );
}
