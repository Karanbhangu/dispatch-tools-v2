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
    { name: 'Dancing Script', family: "'Dancing Script', cursive" },
    { name: 'Great Vibes', family: "'Great Vibes', cursive" },
    { name: 'Satisfy', family: "'Satisfy', cursive" },
    { name: 'Homemade Apple', family: "'Homemade Apple', cursive" },
    { name: 'Yellowtail', family: "'Yellowtail', cursive" }
];

export default function SignAndStamp() {
    // PDF State
    const [pdfFile, setPdfFile] = useState(null);
    const [pdfBytes, setPdfBytes] = useState(null);
    const [pdfPreviewImg, setPdfPreviewImg] = useState(null);
    
    // Signature State
    const [signMode, setSignMode] = useState('type');
    const [typedText, setTypedText] = useState('');
    const [selectedFont, setSelectedFont] = useState(FONTS[0]);
    const [signatureImage, setSignatureImage] = useState(null);
    
    // Drag & Drop State
    const [sigPos, setSigPos] = useState({ x: 50, y: 50 });
    const [isDragging, setIsDragging] = useState(false);
    const [dragStart, setDragStart] = useState({ x: 0, y: 0 });
    
    const sigCanvasRef = useRef(null);
    const containerRef = useRef(null);
    const sigImgRef = useRef(null);
    const [isProcessing, setIsProcessing] = useState(false);

    // Load massive Google Fonts library
    useEffect(() => {
        const link = document.createElement('link');
        link.href = 'https://fonts.googleapis.com/css2?family=Caveat:wght@700&family=Dancing+Script:wght@700&family=Great+Vibes&family=Homemade+Apple&family=Pacifico&family=Satisfy&family=Yellowtail&display=swap';
        link.rel = 'stylesheet';
        document.head.appendChild(link);
        return () => document.head.removeChild(link);
    }, []);

    // Handle Dragging Logic
    useEffect(() => {
        const handleMouseMove = (e) => {
            if (!isDragging || !containerRef.current || !sigImgRef.current) return;
            
            const container = containerRef.current.getBoundingClientRect();
            const sigImg = sigImgRef.current.getBoundingClientRect();
            
            let newX = e.clientX - container.left - dragStart.x;
            let newY = e.clientY - container.top - dragStart.y;
            
            // Keep signature strictly inside the PDF bounds
            if (newX < 0) newX = 0;
            if (newY < 0) newY = 0;
            if (newX + sigImg.width > container.width) newX = container.width - sigImg.width;
            if (newY + sigImg.height > container.height) newY = container.height - sigImg.height;
            
            setSigPos({ x: newX, y: newY });
        };
        const handleMouseUp = () => setIsDragging(false);

        if (isDragging) {
            window.addEventListener('mousemove', handleMouseMove);
            window.addEventListener('mouseup', handleMouseUp);
        }
        return () => {
            window.removeEventListener('mousemove', handleMouseMove);
            window.removeEventListener('mouseup', handleMouseUp);
        };
    }, [isDragging, dragStart]);

    // Load PDF and generate an image preview of the last page for the Drag Interface
    const handleFileUpload = async (e) => {
        const file = e.target.files[0];
        if (!file || file.type !== 'application/pdf') return alert('Please upload a valid PDF.');
        
        setPdfFile(file);
        const arrayBuffer = await file.arrayBuffer();
        setPdfBytes(arrayBuffer);

        try {
            // Import pdfjs dynamically to avoid SSR issues
            const pdfjsLib = await import('pdfjs-dist');
            pdfjsLib.GlobalWorkerOptions.workerSrc = `https://cdnjs.cloudflare.com/ajax/libs/pdf.js/${pdfjsLib.version}/pdf.worker.min.mjs`;

            const loadingTask = pdfjsLib.getDocument({ data: arrayBuffer });
            const pdf = await loadingTask.promise;
            const page = await pdf.getPage(pdf.numPages); // Render the last page (where signatures usually go)
            
            const viewport = page.getViewport({ scale: 1.5 });
            const canvas = document.createElement('canvas');
            const ctx = canvas.getContext('2d');
            canvas.height = viewport.height;
            canvas.width = viewport.width;

            await page.render({ canvasContext: ctx, viewport }).promise;
            setPdfPreviewImg(canvas.toDataURL('image/jpeg', 0.8));
        } catch (error) {
            console.error("Failed to render PDF preview:", error);
            alert("Failed to render document preview.");
        }
    };

    const saveDrawnSignature = () => {
        if (sigCanvasRef.current.isEmpty()) return alert('Please draw a signature first.');
        setSignatureImage(sigCanvasRef.current.getTrimmedCanvas().toDataURL('image/png'));
        setSigPos({ x: 50, y: 50 }); // Reset position
    };

    const saveTypedSignature = () => {
        if (!typedText.trim()) return alert('Please type a signature first.');
        
        const canvas = document.createElement('canvas');
        canvas.width = 600;
        canvas.height = 150;
        const ctx = canvas.getContext('2d');
        
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        ctx.font = `60px ${selectedFont.family}`;
        ctx.fillStyle = '#0f172a';
        ctx.textBaseline = 'middle';
        
        const textWidth = ctx.measureText(typedText).width;
        // Resize canvas to tightly fit the text so dragging is accurate
        const trimmedCanvas = document.createElement('canvas');
        trimmedCanvas.width = textWidth + 20;
        trimmedCanvas.height = 100;
        const tCtx = trimmedCanvas.getContext('2d');
        tCtx.font = `60px ${selectedFont.family}`;
        tCtx.fillStyle = '#0f172a';
        tCtx.textBaseline = 'middle';
        tCtx.fillText(typedText, 10, 50);

        setSignatureImage(trimmedCanvas.toDataURL('image/png'));
        setSigPos({ x: 50, y: 50 });
    };

    const clearSignature = () => {
        if (signMode === 'draw') sigCanvasRef.current?.clear();
        setTypedText('');
        setSignatureImage(null);
    };

    const applySignature = async () => {
        if (!pdfBytes || !signatureImage) return alert('Missing PDF or Signature.');
        
        setIsProcessing(true);
        try {
            const pdfDoc = await PDFDocument.load(pdfBytes);
            const pngImage = await pdfDoc.embedPng(signatureImage);
            
            const pages = pdfDoc.getPages();
            const targetPage = pages[pages.length - 1]; 
            const { width, height } = targetPage.getSize();
            
            // MATH: Map the visual drag-and-drop coordinates to the actual PDF points
            const visualContainerWidth = containerRef.current.clientWidth;
            const visualContainerHeight = containerRef.current.clientHeight;
            const visualSigWidth = sigImgRef.current.clientWidth;
            const visualSigHeight = sigImgRef.current.clientHeight;

            // Get ratios based on where it was dropped
            const xRatio = sigPos.x / visualContainerWidth;
            const yRatio = sigPos.y / visualContainerHeight;
            const widthRatio = visualSigWidth / visualContainerWidth;
            
            // Translate to PDF dimensions
            const targetPdfWidth = width * widthRatio;
            const finalScale = targetPdfWidth / pngImage.width;
            const finalDims = pngImage.scale(finalScale);

            const actualX = width * xRatio;
            // pdf-lib's Y axis starts from the bottom left, so we invert it
            const actualY = height - (height * yRatio) - finalDims.height;

            targetPage.drawImage(pngImage, {
                x: actualX,
                y: actualY,
                width: finalDims.width,
                height: finalDims.height,
            });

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
            alert("Failed to sign PDF.");
        }
        setIsProcessing(false);
    };

    return (
        <div className={styles.pageWrapper}>
            <Head><title>Sign & Stamp | Dispatch Pro</title></Head>

            <div className={styles.header}>
                <Link href="/pdf" passHref legacyBehavior>
                    <a className={styles.backBtn}>
                        <span className="material-icons-round">arrow_back</span> Back
                    </a>
                </Link>
                <h2>Sign & Stamp</h2>
            </div>

            <div className={styles.mainGrid}>
                
                {/* LEFT PANEL: Signature Settings (Fixed Width) */}
                <div className={styles.panelLeft}>
                    <h3 className={styles.panelTitle}>1. Create Signature</h3>
                    
                    <div className={styles.modeToggle}>
                        <button className={signMode === 'type' ? styles.activeMode : ''} onClick={() => {setSignMode('type'); setSignatureImage(null);}}>Type</button>
                        <button className={signMode === 'draw' ? styles.activeMode : ''} onClick={() => {setSignMode('draw'); setSignatureImage(null);}}>Draw</button>
                    </div>

                    {signMode === 'draw' ? (
                        <div className={styles.drawContainer}>
                            <SignatureCanvas ref={sigCanvasRef} penColor="#0f172a" canvasProps={{ className: styles.sigPad }} />
                            <div className={styles.sigActions}>
                                <button onClick={clearSignature} className={styles.secondaryBtn}>Clear</button>
                                <button onClick={saveDrawnSignature} className={styles.primaryBtn}>Generate</button>
                            </div>
                        </div>
                    ) : (
                        <div className={styles.typeContainer}>
                            <input type="text" placeholder="Type your name..." value={typedText} onChange={(e) => setTypedText(e.target.value)} className={styles.textInput}/>
                            
                            <div className={styles.fontGrid}>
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
                                <button onClick={saveTypedSignature} className={styles.primaryBtn}>Generate</button>
                            </div>
                        </div>
                    )}
                </div>

                {/* RIGHT PANEL: Massive Drag & Drop PDF Workspace */}
                <div className={styles.panelRight}>
                    <div className={styles.rightHeader}>
                        <h3 className={styles.panelTitle} style={{ border: 'none', padding: 0 }}>2. Drag & Drop to Stamp</h3>
                        {pdfFile && signatureImage && (
                            <button className={styles.stampBtn} onClick={applySignature} disabled={isProcessing}>
                                {isProcessing ? 'Processing...' : 'Download Final PDF'}
                            </button>
                        )}
                    </div>
                    
                    {!pdfPreviewImg ? (
                        <div className={styles.uploadZone}>
                            <span className="material-icons-round">upload_file</span>
                            <p>Upload Rate Confirmation or BOL</p>
                            <input type="file" accept="application/pdf" onChange={handleFileUpload} />
                        </div>
                    ) : (
                        <div className={styles.workspaceWrapper}>
                            {!signatureImage && <div className={styles.hintBanner}>Generate a signature on the left to start stamping.</div>}
                            
                            {/* Interactive Document Area */}
                            <div className={styles.interactiveContainer} ref={containerRef}>
                                <img src={pdfPreviewImg} alt="Document Preview" className={styles.documentBg} />
                                
                                {signatureImage && (
                                    <img 
                                        src={signatureImage} 
                                        ref={sigImgRef}
                                        alt="Draggable Signature" 
                                        className={styles.draggableSignature}
                                        style={{ left: `${sigPos.x}px`, top: `${sigPos.y}px`, cursor: isDragging ? 'grabbing' : 'grab' }}
                                        onMouseDown={(e) => {
                                            setIsDragging(true);
                                            const rect = sigImgRef.current.getBoundingClientRect();
                                            setDragStart({ x: e.clientX - rect.left, y: e.clientY - rect.top });
                                        }}
                                        draggable={false}
                                    />
                                )}
                            </div>
                        </div>
                    )}
                </div>
                
            </div>
        </div>
    );
}
