// pages/pdf/jpg-to-pdf.js
import React, { useState, useRef } from 'react';
import Head from 'next/head';
import Link from 'next/link';
import { PDFDocument } from 'pdf-lib';
import styles from '../../styles/PdfJpg.module.css';

export default function JpgToPdf() {
    const [images, setImages] = useState([]);
    const [customFileName, setCustomFileName] = useState('Converted_Images');
    const [isProcessing, setIsProcessing] = useState(false);

    // Drag & Drop Refs for Reordering
    const dragItem = useRef();
    const dragOverItem = useRef();

    const handleImageUpload = (e) => {
        const files = Array.from(e.target.files);
        if (!files.length) return;

        const newImages = files.filter(file => file.type === 'image/jpeg' || file.type === 'image/png').map(file => ({
            id: `img_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
            file: file,
            previewUrl: URL.createObjectURL(file),
            name: file.name,
            type: file.type
        }));

        if (newImages.length !== files.length) {
            alert('Some files were skipped. Please only upload JPG or PNG images.');
        }

        setImages(prev => [...prev, ...newImages]);
        e.target.value = null; // Reset input
    };

    const removeImage = (idToRemove) => {
        setImages(prev => prev.filter(img => img.id !== idToRemove));
    };

    const clearAll = () => {
        setImages([]);
    };

    // Drag and Drop Logic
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
        
        const updatedImages = [...images];
        const draggedItemContent = updatedImages[dragItem.current];
        
        updatedImages.splice(dragItem.current, 1);
        updatedImages.splice(dragOverItem.current, 0, draggedItemContent);
        
        dragItem.current = null;
        dragOverItem.current = null;
        setImages(updatedImages);
    };

    // Sticking images into a PDF
    const generatePdf = async () => {
        if (images.length === 0) return alert('Please add at least one image.');
        
        setIsProcessing(true);
        try {
            const pdfDoc = await PDFDocument.create();

            for (const imgObj of images) {
                const imageBytes = await imgObj.file.arrayBuffer();
                let pdfImage;
                
                // pdf-lib handles JPG and PNG differently
                if (imgObj.type === 'image/png') {
                    pdfImage = await pdfDoc.embedPng(imageBytes);
                } else {
                    pdfImage = await pdfDoc.embedJpg(imageBytes);
                }

                // Get native dimensions of the image
                const { width, height } = pdfImage.scale(1);
                
                // Add a page that perfectly matches the image dimensions
                const page = pdfDoc.addPage([width, height]);
                
                // Draw the image to fill the entire page
                page.drawImage(pdfImage, {
                    x: 0,
                    y: 0,
                    width: width,
                    height: height,
                });
            }

            const pdfBytesSaved = await pdfDoc.save();
            const blob = new Blob([pdfBytesSaved], { type: 'application/pdf' });
            const url = URL.createObjectURL(blob);
            
            const finalName = customFileName.toLowerCase().endsWith('.pdf') ? customFileName : `${customFileName || 'Converted_Images'}.pdf`;

            const link = document.createElement('a');
            link.href = url;
            link.download = finalName;
            link.click();
            URL.revokeObjectURL(url);
        } catch (error) {
            console.error("PDF Conversion Error:", error);
            alert(`Failed to convert images: ${error.message}`);
        }
        setIsProcessing(false);
    };

    return (
        <div className={styles.pageWrapper}>
            <Head>
                <title>JPG to PDF | Dispatch Pro</title>
                <link rel="icon" type="image/svg+xml" href="https://api.iconify.design/material-symbols/photo-library-rounded.svg?color=%23007aff" />
            </Head>

            <div className={styles.header}>
                <Link href="/pdf" passHref legacyBehavior>
                    <a className={styles.backBtn}><span className="material-icons-round">arrow_back</span> Back</a>
                </Link>
                <h2>JPG to PDF Converter</h2>
            </div>

            <div className={styles.mainContainer}>
                
                <div className={styles.topBar}>
                    <div className={styles.statusGroup}>
                        <span className="material-icons-round" style={{color: '#ec4899'}}>photo_library</span>
                        <span className={styles.statusText}>{images.length} Images Loaded</span>
                    </div>
                    
                    <div className={styles.actionsGroup}>
                        <label className={styles.secondaryBtn}>
                            <span className="material-icons-round">add_photo_alternate</span> Add More
                            <input type="file" accept="image/jpeg, image/png" multiple onChange={handleImageUpload} style={{display: 'none'}} />
                        </label>
                        
                        {images.length > 0 && (
                            <>
                                <button className={styles.textBtnDanger} onClick={clearAll}>Clear All</button>
                                <div className={styles.saveActions}>
                                    <input 
                                        type="text" 
                                        className={styles.fileNameInput} 
                                        value={customFileName} 
                                        onChange={(e) => setCustomFileName(e.target.value)} 
                                        placeholder="File Name"
                                    />
                                    <button 
                                        className={styles.convertBtn} 
                                        onClick={generatePdf} 
                                        disabled={isProcessing}
                                    >
                                        {isProcessing ? 'Converting...' : 'Convert to PDF'}
                                    </button>
                                </div>
                            </>
                        )}
                    </div>
                </div>

                <div className={styles.workspace}>
                    {images.length === 0 ? (
                        <div className={styles.uploadZone}>
                            <span className="material-icons-round">cloud_upload</span>
                            <p>Drag & drop or click to upload JPG/PNG images.</p>
                            <input type="file" accept="image/jpeg, image/png" multiple onChange={handleImageUpload} />
                        </div>
                    ) : (
                        <div className={styles.gridContainer}>
                            {images.map((img, index) => (
                                <div 
                                    key={img.id} 
                                    className={styles.imageCard}
                                    draggable
                                    onDragStart={(e) => handleDragStart(e, index)}
                                    onDragEnter={(e) => handleDragEnter(e, index)}
                                    onDragEnd={handleDragEnd}
                                    onDragOver={(e) => e.preventDefault()}
                                >
                                    <div className={styles.cardHeader}>
                                        <span className={styles.imageName}>{img.name}</span>
                                        <button className={styles.deleteBtn} onClick={() => removeImage(img.id)}>
                                            <span className="material-icons-round">close</span>
                                        </button>
                                    </div>
                                    <img src={img.previewUrl} alt={img.name} className={styles.imageThumbnail} draggable={false} />
                                    <div className={styles.orderBadge}>{index + 1}</div>
                                </div>
                            ))}
                        </div>
                    )}
                </div>

            </div>
        </div>
    );
}
