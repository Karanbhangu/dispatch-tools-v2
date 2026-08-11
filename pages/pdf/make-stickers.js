import React, { useState, useEffect, useMemo, useRef } from 'react';
import Head from 'next/head';
import Link from 'next/link';
import dynamic from 'next/dynamic';
import { toast } from 'sonner';

// Dynamically import Jodit Editor to prevent SSR crashes
const JoditEditor = dynamic(() => import('jodit-react'), { ssr: false });

export default function MakeStickers() {
    // --- SETTINGS STATE ---
    const [isLandscape, setIsLandscape] = useState(true);
    const [paperSize, setPaperSize] = useState('legal'); 
    const [margin, setMargin] = useState('0.5in');
    const [globalFontWeight, setGlobalFontWeight] = useState('400');
    const [isVerticallyCentered, setIsVerticallyCentered] = useState(true);
    
    const [isDark, setIsDark] = useState(false);
    
    // Array of distinct pages
    const [pages, setPages] = useState(['']);
    
    const printRef = useRef(null);

    useEffect(() => {
        setIsDark(document.documentElement.classList.contains('dark'));
        const observer = new MutationObserver(() => setIsDark(document.documentElement.classList.contains('dark')));
        observer.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });
        return () => observer.disconnect();
    }, []);

    // Exact physical dimensions for strict boundary enforcement
    const paperDimensions = useMemo(() => {
        if (paperSize === 'legal') {
            return isLandscape ? { w: 14, h: 8.5 } : { w: 8.5, h: 14 };
        } else {
            return isLandscape ? { w: 11, h: 8.5 } : { w: 8.5, h: 11 };
        }
    }, [paperSize, isLandscape]);

    // Premium Toolbar & Editor Config
    const joditConfig = useMemo(() => ({
        readonly: false,
        theme: isDark ? 'dark' : 'default',
        toolbarAdaptive: false,
        toolbarSticky: false,
        showCharsCounter: false,
        showWordsCounter: false,
        showXPathInStatusbar: false,
        allowResizeX: false,
        allowResizeY: false,
        disablePlugins: 'resizer', // Completely kills the weird resize line at the bottom
        cleanHTML: { fillEmptyParagraph: false },
        buttons: [
            'bold', 'underline', '|', 
            'font', 'brush', '|', 
            'align', 'outdent', 'indent', '|', 
            'undo', 'redo', 'source', 'fullsize', '|',
            'fontsize'
        ],
        controls: {
            font: {
                list: {
                    'Impact, Charcoal, sans-serif': 'Impact',
                    'Arial Black, Gadget, sans-serif': 'Arial Black',
                    'Arial, Helvetica, sans-serif': 'Arial',
                    'Tahoma, Geneva, sans-serif': 'Tahoma',
                    'Verdana, Geneva, sans-serif': 'Verdana',
                    'Courier New, Courier, monospace': 'Courier New',
                    'Times New Roman, Times, serif': 'Times New Roman',
                    'Georgia, serif': 'Georgia',
                    'Trebuchet MS, Helvetica, sans-serif': 'Trebuchet MS'
                }
            },
            fontsize: {
                list: [10, 12, 14, 16, 18, 24, 30, 36, 48, 60, 72, 80, 96, 110, 130, 150, 180, 200, 250, 300, 400]
            }
        },
        height: '100%',
        style: {
            background: 'transparent',
            color: '#000000',
            fontWeight: globalFontWeight,
            padding: margin,
            boxSizing: 'border-box',
            height: '100%', // Fills the strictly locked parent container
        }
    }), [isDark, globalFontWeight, margin]);

    // ==========================================
    // PAGE MANAGEMENT
    // ==========================================
    const updatePageContent = (index, newContent) => {
        setPages(prev => {
            const updated = [...prev];
            updated[index] = newContent;
            return updated;
        });
    };

    const handleAddPage = () => {
        setPages(prev => [...prev, '']);
        toast.success("New page added!");
    };

    const handleRemovePage = (index) => {
        if (pages.length === 1) return toast.error("Cannot delete the last page.");
        if (window.confirm("Are you sure you want to delete this page?")) {
            setPages(prev => prev.filter((_, i) => i !== index));
            toast.success("Page removed.");
        }
    };

    // ==========================================
    // PDF GENERATION
    // ==========================================
    const handleSavePDF = () => {
        if (typeof window === "undefined" || !window.html2pdf) {
            toast.error("PDF Library is still loading...");
            return;
        }

        toast.loading("Generating Clean PDF Document...");
        
        const element = printRef.current;
        element.classList.add('is-printing'); // Triggers CSS to hide UI components

        const opt = {
            margin:       0, 
            filename:     'Dispatch_Signage.pdf',
            image:        { type: 'jpeg', quality: 1 },
            html2canvas:  { scale: 2, useCORS: true, logging: false },
            jsPDF:        { 
                unit: 'in', 
                format: paperSize === 'legal' ? [8.5, 14] : 'letter', 
                orientation: isLandscape ? 'landscape' : 'portrait' 
            }
        };

        window.html2pdf().set(opt).from(element).save().then(() => {
            element.classList.remove('is-printing');
            toast.dismiss();
            toast.success("PDF Downloaded Successfully!");
        });
    };

    return (
        <div className="page-wrapper">
            <Head>
                <title>Document & Sign Maker | Dispatch Pro</title>
                <link rel="icon" type="image/svg+xml" href="https://api.iconify.design/material-symbols/forum-rounded.svg?color=%23007aff" />
                <script src="https://cdnjs.cloudflare.com/ajax/libs/html2pdf.js/0.10.1/html2pdf.bundle.min.js" integrity="sha512-GsLlZN/3F2ErC5ifS5QtgpiJtWd43JWSuIgh7mbzZ8zBps+dvLusV+eNQATqgA/HdeKFVgA5v3S/cIrLF7QnIg==" crossOrigin="anonymous" referrerPolicy="no-referrer"></script>
            </Head>

            <div className="studio-container">
                <header className="studio-header">
                    <div className="header-left">
                        <Link href="/pdf" passHref legacyBehavior>
                            <a className="back-btn">
                                <span className="material-icons-round">arrow_back</span> Back
                            </a>
                        </Link>
                        <h1>Document & Sign Maker</h1>
                    </div>
                </header>

                <div className="studio-layout">
                    {/* LEFT PANE: Settings Sidebar */}
                    <div className="settings-sidebar">
                        
                        <div className="action-buttons">
                            <button className="btn-primary main-action" onClick={handleSavePDF}>
                                <span className="material-icons-round">picture_as_pdf</span> Save PDF
                            </button>

                            <button className="btn-secondary main-action" onClick={handleAddPage}>
                                <span className="material-icons-round">post_add</span> Add New Page
                            </button>
                        </div>

                        <div className="settings-section">
                            <div className="control-group">
                                <label>Paper Size</label>
                                <select className="select-box" value={paperSize} onChange={e => setPaperSize(e.target.value)}>
                                    <option value="legal">US Legal (14" x 8.5")</option>
                                    <option value="letter">US Letter (11" x 8.5")</option>
                                </select>
                            </div>

                            <div className="control-group">
                                <label>Orientation</label>
                                <div className="toggle-group">
                                    <button className={!isLandscape ? "active" : ""} onClick={() => setIsLandscape(false)}>Portrait</button>
                                    <button className={isLandscape ? "active" : ""} onClick={() => setIsLandscape(true)}>Landscape</button>
                                </div>
                            </div>

                            <div className="control-group">
                                <label>Page Margins</label>
                                <select className="select-box" value={margin} onChange={e => setMargin(e.target.value)}>
                                    <option value="0in">None (0")</option>
                                    <option value="0.5in">Narrow (0.5")</option>
                                    <option value="1in">Normal (1")</option>
                                    <option value="1.5in">Wide (1.5")</option>
                                </select>
                            </div>
                        </div>

                        <div className="settings-section">
                            <div className="control-group">
                                <label>Global Font Weight</label>
                                <select className="select-box" value={globalFontWeight} onChange={e => setGlobalFontWeight(e.target.value)}>
                                    <option value="100">Thin (100)</option>
                                    <option value="300">Light (300)</option>
                                    <option value="400">Normal (400)</option>
                                    <option value="600">Semi-Bold (600)</option>
                                    <option value="700">Bold (700)</option>
                                    <option value="900">Black (900)</option>
                                </select>
                            </div>

                            <div className="control-group">
                                <label>Vertical Alignment</label>
                                <div className="toggle-group">
                                    <button className={!isVerticallyCentered ? "active" : ""} onClick={() => setIsVerticallyCentered(false)}>Top</button>
                                    <button className={isVerticallyCentered ? "active" : ""} onClick={() => setIsVerticallyCentered(true)}>Dead Center</button>
                                </div>
                            </div>
                        </div>

                    </div>

                    {/* RIGHT PANE: True Pagination Workspace */}
                    <div className="workspace-pane">
                        <div ref={printRef} className={`print-wrapper ${isVerticallyCentered ? 'centered-vertically' : ''}`}>
                            
                            {/* Map through state to render distinct physical pages */}
                            {pages.map((content, index) => (
                                <React.Fragment key={index}>
                                    <div className="page-meta-header">
                                        <span>PAGE {index + 1} OF {pages.length}</span>
                                        {pages.length > 1 && (
                                            <button className="delete-page-btn" onClick={() => handleRemovePage(index)}>
                                                <span className="material-icons-round">delete</span> Remove Page
                                            </button>
                                        )}
                                    </div>
                                    
                                    {/* Physical bounding box of the paper */}
                                    <div 
                                        className="paper-container"
                                        style={{ 
                                            width: `${paperDimensions.w}in`,
                                            height: `${paperDimensions.h}in` 
                                        }}
                                    >
                                        <JoditEditor 
                                            value={content} 
                                            config={joditConfig} 
                                            onBlur={newContent => updatePageContent(index, newContent)} 
                                            onChange={() => {}} 
                                        />
                                    </div>

                                    {/* Library-specific forced page break between papers */}
                                    {index < pages.length - 1 && (
                                        <div className="html2pdf__page-break"></div>
                                    )}
                                </React.Fragment>
                            ))}

                        </div>
                    </div>
                </div>
            </div>

            <style jsx>{`
                .page-wrapper {
                    min-height: 100vh;
                    background: #f1f5f9; 
                    font-family: 'Inter', sans-serif;
                    padding: 80px 10px 40px 10px; /* Reduced side padding */
                }

                .studio-container {
                    width: 98vw; /* Dramatically expanded width to fit 14-inch wide pages */
                    max-width: 1900px;
                    margin: 0 auto;
                    background: #ffffff;
                    border-radius: 16px;
                    border: 1px solid #e2e8f0;
                    box-shadow: 0 10px 40px rgba(0,0,0,0.08);
                    overflow: hidden;
                    display: flex;
                    flex-direction: column;
                }

                .studio-header {
                    display: flex;
                    justify-content: space-between;
                    align-items: center;
                    padding: 16px 24px;
                    border-bottom: 1px solid #e2e8f0;
                    background: #ffffff;
                }

                .header-left {
                    display: flex;
                    align-items: center;
                    gap: 16px;
                }

                .header-left h1 {
                    margin: 0;
                    font-size: 1.2rem;
                    font-weight: 800;
                    display: flex;
                    align-items: center;
                    color: #0f172a;
                    letter-spacing: -0.5px;
                }

                .back-btn {
                    display: flex;
                    align-items: center;
                    gap: 4px;
                    color: #64748b;
                    text-decoration: none;
                    font-weight: 700;
                    font-size: 0.85rem;
                    transition: 0.2s;
                    padding: 8px 12px;
                    border-radius: 8px;
                    background: #f8fafc;
                    border: 1px solid #e2e8f0;
                }
                .back-btn:hover {
                    color: #0f172a;
                    background: #f1f5f9;
                }

                .studio-layout {
                    display: flex;
                    min-height: 800px;
                }

                .settings-sidebar {
                    width: 320px;
                    background: #f8fafc;
                    border-right: 1px solid #e2e8f0;
                    display: flex;
                    flex-direction: column;
                    padding: 24px;
                    flex-shrink: 0;
                    z-index: 50;
                }

                .action-buttons {
                    margin-bottom: 30px;
                }

                .settings-section {
                    background: #ffffff;
                    border: 1px solid #e2e8f0;
                    border-radius: 12px;
                    padding: 20px;
                    margin-bottom: 20px;
                    box-shadow: 0 2px 4px rgba(0,0,0,0.02);
                }

                .main-action {
                    width: 100%;
                    display: flex;
                    align-items: center;
                    justify-content: center;
                    gap: 8px;
                    padding: 14px;
                    border-radius: 12px;
                    font-weight: 700;
                    font-size: 0.95rem;
                    cursor: pointer;
                    transition: 0.2s;
                    border: none;
                    margin-bottom: 12px;
                }

                .btn-primary {
                    background: var(--primary, #007aff);
                    color: white;
                    box-shadow: 0 4px 12px rgba(0, 122, 255, 0.25);
                }
                .btn-primary:hover {
                    transform: translateY(-2px);
                    box-shadow: 0 6px 16px rgba(0, 122, 255, 0.35);
                }

                .btn-secondary {
                    background: #ffffff;
                    color: #0f172a;
                    border: 1px solid #e2e8f0;
                    box-shadow: 0 2px 4px rgba(0,0,0,0.02);
                }
                .btn-secondary:hover {
                    background: #f1f5f9;
                }

                .control-group { margin-bottom: 20px; }
                .control-group:last-child { margin-bottom: 0; }
                .control-group label {
                    display: block; font-size: 0.75rem; text-transform: uppercase;
                    letter-spacing: 0.5px; color: #64748b;
                    font-weight: 800; margin-bottom: 8px;
                }

                .select-box {
                    width: 100%; padding: 10px 14px; border-radius: 8px;
                    border: 1px solid #cbd5e1; background: #ffffff;
                    color: #0f172a; font-size: 0.9rem; font-weight: 600; font-family: inherit; outline: none;
                    transition: border-color 0.2s;
                }
                .select-box:focus { border-color: var(--primary, #007aff); }

                .toggle-group {
                    display: flex; background: #f1f5f9; border-radius: 8px;
                    border: 1px solid #cbd5e1; overflow: hidden; padding: 2px;
                }
                .toggle-group button {
                    flex: 1; padding: 8px; border: none; background: transparent; border-radius: 6px;
                    color: #64748b; font-weight: 700; font-size: 0.85rem;
                    cursor: pointer; transition: 0.2s;
                }
                .toggle-group button.active { background: #ffffff; color: #0f172a; box-shadow: 0 2px 6px rgba(0,0,0,0.05); }

                /* --- PAGINATION WORKSPACE --- */
                .workspace-pane {
                    flex: 1;
                    background: #e2e8f0; 
                    overflow-y: auto;
                    display: flex;
                    flex-direction: column;
                    align-items: center;
                    padding: 40px 20px; /* Reduced side padding so legal paper fits better */
                }

                .print-wrapper {
                    display: flex;
                    flex-direction: column;
                    align-items: center;
                    gap: 20px;
                }

                .page-meta-header {
                    width: 100%;
                    display: flex;
                    justify-content: space-between;
                    align-items: center;
                    padding: 0 10px;
                    color: #64748b;
                    font-weight: 700;
                    font-size: 0.85rem;
                    text-transform: uppercase;
                    letter-spacing: 1px;
                }

                .delete-page-btn {
                    background: transparent;
                    border: none;
                    color: #ef4444;
                    font-size: 0.8rem;
                    font-weight: 700;
                    display: flex;
                    align-items: center;
                    gap: 4px;
                    cursor: pointer;
                    transition: 0.2s;
                }
                .delete-page-btn:hover { color: #dc2626; text-decoration: underline; }
                .delete-page-btn span { font-size: 16px; }

                .paper-container {
                    background: white;
                    box-shadow: 0 10px 40px rgba(0,0,0,0.15);
                    border-radius: 4px;
                    display: flex;
                    flex-direction: column;
                    overflow: hidden; /* Strict bound lock */
                }

                /* ========================================= */
                /* BEAUTIFUL TOOLBAR & EDITOR OVERRIDES      */
                /* ========================================= */
                
                :global(.jodit-container) {
                    border: none !important;
                    display: flex !important;
                    flex-direction: column !important;
                    flex: 1 !important;
                    height: 100% !important;
                }

                :global(.jodit-toolbar__box) {
                    background: #f8fafc !important;
                    border-bottom: 1px solid #e2e8f0 !important;
                    padding: 10px 16px !important;
                }

                :global(.jodit-toolbar-button__button) {
                    border-radius: 8px !important;
                    transition: all 0.2s ease !important;
                    min-height: 36px !important;
                    min-width: 36px !important;
                    background: transparent !important;
                }

                :global(.jodit-toolbar-button__button:hover) {
                    background-color: #e2e8f0 !important;
                    transform: translateY(-1px);
                }

                :global(.jodit-toolbar-button_with-trigger) {
                    border: 1px solid transparent !important;
                }
                
                :global(.jodit-toolbar-button_with-trigger:hover) {
                    border-color: #cbd5e1 !important;
                    background-color: #ffffff !important;
                    box-shadow: 0 2px 6px rgba(0,0,0,0.05) !important;
                }

                :global(.jodit-icon) { fill: #475569 !important; }
                :global(.jodit-toolbar-button__button:hover .jodit-icon) { fill: #007aff !important; }

                :global(.jodit-toolbar__separator) {
                    border-left: 2px solid #cbd5e1 !important;
                    height: 20px !important;
                    margin: 0 10px !important;
                }

                /* KILLS THE WEIRD DRAG LINE AT THE BOTTOM */
                :global(.jodit-editor-resizer), :global(.jodit-resizer) {
                    display: none !important;
                }

                /* Pass full height down through Jodit's structure */
                :global(.jodit-workplace) { 
                    flex: 1 !important;
                    height: 100% !important;
                    display: flex !important;
                    flex-direction: column !important;
                    overflow: hidden !important; 
                }
                
                :global(.jodit-status-bar) { display: none !important; }
                
                :global(.jodit-wysiwyg) {
                    flex: 1 !important;
                    box-sizing: border-box !important;
                    height: 100% !important;
                    display: flex !important;
                    flex-direction: column !important;
                }

                /* THE DEAD CENTER VERTICAL ALIGNMENT FIX */
                .centered-vertically :global(.jodit-wysiwyg) {
                    justify-content: center !important;
                }

                /* ========================================= */
                /* PRINTING MODE UI HIDE RULES               */
                /* ========================================= */
                :global(.is-printing .jodit-toolbar__box),
                :global(.is-printing .page-meta-header) {
                    display: none !important;
                }
                
                :global(.is-printing .paper-container) {
                    box-shadow: none !important;
                    border-radius: 0 !important;
                }
                
                :global(.is-printing) {
                    gap: 0 !important;
                }
            `}</style>
        </div>
    );
}
