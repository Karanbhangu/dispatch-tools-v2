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
    const [paperSize, setPaperSize] = useState('legal'); // 'letter' or 'legal'
    const [margin, setMargin] = useState('0.5in');
    const [globalFontWeight, setGlobalFontWeight] = useState('400');
    const [isVerticallyCentered, setIsVerticallyCentered] = useState(true);
    
    const [isDark, setIsDark] = useState(false);
    const [content, setContent] = useState('');
    
    // Detect dark mode
    useEffect(() => {
        setIsDark(document.documentElement.classList.contains('dark'));
        const observer = new MutationObserver(() => setIsDark(document.documentElement.classList.contains('dark')));
        observer.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });
        return () => observer.disconnect();
    }, []);

    // Calculate exact physical dimensions for PDF export mapping
    const paperDimensions = useMemo(() => {
        if (paperSize === 'legal') {
            return isLandscape ? { w: 14, h: 8.5 } : { w: 8.5, h: 14 };
        } else {
            return isLandscape ? { w: 11, h: 8.5 } : { w: 8.5, h: 11 };
        }
    }, [paperSize, isLandscape]);

    // Cleaned up Jodit Config exactly to your specs
    const joditConfig = useMemo(() => ({
        readonly: false,
        theme: isDark ? 'dark' : 'default',
        toolbarAdaptive: false,
        toolbarStickyOffset: 0,
        showCharsCounter: false,
        showWordsCounter: false,
        showXPathInStatusbar: false,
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
        height: 'auto',
        style: {
            background: 'transparent',
            color: '#000000',
            fontWeight: globalFontWeight,
            padding: margin,
            boxSizing: 'border-box',
            minHeight: `${paperDimensions.h}in`,
        }
    }), [isDark, globalFontWeight, margin, paperDimensions]);

    // ==========================================
    // LIBRARY-DRIVEN PDF GENERATION
    // ==========================================
    const handleSavePDF = () => {
        if (typeof window === "undefined" || !window.html2pdf) {
            toast.error("PDF Library is still loading, please wait a second.");
            return;
        }

        toast.loading("Generating Clean PDF Document...");
        
        // Target ONLY the inner text container to avoid capturing the UI Toolbar
        const element = document.querySelector('.jodit-wysiwyg');
        
        // Add printing class to hide visual page break text
        element.classList.add('is-printing');

        // Configuration for html2pdf
        const opt = {
            margin:       0, // Margins handled via CSS padding
            filename:     'Dispatch_Signage.pdf',
            image:        { type: 'jpeg', quality: 1 },
            html2canvas:  { scale: 2, useCORS: true, logging: false },
            jsPDF:        { 
                unit: 'in', 
                format: paperSize === 'legal' ? [8.5, 14] : 'letter', 
                orientation: isLandscape ? 'landscape' : 'portrait' 
            },
            pagebreak:    { mode: ['css', 'legacy'] }
        };

        window.html2pdf().set(opt).from(element).save().then(() => {
            element.classList.remove('is-printing');
            toast.dismiss();
            toast.success("PDF Downloaded Successfully!");
        });
    };

    const handleAddPageBreak = () => {
        // Visual Page Break specifically targeted by the library
        const breakHtml = `
            <div class="html2pdf__page-break" style="page-break-before: always;" contenteditable="false">
                <span>✂️ --- NEW PAGE --- ✂️</span>
            </div><p><br></p>
        `;
        setContent(prev => prev + breakHtml);
        toast.success("New page added!");
    };

    return (
        <div className="page-wrapper">
            <Head>
                <title>Document & Sign Maker | Dispatch Pro</title>
                <link rel="icon" type="image/svg+xml" href="https://api.iconify.design/material-symbols/forum-rounded.svg?color=%23007aff" />
                <script src="https://cdnjs.cloudflare.com/ajax/libs/html2pdf.js/0.10.1/html2pdf.bundle.min.js" integrity="sha512-GsLlZN/3F2ErC5ifS5QtgpiJtWd43JWSuIgh7mbzZ8zBps+dvLusV+eNQATqgA/HdeKFVgA5v3S/cIrLF7QnIg==" crossOrigin="anonymous" referrerPolicy="no-referrer"></script>
            </Head>

            <div className="studio-container">
                {/* STUDIO HEADER */}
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

                            <button className="btn-secondary main-action" onClick={handleAddPageBreak}>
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

                    {/* RIGHT PANE: Workspace */}
                    <div className={`workspace-pane ${isVerticallyCentered ? 'centered-vertically' : ''}`}>
                        <div 
                            className={`paper-container ${paperSize} ${isLandscape ? 'landscape' : 'portrait'}`}
                            style={{ 
                                width: `${paperDimensions.w}in`,
                                minHeight: `${paperDimensions.h}in` 
                            }}
                        >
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

            {/* SLEEK, MODERN UI STYLES */}
            <style jsx>{`
                .page-wrapper {
                    min-height: 100vh;
                    background: #f1f5f9; /* Soft cool gray for the app background */
                    font-family: 'Inter', sans-serif;
                    padding: 90px 30px 40px 30px; 
                }

                .studio-container {
                    max-width: 1600px;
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

                /* --- SIDEBAR SETTINGS --- */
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

                /* --- WORKSPACE & PAPER --- */
                .workspace-pane {
                    flex: 1;
                    background: #e2e8f0; 
                    overflow: auto;
                    display: flex;
                    justify-content: center;
                    padding: 50px;
                }

                .paper-container {
                    background: white;
                    box-shadow: 0 10px 40px rgba(0,0,0,0.15);
                    border-radius: 2px;
                    display: flex;
                    flex-direction: column;
                }

                /* ========================================= */
                /* JODIT CSS OVERRIDES                       */
                /* ========================================= */
                
                :global(.jodit-container) {
                    border: none !important;
                    display: flex !important;
                    flex-direction: column !important;
                    flex: 1 !important;
                }

                :global(.jodit-toolbar__box) {
                    border: none !important;
                    border-bottom: 1px solid #e2e8f0 !important;
                    background: #f8fafc !important;
                    padding: 6px !important;
                }

                :global(.jodit-ui-button) { border-radius: 6px !important; }
                :global(.jodit-workplace) { overflow: visible !important; }
                :global(.jodit-status-bar) { display: none !important; }
                
                /* Ensure strict box sizing to prevent 1px overflow leading to blank pages */
                :global(.jodit-wysiwyg) {
                    box-sizing: border-box !important;
                }

                /* MAGIC VERTICAL ALIGNMENT FIX */
                /* By placing this in CSS, we force the inner editable div to flex properly */
                .centered-vertically :global(.jodit-wysiwyg) {
                    display: flex !important;
                    flex-direction: column !important;
                    justify-content: center !important;
                }

                /* --- VISUAL PAGE BREAK DESIGN --- */
                :global(.html2pdf__page-break) {
                    background-color: #f8fafc;
                    border: 1px dashed #cbd5e1;
                    padding: 12px;
                    margin: 40px 0;
                    text-align: center;
                    border-radius: 8px;
                }
                
                :global(.html2pdf__page-break span) {
                    color: #64748b;
                    font-size: 12px;
                    font-weight: 800;
                    letter-spacing: 2px;
                }

                /* WHEN PRINTING: Instantly turn the visual break invisible so it doesn't render on the PDF */
                :global(.is-printing .html2pdf__page-break) {
                    background: transparent !important;
                    border: none !important;
                    margin: 0 !important;
                    padding: 0 !important;
                    height: 0 !important;
                }
                :global(.is-printing .html2pdf__page-break span) {
                    display: none !important;
                }
            `}</style>
        </div>
    );
}
