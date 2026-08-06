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
    { name: 'Yellowtail', family: "'Yellowtail', cursive" },
    { name: 'Kaushan Script', family: "'Kaushan Script', cursive" },
    { name: 'Marck Script', family: "'Marck Script', cursive" },
    { name: 'Tangerine', family: "'Tangerine', cursive" },
    { name: 'Alex Brush', family: "'Alex Brush', cursive" },
    { name: 'Parisienne', family: "'Parisienne', cursive" },
    { name: 'Cookie', family: "'Cookie', cursive" },
    { name: 'Sacramento', family: "'Sacramento', cursive" },
    { name: 'Handlee', family: "'Handlee', cursive" },
    { name: 'Rouge Script', family: "'Rouge Script', cursive" },
    { name: 'Allura', family: "'Allura', cursive" },
    { name: 'Qwigley', family: "'Qwigley', cursive" },
    { name: 'Pinyon Script', family: "'Pinyon Script', cursive" },
    { name: 'Rochester', family: "'Rochester', cursive" },
    { name: 'Mr Dafoe', family: "'Mr Dafoe', cursive" },
    { name: 'Arizonia', family: "'Arizonia', cursive" }
];

const COLORS = [
    { name: 'Black', hex: '#0f172a' },
    { name: 'Blue', hex: '#2563eb' },
    { name: 'Red', hex: '#dc2626' }
];

