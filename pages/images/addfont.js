import React, { useState, useRef, useEffect, useCallback } from 'react';
import Head from 'next/head';
import { toast } from 'sonner';
import styles from '../../styles/images/AddFont.module.css';

// Injects explicit pixel width/height into an SVG string so the browser
// rasterizes the vector at full native resolution on export (zero blur).
function buildSizedSvgUrl(svgText, targetWidth, targetHeight) {
    const parser = new DOMParser();
    const doc = parser.parseFromString(svgText, 'image/svg+xml');
    const svgEl = doc.querySelector('svg');
    if (!svgEl) return null;

    if (!svgEl.getAttribute('viewBox')) {
        const w = parseFloat(svgEl.getAttribute('width')) || targetWidth;
        const h = parseFloat(svgEl.getAttribute('height')) || targetHeight;
        svgEl.setAttribute('viewBox', `0 0 ${w} ${h}`);
    }

    svgEl.setAttribute('width', `${Math.max(1, Math.round(targetWidth))}`);
    svgEl.setAttribute('height', `${Math.max(1, Math.round(targetHeight))}`);
    svgEl.setAttribute('preserveAspectRatio', 'none');

    const serialized = new XMLSerializer().serializeToString(svgEl);
    const blob = new Blob([serialized], { type: 'image/svg+xml;charset=utf-8' });
    return URL.createObjectURL(blob);
}

function getSvgAspectRatio(svgText) {
    const parser = new DOMParser();
    const doc = parser.parseFromString(svgText, 'image/svg+xml');
    const svgEl = doc.querySelector('svg');
    if (!svgEl) return 1;

    const viewBox = svgEl.getAttribute('viewBox');
    if (viewBox) {
        const parts = viewBox.trim().split(/[\s,]+/).map(Number);
        if (parts.length === 4 && parts[2] > 0 && parts[3] > 0) {
            return parts[2] / parts[3];
        }
    }
    const w = parseFloat(svgEl.getAttribute('width'));
    const h = parseFloat(svgEl.getAttribute('height'));
    if (w > 0 && h > 0) return w / h;
    return 1;
}

