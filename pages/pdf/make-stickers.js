import React, { useState, useEffect, useMemo } from 'react';
import Head from 'next/head';
import Link from 'next/link';
import dynamic from 'next/dynamic';
import { toast } from 'sonner';

// Dynamically import Jodit Editor to prevent Server-Side Rendering crashes
const JoditEditor = dynamic(() => import('jodit-react'), { ssr: false });

export default function MakeStickers() {
    const [isLandscape, setIsLandscape] = useState(true); // Default to landscape for signs
    const [paperSize, setPaperSize] = useState('legal'); // 'letter' or 'legal'
    const [vAlign, setVAlign] = useState('center'); // flex-start, center, flex-end
    const [hAlign, setHAlign] = useState('center'); // left, center, right
    
    const [isDark, setIsDark] = useState(false);
    const [content, setContent] = useState(`
        <div style="font-family: Impact, sans-serif;">
            <div style="font-size: 80px; line-height: 1.1;">MK XPRESS INC</div>
            <div style="font-size: 50px; line-height: 1.2;">MC 873198</div>
            <div style="font-size: 50px; line-height: 1.2;">USDOT 2516498</div>
            <div style="font-size: 50px; line-height: 1.2;">CA 455118</div>
        </div>
    `);

    // Detect dark mode for editor styling
    useEffect(() => {
        setIsDark(document.documentElement.classList.contains('dark'));
        const observer = new MutationObserver(() => setIsDark(document.documentElement.classList.contains('dark')));
        observer.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });
        return () => observer.disconnect();
    }, []);

    const joditConfig = useMemo(() => ({
        readonly: false,
        theme: isDark ? 'dark' : 'default',
        toolbarAdaptive: false,
        // Fontsize moved to the absolute end
        buttons: [
            'source', '|', 
            'bold', 'italic', 'underline', 'strikethrough', '|', 
            'font', 'brush', '|', 
            'align', 'outdent', 'indent', '|', 
            'table', 'image', 'hr', '|', 
            'undo', 'redo', 'fullsize', '|',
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
                // Extended font sizes specifically for massive truck signs
                list: [
                    10, 12, 14, 16, 18, 24, 30, 36, 48, 60, 72, 80, 96, 110, 130, 150, 180, 200, 250, 300, 400
                ]
            }
        },
        height: 550,
        style: {
            background: isDark ? 'rgba(0, 0, 0, 0.2)' : '#ffffff',
            color: isDark ? '#f8fafc' : '#000000',
        }
    }), [isDark]);

    const handleExportPDF = () => {
        toast.success("Preparing High-Res PDF Document...");
        setTimeout(() => {
            window.print();
        }, 500);
    };

    return (
        <div className="sticker-studio-wrapper">
            <Head>
                <title>Make Signage & Stickers | Dispatch Pro</title>
            </Head>

            <header className="studio-header">
                <div className="header-left">
                    <Link href="/pdf" passHref legacyBehavior>
                        <a className="back-btn">
                            <span className="material-icons-round">arrow_back</span> Back
                        </a>
                    </Link>
                    <h1><span className="material-icons-round" style={{color: 'var(--primary)'}}>sticky_note_2</span> Signage & Label Maker</h1>
                </div>
                <div className="header-right">
                    <button className="btn-primary" onClick={handleExportPDF}>
                        <span className="material-icons-round">print</span> Print / Export PDF
                    </button>
                </div>
            </header>

            <div className="studio-layout">
                {/* LEFT PANE: Editor & Controls */}
                <div className="editor-pane">
                    
                    <div className="controls-grid">
                        <div className="control-panel">
                            <h3>Page Dimension</h3>
                            <div className="orientation-toggle">
                                <button className={paperSize === 'letter' ? "active" : ""} onClick={() => setPaperSize('letter')} title="8.5 x 11">
                                    Letter
                                </button>
                                <button className={paperSize === 'legal' ? "active" : ""} onClick={() => setPaperSize('legal')} title="8.5 x 14 (Wide signs)">
                                    Legal
                                </button>
                            </div>
                        </div>

                        <div className="control-panel">
                            <h3>Orientation</h3>
                            <div className="orientation-toggle">
                                <button className={!isLandscape ? "active" : ""} onClick={() => setIsLandscape(false)}>
                                    <span className="material-icons-round" style={{fontSize: '18px'}}>portrait</span> Port
                                </button>
                                <button className={isLandscape ? "active" : ""} onClick={() => setIsLandscape(true)}>
                                    <span className="material-icons-round" style={{fontSize: '18px'}}>landscape</span> Land
                                </button>
                            </div>
                        </div>
                    </div>

                    <div className="controls-grid">
                        <div className="control-panel">
                            <h3>Vertical Alignment</h3>
                            <div className="orientation-toggle">
                                <button className={vAlign === 'flex-start' ? "active" : ""} onClick={() => setVAlign('flex-start')}><span className="material-icons-round" style={{fontSize:'18px'}}>vertical_align_top</span></button>
                                <button className={vAlign === 'center' ? "active" : ""} onClick={() => setVAlign('center')}><span className="material-icons-round" style={{fontSize:'18px'}}>vertical_align_center</span></button>
                                <button className={vAlign === 'flex-end' ? "active" : ""} onClick={() => setVAlign('flex-end')}><span className="material-icons-round" style={{fontSize:'18px'}}>vertical_align_bottom</span></button>
                            </div>
                        </div>

                        <div className="control-panel">
                            <h3>Horizontal Alignment</h3>
                            <div className="orientation-toggle">
                                <button className={hAlign === 'left' ? "active" : ""} onClick={() => setHAlign('left')}><span className="material-icons-round" style={{fontSize:'18px'}}>format_align_left</span></button>
                                <button className={hAlign === 'center' ? "active" : ""} onClick={() => setHAlign('center')}><span className="material-icons-round" style={{fontSize:'18px'}}>format_align_center</span></button>
                                <button className={hAlign === 'right' ? "active" : ""} onClick={() => setHAlign('right')}><span className="material-icons-round" style={{fontSize:'18px'}}>format_align_right</span></button>
                            </div>
                        </div>
                    </div>

                    <div className="rich-editor-wrapper">
                        <label>Signage Editor</label>
                        <div className="jodit-container-override">
                            <JoditEditor 
                                value={content} 
                                config={joditConfig} 
                                onBlur={newContent => setContent(newContent)} 
                                onChange={() => {}} 
                            />
                        </div>
                    </div>
                </div>

                {/* RIGHT PANE: Live Paper Preview */}
                <div className="preview-pane">
                    <div className={`paper-workspace ${paperSize} ${isLandscape ? 'landscape' : 'portrait'}`}>
                        {/* The actual printable area */}
                        <div 
                            className="printable-paper" 
                            style={{ 
                                justifyContent: vAlign, 
                                textAlign: hAlign,
                                alignItems: hAlign === 'center' ? 'center' : (hAlign === 'right' ? 'flex-end' : 'flex-start') 
                            }}
                            dangerouslySetInnerHTML={{ __html: content }}
                        />
                    </div>
                </div>
            </div>

            {/* Self-contained CSS for the Sticker tool + Print Media Queries */}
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
                    z-index: 10;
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

                .btn-primary {
                    display: flex;
                    align-items: center;
                    gap: 8px;
                    background: var(--primary, #007aff);
                    color: white;
                    border: none;
                    padding: 10px 20px;
                    border-radius: 8px;
                    font-weight: 700;
                    font-size: 0.95rem;
                    cursor: pointer;
                    transition: 0.2s;
                    box-shadow: 0 4px 12px rgba(0, 122, 255, 0.2);
                }
                .btn-primary:hover {
                    transform: translateY(-1px);
                    box-shadow: 0 6px 16px rgba(0, 122, 255, 0.3);
                }

                .studio-layout {
                    display: flex;
                    flex: 1;
                    overflow: hidden;
                }

                .editor-pane {
                    width: 45%;
                    min-width: 500px;
                    max-width: 700px;
                    background: var(--card-bg, #ffffff);
                    border-right: 1px solid var(--border-hard, #e5e7eb);
                    display: flex;
                    flex-direction: column;
                    padding: 24px;
                    overflow-y: auto;
                }

                .controls-grid {
                    display: flex;
                    gap: 16px;
                    margin-bottom: 16px;
                }

                .control-panel {
                    flex: 1;
                    background: var(--input-bg, #f3f4f6);
                    padding: 16px;
                    border-radius: 12px;
                    border: 1px solid var(--border-hard, #e5e7eb);
                }

                .control-panel h3 {
                    margin: 0 0 10px 0;
                    font-size: 0.8rem;
                    text-transform: uppercase;
                    letter-spacing: 0.5px;
                    color: var(--text-muted, #6b7280);
                    font-weight: 700;
                }

                .orientation-toggle {
                    display: flex;
                    background: var(--card-bg, #ffffff);
                    border-radius: 8px;
                    border: 1px solid var(--border-hard, #e5e7eb);
                    overflow: hidden;
                }

                .orientation-toggle button {
                    flex: 1;
                    display: flex;
                    align-items: center;
                    justify-content: center;
                    gap: 6px;
                    padding: 8px;
                    border: none;
                    background: transparent;
                    color: var(--text-muted, #6b7280);
                    font-weight: 600;
                    font-size: 0.85rem;
                    cursor: pointer;
                    transition: 0.2s;
                }

                .orientation-toggle button:hover {
                    background: var(--input-bg, #f3f4f6);
                }

                .orientation-toggle button.active {
                    background: var(--primary, #007aff);
                    color: white;
                }

                .rich-editor-wrapper {
                    flex: 1;
                    display: flex;
                    flex-direction: column;
                    margin-top: 8px;
                }

                .rich-editor-wrapper label {
                    font-size: 0.9rem;
                    text-transform: uppercase;
                    letter-spacing: 0.5px;
                    color: var(--text-muted, #6b7280);
                    margin-bottom: 12px;
                    font-weight: 700;
                }

                /* Fixes Jodit popup menus getting cut off */
                .jodit-container-override {
                    border: 1px solid var(--border-hard, #e5e7eb);
                    border-radius: 8px;
                    overflow: visible !important;
                }
                .jodit-container-override .jodit-ui-popup {
                    z-index: 99999 !important;
                }

                /* -- LIVE PREVIEW PANE -- */
                .preview-pane {
                    flex: 1;
                    background: #525659;
                    display: flex;
                    align-items: center;
                    justify-content: center;
                    overflow: auto;
                    padding: 40px;
                }

                .paper-workspace {
                    background: white;
                    box-shadow: 0 10px 30px rgba(0,0,0,0.3);
                    transition: all 0.3s cubic-bezier(0.4, 0, 0.2, 1);
                    display: flex;
                    flex-direction: column;
                }

                /* --- PAPER SIZES --- */
                /* Scale transform used to fit large legal sizes on smaller screens */
                
                .paper-workspace.letter.portrait { width: 8.5in; height: 11in; }
                .paper-workspace.letter.landscape { width: 11in; height: 8.5in; }
                
                /* LEGAL SIZE - Perfect for wide truck signs */
                .paper-workspace.legal.portrait { width: 8.5in; height: 14in; }
                .paper-workspace.legal.landscape { width: 14in; height: 8.5in; }

                .printable-paper {
                    flex: 1;
                    padding: 0.5in; /* Safe margin */
                    width: 100%;
                    height: 100%;
                    color: black;
                    all: initial; 
                    font-family: Arial, sans-serif;
                    box-sizing: border-box;
                    word-wrap: break-word;
                    
                    /* The magic flexbox properties tied to the state */
                    display: flex;
                    flex-direction: column;
                }

                .printable-paper > * {
                    /* Ensures internal elements stretch to obey horizontal alignment */
                    width: 100%; 
                }

                /* ========================================= */
                /* PRINT MEDIA QUERIES (MAGIC EXPORT FIX)    */
                /* ========================================= */
                @media print {
                    @page {
                        size: ${paperSize === 'legal' ? 'legal' : 'letter'} ${isLandscape ? 'landscape' : 'portrait'};
                        margin: 0; 
                    }

                    body {
                        -webkit-print-color-adjust: exact !important;
                        print-color-adjust: exact !important;
                    }

                    .studio-header, 
                    .editor-pane {
                        display: none !important;
                    }

                    .sticker-studio-wrapper, 
                    .studio-layout, 
                    .preview-pane, 
                    .paper-workspace {
                        background: none !important;
                        box-shadow: none !important;
                        padding: 0 !important;
                        margin: 0 !important;
                        width: 100% !important;
                        height: 100% !important;
                        overflow: visible !important;
                        display: block !important;
                    }

                    .printable-paper {
                        width: 100% !important;
                        height: 100% !important;
                        page-break-after: avoid;
                    }
                }
            `}</style>
        </div>
    );
}
