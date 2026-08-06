// pages/pdf/sign.js
import React, { useState, useRef, useEffect } from 'react';
import Head from 'next/head';
import Link from 'next/link';
import { PDFDocument } from 'pdf-lib';
import SignatureCanvas from 'react-signature-canvas';
import styles from '../../styles/PdfSign.module.css';

const FONTS = [
    { name: 'Caveat', family: "'Caveat', cursive" },
    { name: 'Pacifico', family: "'Pacifico', cursive" },
    { name: 'Dancing Script', family: "'Dancing Script', cursive" }
];

export default function SignAndStamp() {
    // PDF State
    const [pdfFile, setPdfFile] = useState(null);
    const [pdfBytes, setPdfBytes] = useState(null);
    const [pdfPreviewUrl, setPdfPreviewUrl] = useState(null);
    
    // Signature State
    const [signMode, setSignMode] = useState('draw'); // 'draw' | 'type'
    const [typedText, setTypedText] = useState('');
    const [selectedFont, setSelectedFont] = useState(FONTS[0]);
    const [signatureImage, setSignatureImage] = useState(null);
    const [placement, setPlacement] = useState('bottom-right');
    
    const sigCanvasRef = useRef(null);
    const [isProcessing, setIsProcessing] = useState(false);

    // Load Google Fonts for the typed signatures
    useEffect(() => {
        const link = document.createElement('link');
        link.href = 'https://fonts.googleapis.com/css2?family=Caveat:wght@700&family=Dancing+Script:wght@700&family=Pacifico&display=swap';
        link.rel = 'stylesheet';
        document.head.appendChild(link);
        return () => document.head.removeChild(link);
    }, []);

    const handleFileUpload = async (e) => {
        const file = e.target.files[0];
        if (!file || file.type !== 'application/pdf') return alert('Please upload a valid PDF.');
        
        setPdfFile(file);
        setPdfPreviewUrl(URL.createObjectURL(file));
        
        const arrayBuffer = await file.arrayBuffer();
        setPdfBytes(arrayBuffer);
    };

    // --- Generate PNG from Draw Pad ---
    const saveDrawnSignature = () => {
        if (sigCanvasRef.current.isEmpty()) return alert('Please draw a signature first.');
        const dataUrl = sigCanvasRef.current.getTrimmedCanvas().toDataURL('image/png');
        setSignatureImage(dataUrl);
    };

    // --- Generate PNG from Typed Text ---
    const saveTypedSignature = () => {
        if (!typedText.trim()) return alert('Please type a signature first.');
        
        const canvas = document.createElement('canvas');
        canvas.width = 600;
        canvas.height = 200;
        const ctx = canvas.getContext('2d');
        
        // Clear background (transparent)
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        
        // Draw Text
        ctx.font = `60px ${selectedFont.family}`;
        ctx.fillStyle = '#0f172a'; // Dark ink color
        ctx.textBaseline = 'middle';
        
        // Measure text to center it slightly
        const textWidth = ctx.measureText(typedText).width;
        ctx.fillText(typedText, 20, 100);
        
        // Convert to PNG
        setSignatureImage(canvas.toDataURL('image/png'));
    };

    const clearSignature = () => {
        if (signMode === 'draw') sigCanvasRef.current?.clear();
        setTypedText('');
        setSignatureImage(null);
    };

    // --- Core PDF Processing Engine ---
    const applySignature = async () => {
        if (!pdfBytes || !signatureImage) return alert('Please upload a PDF and generate a signature.');
        
        setIsProcessing(true);
        try {
            // Load PDF
            const pdfDoc = await PDFDocument.load(pdfBytes);
            
            // Embed the PNG Signature
            const pngImage = await pdfDoc.embedPng(signatureImage);
            
            // Get the last page (where signatures usually go)
            const pages = pdfDoc.getPages();
            const targetPage = pages[pages.length - 1]; 
            const { width, height } = targetPage.getSize();
            
            // Scale signature to a reasonable size
            const pngDims = pngImage.scale(0.4);
            
            // Calculate X/Y based on placement preset
            let x = 50;
            let y = 50;
            
            if (placement === 'bottom-right') {
                x = width - pngDims.width - 50;
                y = 50;
            } else if (placement === 'bottom-left') {
                x = 50;
                y = 50;
            } else if (placement === 'bottom-center') {
                x = (width / 2) - (pngDims.width / 2);
                y = 50;
            }

            // Stamp the image
            targetPage.drawImage(pngImage, {
                x: x,
                y: y,
                width: pngDims.width,
                height: pngDims.height,
            });

            // Save and download
            const pdfBytesSaved = await pdfDoc.save();
            const blob = new Blob([pdfBytesSaved], { type: 'application/pdf' });
            const url = URL.createObjectURL(blob);
            
            const link = document.createElement('a');
            link.href = url;
            link.download = `Signed_${pdfFile.name}`;
            link.click();
            
            URL.revokeObjectURL(url);
        } catch (error) {
            console.error(error);
            alert("Failed to sign PDF. Please check console.");
        }
        setIsProcessing(false);
    };

    return (
        <div className={styles.pageWrapper}>
            <Head><title>Sign & Stamp | Dispatch Pro</title></Head>

            <div className={styles.header}>
                <Link href="/pdf" passHref legacyBehavior>
                    <a className={styles.backBtn}>
                        <span className="material-icons-round">arrow_back</span> Back to Hub
                    </a>
                </Link>
                <h2>Sign & Stamp</h2>
            </div>

            <div className={styles.mainGrid}>
                
                {/* LEFT PANEL: Signature Generator */}
                <div className={styles.panel}>
                    <h3 className={styles.panelTitle}>1. Create Signature</h3>
                    
                    <div className={styles.modeToggle}>
                        <button className={signMode === 'draw' ? styles.activeMode : ''} onClick={() => {setSignMode('draw'); setSignatureImage(null);}}>Draw</button>
                        <button className={signMode === 'type' ? styles.activeMode : ''} onClick={() => {setSignMode('type'); setSignatureImage(null);}}>Type</button>
                    </div>

                    {signMode === 'draw' ? (
                        <div className={styles.drawContainer}>
                            <SignatureCanvas 
                                ref={sigCanvasRef} 
                                penColor="#0f172a"
                                canvasProps={{ className: styles.sigPad }} 
                            />
                            <div className={styles.sigActions}>
                                <button onClick={clearSignature} className={styles.secondaryBtn}>Clear</button>
                                <button onClick={saveDrawnSignature} className={styles.primaryBtn}>Generate Signature</button>
                            </div>
                        </div>
                    ) : (
                        <div className={styles.typeContainer}>
                            <input 
                                type="text" 
                                placeholder="Type your name..." 
                                value={typedText} 
                                onChange={(e) => setTypedText(e.target.value)}
                                className={styles.textInput}
                            />
                            <div className={styles.fontSelector}>
                                {FONTS.map(font => (
                                    <button 
                                        key={font.name}
                                        className={`${styles.fontBtn} ${selectedFont.name === font.name ? styles.activeFont : ''}`}
                                        style={{ fontFamily: font.family }}
                                        onClick={() => setSelectedFont(font)}
                                    >
                                        {font.name}
                                    </button>
                                ))}
                            </div>
                            <div className={styles.sigActions}>
                                <button onClick={clearSignature} className={styles.secondaryBtn}>Clear</button>
                                <button onClick={saveTypedSignature} className={styles.primaryBtn}>Generate Signature</button>
                            </div>
                        </div>
                    )}

                    {signatureImage && (
                        <div className={styles.previewBox}>
                            <h4>Signature Ready</h4>
                            <img src={signatureImage} alt="Signature Preview" className={styles.sigPreviewImg} />
                        </div>
                    )}
                </div>

                {/* RIGHT PANEL: PDF Viewer & Stamping */}
                <div className={styles.panel}>
                    <h3 className={styles.panelTitle}>2. Apply to Document</h3>
                    
                    {!pdfFile ? (
                        <div className={styles.uploadZone}>
                            <span className="material-icons-round">upload_file</span>
                            <p>Upload Rate Confirmation or BOL</p>
                            <input type="file" accept="application/pdf" onChange={handleFileUpload} />
                        </div>
                    ) : (
                        <div className={styles.pdfControls}>
                            <div className={styles.fileInfo}>
                                <span className="material-icons-round">description</span>
                                <span>{pdfFile.name}</span>
                                <button onClick={() => {setPdfFile(null); setPdfPreviewUrl(null);}} className={styles.iconBtn}>
                                    <span className="material-icons-round">close</span>
                                </button>
                            </div>

                            <div className={styles.placementControl}>
                                <label>Stamp Position (Last Page)</label>
                                <select value={placement} onChange={(e) => setPlacement(e.target.value)} className={styles.selectInput}>
                                    <option value="bottom-right">Bottom Right (Standard)</option>
                                    <option value="bottom-left">Bottom Left</option>
                                    <option value="bottom-center">Bottom Center</option>
                                </select>
                            </div>

                            <button 
                                className={styles.stampBtn} 
                                onClick={applySignature}
                                disabled={!signatureImage || isProcessing}
                            >
                                {isProcessing ? 'Processing...' : 'Stamp & Download PDF'}
                            </button>

                            <div className={styles.iframeWrapper}>
                                <iframe src={pdfPreviewUrl} title="PDF Preview" />
                            </div>
                        </div>
                    )}
                </div>
                
            </div>
        </div>
    );
}
