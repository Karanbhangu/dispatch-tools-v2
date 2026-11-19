import React, { useState, useRef, useEffect, useCallback } from 'react';
import Head from 'next/head';
import { toast } from 'sonner';
import styles from '../../styles/images/AddFont.module.css';

function getSvgViewBox(svgEl) {
    const viewBox = svgEl.getAttribute('viewBox');
    if (viewBox) {
        const parts = viewBox.trim().split(/[\s,]+/).map(Number);
        if (parts.length === 4 && parts[2] > 0 && parts[3] > 0) {
            return { x: parts[0], y: parts[1], width: parts[2], height: parts[3] };
        }
    }
    const w = parseFloat(svgEl.getAttribute('width')) || 100;
    const h = parseFloat(svgEl.getAttribute('height')) || 100;
    return { x: 0, y: 0, width: w, height: h };
}

function getSvgAspectRatio(svgText) {
    const parser = new DOMParser();
    const doc = parser.parseFromString(svgText, 'image/svg+xml');
    const svgEl = doc.querySelector('svg');
    if (!svgEl) return 1;
    const vb = getSvgViewBox(svgEl);
    return vb.width / vb.height;
}

function getImageDimensions(url) {
    return new Promise((resolve, reject) => {
        const img = new window.Image();
        img.onload = () => resolve({ width: img.naturalWidth, height: img.naturalHeight });
        img.onerror = reject;
        img.src = url;
    });
}

// Generates a Blob URL for an SVG with optional boldness (stroke thickening)
// and optional explicit pixel dimensions for lossless native-res export.
function buildProcessedSvgUrl(svgText, boldness = 0, targetWidth = null, targetHeight = null) {
    const parser = new DOMParser();
    const doc = parser.parseFromString(svgText, 'image/svg+xml');
    const svgEl = doc.querySelector('svg');
    if (!svgEl) return null;

    const vb = getSvgViewBox(svgEl);
    if (!svgEl.getAttribute('viewBox')) {
        svgEl.setAttribute('viewBox', `${vb.x} ${vb.y} ${vb.width} ${vb.height}`);
    }

    svgEl.setAttribute('overflow', 'visible');

    if (boldness > 0) {
        const strokeWidth = (boldness * Math.max(vb.width, vb.height)) / 300;
        const shapes = svgEl.querySelectorAll('path, text, tspan, rect, circle, ellipse, polygon, polyline');
        shapes.forEach((el) => {
            const fill = el.getAttribute('fill');
            if (fill === 'none') return;
            const strokeColor = el.getAttribute('stroke') || fill || '#000000';
            el.setAttribute('stroke', strokeColor);
            el.setAttribute('stroke-width', `${strokeWidth}`);
            el.setAttribute('stroke-linejoin', 'round');
            el.setAttribute('stroke-linecap', 'round');
            el.setAttribute('paint-order', 'stroke fill');
        });
    }

    if (targetWidth && targetHeight) {
        svgEl.setAttribute('width', `${Math.max(1, Math.round(targetWidth))}`);
        svgEl.setAttribute('height', `${Math.max(1, Math.round(targetHeight))}`);
        svgEl.setAttribute('preserveAspectRatio', 'none');
    }

    const serialized = new XMLSerializer().serializeToString(svgEl);
    const blob = new Blob([serialized], { type: 'image/svg+xml;charset=utf-8' });
    return URL.createObjectURL(blob);
}

