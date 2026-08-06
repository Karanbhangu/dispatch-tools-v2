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
    const [pdfDocProxy, setPdfDocProxy] = useState(null); 
    const [pdfPreviewImg, setPdfPreviewImg] = useState(null);
    
    // Pagination State
    const [currentPage, setCurrentPage] = useState(1);
    const [numPages, setNumPages] = useState(1);
    const [isRendering, setIsRendering] = useState(false);
    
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

    // 1. Initialize Global PDF.js Worker and Fonts
    useEffect(() => {
        import('pdfjs-dist').then(pdfjsLib => {
            pdfjsLib.GlobalWorkerOptions.workerSrc = `https://cdnjs.cloudflare.com/ajax/libs/pdf.js/${pdfjsLib.version}/pdf.worker.min.mjs`;
        });

        const link = document.createElement('link');
        link.href = 'https://fonts.googleapis.com/css2?family=Caveat:wght@700&family=Dancing+Script:wght@700&family=Great+Vibes&family=Homemade+Apple&family=Pacifico&family=Satisfy&family=Yellowtail&display=swap';
        link.rel = 'stylesheet';
        document.head.appendChild(link);
        return () => document.head.removeChild(link);
    }, []);

    // 2. Drag & Drop Boundary Logic
    useEffect(() => {
        const handleMouseMove = (e) => {
            if (!isDragging || !containerRef.current || !sigImgRef.current) return;
            
            const container = containerRef.current.getBoundingClientRect();
            const sigImg = sigImgRef.current.getBoundingClientRect();
            
            let newX = e.clientX - container.left - dragStart.x;
            let newY = e.clientY - container.top - dragStart.y;
            
            // Strict boundaries so signature cannot be dragged off the page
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

    // 3. Render Specific Page to Image
    const renderPageToImage = async (pdf, pageNumber) => {
        setIsRendering(true);
        try {
            const page = await pdf.getPage(pageNumber);
            const viewport = page.getViewport({ scale: 2.0 }); // High-res render
            const canvas = document.createElement('canvas');
            const ctx = canvas.getContext('2d');
            canvas.height = viewport.height;
            canvas.width = viewport.width;

            await page.render({ canvasContext: ctx, viewport }).promise;
            setPdfPreviewImg(canvas.toDataURL('image/jpeg', 0.8));
        } catch (error) {
            console.error("Render error:", error);
            alert("Failed to render page.");
        }
        setIsRendering(false);
    };

    // 4. Handle Initial File Upload (MEMORY FIX APPLIED)
    const handleFileUpload = async (e) => {
        const file = e.target.files[0];
        if (!file || file.type !== 'application/pdf') return alert('Please upload a valid PDF.');
        
        setPdfFile(file);
        const arrayBuffer = await file.arrayBuffer();
        
        // Save the raw buffer in state for pdf-lib to use later
        setPdfBytes(arrayBuffer);

        try {
            const pdfjsLib = await import('pdfjs-dist');
            // Pass a CLONE of the buffer so the worker doesn't detach the original memory
            const loadingTask = pdfjsLib.getDocument({ data: arrayBuffer.slice(0) });
            const pdf = await loadingTask.promise;
            
            setPdfDocProxy(pdf);
            setNumPages(pdf.numPages);
            setCurrentPage(1);
            await renderPageToImage(pdf, 1);
        } catch (error) {
            console.error("Load error:", error);
            alert("Failed to read PDF document.");
        }
    };

    // 5. Pagination Controls
    const changePage = async (delta) => {
        const newPage = currentPage + delta;
        if (newPage >= 1 && newPage <= numPages) {
            setCurrentPage(newPage);
            setSigPos({ x: 50, y: 50 }); // Reset signature position on new page
            await renderPageToImage(pdfDocProxy, newPage);
        }
    };

    // 6. Signature Generation
    const saveDrawnSignature = () => {
        if (sigCanvasRef.current.isEmpty()) return alert('Please draw a signature first.');
        setSignatureImage(sigCanvasRef.current.getTrimmedCanvas().toDataURL('image/png'));
        setSigPos({ x: 50, y: 50 });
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

    // 7. Core PDF Stamping Engine (MEMORY FIX APPLIED)
    const applySignature = async () => {
        if (!pdfBytes || !signatureImage) return alert('Missing PDF or Signature.');
        
        setIsProcessing(true);
        try {
            // Use a clone of the bytes so you can stamp multiple times if needed
            const pdfDoc = await PDFDocument.load(pdfBytes.slice(0));
            const pngImage = await pdfDoc.embedPng(signatureImage);
            
            const pages = pdfDoc.getPages();
            const targetPage = pages[currentPage - 1]; // Stamp on the EXACT page they were looking at
            const { width, height } = targetPage.getSize();
            
            // Get visual dimensions directly from DOM
            const visualWidth = containerRef.current.clientWidth;
            const visualHeight = containerRef.current.clientHeight;
            
            // Calculate scale factors (PDF size vs Screen size)
            const scaleX = width / visualWidth;
            const scaleY = height / visualHeight;
            
            // Calculate actual PDF dimensions for the signature
            const actualSigWidth = sigImgRef.current.clientWidth * scaleX;
            const actualSigHeight = sigImgRef.current.clientHeight * scaleY;
            
            // Calculate actual X/Y coordinates
            const actualX = sigPos.x * scaleX;
            // PDF Y-axis is inverted (starts from bottom-left). Screen Y starts from top-left.
            const actualY = height - (sigPos.y * scaleY) - actualSigHeight;

            targetPage.drawImage(pngImage, {
                x: actualX,
                y: actualY,
                width: actualSigWidth,
                height: actualSigHeight,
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
            console.error("PDF Stamp Error:", error);
            alert(`Failed to sign PDF: ${error.message}`);
        }
        setIsProcessing(false);
    };

    return (
        <div className={styles.pageWrapper}>
            <Head><title>Sign & Stamp | Dispatch Pro</title></Head>

            <div className={styles.header}>
                <Link href="/pdf" passHref legacyBehavior>
                    <a className={styles.backBtn}><span className="material-icons-round">arrow_back</span> Back</a>
                </Link>
                <h2>Sign & Stamp</h2>
            </div>

            <div className={styles.mainGrid}>
                
                {/* LEFT PANEL: Signature Generator */}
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
                                    <button key={font.name} className={`${styles.fontBtn} ${selectedFont.name === font.name ? styles.activeFont : ''}`} style={{ fontFamily: font.family }} onClick={() => setSelectedFont(font)}>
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

                {/* RIGHT PANEL: Interactive Multi-Page Workspace */}
                <div className={styles.panelRight}>
                    <div className={styles.rightHeader}>
                        <h3 className={styles.panelTitle} style={{ border: 'none', padding: 0 }}>2. Drag & Drop</h3>
                        
                        {pdfFile && (
                            <div className={styles.pagination}>
                                <button onClick={() => changePage(-1)} disabled={currentPage === 1 || isRendering} className={styles.pageBtn}><span className="material-icons-round">chevron_left</span></button>
                                <span className={styles.pageText}>Page {currentPage} of {numPages}</span>
                                <button onClick={() => changePage(1)} disabled={currentPage === numPages || isRendering} className={styles.pageBtn}><span className="material-icons-round">chevron_right</span></button>
                            </div>
                        )}

                        {pdfFile && signatureImage && (
                            <button className={styles.stampBtn} onClick={applySignature} disabled={isProcessing || isRendering}>
                                {isProcessing ? 'Processing...' : 'Save & Download'}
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
                            
                            <div className={`${styles.interactiveContainer} ${isRendering ? styles.rendering : ''}`} ref={containerRef}>
                                <img src={pdfPreviewImg} alt={`Page ${currentPage}`} className={styles.documentBg} draggable={false} />
                                
                                {signatureImage && !isRendering && (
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
