// pages/pdf/jpg-to-pdf.js
import React, { useState, useRef, useEffect } from 'react';
import Head from 'next/head';
import Link from 'next/link';
import { PDFDocument } from 'pdf-lib';
import ReactCrop from 'react-image-crop';
import 'react-image-crop/dist/ReactCrop.css';
import styles from '../../styles/pdf/PdfJpg.module.css';

// Standard US Letter Size in Points (8.5 x 11 inches)
const PAGE_WIDTH = 612;
const PAGE_HEIGHT = 792;
const PAGE_MARGIN = 40;

export default function JpgToPdf() {
    const [images, setImages] = useState([]);
    const [customFileName, setCustomFileName] = useState('Scanned_Documents');
    const [isProcessing, setIsProcessing] = useState(false);

    // Drag & Drop Refs for Reordering
    const dragItem = useRef();
    const dragOverItem = useRef();

    // Cropping State
    const [croppingId, setCroppingId] = useState(null);
    const [crop, setCrop] = useState({ unit: '%', width: 50, height: 50, x: 25, y: 25 });
    const [completedCrop, setCompletedCrop] = useState(null);
    const imgRef = useRef(null);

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
        e.target.value = null; 
    };

    const removeImage = (idToRemove) => {
        setImages(prev => {
            const img = prev.find(i => i.id === idToRemove);
            if (img) URL.revokeObjectURL(img.previewUrl);
            return prev.filter(i => i.id !== idToRemove);
        });
    };

    const clearAll = () => {
        images.forEach(img => URL.revokeObjectURL(img.previewUrl));
        setImages([]);
    };

    // --- Cropping Engine ---
    const openCropper = (id) => {
        setCroppingId(id);
        setCrop({ unit: '%', width: 80, height: 80, x: 10, y: 10 }); // Default crop box size
        setCompletedCrop(null);
    };

    const applyCrop = () => {
        if (!completedCrop || !completedCrop.width || !completedCrop.height || !imgRef.current) {
            setCroppingId(null);
            return;
        }

        const canvas = document.createElement('canvas');
        const scaleX = imgRef.current.naturalWidth / imgRef.current.width;
        const scaleY = imgRef.current.naturalHeight / imgRef.current.height;
        
        canvas.width = completedCrop.width * scaleX;
        canvas.height = completedCrop.height * scaleY;
        const ctx = canvas.getContext('2d');

        // Draw the sliced area onto the new canvas
        ctx.drawImage(
            imgRef.current,
            completedCrop.x * scaleX,
            completedCrop.y * scaleY,
            completedCrop.width * scaleX,
            completedCrop.height * scaleY,
            0,
            0,
            canvas.width,
            canvas.height
        );

        canvas.toBlob((blob) => {
            const currentImg = images.find(i => i.id === croppingId);
            const croppedFile = new File([blob], `Cropped_${currentImg.name}`, { type: 'image/jpeg' });
            const newPreviewUrl = URL.createObjectURL(croppedFile);

            URL.revokeObjectURL(currentImg.previewUrl); // Free up old memory

            setImages(prev => prev.map(img => 
                img.id === croppingId ? { ...img, file: croppedFile, previewUrl: newPreviewUrl, type: 'image/jpeg' } : img
            ));
            
            setCroppingId(null);
        }, 'image/jpeg', 0.95);
    };

    // --- Rotation Engine ---
    const rotateImage = async (id) => {
        const imgObj = images.find(img => img.id === id);
        if (!imgObj) return;

        const imgElement = new Image();
        imgElement.src = imgObj.previewUrl;
        await new Promise(resolve => imgElement.onload = resolve);

        const canvas = document.createElement('canvas');
        const ctx = canvas.getContext('2d');

        canvas.width = imgElement.height;
        canvas.height = imgElement.width;
        
        ctx.translate(canvas.width / 2, canvas.height / 2);
        ctx.rotate(90 * Math.PI / 180);
        ctx.drawImage(imgElement, -imgElement.width / 2, -imgElement.height / 2);

        canvas.toBlob((blob) => {
            const rotatedFile = new File([blob], imgObj.name, { type: 'image/jpeg' });
            const newPreviewUrl = URL.createObjectURL(rotatedFile);
            
            URL.revokeObjectURL(imgObj.previewUrl);
            
            setImages(prev => prev.map(item => 
                item.id === id ? { ...item, file: rotatedFile, previewUrl: newPreviewUrl, type: 'image/jpeg' } : item
            ));
        }, 'image/jpeg', 0.95);
    };

    // --- Drag and Drop Logic ---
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

    // --- Generate PDF ---
    const generatePdf = async () => {
        if (images.length === 0) return alert('Please add at least one image.');
        
        setIsProcessing(true);
        try {
            const pdfDoc = await PDFDocument.create();

            for (const imgObj of images) {
                const imageBytes = await imgObj.file.arrayBuffer();
                let pdfImage;
                
                if (imgObj.type === 'image/png') {
                    pdfImage = await pdfDoc.embedPng(imageBytes);
                } else {
                    pdfImage = await pdfDoc.embedJpg(imageBytes);
                }

                const { width: nativeWidth, height: nativeHeight } = pdfImage.scale(1);
                
                const maxWidth = PAGE_WIDTH - (PAGE_MARGIN * 2);
                const maxHeight = PAGE_HEIGHT - (PAGE_MARGIN * 2);
                
                const scaleX = maxWidth / nativeWidth;
                const scaleY = maxHeight / nativeHeight;
                const scale = Math.min(scaleX, scaleY); 
                
                const drawWidth = nativeWidth * scale;
                const drawHeight = nativeHeight * scale;
                
                const xPos = (PAGE_WIDTH - drawWidth) / 2;
                const yPos = (PAGE_HEIGHT - drawHeight) / 2;

                const page = pdfDoc.addPage([PAGE_WIDTH, PAGE_HEIGHT]);
                
                page.drawImage(pdfImage, {
                    x: xPos,
                    y: yPos,
                    width: drawWidth,
                    height: drawHeight,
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

            {/* --- CROP MODAL --- */}
            {croppingId && (
                <div className={styles.cropModalOverlay}>
                    <div className={styles.cropModalContent}>
                        <div className={styles.cropModalHeader}>
                            <h3>Crop Image</h3>
                            <button className={styles.iconBtn} onClick={() => setCroppingId(null)}><span className="material-icons-round">close</span></button>
                        </div>
                        <div className={styles.cropArea}>
                            <ReactCrop 
                                crop={crop} 
                                onChange={(_, percentCrop) => setCrop(percentCrop)} 
                                onComplete={(c) => setCompletedCrop(c)}
                            >
                                <img 
                                    ref={imgRef}
                                    src={images.find(img => img.id === croppingId)?.previewUrl} 
                                    alt="Crop me" 
                                    style={{ maxHeight: '60vh', width: 'auto' }}
                                />
                            </ReactCrop>
                        </div>
                        <div className={styles.cropModalFooter}>
                            <button className={styles.secondaryBtn} onClick={() => setCroppingId(null)}>Cancel</button>
                            <button className={styles.convertBtn} onClick={applyCrop}>Save Crop</button>
                        </div>
                    </div>
                </div>
            )}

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
                                        disabled={isProcessing || croppingId !== null}
                                    >
                                        {isProcessing ? 'Formatting PDF...' : 'Format & Convert'}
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
                            <span className={styles.subtext}>Images are automatically formatted to US Letter size.</span>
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
                                        <div className={styles.cardActions}>
                                            <button className={styles.iconBtn} onClick={() => openCropper(img.id)} title="Crop">
                                                <span className="material-icons-round">crop</span>
                                            </button>
                                            <button className={styles.iconBtn} onClick={() => rotateImage(img.id)} title="Rotate Right">
                                                <span className="material-icons-round">rotate_right</span>
                                            </button>
                                            <button className={styles.iconBtnDanger} onClick={() => removeImage(img.id)} title="Remove">
                                                <span className="material-icons-round">close</span>
                                            </button>
                                        </div>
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
