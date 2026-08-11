import React, { useState, useEffect, useMemo } from 'react';
import Head from 'next/head';
import Link from 'next/link';
import dynamic from 'next/dynamic';
import { toast } from 'sonner';

// Dynamically import Jodit Editor to prevent Server-Side Rendering crashes
const JoditEditor = dynamic(() => import('jodit-react'), { ssr: false });

export default function MakeStickers() {
    // --- SETTINGS STATE ---
    const [isLandscape, setIsLandscape] = useState(true);
    const [paperSize, setPaperSize] = useState('legal'); // 'letter' or 'legal'
    const [margin, setMargin] = useState('0.5in');
    const [globalFontWeight, setGlobalFontWeight] = useState('400');
    const [isVerticallyCentered, setIsVerticallyCentered] = useState(false);
    
    const [isDark, setIsDark] = useState(false);
    const [content, setContent] = useState('');

    // Detect dark mode for editor styling
    useEffect(() => {
        setIsDark(document.documentElement.classList.contains('dark'));
        const observer = new MutationObserver(() => setIsDark(document.documentElement.classList.contains('dark')));
        observer.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });
        return () => observer.disconnect();
    }, []);

    // Calculate exact physical dimensions for CSS syncing
    const paperDimensions = useMemo(() => {
        if (paperSize === 'legal') {
            return isLandscape ? { w: '14in', h: '8.5in' } : { w: '8.5in', h: '14in' };
        } else {
            return isLandscape ? { w: '11in', h: '8.5in' } : { w: '8.5in', h: '11in' };
        }
    }, [paperSize, isLandscape]);

    const joditConfig = useMemo(() => ({
        readonly: false,
        theme: isDark ? 'dark' : 'default',
        toolbarAdaptive: false,
        toolbarStickyOffset: 0,
        showCharsCounter: false,
        showWordsCounter: false,
        showXPathInStatusbar: false,
        buttons: [
            'bold', 'italic', 'underline', 'strikethrough', '|', 
            'font', 'brush', '|', 
            'align', 'outdent', 'indent', '|', 
            'table', 'image', 'hr', '|', 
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
        height: 'auto',
        style: {
            background: 'transparent',
            color: '#000000',
            fontWeight: globalFontWeight,
            padding: margin,
            boxSizing: 'border-box',
            display: isVerticallyCentered ? 'flex' : 'block',
            flexDirection: 'column',
            justifyContent: isVerticallyCentered ? 'center' : 'flex-start',
            minHeight: paperDimensions.h,
            // Strict height constraint when centered prevents editor from lying to you about page bounds
            height: isVerticallyCentered ? paperDimensions.h : 'auto'
        }
    }), [isDark, globalFontWeight, margin, isVerticallyCentered, paperDimensions]);

    const handleSavePDF = () => {
        toast.info("Uncheck 'Headers and footers' in the print dialog for a clean sign.", { duration: 5000 });
        setTimeout(() => {
            window.print();
        }, 800);
    };

    const handleAddPageBreak = () => {
        const breakHtml = `<div class="pdf-page-break" style="page-break-after: always; border-bottom: 2px dashed #a855f7; margin: 40px 0; text-align: center; color: #a855f7; font-weight: bold; font-size: 12px; padding-bottom: 5px;" contenteditable="false">--- PAGE BREAK (New Page) ---</div><p><br></p>`;
        setContent(prev => prev + breakHtml);
        toast.success("New page added!");
    };

    return (
        <div className="sticker-studio-wrapper">
            <Head>
                <title>Document & Sign Maker | Dispatch Pro</title>
                <link rel="icon" type="image/svg+xml" href="https://api.iconify.design/material-symbols/sticky-note-2-rounded.svg?color=%23007aff" />
            </Head>

            <header className="studio-header hide-on-print">
                <div className="header-left">
                    <Link href="/pdf" passHref legacyBehavior>
                        <a className="back-btn">
                            <span className="material-icons-round">arrow_back</span> Back
                        </a>
                    </Link>
                    <h1><span className="material-icons-round" style={{color: 'var(--primary)'}}>sticky_note_2</span> Document & Sign Maker</h1>
                </div>
            </header>

            <div className="studio-layout">
                {/* LEFT PANE: Settings Sidebar */}
                <div className="settings-sidebar hide-on-print">
                    
                    <button className="btn-primary main-action" onClick={handleSavePDF}>
                        <span className="material-icons-round">picture_as_pdf</span> Save PDF
                    </button>

                    <button className="btn-secondary main-action" onClick={handleAddPageBreak} style={{marginBottom: '30px'}}>
                        <span className="material-icons-round">post_add</span> Add New Page
                    </button>

                    <div className="control-group">
                        <label>Paper Size</label>
                        <select value={paperSize} onChange={e => setPaperSize(e.target.value)}>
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
                        <select value={margin} onChange={e => setMargin(e.target.value)}>
                            <option value="0in">None (0")</option>
                            <option value="0.5in">Narrow (0.5")</option>
                            <option value="1in">Normal (1")</option>
                            <option value="1.5in">Wide (1.5")</option>
                        </select>
                    </div>

                    <div className="control-group" style={{ marginTop: '20px', borderTop: '1px solid var(--border-hard)', paddingTop: '20px' }}>
                        <label>Global Font Weight</label>
                        <select value={globalFontWeight} onChange={e => setGlobalFontWeight(e.target.value)}>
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

                {/* RIGHT PANE: The Unified Editor / Paper */}
                {/* CSS Variables injected here pass exact physical dimensions down to CSS */}
                <div 
                    className="workspace-pane" 
                    style={{ 
                        '--paper-w': paperDimensions.w, 
                        '--paper-h': paperDimensions.h 
                    }}
                >
                    <div className={`paper-container ${paperSize} ${isLandscape ? 'landscape' : 'portrait'}`}>
                        <div className="jodit-override-wrapper">
                            <JoditEditor 
                                value={content} 
                                config={joditConfig} 
                                onBlur={newContent => setContent(newContent)} 
                                onChange={() => {}} 
                            />
                        </div>
                    </div>
                </div>
            </div>

            <style jsx>{`
                .sticker-studio-wrapper {
                    display: flex;
                    flex-direction: column;
                    height: 100vh;
                    background: var(--bg-main, #f5f5f7);
                    font-family: 'Inter', sans-serif;
                }

                .studio-header {
                    display: flex;
                    justify-content: space-between;
                    align-items: center;
                    padding: 16px 24px;
                    background: var(--card-bg, #ffffff);
                    border-bottom: 1px solid var(--border-hard, #e5e7eb);
                    height: 70px;
                    z-index: 100;
                }

                .header-left {
                    display: flex;
                    align-items: center;
                    gap: 20px;
                }

                .header-left h1 {
                    margin: 0;
                    font-size: 1.25rem;
                    font-weight: 700;
                    display: flex;
                    align-items: center;
                    gap: 8px;
                    color: var(--text-main, #111827);
                }

                .back-btn {
                    display: flex;
                    align-items: center;
                    gap: 6px;
                    color: var(--text-muted, #6b7280);
                    text-decoration: none;
                    font-weight: 600;
                    font-size: 0.9rem;
                    transition: 0.2s;
                    padding: 8px 12px;
                    border-radius: 8px;
                    background: var(--input-bg, #f3f4f6);
                }
                .back-btn:hover {
                    color: var(--text-main, #111827);
                    background: var(--border-hard, #e5e7eb);
                }

                .studio-layout {
                    display: flex;
                    flex: 1;
                    overflow: hidden;
                }

                .settings-sidebar {
                    width: 300px;
                    background: var(--card-bg, #ffffff);
                    border-right: 1px solid var(--border-hard, #e5e7eb);
                    display: flex;
                    flex-direction: column;
                    padding: 24px;
                    flex-shrink: 0;
                    overflow-y: auto;
                    z-index: 50;
                }

                .main-action {
                    width: 100%;
                    display: flex;
                    align-items: center;
                    justify-content: center;
                    gap: 8px;
                    padding: 12px;
                    border-radius: 12px;
                    font-weight: 700;
                    font-size: 1rem;
                    cursor: pointer;
                    transition: 0.2s;
                    border: none;
                    margin-bottom: 12px;
                }

                .btn-primary {
                    background: var(--primary, #007aff);
                    color: white;
                    box-shadow: 0 4px 15px rgba(0, 122, 255, 0.3);
                }
                .btn-primary:hover {
                    transform: translateY(-2px);
                    box-shadow: 0 6px 20px rgba(0, 122, 255, 0.4);
                }

                .btn-secondary {
                    background: var(--input-bg, #f3f4f6);
                    color: var(--text-main, #111827);
                    border: 1px solid var(--border-hard, #e5e7eb);
                }
                .btn-secondary:hover {
                    background: var(--border-hard, #e5e7eb);
                }

                .control-group {
                    margin-bottom: 20px;
                }
                .control-group label {
                    display: block;
                    font-size: 0.75rem;
                    text-transform: uppercase;
                    letter-spacing: 0.5px;
                    color: var(--text-muted, #6b7280);
                    font-weight: 700;
                    margin-bottom: 8px;
                }

                .control-group select {
                    width: 100%;
                    padding: 10px;
                    border-radius: 8px;
                    border: 1px solid var(--border-hard, #e5e7eb);
                    background: var(--input-bg, #f3f4f6);
                    color: var(--text-main, #111827);
                    font-size: 0.95rem;
                    font-family: inherit;
                    outline: none;
                }
                .control-group select:focus {
                    border-color: var(--primary, #007aff);
                }

                .toggle-group {
                    display: flex;
                    background: var(--input-bg, #f3f4f6);
                    border-radius: 8px;
                    border: 1px solid var(--border-hard, #e5e7eb);
                    overflow: hidden;
                }
                .toggle-group button {
                    flex: 1;
                    padding: 10px;
                    border: none;
                    background: transparent;
                    color: var(--text-muted, #6b7280);
                    font-weight: 600;
                    font-size: 0.9rem;
                    cursor: pointer;
                    transition: 0.2s;
                }
                .toggle-group button.active {
                    background: var(--primary, #007aff);
                    color: white;
                }

                /* --- WORKSPACE & PAPER --- */
                .workspace-pane {
                    flex: 1;
                    background: #cbd5e1;
                    overflow: auto;
                    display: flex;
                    justify-content: center;
                    padding: 40px;
                }

                .paper-container {
                    background: white;
                    box-shadow: 0 10px 30px rgba(0,0,0,0.15);
                    border-radius: 4px;
                    width: var(--paper-w);
                    transition: all 0.3s ease;
                }

                .jodit-override-wrapper {
                    width: 100%;
                    height: 100%;
                }

                :global(.jodit-container) {
                    border: none !important;
                    border-radius: 4px !important;
                    display: flex !important;
                    flex-direction: column !important;
                }

                :global(.jodit-toolbar__box) {
                    border: none !important;
                    border-bottom: 1px solid #e2e8f0 !important;
                    background: #f8fafc !important;
                    border-radius: 4px 4px 0 0 !important;
                    padding: 4px !important;
                }

                :global(.jodit-ui-button) { border-radius: 6px !important; }
                :global(.jodit-workplace) { overflow: visible !important; }
                :global(.jodit-status-bar) { display: none !important; }

                /* Magic Page Break Visualizer */
                /* Draws a red line exactly where the printer will slice the paper */
                :global(.jodit-wysiwyg) {
                    background-image: repeating-linear-gradient(
                        to bottom,
                        transparent,
                        transparent calc(var(--paper-h) - 2px),
                        #ff0000 calc(var(--paper-h) - 2px),
                        #ff0000 var(--paper-h)
                    ) !important;
                    overflow: visible !important;
                }

                /* ========================================= */
                /* THE ABSOLUTE PRINT OVERRIDE TRICK         */
                /* ========================================= */
                @media print {
                    @page {
                        size: ${paperSize === 'legal' ? 'legal' : 'letter'} ${isLandscape ? 'landscape' : 'portrait'};
                        margin: 0; 
                    }

                    /* 1. Visually hide EVERYTHING globally */
                    :global(body) * {
                        visibility: hidden;
                    }

                    /* 2. Unhide specifically our paper and its children */
                    .workspace-pane, .workspace-pane * {
                        visibility: visible;
                    }

                    /* 3. Rip the paper out of the normal flow and force it over the hidden navbar */
                    .workspace-pane {
                        position: absolute !important;
                        top: 0 !important;
                        left: 0 !important;
                        padding: 0 !important;
                        margin: 0 !important;
                        background: white !important;
                        width: 100vw !important;
                        height: 100vh !important;
                        display: block !important;
                        z-index: 999999 !important;
                    }

                    .paper-container {
                        box-shadow: none !important;
                        margin: 0 !important;
                        border: none !important;
                        width: var(--paper-w) !important;
                    }

                    /* Remove visual guides for actual print */
                    :global(.jodit-wysiwyg) { background-image: none !important; }
                    
                    /* Hide internal UI */
                    .hide-on-print, :global(.jodit-toolbar__box) {
                        display: none !important;
                        visibility: hidden !important;
                    }

                    /* Ensures user-added page breaks function correctly */
                    :global(.pdf-page-break) {
                        border: none !important;
                        color: transparent !important;
                        margin: 0 !important;
                        padding: 0 !important;
                        height: 0 !important;
                    }
                }
            `}</style>
        </div>
    );
}
