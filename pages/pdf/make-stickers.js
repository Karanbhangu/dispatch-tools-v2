import React, { useState, useRef, useMemo, useEffect } from 'react';
import Head from 'next/head';
import Link from 'next/link';
import dynamic from 'next/dynamic';
import { toast } from 'sonner';

// Dynamically import Jodit Editor to prevent Server-Side Rendering crashes
const JoditEditor = dynamic(() => import('jodit-react'), { ssr: false });

export default function MakeStickers() {
    const [isLandscape, setIsLandscape] = useState(false);
    const [isDark, setIsDark] = useState(false);
    const [content, setContent] = useState(`
        <div style="text-align: center; font-family: Impact, sans-serif;">
            <h1 style="font-size: 72px; margin-bottom: 0;">DO NOT DOUBLE STACK</h1>
            <p style="font-size: 24px; color: #ff0000; margin-top: 10px;">TOP FREIGHT ONLY - FRAGILE</p>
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
        buttons: [
            'source', '|', 
            'bold', 'italic', 'underline', 'strikethrough', '|', 
            'font', 'fontsize', 'brush', '|', 
            'align', 'outdent', 'indent', '|', 
            'table', 'image', 'hr', '|', 
            'undo', 'redo', 'fullsize'
        ],
        height: 600,
        style: {
            background: isDark ? 'rgba(0, 0, 0, 0.2)' : '#ffffff',
            color: isDark ? '#f8fafc' : '#000000',
        }
    }), [isDark]);

    // Triggers native browser print which we intercept with CSS to create a clean PDF export
    const handleExportPDF = () => {
        toast.success("Preparing PDF Document...");
        setTimeout(() => {
            window.print();
        }, 500);
    };

    return (
        <div className="sticker-studio-wrapper">
            <Head>
                <title>Make Stickers | Dispatch Pro</title>
            </Head>

            {/* Top Header */}
            <header className="studio-header">
                <div className="header-left">
                    <Link href="/pdf" passHref legacyBehavior>
                        <a className="back-btn">
                            <span className="material-icons-round">arrow_back</span> Back to Tools
                        </a>
                    </Link>
                    <h1><span className="material-icons-round" style={{color: 'var(--primary)'}}>sticky_note_2</span> Sticker & Label Maker</h1>
                </div>
                <div className="header-right">
                    <button className="btn-primary" onClick={handleExportPDF}>
                        <span className="material-icons-round">print</span> Print / Save PDF
                    </button>
                </div>
            </header>

            <div className="studio-layout">
                {/* LEFT PANE: Editor & Controls */}
                <div className="editor-pane">
                    <div className="control-panel">
                        <h3>Page Orientation</h3>
                        <div className="orientation-toggle">
                            <button 
                                className={!isLandscape ? "active" : ""} 
                                onClick={() => setIsLandscape(false)}
                            >
                                <span className="material-icons-round">portrait</span> Portrait
                            </button>
                            <button 
                                className={isLandscape ? "active" : ""} 
                                onClick={() => setIsLandscape(true)}
                            >
                                <span className="material-icons-round">landscape</span> Landscape
                            </button>
                        </div>
                    </div>

                    <div className="rich-editor-wrapper">
                        <label>Design Editor</label>
                        <JoditEditor 
                            value={content} 
                            config={joditConfig} 
                            onBlur={newContent => setContent(newContent)} 
                            onChange={() => {}} 
                        />
                    </div>
                </div>

                {/* RIGHT PANE: Live Paper Preview */}
                <div className="preview-pane">
                    <div className={`paper-workspace ${isLandscape ? 'landscape' : 'portrait'}`}>
                        {/* The actual printable area */}
                        <div 
                            className="printable-paper" 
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
                }
                .btn-primary:hover {
                    transform: translateY(-1px);
                    box-shadow: 0 4px 12px rgba(0, 122, 255, 0.3);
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

                .control-panel {
                    background: var(--input-bg, #f3f4f6);
                    padding: 20px;
                    border-radius: 16px;
                    border: 1px solid var(--border-hard, #e5e7eb);
                    margin-bottom: 24px;
                }

                .control-panel h3 {
                    margin: 0 0 12px 0;
                    font-size: 0.9rem;
                    text-transform: uppercase;
                    letter-spacing: 0.5px;
                    color: var(--text-muted, #6b7280);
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
                    gap: 8px;
                    padding: 12px;
                    border: none;
                    background: transparent;
                    color: var(--text-muted, #6b7280);
                    font-weight: 600;
                    font-size: 0.95rem;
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
                }

                .rich-editor-wrapper label {
                    font-size: 0.9rem;
                    text-transform: uppercase;
                    letter-spacing: 0.5px;
                    color: var(--text-muted, #6b7280);
                    margin-bottom: 12px;
                    font-weight: 700;
                }

                /* -- LIVE PREVIEW PANE -- */
                .preview-pane {
                    flex: 1;
                    background: #525659; /* Standard PDF viewer gray */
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

                /* Standard US Letter sizing (scaled down slightly for screen preview) */
                .paper-workspace.portrait {
                    width: 8.5in;
                    height: 11in;
                }

                .paper-workspace.landscape {
                    width: 11in;
                    height: 8.5in;
                }

                .printable-paper {
                    flex: 1;
                    padding: 0.5in; /* Standard safe margin */
                    width: 100%;
                    height: 100%;
                    color: black;
                    /* Keeps styles strictly internal to paper so app styles don't leak in */
                    all: initial; 
                    font-family: sans-serif;
                    box-sizing: border-box;
                    word-wrap: break-word;
                }

                /* ========================================= */
                /* PRINT MEDIA QUERIES (MAGIC EXPORT FIX)    */
                /* ========================================= */
                @media print {
                    /* Define page size dynamically based on React State */
                    @page {
                        size: ${isLandscape ? 'landscape' : 'portrait'};
                        margin: 0; /* Remove default browser margins */
                    }

                    /* Hide all UI elements */
                    .studio-header, 
                    .editor-pane {
                        display: none !important;
                    }

                    /* Strip backgrounds and centers so paper takes up full print area */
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