export default function SignAndStamp() {
    const [pdfFile, setPdfFile] = useState(null);
    const [pdfBytes, setPdfBytes] = useState(null);
    const [renderedPages, setRenderedPages] = useState([]);
    const [isRendering, setIsRendering] = useState(false);
    const [isProcessing, setIsProcessing] = useState(false);
    
    // UI State
    const [currentPage, setCurrentPage] = useState(1);
    const [signMode, setSignMode] = useState('type');
    const [typedText, setTypedText] = useState('');
    const [selectedFont, setSelectedFont] = useState(FONTS[0]);
    const [selectedColor, setSelectedColor] = useState(COLORS[0]);
    
    // Signatures Array (Holds multiple signatures)
    const [activeSignatures, setActiveSignatures] = useState([]);
    
    // Drag State
    const [draggingId, setDraggingId] = useState(null);
    const [dragOffset, setDragOffset] = useState({ x: 0, y: 0 });
    
    const sigCanvasRef = useRef(null);
    const scrollContainerRef = useRef(null);
    const pageRefs = useRef([]);

    // 1. Initialize Default Name & Massive Font Library
    useEffect(() => {
        const savedName = localStorage.getItem("dispatcher_name");
        if (savedName) setTypedText(savedName);

        const link = document.createElement('link');
        link.href = 'https://fonts.googleapis.com/css2?family=Alex+Brush&family=Allura&family=Arizonia&family=Caveat:wght@700&family=Cookie&family=Dancing+Script:wght@700&family=Great+Vibes&family=Handlee&family=Homemade+Apple&family=Kaushan+Script&family=Marck+Script&family=Mr+Dafoe&family=Pacifico&family=Parisienne&family=Pinyon+Script&family=Qwigley&family=Rochester&family=Rouge+Script&family=Sacramento&family=Satisfy&family=Tangerine:wght@700&family=Yellowtail&display=swap';
        link.rel = 'stylesheet';
        document.head.appendChild(link);
        return () => document.head.removeChild(link);
    }, []);

    // 2. Multi-Page Render Engine
    const handleFileUpload = async (e) => {
        const file = e.target.files[0];
        if (!file || file.type !== 'application/pdf') return alert('Please upload a valid PDF.');
        
        setPdfFile(file);
        const arrayBuffer = await file.arrayBuffer();
        setPdfBytes(arrayBuffer);
        setActiveSignatures([]);

        setIsRendering(true);
        try {
            const pdfjsLib = await import('pdfjs-dist');
            pdfjsLib.GlobalWorkerOptions.workerSrc = `https://cdnjs.cloudflare.com/ajax/libs/pdf.js/${pdfjsLib.version}/pdf.worker.min.mjs`;
            
            const loadingTask = pdfjsLib.getDocument({ data: arrayBuffer.slice(0) });
            const pdf = await loadingTask.promise;
            
            const pages = [];
            for (let i = 1; i <= pdf.numPages; i++) {
                const page = await pdf.getPage(i);
                const viewport = page.getViewport({ scale: 2.0 });
                const canvas = document.createElement('canvas');
                const ctx = canvas.getContext('2d');
                canvas.height = viewport.height;
                canvas.width = viewport.width;
                await page.render({ canvasContext: ctx, viewport }).promise;
                pages.push(canvas.toDataURL('image/jpeg', 0.8));
            }
            setRenderedPages(pages);
            setCurrentPage(1);
        } catch (error) {
            console.error("Load error:", error);
            alert("Failed to render PDF document.");
        }
        setIsRendering(false);
    };

    // 3. Scroll Tracking for Topbar
    const handleScroll = () => {
        if (!scrollContainerRef.current) return;
        const containerTop = scrollContainerRef.current.getBoundingClientRect().top;
        
        let closestPage = 1;
        let minDistance = Infinity;

        pageRefs.current.forEach((pageEl, index) => {
            if (!pageEl) return;
            const rect = pageEl.getBoundingClientRect();
            // Calculate distance from center of page to top of scroll view
            const distance = Math.abs(rect.top - containerTop);
            if (distance < minDistance) {
                minDistance = distance;
                closestPage = index + 1;
            }
        });
        
        if (currentPage !== closestPage) setCurrentPage(closestPage);
    };

    // 4. Global Drag Handlers
    useEffect(() => {
        const handleMouseMove = (e) => {
            if (!draggingId) return;
            
            const sig = activeSignatures.find(s => s.id === draggingId);
            if (!sig) return;
            
            const pageContainer = pageRefs.current[sig.pageIndex];
            if (!pageContainer) return;
            
            const rect = pageContainer.getBoundingClientRect();
            
            let newX = e.clientX - rect.left - dragOffset.x;
            let newY = e.clientY - rect.top - dragOffset.y;
            
            // Bounds check
            if (newX < 0) newX = 0;
            if (newY < 0) newY = 0;
            if (newX + sig.width > rect.width) newX = rect.width - sig.width;
            if (newY + sig.height > rect.height) newY = rect.height - sig.height;
            
            setActiveSignatures(prev => prev.map(s => s.id === draggingId ? { ...s, x: newX, y: newY } : s));
        };
        const handleMouseUp = () => setDraggingId(null);

        if (draggingId) {
            window.addEventListener('mousemove', handleMouseMove);
            window.addEventListener('mouseup', handleMouseUp);
        }
        return () => {
            window.removeEventListener('mousemove', handleMouseMove);
            window.removeEventListener('mouseup', handleMouseUp);
        };
    }, [draggingId, dragOffset, activeSignatures]);

    // 5. Signature Generators (Adds to Array)
    const addSignatureToArray = (dataUrl, aspectHeight) => {
        const visualWidth = 180;
        const visualHeight = visualWidth * aspectHeight;
        
        setActiveSignatures(prev => [...prev, {
            id: Date.now(),
            url: dataUrl,
            pageIndex: currentPage - 1, // Drop it on the page they are currently looking at
            x: 50,
            y: 50,
            width: visualWidth,
            height: visualHeight
        }]);
    };

    const saveDrawnSignature = () => {
        if (sigCanvasRef.current.isEmpty()) return alert('Please draw a signature first.');
        const canvas = sigCanvasRef.current.getTrimmedCanvas();
        addSignatureToArray(canvas.toDataURL('image/png'), canvas.height / canvas.width);
        sigCanvasRef.current.clear(); // Auto clear pad after generating
    };

    const saveTypedSignature = () => {
        if (!typedText.trim()) return alert('Please type a signature first.');
        
        const canvas = document.createElement('canvas');
        canvas.width = 800; canvas.height = 200;
        const ctx = canvas.getContext('2d');
        
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        ctx.font = `80px ${selectedFont.family}`;
        ctx.fillStyle = selectedColor.hex;
        ctx.textBaseline = 'middle';
        
        const textWidth = ctx.measureText(typedText).width;
        
        // Trim to exact size
        const trimmedCanvas = document.createElement('canvas');
        trimmedCanvas.width = textWidth + 20;
        trimmedCanvas.height = 120;
        const tCtx = trimmedCanvas.getContext('2d');
        tCtx.font = `80px ${selectedFont.family}`;
        tCtx.fillStyle = selectedColor.hex;
        tCtx.textBaseline = 'middle';
        tCtx.fillText(typedText, 10, 60);

        addSignatureToArray(trimmedCanvas.toDataURL('image/png'), trimmedCanvas.height / trimmedCanvas.width);
    };

    const removeSignature = (id) => {
        setActiveSignatures(prev => prev.filter(s => s.id !== id));
    };

    // 6. The Master Stamping Engine
    const applySignature = async () => {
        if (!pdfBytes) return alert('Missing PDF.');
        if (activeSignatures.length === 0) return alert('Please generate and position at least one signature.');
        
        setIsProcessing(true);
        try {
            const pdfDoc = await PDFDocument.load(pdfBytes.slice(0));
            const pages = pdfDoc.getPages();
            
            // Iterate through every active signature and stamp it
            for (const sig of activeSignatures) {
                const pngImage = await pdfDoc.embedPng(sig.url);
                const targetPage = pages[sig.pageIndex];
                const { width, height } = targetPage.getSize();
                
                const pageContainer = pageRefs.current[sig.pageIndex];
                const visualWidth = pageContainer.clientWidth;
                const visualHeight = pageContainer.clientHeight;
                
                // Math: Scale screen pixels to PDF points
                const scaleX = width / visualWidth;
                const scaleY = height / visualHeight;
                
                const actualSigWidth = sig.width * scaleX;
                const actualSigHeight = sig.height * scaleY;
                
                const actualX = sig.x * scaleX;
                const actualY = height - (sig.y * scaleY) - actualSigHeight; // Invert Y

                targetPage.drawImage(pngImage, {
                    x: actualX, y: actualY,
                    width: actualSigWidth, height: actualSigHeight,
                });
            }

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
                
                {/* LEFT PANEL: Generator */}
                <div className={styles.panelLeft}>
                    <h3 className={styles.panelTitle}>1. Create Signature</h3>
                    
                    <div className={styles.modeToggle}>
                        <button className={signMode === 'type' ? styles.activeMode : ''} onClick={() => setSignMode('type')}>Type</button>
                        <button className={signMode === 'draw' ? styles.activeMode : ''} onClick={() => setSignMode('draw')}>Draw</button>
                    </div>

                    <div className={styles.colorSelector}>
                        <span className={styles.colorLabel}>Ink Color:</span>
                        <div className={styles.colorDots}>
                            {COLORS.map(color => (
                                <button 
                                    key={color.name}
                                    className={`${styles.colorDot} ${selectedColor.name === color.name ? styles.activeColor : ''}`}
                                    style={{ backgroundColor: color.hex }}
                                    onClick={() => setSelectedColor(color)}
                                    title={color.name}
                                />
                            ))}
                        </div>
                    </div>

                    {signMode === 'draw' ? (
                        <div className={styles.drawContainer}>
                            <SignatureCanvas ref={sigCanvasRef} penColor={selectedColor.hex} canvasProps={{ className: styles.sigPad }} />
                            <div className={styles.sigActions}>
                                <button onClick={() => sigCanvasRef.current?.clear()} className={styles.secondaryBtn}>Clear Pad</button>
                                <button onClick={saveDrawnSignature} className={styles.primaryBtn}>Generate</button>
                            </div>
                        </div>
                    ) : (
                        <div className={styles.typeContainer}>
                            <input type="text" placeholder="Type name..." value={typedText} onChange={(e) => setTypedText(e.target.value)} className={styles.textInput}/>
                            <div className={styles.fontGrid}>
                                {FONTS.map(font => (
                                    <button 
                                        key={font.name} 
                                        className={`${styles.fontBtn} ${selectedFont.name === font.name ? styles.activeFont : ''}`} 
                                        style={{ fontFamily: font.family, color: selectedColor.hex }} 
                                        onClick={() => setSelectedFont(font)}
                                    >
                                        {font.name}
                                    </button>
                                ))}
                            </div>
                            <div className={styles.sigActions}>
                                <button onClick={saveTypedSignature} className={styles.primaryBtn} style={{width: '100%'}}>Generate</button>
                            </div>
                        </div>
                    )}
                </div>

                {/* RIGHT PANEL: Multi-Page Scroll Workspace */}
                <div className={styles.panelRight}>
                    <div className={styles.rightHeader}>
                        <h3 className={styles.panelTitle} style={{ border: 'none', padding: 0 }}>
                            {pdfFile ? pdfFile.name : '2. Document Workspace'}
                        </h3>
                        
                        {renderedPages.length > 0 && (
                            <div className={styles.pagination}>
                                <span className={styles.pageText}>Viewing Page {currentPage} of {renderedPages.length}</span>
                            </div>
                        )}

                        {pdfFile && activeSignatures.length > 0 && (
                            <button className={styles.stampBtn} onClick={applySignature} disabled={isProcessing}>
                                {isProcessing ? 'Processing...' : `Save ${activeSignatures.length} Signature(s)`}
                            </button>
                        )}
                    </div>
                    
                    {renderedPages.length === 0 ? (
                        <div className={styles.uploadZone}>
                            {isRendering ? (
                                <>
                                    <span className="material-icons-round" style={{animation: 'spin 1.5s linear infinite'}}>sync</span>
                                    <p>Rendering Document...</p>
                                </>
                            ) : (
                                <>
                                    <span className="material-icons-round">upload_file</span>
                                    <p>Upload Rate Confirmation or BOL</p>
                                    <input type="file" accept="application/pdf" onChange={handleFileUpload} />
                                </>
                            )}
                        </div>
                    ) : (
                        <div className={styles.scrollWrapper} ref={scrollContainerRef} onScroll={handleScroll}>
                            {activeSignatures.length === 0 && <div className={styles.hintBannerSticky}>Generate a signature on the left. You can add as many as you need.</div>}
                            
                            {renderedPages.map((pageDataUrl, index) => (
                                <div 
                                    key={index} 
                                    className={styles.pageContainer} 
                                    ref={el => pageRefs.current[index] = el}
                                >
                                    <img src={pageDataUrl} alt={`Page ${index + 1}`} className={styles.documentBg} draggable={false} />
                                    
                                    {/* Render signatures that belong to THIS page */}
                                    {activeSignatures.filter(sig => sig.pageIndex === index).map(sig => (
                                        <div 
                                            key={sig.id}
                                            className={styles.draggableSignatureWrapper}
                                            style={{ left: `${sig.x}px`, top: `${sig.y}px`, width: `${sig.width}px`, height: `${sig.height}px`, zIndex: draggingId === sig.id ? 50 : 10 }}
                                        >
                                            <img 
                                                src={sig.url} 
                                                alt="Signature" 
                                                className={styles.sigImg}
                                                style={{ cursor: draggingId === sig.id ? 'grabbing' : 'grab' }}
                                                onMouseDown={(e) => {
                                                    const rect = e.currentTarget.getBoundingClientRect();
                                                    setDragOffset({ x: e.clientX - rect.left, y: e.clientY - rect.top });
                                                    setDraggingId(sig.id);
                                                }}
                                                draggable={false}
                                            />
                                            <button className={styles.deleteSigBtn} onClick={() => removeSignature(sig.id)}>
                                                <span className="material-icons-round">close</span>
                                            </button>
                                        </div>
                                    ))}
                                </div>
                            ))}
                        </div>
                    )}
                </div>
                
            </div>
        </div>
    );
}
