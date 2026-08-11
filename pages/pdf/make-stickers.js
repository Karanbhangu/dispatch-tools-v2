import React, { useState, useEffect, useMemo } from 'react';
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
    const [content, setContent] = useState('');
    
    useEffect(() => {
        setIsDark(document.documentElement.classList.contains('dark'));
        const observer = new MutationObserver(() => setIsDark(document.documentElement.classList.contains('dark')));
        observer.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });
        return () => observer.disconnect();
    }, []);

    const paperDimensions = useMemo(() => {
        if (paperSize === 'legal') {
            return isLandscape ? { w: 14, h: 8.5 } : { w: 8.5, h: 14 };
        } else {
            return isLandscape ? { w: 11, h: 8.5 } : { w: 8.5, h: 11 };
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
        // Configured to allow all inline styles for the page break
        cleanHTML: {
            fillEmptyParagraph: false,
            replaceNBSP: false,
        },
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

    const handleSavePDF = () => {
        if (typeof window === "undefined" || !window.html2pdf) {
            toast.error("PDF Library is still loading, please wait a second.");
            return;
        }

        toast.loading("Generating Clean PDF Document...");
        
        const element = document.querySelector('.jodit-wysiwyg');
        
        // Hide visual indicators before capturing
        element.classList.add('is-printing');

        const opt = {
            margin:       0, 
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
        // Highly resilient inline styles so Jodit doesn't strip the visual indicator
        const breakHtml = `
            <br>
            <div class="html2pdf__page-break visual-page-break" style="display: flex !important; width: 100% !important; height: 50px !important; background-color: #f8fafc !important; border: 2px dashed #94a3b8 !important; margin: 40px 0 !important; align-items: center !important; justify-content: center !important; color: #64748b !important; font-family: sans-serif !important; font-weight: 800 !important; font-size: 14px !important; letter-spacing: 4px !important; border-radius: 8px !important; user-select: none !important; clear: both !important; page-break-before: always !important; box-sizing: border-box !important;" contenteditable="false">
                ✂️ --- NEW PAGE --- ✂️
            </div>
            <br>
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

            <style jsx>{`
                .page-wrapper {
                    min-height: 100vh;
                    background: #f1f5f9; 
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
                    border-radius: 8px;
                    display: flex;
                    flex-direction: column;
                    overflow: hidden;
                }

                /* ========================================= */
                /* PREMIUM TOOLBAR & EDITOR OVERRIDES        */
                /* ========================================= */
                
                :global(.jodit-container) {
                    border: none !important;
                    display: flex !important;
                    flex-direction: column !important;
                    flex: 1 !important;
                    border-radius: 8px !important;
                }

                :global(.jodit-toolbar__box) {
                    background: #ffffff !important;
                    border-bottom: 1px solid #e2e8f0 !important;
                    padding: 12px 20px !important;
                    box-shadow: 0 4px 15px rgba(0,0,0,0.02) !important;
                    border-radius: 8px 8px 0 0 !important;
                    margin-bottom: 8px !important;
                }

                :global(.jodit-toolbar-button__button) {
                    border-radius: 8px !important;
                    transition: all 0.2s ease !important;
                    min-height: 38px !important;
                    min-width: 38px !important;
                }

                :global(.jodit-toolbar-button__button:hover) {
                    background-color: #f1f5f9 !important;
                    transform: translateY(-1px);
                }

                :global(.jodit-toolbar-button_with-trigger) {
                    border: 1px solid transparent !important;
                }
                
                :global(.jodit-toolbar-button_with-trigger:hover) {
                    border-color: #e2e8f0 !important;
                    background-color: #ffffff !important;
                    box-shadow: 0 2px 8px rgba(0,0,0,0.04) !important;
                }

                :global(.jodit-toolbar-button__trigger:hover) {
                    background-color: #e2e8f0 !important;
                }

                :global(.jodit-icon) {
                    fill: #475569 !important;
                }

                :global(.jodit-toolbar-button__button:hover .jodit-icon) {
                    fill: #007aff !important;
                }

                :global(.jodit-toolbar__separator) {
                    border-left: 2px solid #e2e8f0 !important;
                    height: 24px !important;
                    margin: 0 12px !important;
                }

                :global(.jodit-workplace) { overflow: visible !important; }
                :global(.jodit-status-bar) { display: none !important; }
                
                :global(.jodit-wysiwyg) {
                    box-sizing: border-box !important;
                }

                /* VERTICAL ALIGNMENT FIX */
                .centered-vertically :global(.jodit-wysiwyg) {
                    display: flex !important;
                    flex-direction: column !important;
                    justify-content: center !important;
                }

                /* PDF PAGE BREAK FIX */
                :global(.is-printing .visual-page-break) {
                    visibility: hidden !important;
                    height: 0 !important;
                    margin: 0 !important;
                    padding: 0 !important;
                    border: none !important;
                    background: transparent !important;
                    color: transparent !important;
                }
            `}</style>
        </div>
    );
}