export default function AddFontTool() {
    // Base Image State (stored at full native resolution)
    const [baseImage, setBaseImage] = useState(null); // { url, name, naturalWidth, naturalHeight }
    const [displaySize, setDisplaySize] = useState({ width: 0, height: 0 });
    const [isDraggingBase, setIsDraggingBase] = useState(false);

    // Uploaded SVG Library (Sidebar)
    const [svgLibrary, setSvgLibrary] = useState([]); // [{ id, name, url, svgText, aspectRatio }]

    // Placed SVG Layers on the Image (all coordinates in NATIVE image pixels)
    const [layers, setLayers] = useState([]); // [{ id, svgId, name, url, svgText, x, y, width, height, rotation, opacity }]
    const [selectedId, setSelectedId] = useState(null);
    const [isExporting, setIsExporting] = useState(false);

    const stageRef = useRef(null);
    const baseImgRef = useRef(null);
    const dragStateRef = useRef(null);

    const selectedLayer = layers.find((l) => l.id === selectedId) || null;

    // Scale factor between displayed image and native image pixels
    const scaleX = baseImage && displaySize.width > 0 ? baseImage.naturalWidth / displaySize.width : 1;
    const scaleY = baseImage && displaySize.height > 0 ? baseImage.naturalHeight / displaySize.height : 1;

    // Keep displaySize synced with responsive layout / window resize
    const updateDisplaySize = useCallback(() => {
        if (baseImgRef.current) {
            const rect = baseImgRef.current.getBoundingClientRect();
            if (rect.width > 0 && rect.height > 0) {
                setDisplaySize({ width: rect.width, height: rect.height });
            }
        }
    }, []);

    useEffect(() => {
        window.addEventListener('resize', updateDisplaySize);
        return () => window.removeEventListener('resize', updateDisplaySize);
    }, [updateDisplaySize]);

    // Keyboard shortcuts for selected layer (Delete + Arrow nudging)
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
            setLayers([]);
            setSelectedId(null);
            toast.success(`Loaded ${img.naturalWidth} × ${img.naturalHeight}px image`);
        };
        img.onerror = () => toast.error('Could not read image file.');
        img.src = url;
    };

    // --- MULTIPLE SVG UPLOAD ---
    const handleSvgUpload = async (fileList) => {
        const files = Array.from(fileList || []).filter(
            (f) => f.type === 'image/svg+xml' || f.name.toLowerCase().endsWith('.svg')
        );

        if (files.length === 0) {
            return toast.error('Please select one or more .svg files.');
        }

        const newItems = await Promise.all(
            files.map(async (file) => {
                const svgText = await file.text();
                const aspectRatio = getSvgAspectRatio(svgText);
                const blob = new Blob([svgText], { type: 'image/svg+xml;charset=utf-8' });
                const url = URL.createObjectURL(blob);
                return {
                    id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
                    name: file.name.replace(/\.svg$/i, ''),
                    url,
                    svgText,
                    aspectRatio,
                };
            })
        );

        setSvgLibrary((prev) => [...prev, ...newItems]);
        toast.success(`Added ${newItems.length} SVG${newItems.length > 1 ? 's' : ''} to library`);
    };

    // --- PLACE SVG ON IMAGE ---
    const addSvgToCanvas = (svgItem, nativeX = null, nativeY = null) => {
        if (!baseImage) {
            return toast.error('Open a base image first.');
        }

        // Default width = 25% of base image width, preserving SVG aspect ratio
        const defaultWidth = Math.round(baseImage.naturalWidth * 0.25);
        const defaultHeight = Math.round(defaultWidth / (svgItem.aspectRatio || 1));

        const x = nativeX !== null ? nativeX - defaultWidth / 2 : (baseImage.naturalWidth - defaultWidth) / 2;
        const y = nativeY !== null ? nativeY - defaultHeight / 2 : (baseImage.naturalHeight - defaultHeight) / 2;

        const newLayer = {
            id: `layer-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
            svgId: svgItem.id,
            name: svgItem.name,
            url: svgItem.url,
            svgText: svgItem.svgText,
            aspectRatio: svgItem.aspectRatio,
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

    // Drag from Sidebar -> Drop on Image Stage
    const handleSidebarDragStart = (e, svgItem) => {
        e.dataTransfer.setData('application/x-svg-id', svgItem.id);
        e.dataTransfer.effectAllowed = 'copy';
    };

    const handleStageDragOver = (e) => {
        e.preventDefault();
        e.dataTransfer.dropEffect = 'copy';
    };

    const handleStageDrop = (e) => {
        e.preventDefault();
        const svgId = e.dataTransfer.getData('application/x-svg-id');
        if (!svgId || !stageRef.current || !baseImage) return;

        const svgItem = svgLibrary.find((s) => s.id === svgId);
        if (!svgItem) return;

        const rect = stageRef.current.getBoundingClientRect();
        const dropDisplayX = e.clientX - rect.left;
        const dropDisplayY = e.clientY - rect.top;

        addSvgToCanvas(svgItem, dropDisplayX * scaleX, dropDisplayY * scaleY);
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
            // Project delta onto the layer's local rotated axes
            const rad = (-state.origRotation * Math.PI) / 180;
            const localDx = dxNative * Math.cos(rad) - dyNative * Math.sin(rad);
            const localDy = dxNative * Math.sin(rad) + dyNative * Math.cos(rad);

            let newW = state.origW;
            let newH = state.origH;
            let newX = state.origX;
            let newY = state.origY;

            const minSize = Math.max(20, 20 * scaleX);

            if (state.corner.includes('e')) newW = Math.max(minSize, state.origW + localDx);
            if (state.corner.includes('w')) newW = Math.max(minSize, state.origW - localDx);
            if (state.corner.includes('s')) newH = Math.max(minSize, state.origH + localDy);
            if (state.corner.includes('n')) newH = Math.max(minSize, state.origH - localDy);

            // Keep aspect ratio locked unless Shift is held
            if (!e.shiftKey) {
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
            // Snap to 15-degree increments when holding Shift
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
        setLayers((prev) => prev.map((l) => (l.id === selectedId ? { ...l, ...patch } : l)));
    };

    const duplicateSelected = () => {
        if (!selectedLayer) return;
        const offset = Math.round(24 * scaleX);
        const copy = {
            ...selectedLayer,
            id: `layer-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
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

            // 1. Draw base image at 1:1 original resolution
            const baseImgEl = await new Promise((resolve, reject) => {
                const img = new window.Image();
                img.onload = () => resolve(img);
                img.onerror = reject;
                img.src = baseImage.url;
            });
            ctx.drawImage(baseImgEl, 0, 0, baseImage.naturalWidth, baseImage.naturalHeight);

            // 2. Draw each SVG re-rasterized at its exact native pixel dimensions
            for (const layer of layers) {
                const sizedUrl = buildSizedSvgUrl(layer.svgText, layer.width, layer.height);
                const svgImg = await new Promise((resolve, reject) => {
                    const img = new window.Image();
                    img.onload = () => resolve(img);
                    img.onerror = reject;
                    img.src = sizedUrl || layer.url;
                });

                ctx.save();
                ctx.globalAlpha = layer.opacity;
                ctx.translate(layer.x + layer.width / 2, layer.y + layer.height / 2);
                ctx.rotate((layer.rotation * Math.PI) / 180);
                ctx.drawImage(svgImg, -layer.width / 2, -layer.height / 2, layer.width, layer.height);
                ctx.restore();

                if (sizedUrl) URL.revokeObjectURL(sizedUrl);
            }

            // 3. Export as lossless PNG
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
                                        : 'Place, resize, and rotate SVGs on any image with zero quality loss.'}
                                </p>
                            </div>
                        </div>

                        <div className={styles.headerActions}>
                            <input
                                id="svg-multi-upload"
                                type="file"
                                accept=".svg,image/svg+xml"
                                multiple
                                style={{ display: 'none' }}
                                onChange={(e) => {
                                    if (e.target.files?.length) {
                                        handleSvgUpload(e.target.files);
                                        e.target.value = null;
                                    }
                                }}
                            />
                            <button
                                className={styles.btnSecondary}
                                onClick={() => document.getElementById('svg-multi-upload').click()}
                            >
                                <span className="material-icons-round">add_photo_alternate</span> Add SVGs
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

                    {/* SELECTED LAYER TOOLBAR */}
                    {selectedLayer && (
                        <div className={styles.layerToolbar}>
                            <span className={styles.toolbarLabel}>{selectedLayer.name}</span>

                            <div className={styles.toolbarGroup}>
                                <label>Opacity</label>
                                <input
                                    type="range"
                                    min="0.1"
                                    max="1"
                                    step="0.05"
                                    value={selectedLayer.opacity}
                                    onChange={(e) => updateSelectedLayer({ opacity: parseFloat(e.target.value) })}
                                />
                                <span>{Math.round(selectedLayer.opacity * 100)}%</span>
                            </div>

                            <div className={styles.toolbarGroup}>
                                <label>Rotate</label>
                                <input
                                    type="number"
                                    className={styles.numberInput}
                                    value={Math.round(selectedLayer.rotation)}
                                    onChange={(e) => updateSelectedLayer({ rotation: Number(e.target.value) || 0 })}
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
                    )}

                    <div className={styles.workspaceGrid}>
                        {/* LEFT SIDEBAR: SVG LIBRARY */}
                        <aside className={styles.sidebar}>
                            <div className={styles.sidebarHeader}>
                                <h3>SVG Library ({svgLibrary.length})</h3>
                                <button
                                    className={styles.addSmallBtn}
                                    onClick={() => document.getElementById('svg-multi-upload').click()}
                                >
                                    <span className="material-icons-round">add</span> Add
                                </button>
                            </div>

                            {svgLibrary.length === 0 ? (
                                <div
                                    className={styles.sidebarEmpty}
                                    onClick={() => document.getElementById('svg-multi-upload').click()}
                                >
                                    <span className="material-icons-round">upload_file</span>
                                    <p>Click &quot;Add SVGs&quot; to load multiple SVG files here.</p>
                                </div>
                            ) : (
                                <div className={styles.svgList}>
                                    {svgLibrary.map((svg) => (
                                        <div
                                            key={svg.id}
                                            className={styles.svgCard}
                                            draggable
                                            onDragStart={(e) => handleSidebarDragStart(e, svg)}
                                            onClick={() => addSvgToCanvas(svg)}
                                            title="Drag onto image or click to place"
                                        >
                                            <div className={styles.svgThumb}>
                                                <img src={svg.url} alt={svg.name} draggable={false} />
                                            </div>
                                            <span className={styles.svgName}>{svg.name}</span>
                                        </div>
                                    ))}
                                </div>
                            )}
                            <p className={styles.sidebarHint}>
                                Drag any SVG onto the image or click it to place. Hold <strong>Shift</strong> while resizing to stretch freely.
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
                                    className={styles.stageWrapper}
                                    onPointerDown={() => setSelectedId(null)}
                                >
                                    <div
                                        ref={stageRef}
                                        className={styles.stage}
                                        onDragOver={handleStageDragOver}
                                        onDrop={handleStageDrop}
                                    >
                                        <img
                                            ref={baseImgRef}
                                            src={baseImage.url}
                                            alt="Base"
                                            className={styles.baseImage}
                                            onLoad={updateDisplaySize}
                                            draggable={false}
                                        />

                                        {displaySize.width > 0 &&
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
                                                        <img
                                                            src={layer.url}
                                                            alt={layer.name}
                                                            className={styles.svgLayerImg}
                                                            draggable={false}
                                                        />

                                                        {isSelected && (
                                                            <>
                                                                {/* Rotation Handle */}
                                                                <div
                                                                    className={styles.rotateHandle}
                                                                    title="Drag to rotate (Shift snaps 15°)"
                                                                    onPointerDown={(e) => startInteraction(e, layer, 'rotate')}
                                                                >
                                                                    <span className="material-icons-round">refresh</span>
                                                                </div>

                                                                {/* 4 Corner Resize Handles */}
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
                            )}
                        </main>
                    </div>
                </div>
            </div>
        </>
    );
}