export default function AddFontTool() {
    const [baseImage, setBaseImage] = useState(null); // { url, name, naturalWidth, naturalHeight }
    const [fitSize, setFitSize] = useState({ width: 0, height: 0 });
    const [zoom, setZoom] = useState(1);
    const [isDraggingBase, setIsDraggingBase] = useState(false);

    // Uploaded SVG & PNG Library (Sidebar)
    const [assetLibrary, setAssetLibrary] = useState([]); // [{ id, type: 'svg' | 'png', name, url, svgText?, aspectRatio }]
    const [layers, setLayers] = useState([]); // [{ id, type: 'svg' | 'png' | 'box', name, url?, svgText?, color?, x, y, width, height, rotation, opacity, boldness? }]
    const [selectedId, setSelectedId] = useState(null);
    const [isExporting, setIsExporting] = useState(false);

    const viewportRef = useRef(null);
    const stageRef = useRef(null);
    const dragStateRef = useRef(null);

    const selectedLayer = layers.find((l) => l.id === selectedId) || null;

    // Exact rendered dimensions of the stage at current zoom
    const displayWidth = fitSize.width * zoom;
    const displayHeight = fitSize.height * zoom;

    const scaleX = baseImage && displayWidth > 0 ? baseImage.naturalWidth / displayWidth : 1;
    const scaleY = baseImage && displayHeight > 0 ? baseImage.naturalHeight / displayHeight : 1;

    // Compute initial "Fit to Viewport" size when base image loads or window resizes
    const computeFitSize = useCallback(() => {
        if (!baseImage || !viewportRef.current) return;
        const rect = viewportRef.current.getBoundingClientRect();
        const maxW = Math.max(200, rect.width - 48);
        const maxH = Math.max(200, rect.height - 48);
        const ratio = Math.min(maxW / baseImage.naturalWidth, maxH / baseImage.naturalHeight, 1);
        setFitSize({
            width: Math.round(baseImage.naturalWidth * ratio),
            height: Math.round(baseImage.naturalHeight * ratio),
        });
    }, [baseImage]);

    useEffect(() => {
        computeFitSize();
        window.addEventListener('resize', computeFitSize);
        return () => window.removeEventListener('resize', computeFitSize);
    }, [computeFitSize]);

    // Ctrl + Mouse Wheel Zoom inside the canvas viewport
    useEffect(() => {
        const vp = viewportRef.current;
        if (!vp || !baseImage) return;

        const handleWheel = (e) => {
            if (!e.ctrlKey && !e.metaKey) return;
            e.preventDefault();
            const delta = e.deltaY < 0 ? 0.15 : -0.15;
            setZoom((z) => Math.min(4, Math.max(0.25, Number((z + delta).toFixed(2)))));
        };

        vp.addEventListener('wheel', handleWheel, { passive: false });
        return () => vp.removeEventListener('wheel', handleWheel);
    }, [baseImage]);

    // Keyboard shortcuts (Delete + Arrow nudging)
    useEffect(() => {
        const handleKeyDown = (e) => {
            if (!selectedId) return;
            if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') return;

            if (e.key === 'Delete' || e.key === 'Backspace') {
                e.preventDefault();
                setLayers((prev) => prev.filter((l) => l.id !== selectedId));
                setSelectedId(null);
                return;
            }

            const step = e.shiftKey ? 10 : 1;
            const nativeStep = Math.max(1, Math.round(step * scaleX));

            if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.key)) {
                e.preventDefault();
                setLayers((prev) =>
                    prev.map((l) => {
                        if (l.id !== selectedId) return l;
                        if (e.key === 'ArrowUp') return { ...l, y: l.y - nativeStep };
                        if (e.key === 'ArrowDown') return { ...l, y: l.y + nativeStep };
                        if (e.key === 'ArrowLeft') return { ...l, x: l.x - nativeStep };
                        if (e.key === 'ArrowRight') return { ...l, x: l.x + nativeStep };
                        return l;
                    })
                );
            }
        };
        window.addEventListener('keydown', handleKeyDown);
        return () => window.removeEventListener('keydown', handleKeyDown);
    }, [selectedId, scaleX]);

    // --- BASE IMAGE UPLOAD ---
    const handleBaseImageUpload = (file) => {
        if (!file || !file.type.startsWith('image/')) {
            return toast.error('Please upload a valid image file.');
        }

        const url = URL.createObjectURL(file);
        const img = new window.Image();
        img.onload = () => {
            setBaseImage({
                url,
                name: file.name.replace(/\.[^/.]+$/, ''),
                naturalWidth: img.naturalWidth,
                naturalHeight: img.naturalHeight,
            });
            setZoom(1);
            setLayers([]);
            setSelectedId(null);
            toast.success(`Loaded ${img.naturalWidth} × ${img.naturalHeight}px image`);
        };
        img.onerror = () => toast.error('Could not read image file.');
        img.src = url;
    };

    // --- MULTIPLE SVG / PNG UPLOAD ---
    const handleAssetUpload = async (fileList) => {
        const files = Array.from(fileList || []).filter((f) => {
            const lower = f.name.toLowerCase();
            return (
                f.type === 'image/svg+xml' ||
                f.type === 'image/png' ||
                lower.endsWith('.svg') ||
                lower.endsWith('.png')
            );
        });

        if (files.length === 0) {
            return toast.error('Please select one or more .svg or .png files.');
        }

        const newItems = await Promise.all(
            files.map(async (file) => {
                const isSvg = file.type === 'image/svg+xml' || file.name.toLowerCase().endsWith('.svg');

                if (isSvg) {
                    const svgText = await file.text();
                    const aspectRatio = getSvgAspectRatio(svgText);
                    const blob = new Blob([svgText], { type: 'image/svg+xml;charset=utf-8' });
                    const url = URL.createObjectURL(blob);
                    return {
                        id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
                        type: 'svg',
                        name: file.name.replace(/\.svg$/i, ''),
                        url,
                        svgText,
                        aspectRatio,
                    };
                } else {
                    const url = URL.createObjectURL(file);
                    const { width, height } = await getImageDimensions(url);
                    return {
                        id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
                        type: 'png',
                        name: file.name.replace(/\.png$/i, ''),
                        url,
                        aspectRatio: height > 0 ? width / height : 1,
                    };
                }
            })
        );

        setAssetLibrary((prev) => [...prev, ...newItems]);
        toast.success(`Added ${newItems.length} file${newItems.length > 1 ? 's' : ''} to library`);
    };

    // --- PLACE SVG OR PNG ON IMAGE ---
    const addAssetToCanvas = (assetItem, nativeX = null, nativeY = null) => {
        if (!baseImage) {
            return toast.error('Open a base image first.');
        }

        const defaultWidth = Math.round(baseImage.naturalWidth * 0.25);
        const defaultHeight = Math.round(defaultWidth / (assetItem.aspectRatio || 1));

        const x = nativeX !== null ? nativeX - defaultWidth / 2 : (baseImage.naturalWidth - defaultWidth) / 2;
        const y = nativeY !== null ? nativeY - defaultHeight / 2 : (baseImage.naturalHeight - defaultHeight) / 2;

        const newLayer = {
            id: `layer-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
            type: assetItem.type, // 'svg' or 'png'
            assetId: assetItem.id,
            name: assetItem.name,
            url: assetItem.url,
            svgText: assetItem.svgText || null,
            aspectRatio: assetItem.aspectRatio,
            x,
            y,
            width: defaultWidth,
            height: defaultHeight,
            rotation: 0,
            opacity: 1,
            boldness: 0,
        };

        setLayers((prev) => [...prev, newLayer]);
        setSelectedId(newLayer.id);
    };

    // --- PLACE WHITEBOX ON IMAGE ---
    const addWhiteboxToCanvas = (nativeX = null, nativeY = null) => {
        if (!baseImage) {
            return toast.error('Open a base image first.');
        }

        const defaultWidth = Math.round(baseImage.naturalWidth * 0.22);
        const defaultHeight = Math.round(baseImage.naturalHeight * 0.08);

        const x = nativeX !== null ? nativeX - defaultWidth / 2 : (baseImage.naturalWidth - defaultWidth) / 2;
        const y = nativeY !== null ? nativeY - defaultHeight / 2 : (baseImage.naturalHeight - defaultHeight) / 2;

        const newLayer = {
            id: `box-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
            type: 'box',
            name: 'Whitebox',
            color: '#ffffff',
            x,
            y,
            width: defaultWidth,
            height: defaultHeight,
            rotation: 0,
            opacity: 1,
        };

        setLayers((prev) => [...prev, newLayer]);
        setSelectedId(newLayer.id);
    };

    const handleSidebarDragStart = (e, assetItem) => {
        e.dataTransfer.setData('application/x-asset-id', assetItem.id);
        e.dataTransfer.effectAllowed = 'copy';
    };

    const handleWhiteboxDragStart = (e) => {
        e.dataTransfer.setData('application/x-whitebox', 'true');
        e.dataTransfer.effectAllowed = 'copy';
    };

    const handleStageDragOver = (e) => {
        e.preventDefault();
        e.dataTransfer.dropEffect = 'copy';
    };

    const handleStageDrop = (e) => {
        e.preventDefault();
        if (!stageRef.current || !baseImage) return;

        const rect = stageRef.current.getBoundingClientRect();
        const dropDisplayX = e.clientX - rect.left;
        const dropDisplayY = e.clientY - rect.top;

        if (e.dataTransfer.getData('application/x-whitebox') === 'true') {
            addWhiteboxToCanvas(dropDisplayX * scaleX, dropDisplayY * scaleY);
            return;
        }

        const assetId = e.dataTransfer.getData('application/x-asset-id');
        if (!assetId) return;

        const assetItem = assetLibrary.find((a) => a.id === assetId);
        if (!assetItem) return;

        addAssetToCanvas(assetItem, dropDisplayX * scaleX, dropDisplayY * scaleY);
    };

    // --- POINTER INTERACTIONS (MOVE / RESIZE / ROTATE) ---
    const startInteraction = (e, layer, mode, corner = null) => {
        e.stopPropagation();
        e.preventDefault();
        setSelectedId(layer.id);

        const rect = stageRef.current.getBoundingClientRect();
        const centerDisplayX = rect.left + (layer.x + layer.width / 2) / scaleX;
        const centerDisplayY = rect.top + (layer.y + layer.height / 2) / scaleY;

        dragStateRef.current = {
            mode,
            corner,
            layerId: layer.id,
            layerType: layer.type || 'svg',
            startClientX: e.clientX,
            startClientY: e.clientY,
            origX: layer.x,
            origY: layer.y,
            origW: layer.width,
            origH: layer.height,
            origRotation: layer.rotation,
            aspectRatio: layer.width / layer.height,
            centerDisplayX,
            centerDisplayY,
            startAngle: Math.atan2(e.clientY - centerDisplayY, e.clientX - centerDisplayX),
        };

        window.addEventListener('pointermove', onPointerMove);
        window.addEventListener('pointerup', onPointerUp);
    };

    const onPointerMove = useCallback((e) => {
        const state = dragStateRef.current;
        if (!state) return;

        const dxNative = (e.clientX - state.startClientX) * scaleX;
        const dyNative = (e.clientY - state.startClientY) * scaleY;

        if (state.mode === 'move') {
            setLayers((prev) =>
                prev.map((l) =>
                    l.id === state.layerId
                        ? { ...l, x: state.origX + dxNative, y: state.origY + dyNative }
                        : l
                )
            );
        } else if (state.mode === 'resize') {
            const rad = (-state.origRotation * Math.PI) / 180;
            const localDx = dxNative * Math.cos(rad) - dyNative * Math.sin(rad);
            const localDy = dxNative * Math.sin(rad) + dyNative * Math.cos(rad);

            let newW = state.origW;
            let newH = state.origH;
            let newX = state.origX;
            let newY = state.origY;

            const minSize = Math.max(12, 12 * scaleX);

            if (state.corner.includes('e')) newW = Math.max(minSize, state.origW + localDx);
            if (state.corner.includes('w')) newW = Math.max(minSize, state.origW - localDx);
            if (state.corner.includes('s')) newH = Math.max(minSize, state.origH + localDy);
            if (state.corner.includes('n')) newH = Math.max(minSize, state.origH - localDy);

            // SVGs & PNGs: aspect-locked by default (Shift to stretch)
            // Whiteboxes: free-resize by default (Shift to lock aspect)
            const lockAspect = state.layerType === 'box' ? e.shiftKey : !e.shiftKey;

            if (lockAspect) {
                if (Math.abs(localDx) >= Math.abs(localDy)) {
                    newH = newW / state.aspectRatio;
                } else {
                    newW = newH * state.aspectRatio;
                }
            }

            if (state.corner.includes('w')) newX = state.origX + (state.origW - newW);
            if (state.corner.includes('n')) newY = state.origY + (state.origH - newH);

            setLayers((prev) =>
                prev.map((l) =>
                    l.id === state.layerId
                        ? { ...l, x: newX, y: newY, width: newW, height: newH }
                        : l
                )
            );
        } else if (state.mode === 'rotate') {
            const currentAngle = Math.atan2(
                e.clientY - state.centerDisplayY,
                e.clientX - state.centerDisplayX
            );
            let deg = state.origRotation + ((currentAngle - state.startAngle) * 180) / Math.PI;
            if (e.shiftKey) deg = Math.round(deg / 15) * 15;

            setLayers((prev) =>
                prev.map((l) => (l.id === state.layerId ? { ...l, rotation: deg } : l))
            );
        }
    }, [scaleX, scaleY]);

    const onPointerUp = useCallback(() => {
        dragStateRef.current = null;
        window.removeEventListener('pointermove', onPointerMove);
        window.removeEventListener('pointerup', onPointerUp);
    }, [onPointerMove]);

    // --- LAYER ACTIONS ---
    const updateSelectedLayer = (patch) => {
        if (!selectedId) return;
        setLayers((prev) =>
            prev.map((l) => {
                if (l.id !== selectedId) return l;
                const updated = { ...l, ...patch };
                if (patch.boldness !== undefined && l.type === 'svg' && l.svgText) {
                    const newUrl = buildProcessedSvgUrl(l.svgText, patch.boldness);
                    if (newUrl) updated.url = newUrl;
                }
                return updated;
            })
        );
    };

    const duplicateSelected = () => {
        if (!selectedLayer) return;
        const offset = Math.round(24 * scaleX);
        const copy = {
            ...selectedLayer,
            id: `${selectedLayer.type || 'layer'}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
            x: selectedLayer.x + offset,
            y: selectedLayer.y + offset,
        };
        setLayers((prev) => [...prev, copy]);
        setSelectedId(copy.id);
    };

    const deleteSelected = () => {
        if (!selectedId) return;
        setLayers((prev) => prev.filter((l) => l.id !== selectedId));
        setSelectedId(null);
    };

    const moveLayerOrder = (direction) => {
        if (!selectedId) return;
        setLayers((prev) => {
            const idx = prev.findIndex((l) => l.id === selectedId);
            if (idx === -1) return prev;
            const targetIdx = direction === 'up' ? idx + 1 : idx - 1;
            if (targetIdx < 0 || targetIdx >= prev.length) return prev;
            const copy = [...prev];
            const [item] = copy.splice(idx, 1);
            copy.splice(targetIdx, 0, item);
            return copy;
        });
    };

    // --- LOSSLESS NATIVE-RESOLUTION EXPORT ---
    const handleExport = async () => {
        if (!baseImage) return;
        setIsExporting(true);

        try {
            const canvas = document.createElement('canvas');
            canvas.width = baseImage.naturalWidth;
            canvas.height = baseImage.naturalHeight;
            const ctx = canvas.getContext('2d');
            ctx.imageSmoothingEnabled = true;
            ctx.imageSmoothingQuality = 'high';

            const baseImgEl = await new Promise((resolve, reject) => {
                const img = new window.Image();
                img.onload = () => resolve(img);
                img.onerror = reject;
                img.src = baseImage.url;
            });
            ctx.drawImage(baseImgEl, 0, 0, baseImage.naturalWidth, baseImage.naturalHeight);

            for (const layer of layers) {
                ctx.save();
                ctx.globalAlpha = layer.opacity;
                ctx.translate(layer.x + layer.width / 2, layer.y + layer.height / 2);
                ctx.rotate((layer.rotation * Math.PI) / 180);

                if (layer.type === 'box') {
                    ctx.fillStyle = layer.color || '#ffffff';
                    ctx.fillRect(-layer.width / 2, -layer.height / 2, layer.width, layer.height);
                } else if (layer.type === 'png') {
                    const pngImg = await new Promise((resolve, reject) => {
                        const img = new window.Image();
                        img.onload = () => resolve(img);
                        img.onerror = reject;
                        img.src = layer.url;
                    });
                    ctx.drawImage(pngImg, -layer.width / 2, -layer.height / 2, layer.width, layer.height);
                } else {
                    const sizedUrl = buildProcessedSvgUrl(
                        layer.svgText,
                        layer.boldness || 0,
                        layer.width,
                        layer.height
                    );
                    const svgImg = await new Promise((resolve, reject) => {
                        const img = new window.Image();
                        img.onload = () => resolve(img);
                        img.onerror = reject;
                        img.src = sizedUrl || layer.url;
                    });
                    ctx.drawImage(svgImg, -layer.width / 2, -layer.height / 2, layer.width, layer.height);
                    if (sizedUrl) URL.revokeObjectURL(sizedUrl);
                }

                ctx.restore();
            }

            const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/png'));
            const downloadUrl = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = downloadUrl;
            a.download = `${baseImage.name}-edited.png`;
            document.body.appendChild(a);
            a.click();
            document.body.removeChild(a);
            URL.revokeObjectURL(downloadUrl);

            toast.success(`Saved lossless PNG (${baseImage.naturalWidth} × ${baseImage.naturalHeight}px)`);
        } catch (err) {
            console.error('Export failed:', err);
            toast.error('Failed to export image.');
        } finally {
            setIsExporting(false);
        }
    };

    const resetAll = () => {
        setBaseImage(null);
        setLayers([]);
        setSelectedId(null);
        setZoom(1);
    };

    return (
        <>
            <Head>
                <title>Add Font | Dispatch Pro</title>
                <link
                    rel="icon"
                    type="image/svg+xml"
                    href="https://api.iconify.design/material-symbols/font-download.svg?color=%23f59e0b"
                />
            </Head>

            <div className={styles.pageWrapper}>
                <div className={styles.container}>
                    <header className={styles.header}>
                        <div className={styles.headerTitles}>
                            <div className={styles.iconBox}>
                                <span className="material-icons-round">font_download</span>
                            </div>
                            <div>
                                <h1 className={styles.pageTitle}>Add Font</h1>
                                <p className={styles.pageSubtitle}>
                                    {baseImage
                                        ? `Native Resolution: ${baseImage.naturalWidth} × ${baseImage.naturalHeight}px (Lossless)`
                                        : 'Place, resize, and rotate SVGs, PNGs & whiteboxes on any image with zero quality loss.'}
                                </p>
                            </div>
                        </div>

                        <div className={styles.headerActions}>
                            <input
                                id="asset-multi-upload"
                                type="file"
                                accept=".svg,.png,image/svg+xml,image/png"
                                multiple
                                style={{ display: 'none' }}
                                onChange={(e) => {
                                    if (e.target.files?.length) {
                                        handleAssetUpload(e.target.files);
                                        e.target.value = null;
                                    }
                                }}
                            />
                            <button
                                className={styles.btnSecondary}
                                onClick={() => document.getElementById('asset-multi-upload').click()}
                            >
                                <span className="material-icons-round">add_photo_alternate</span> Add SVGs / PNGs
                            </button>

                            {baseImage && (
                                <>
                                    <button className={styles.btnSecondary} onClick={resetAll} disabled={isExporting}>
                                        Change Image
                                    </button>
                                    <button
                                        className={styles.btnPrimary}
                                        onClick={handleExport}
                                        disabled={isExporting}
                                    >
                                        <span className="material-icons-round">download</span>
                                        {isExporting ? 'Saving...' : 'Save Image'}
                                    </button>
                                </>
                            )}
                        </div>
                    </header>

                    {/* FIXED-HEIGHT TOOLBAR */}
                    <div className={styles.layerToolbar}>
                        {/* ZOOM CONTROLS */}
                        <div className={styles.zoomControls}>
                            <button
                                title="Zoom Out"
                                disabled={!baseImage}
                                onClick={() => setZoom((z) => Math.max(0.25, Number((z - 0.25).toFixed(2))))}
                            >
                                <span className="material-icons-round">zoom_out</span>
                            </button>
                            <span className={styles.zoomReadout}>{Math.round(zoom * 100)}%</span>
                            <button
                                title="Zoom In"
                                disabled={!baseImage}
                                onClick={() => setZoom((z) => Math.min(4, Number((z + 0.25).toFixed(2))))}
                            >
                                <span className="material-icons-round">zoom_in</span>
                            </button>
                            <button
                                className={styles.fitBtn}
                                title="Fit to Screen"
                                disabled={!baseImage}
                                onClick={() => setZoom(1)}
                            >
                                Fit
                            </button>
                        </div>

                        <div className={styles.toolbarDivider} />

                        {selectedLayer ? (
                            <div className={styles.selectedControls}>
                                <span className={styles.toolbarLabel}>{selectedLayer.name}</span>

                                {selectedLayer.type === 'box' && (
                                    <div className={styles.toolbarGroup}>
                                        <label>Color</label>
                                        <input
                                            type="color"
                                            className={styles.colorInput}
                                            value={selectedLayer.color || '#ffffff'}
                                            onChange={(e) => updateSelectedLayer({ color: e.target.value })}
                                        />
                                    </div>
                                )}

                                {selectedLayer.type === 'svg' && (
                                    <div className={styles.toolbarGroup}>
                                        <label>Bold</label>
                                        <input
                                            type="range"
                                            min="0"
                                            max="10"
                                            step="0.5"
                                            value={selectedLayer.boldness || 0}
                                            onChange={(e) =>
                                                updateSelectedLayer({ boldness: parseFloat(e.target.value) })
                                            }
                                        />
                                        <span className={styles.rangeVal}>{selectedLayer.boldness || 0}</span>
                                    </div>
                                )}

                                <div className={styles.toolbarGroup}>
                                    <label>Opacity</label>
                                    <input
                                        type="range"
                                        min="0.1"
                                        max="1"
                                        step="0.05"
                                        value={selectedLayer.opacity}
                                        onChange={(e) =>
                                            updateSelectedLayer({ opacity: parseFloat(e.target.value) })
                                        }
                                    />
                                    <span className={styles.rangeVal}>
                                        {Math.round(selectedLayer.opacity * 100)}%
                                    </span>
                                </div>

                                <div className={styles.toolbarGroup}>
                                    <label>Rotate</label>
                                    <input
                                        type="number"
                                        className={styles.numberInput}
                                        value={Math.round(selectedLayer.rotation)}
                                        onChange={(e) =>
                                            updateSelectedLayer({ rotation: Number(e.target.value) || 0 })
                                        }
                                    />
                                    <span>°</span>
                                </div>

                                <div className={styles.toolbarActions}>
                                    <button title="Bring Forward" onClick={() => moveLayerOrder('up')}>
                                        <span className="material-icons-round">flip_to_front</span>
                                    </button>
                                    <button title="Send Backward" onClick={() => moveLayerOrder('down')}>
                                        <span className="material-icons-round">flip_to_back</span>
                                    </button>
                                    <button title="Duplicate" onClick={duplicateSelected}>
                                        <span className="material-icons-round">content_copy</span>
                                    </button>
                                    <button title="Delete" className={styles.btnDangerIcon} onClick={deleteSelected}>
                                        <span className="material-icons-round">delete</span>
                                    </button>
                                </div>
                            </div>
                        ) : (
                            <span className={styles.toolbarPlaceholder}>
                                Select an SVG, PNG, or Whitebox to adjust properties • Hold Ctrl + Scroll to zoom
                            </span>
                        )}
                    </div>

                    <div className={styles.workspaceGrid}>
                        {/* LEFT SIDEBAR: SVG/PNG LIBRARY + WHITEBOXES */}
                        <aside className={styles.sidebar}>
                            <div className={styles.sidebarHeader}>
                                <h3>SVG / PNG Library ({assetLibrary.length})</h3>
                                <button
                                    className={styles.addSmallBtn}
                                    onClick={() => document.getElementById('asset-multi-upload').click()}
                                >
                                    <span className="material-icons-round">add</span> Add
                                </button>
                            </div>

                            {assetLibrary.length === 0 ? (
                                <div
                                    className={styles.sidebarEmpty}
                                    onClick={() => document.getElementById('asset-multi-upload').click()}
                                >
                                    <span className="material-icons-round">upload_file</span>
                                    <p>Click &quot;Add&quot; to load multiple SVG or PNG files here.</p>
                                </div>
                            ) : (
                                <div className={styles.svgList}>
                                    {assetLibrary.map((asset) => (
                                        <div
                                            key={asset.id}
                                            className={styles.svgCard}
                                            draggable
                                            onDragStart={(e) => handleSidebarDragStart(e, asset)}
                                            onClick={() => addAssetToCanvas(asset)}
                                            title="Drag onto image or click to place"
                                        >
                                            <div className={styles.svgThumb}>
                                                <span
                                                    className={`${styles.assetBadge} ${
                                                        asset.type === 'png' ? styles.badgePng : styles.badgeSvg
                                                    }`}
                                                >
                                                    {asset.type.toUpperCase()}
                                                </span>
                                                <img src={asset.url} alt={asset.name} draggable={false} />
                                            </div>
                                            <span className={styles.svgName}>{asset.name}</span>
                                        </div>
                                    ))}
                                </div>
                            )}

                            {/* WHITEBOX SECTION BELOW LIBRARY */}
                            <div className={styles.whiteboxSection}>
                                <div className={styles.sidebarHeader}>
                                    <h3>Cover / Whitebox</h3>
                                </div>
                                <div
                                    className={styles.whiteboxBtn}
                                    draggable
                                    onDragStart={handleWhiteboxDragStart}
                                    onClick={() => addWhiteboxToCanvas()}
                                    title="Drag onto image or click to add a whitebox"
                                >
                                    <div className={styles.whiteboxPreview} />
                                    <div>
                                        <strong>Add Whitebox</strong>
                                        <span>Drag or click to cover text</span>
                                    </div>
                                </div>
                            </div>

                            <p className={styles.sidebarHint}>
                                Drag any item onto the image or click to place. Use Forward/Backward to layer SVGs or PNGs over whiteboxes.
                            </p>
                        </aside>

                        {/* MAIN CANVAS AREA */}
                        <main className={styles.canvasArea}>
                            {!baseImage ? (
                                <div
                                    className={`${styles.dropzone} ${isDraggingBase ? styles.dropzoneActive : ''}`}
                                    onDragOver={(e) => {
                                        e.preventDefault();
                                        setIsDraggingBase(true);
                                    }}
                                    onDragLeave={() => setIsDraggingBase(false)}
                                    onDrop={(e) => {
                                        e.preventDefault();
                                        setIsDraggingBase(false);
                                        if (e.dataTransfer.files?.length) {
                                            handleBaseImageUpload(e.dataTransfer.files[0]);
                                        }
                                    }}
                                    onClick={() => document.getElementById('base-image-upload').click()}
                                >
                                    <div className={styles.dropzoneInner}>
                                        <div className={styles.dropIconWrapper}>
                                            <span className="material-icons-round">add_photo_alternate</span>
                                        </div>
                                        <h2>Open Base Image</h2>
                                        <p>Drop an image here or click to browse. Original resolution is preserved.</p>
                                        <input
                                            id="base-image-upload"
                                            type="file"
                                            accept="image/*"
                                            style={{ display: 'none' }}
                                            onChange={(e) => {
                                                if (e.target.files?.length) {
                                                    handleBaseImageUpload(e.target.files[0]);
                                                    e.target.value = null;
                                                }
                                            }}
                                        />
                                    </div>
                                </div>
                            ) : (
                                <div
                                    ref={viewportRef}
                                    className={styles.stageViewport}
                                    onPointerDown={() => setSelectedId(null)}
                                >
                                    <div className={styles.stageCenter}>
                                        <div
                                            ref={stageRef}
                                            className={styles.stage}
                                            style={{
                                                width: displayWidth > 0 ? `${displayWidth}px` : 'auto',
                                                height: displayHeight > 0 ? `${displayHeight}px` : 'auto',
                                            }}
                                            onDragOver={handleStageDragOver}
                                            onDrop={handleStageDrop}
                                        >
                                            <img
                                                src={baseImage.url}
                                                alt="Base"
                                                className={styles.baseImage}
                                                draggable={false}
                                            />

                                            {displayWidth > 0 &&
                                                layers.map((layer) => {
                                                    const isSelected = layer.id === selectedId;
                                                    const dispX = layer.x / scaleX;
                                                    const dispY = layer.y / scaleY;
                                                    const dispW = layer.width / scaleX;
                                                    const dispH = layer.height / scaleY;

                                                    return (
                                                        <div
                                                            key={layer.id}
                                                            className={`${styles.svgLayer} ${isSelected ? styles.svgLayerSelected : ''}`}
                                                            style={{
                                                                left: `${dispX}px`,
                                                                top: `${dispY}px`,
                                                                width: `${dispW}px`,
                                                                height: `${dispH}px`,
                                                                transform: `rotate(${layer.rotation}deg)`,
                                                                opacity: layer.opacity,
                                                            }}
                                                            onPointerDown={(e) => startInteraction(e, layer, 'move')}
                                                        >
                                                            {layer.type === 'box' ? (
                                                                <div
                                                                    className={styles.boxLayerFill}
                                                                    style={{ backgroundColor: layer.color || '#ffffff' }}
                                                                />
                                                            ) : (
                                                                <img
                                                                    src={layer.url}
                                                                    alt={layer.name}
                                                                    className={styles.svgLayerImg}
                                                                    draggable={false}
                                                                />
                                                            )}

                                                            {isSelected && (
                                                                <>
                                                                    <div
                                                                        className={styles.rotateHandle}
                                                                        title="Drag to rotate (Shift snaps 15°)"
                                                                        onPointerDown={(e) => startInteraction(e, layer, 'rotate')}
                                                                    >
                                                                        <span className="material-icons-round">refresh</span>
                                                                    </div>

                                                                    {['nw', 'ne', 'sw', 'se'].map((corner) => (
                                                                        <div
                                                                            key={corner}
                                                                            className={`${styles.resizeHandle} ${styles[`handle_${corner}`]}`}
                                                                            onPointerDown={(e) =>
                                                                                startInteraction(e, layer, 'resize', corner)
                                                                            }
                                                                        />
                                                                    ))}
                                                                </>
                                                            )}
                                                        </div>
                                                    );
                                                })}
                                        </div>
                                    </div>
                                </div>
                            )}
                        </main>
                    </div>
                </div>
            </div>
        </>
    );
}
