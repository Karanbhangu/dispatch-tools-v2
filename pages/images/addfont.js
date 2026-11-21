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

const SNAP_PX = 6;

export default function AddFontTool() {
    const [baseImage, setBaseImage] = useState(null);
    const [baseRotation, setBaseRotation] = useState(0);
    const [isRotatingBase, setIsRotatingBase] = useState(false);

    const [fitSize, setFitSize] = useState({ width: 0, height: 0 });
    const [zoom, setZoom] = useState(1);
    const [isDraggingBase, setIsDraggingBase] = useState(false);

    const [assetLibrary, setAssetLibrary] = useState([]);
    const [layers, setLayers] = useState([]);
    const [selectedIds, setSelectedIds] = useState([]);
    const [snapEnabled, setSnapEnabled] = useState(true);
    const [isExporting, setIsExporting] = useState(false);

    const [guides, setGuides] = useState({
        vertical: [],
        horizontal: [],
        sizeMatch: null,
        resizeReadout: null,
    });

    const [history, setHistory] = useState([[]]);
    const [historyIdx, setHistoryIdx] = useState(0);

    const [isSpaceDown, setIsSpaceDown] = useState(false);
    const panStateRef = useRef(null);

    const viewportRef = useRef(null);
    const stageRef = useRef(null);
    const dragStateRef = useRef(null);
    const layersRef = useRef(layers);
    layersRef.current = layers;

    const primarySelectedId = selectedIds.length === 1 ? selectedIds[0] : null;
    const selectedLayer = primarySelectedId ? layers.find((l) => l.id === primarySelectedId) || null : null;

    const displayWidth = fitSize.width * zoom;
    const displayHeight = fitSize.height * zoom;

    const scaleX = baseImage && displayWidth > 0 ? baseImage.naturalWidth / displayWidth : 1;
    const scaleY = baseImage && displayHeight > 0 ? baseImage.naturalHeight / displayHeight : 1;

    const commitHistory = useCallback((nextLayers) => {
        setHistory((prev) => {
            const sliced = prev.slice(0, historyIdx + 1);
            const updated = [...sliced, nextLayers].slice(-40);
            setHistoryIdx(updated.length - 1);
            return updated;
        });
    }, [historyIdx]);

    const applyLayers = useCallback((updater, recordHistory = true) => {
        setLayers((prev) => {
            const next = typeof updater === 'function' ? updater(prev) : updater;
            if (recordHistory) {
                setHistory((h) => {
                    const sliced = h.slice(0, historyIdx + 1);
                    const updated = [...sliced, next].slice(-40);
                    setHistoryIdx(updated.length - 1);
                    return updated;
                });
            }
            return next;
        });
    }, [historyIdx]);

    const handleUndo = useCallback(() => {
        if (historyIdx <= 0) return;
        const nextIdx = historyIdx - 1;
        setHistoryIdx(nextIdx);
        setLayers(history[nextIdx]);
        setSelectedIds([]);
    }, [history, historyIdx]);

    const handleRedo = useCallback(() => {
        if (historyIdx >= history.length - 1) return;
        const nextIdx = historyIdx + 1;
        setHistoryIdx(nextIdx);
        setLayers(history[nextIdx]);
        setSelectedIds([]);
    }, [history, historyIdx]);

    const computeFitSize = useCallback(() => {
        if (!baseImage || !viewportRef.current) return;
        const rect = viewportRef.current.getBoundingClientRect();
        const maxW = Math.max(200, rect.width - 80);
        const maxH = Math.max(200, rect.height - 80);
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

    useEffect(() => {
        const vp = viewportRef.current;
        if (!vp || !baseImage) return;

        const handleWheel = (e) => {
            if (!e.ctrlKey && !e.metaKey) return;
            e.preventDefault();
            const delta = e.deltaY < 0 ? 0.2 : -0.2;
            setZoom((z) => Math.min(5, Math.max(0.25, Number((z + delta).toFixed(2)))));
        };

        vp.addEventListener('wheel', handleWheel, { passive: false });
        return () => vp.removeEventListener('wheel', handleWheel);
    }, [baseImage]);

    useEffect(() => {
        const handleKeyDown = (e) => {
            if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') return;

            if (e.code === 'Space' && !e.repeat) {
                e.preventDefault();
                setIsSpaceDown(true);
                return;
            }

            if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
                e.preventDefault();
                if (e.shiftKey) handleRedo();
                else handleUndo();
                return;
            }

            if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'y') {
                e.preventDefault();
                handleRedo();
                return;
            }

            if (selectedIds.length === 0) return;

            if (e.key === 'Delete' || e.key === 'Backspace') {
                e.preventDefault();
                applyLayers((prev) => prev.filter((l) => !selectedIds.includes(l.id)));
                setSelectedIds([]);
                return;
            }

            if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.key)) {
                e.preventDefault();
                const step = e.shiftKey ? 10 : 1;
                const nativeStepX = Math.max(1, step * scaleX);
                const nativeStepY = Math.max(1, step * scaleY);
                applyLayers((prev) =>
                    prev.map((l) => {
                        if (!selectedIds.includes(l.id)) return l;
                        if (e.key === 'ArrowUp') return { ...l, y: l.y - nativeStepY };
                        if (e.key === 'ArrowDown') return { ...l, y: l.y + nativeStepY };
                        if (e.key === 'ArrowLeft') return { ...l, x: l.x - nativeStepX };
                        if (e.key === 'ArrowRight') return { ...l, x: l.x + nativeStepX };
                        return l;
                    })
                );
            }
        };

        const handleKeyUp = (e) => {
            if (e.code === 'Space') setIsSpaceDown(false);
        };

        window.addEventListener('keydown', handleKeyDown);
        window.addEventListener('keyup', handleKeyUp);
        return () => {
            window.removeEventListener('keydown', handleKeyDown);
            window.removeEventListener('keyup', handleKeyUp);
        };
    }, [selectedIds, scaleX, scaleY, handleUndo, handleRedo, applyLayers]);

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
            setBaseRotation(0);
            setZoom(1);
            setLayers([]);
            setHistory([[]]);
            setHistoryIdx(0);
            setSelectedIds([]);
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

    const getVisibleCenterNative = () => {
        if (!baseImage || !viewportRef.current || !stageRef.current) {
            return {
                x: baseImage ? baseImage.naturalWidth / 2 : 0,
                y: baseImage ? baseImage.naturalHeight / 2 : 0,
            };
        }
        const vpRect = viewportRef.current.getBoundingClientRect();
        const stRect = stageRef.current.getBoundingClientRect();
        const centerDisplayX = vpRect.left + vpRect.width / 2 - stRect.left;
        const centerDisplayY = vpRect.top + vpRect.height / 2 - stRect.top;
        return {
            x: Math.min(baseImage.naturalWidth, Math.max(0, centerDisplayX * scaleX)),
            y: Math.min(baseImage.naturalHeight, Math.max(0, centerDisplayY * scaleY)),
        };
    };

    const addAssetToCanvas = (assetItem, nativeX = null, nativeY = null) => {
        if (!baseImage) {
            return toast.error('Open a base image first.');
        }

        const vpW = viewportRef.current ? viewportRef.current.clientWidth : displayWidth;
        const vpH = viewportRef.current ? viewportRef.current.clientHeight : displayHeight;
        const visibleNativeW = Math.min(baseImage.naturalWidth, vpW * scaleX);
        const visibleNativeH = Math.min(baseImage.naturalHeight, vpH * scaleY);

        const aspect = assetItem.aspectRatio || 1;
        let targetW = Math.round(visibleNativeW * 0.16);
        let targetH = Math.round(targetW / aspect);

        const maxH = Math.round(visibleNativeH * 0.28);
        if (targetH > maxH) {
            targetH = maxH;
            targetW = Math.round(targetH * aspect);
        }

        const center = getVisibleCenterNative();
        const x = (nativeX !== null ? nativeX : center.x) - targetW / 2;
        const y = (nativeY !== null ? nativeY : center.y) - targetH / 2;

        const newLayer = {
            id: `layer-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
            type: assetItem.type,
            assetId: assetItem.id,
            name: assetItem.name,
            url: assetItem.url,
            svgText: assetItem.svgText || null,
            aspectRatio: aspect,
            x,
            y,
            width: Math.max(12, targetW),
            height: Math.max(12, targetH),
            rotation: 0,
            opacity: 1,
            boldness: 0,
        };

        applyLayers((prev) => [...prev, newLayer]);
        setSelectedIds([newLayer.id]);
    };

    const addWhiteboxToCanvas = (nativeX = null, nativeY = null) => {
        if (!baseImage) {
            return toast.error('Open a base image first.');
        }

        const vpW = viewportRef.current ? viewportRef.current.clientWidth : displayWidth;
        const vpH = viewportRef.current ? viewportRef.current.clientHeight : displayHeight;
        const visibleNativeW = Math.min(baseImage.naturalWidth, vpW * scaleX);
        const visibleNativeH = Math.min(baseImage.naturalHeight, vpH * scaleY);

        const targetW = Math.round(visibleNativeW * 0.22);
        const targetH = Math.round(visibleNativeH * 0.08);

        const center = getVisibleCenterNative();
        const x = (nativeX !== null ? nativeX : center.x) - targetW / 2;
        const y = (nativeY !== null ? nativeY : center.y) - targetH / 2;

        const newLayer = {
            id: `box-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
            type: 'box',
            name: 'Whitebox',
            color: '#ffffff',
            x,
            y,
            width: Math.max(16, targetW),
            height: Math.max(10, targetH),
            rotation: 0,
            opacity: 1,
        };

        applyLayers((prev) => [...prev, newLayer]);
        setSelectedIds([newLayer.id]);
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

    const handleViewportPointerDown = (e) => {
        if (isSpaceDown || e.button === 1) {
            e.preventDefault();
            panStateRef.current = {
                startX: e.clientX,
                startY: e.clientY,
                scrollLeft: viewportRef.current.scrollLeft,
                scrollTop: viewportRef.current.scrollTop,
            };
            const onPanMove = (ev) => {
                if (!panStateRef.current || !viewportRef.current) return;
                viewportRef.current.scrollLeft = panStateRef.current.scrollLeft - (ev.clientX - panStateRef.current.startX);
                viewportRef.current.scrollTop = panStateRef.current.scrollTop - (ev.clientY - panStateRef.current.startY);
            };
            const onPanUp = () => {
                panStateRef.current = null;
                window.removeEventListener('pointermove', onPanMove);
                window.removeEventListener('pointerup', onPanUp);
            };
            window.addEventListener('pointermove', onPanMove);
            window.addEventListener('pointerup', onPanUp);
            return;
        }
        setSelectedIds([]);
    };

    const startInteraction = (e, layer, mode, corner = null) => {
        if (isSpaceDown || e.button === 1) return;
        e.stopPropagation();
        e.preventDefault();

        let activeIds = selectedIds;
        if (mode === 'move') {
            if (e.shiftKey) {
                activeIds = selectedIds.includes(layer.id)
                    ? selectedIds.filter((id) => id !== layer.id)
                    : [...selectedIds, layer.id];
                setSelectedIds(activeIds);
                if (!activeIds.includes(layer.id)) return;
            } else if (!selectedIds.includes(layer.id)) {
                activeIds = [layer.id];
                setSelectedIds(activeIds);
            }
        } else {
            activeIds = [layer.id];
            setSelectedIds(activeIds);
        }

        const rect = stageRef.current.getBoundingClientRect();
        const centerDisplayX = rect.left + (layer.x + layer.width / 2) / scaleX;
        const centerDisplayY = rect.top + (layer.y + layer.height / 2) / scaleY;

        const origPositions = {};
        layersRef.current.forEach((l) => {
            if (activeIds.includes(l.id)) {
                origPositions[l.id] = { x: l.x, y: l.y };
            }
        });

        dragStateRef.current = {
            mode,
            corner,
            layerId: layer.id,
            activeIds,
            origPositions,
            otherLayers: layersRef.current.filter((l) => !activeIds.includes(l.id)),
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
            didMutate: false,
        };

        window.addEventListener('pointermove', onPointerMove);
        window.addEventListener('pointerup', onPointerUp);
    };

    const onPointerMove = useCallback((e) => {
        const state = dragStateRef.current;
        if (!state) return;

        const dxNative = (e.clientX - state.startClientX) * scaleX;
        const dyNative = (e.clientY - state.startClientY) * scaleY;
        if (Math.abs(dxNative) > 0.5 || Math.abs(dyNative) > 0.5) {
            state.didMutate = true;
        }

        const shouldSnap = snapEnabled && !e.altKey;
        const threshX = SNAP_PX * scaleX;
        const threshY = SNAP_PX * scaleY;

        if (state.mode === 'move') {
            let snapDx = dxNative;
            let snapDy = dyNative;
            const vGuides = [];
            const hGuides = [];

            if (shouldSnap && state.activeIds.length === 1 && state.otherLayers.length > 0) {
                const candX = state.origX + dxNative;
                const candY = state.origY + dyNative;
                const w = state.origW;
                const h = state.origH;

                const myXPoints = [candX, candX + w / 2, candX + w];
                const myYPoints = [candY, candY + h / 2, candY + h];

                let bestDistX = threshX;
                let bestShiftX = null;
                let bestVGuide = null;

                let bestDistY = threshY;
                let bestShiftY = null;
                let bestHGuide = null;

                for (const other of state.otherLayers) {
                    const otherXPoints = [other.x, other.x + other.width / 2, other.x + other.width];
                    const otherYPoints = [other.y, other.y + other.height / 2, other.y + other.height];

                    for (const mx of myXPoints) {
                        for (const ox of otherXPoints) {
                            const dist = Math.abs(mx - ox);
                            if (dist < bestDistX) {
                                bestDistX = dist;
                                bestShiftX = ox - mx;
                                bestVGuide = {
                                    x: ox,
                                    y1: Math.min(candY, other.y),
                                    y2: Math.max(candY + h, other.y + other.height),
                                };
                            }
                        }
                    }

                    for (const my of myYPoints) {
                        for (const oy of otherYPoints) {
                            const dist = Math.abs(my - oy);
                            if (dist < bestDistY) {
                                bestDistY = dist;
                                bestShiftY = oy - my;
                                bestHGuide = {
                                    y: oy,
                                    x1: Math.min(candX, other.x),
                                    x2: Math.max(candX + w, other.x + other.width),
                                };
                            }
                        }
                    }
                }

                if (bestShiftX !== null) {
                    snapDx += bestShiftX;
                    vGuides.push(bestVGuide);
                }
                if (bestShiftY !== null) {
                    snapDy += bestShiftY;
                    hGuides.push(bestHGuide);
                }
            }

            setGuides({ vertical: vGuides, horizontal: hGuides, sizeMatch: null, resizeReadout: null });

            setLayers((prev) =>
                prev.map((l) => {
                    const orig = state.origPositions[l.id];
                    if (!orig) return l;
                    return { ...l, x: orig.x + snapDx, y: orig.y + snapDy };
                })
            );
        } else if (state.mode === 'resize') {
            const rad = (-state.origRotation * Math.PI) / 180;
            const localDx = dxNative * Math.cos(rad) - dyNative * Math.sin(rad);
            const localDy = dxNative * Math.sin(rad) + dyNative * Math.cos(rad);

            let newW = state.origW;
            let newH = state.origH;
            let newX = state.origX;
            let newY = state.origY;

            const minSize = Math.max(10, 10 * scaleX);

            if (state.corner.includes('e')) newW = Math.max(minSize, state.origW + localDx);
            if (state.corner.includes('w')) newW = Math.max(minSize, state.origW - localDx);
            if (state.corner.includes('s')) newH = Math.max(minSize, state.origH + localDy);
            if (state.corner.includes('n')) newH = Math.max(minSize, state.origH - localDy);

            const lockAspect = state.layerType === 'box' ? e.shiftKey : !e.shiftKey;

            if (lockAspect) {
                if (Math.abs(localDx) >= Math.abs(localDy)) {
                    newH = newW / state.aspectRatio;
                } else {
                    newW = newH * state.aspectRatio;
                }
            }

            let sizeMatch = null;
            if (shouldSnap && state.otherLayers.length > 0) {
                const candidates = state.otherLayers.filter((o) =>
                    state.layerType === 'box' ? o.type === 'box' : o.type !== 'box'
                );
                const pool = candidates.length > 0 ? candidates : state.otherLayers;

                let bestHMatch = null;
                let bestHDiff = threshY * 1.4;
                let bestWMatch = null;
                let bestWDiff = threshX * 1.4;

                for (const other of pool) {
                    const hDiff = Math.abs(newH - other.height);
                    const wDiff = Math.abs(newW - other.width);

                    if (hDiff < bestHDiff) {
                        bestHDiff = hDiff;
                        bestHMatch = { other };
                    }
                    if (wDiff < bestWDiff) {
                        bestWDiff = wDiff;
                        bestWMatch = { other };
                    }
                }

                if (bestHMatch) {
                    newH = bestHMatch.other.height;
                    if (lockAspect) newW = newH * state.aspectRatio;
                    sizeMatch = {
                        axis: 'height',
                        value: Math.round(newH),
                        activeId: state.layerId,
                        targetId: bestHMatch.other.id,
                    };
                } else if (bestWMatch) {
                    newW = bestWMatch.other.width;
                    if (lockAspect) newH = newW / state.aspectRatio;
                    sizeMatch = {
                        axis: 'width',
                        value: Math.round(newW),
                        activeId: state.layerId,
                        targetId: bestWMatch.other.id,
                    };
                }
            }

            if (state.corner.includes('w')) newX = state.origX + (state.origW - newW);
            if (state.corner.includes('n')) newY = state.origY + (state.origH - newH);

            setGuides({
                vertical: [],
                horizontal: [],
                sizeMatch,
                resizeReadout: {
                    x: newX + newW / 2,
                    y: newY + newH,
                    width: Math.round(newW),
                    height: Math.round(newH),
                },
            });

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
    }, [scaleX, scaleY, snapEnabled]);

    const onPointerUp = useCallback(() => {
        const state = dragStateRef.current;
        if (state?.didMutate) {
            commitHistory(layersRef.current);
        }
        dragStateRef.current = null;
        setGuides({ vertical: [], horizontal: [], sizeMatch: null, resizeReadout: null });
        window.removeEventListener('pointermove', onPointerMove);
        window.removeEventListener('pointerup', onPointerUp);
    }, [onPointerMove, commitHistory]);

    const updateSelectedLayer = (patch) => {
        if (!primarySelectedId) return;
        applyLayers((prev) =>
            prev.map((l) => {
                if (l.id !== primarySelectedId) return l;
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
        if (selectedIds.length === 0) return;
        const offset = Math.round(20 * scaleX);
        const newIds = [];
        applyLayers((prev) => {
            const copies = prev
                .filter((l) => selectedIds.includes(l.id))
                .map((l) => {
                    const id = `${l.type || 'layer'}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
                    newIds.push(id);
                    return { ...l, id, x: l.x + offset, y: l.y + offset };
                });
            return [...prev, ...copies];
        });
        setSelectedIds(newIds);
    };

    const deleteSelected = () => {
        if (selectedIds.length === 0) return;
        applyLayers((prev) => prev.filter((l) => !selectedIds.includes(l.id)));
        setSelectedIds([]);
    };

    const moveLayerOrder = (direction) => {
        if (!primarySelectedId) return;
        applyLayers((prev) => {
            const idx = prev.findIndex((l) => l.id === primarySelectedId);
            if (idx === -1) return prev;
            const targetIdx = direction === 'up' ? idx + 1 : idx - 1;
            if (targetIdx < 0 || targetIdx >= prev.length) return prev;
            const copy = [...prev];
            const [item] = copy.splice(idx, 1);
            copy.splice(targetIdx, 0, item);
            return copy;
        });
    };

    const alignSelected = (mode) => {
        if (selectedIds.length < 2) return;
        applyLayers((prev) => {
            const sel = prev.filter((l) => selectedIds.includes(l.id));
            if (sel.length < 2) return prev;

            if (mode === 'bottom') {
                const maxBottom = Math.max(...sel.map((l) => l.y + l.height));
                return prev.map((l) =>
                    selectedIds.includes(l.id) ? { ...l, y: maxBottom - l.height } : l
                );
            }
            if (mode === 'middle') {
                const avgCenterY = sel.reduce((acc, l) => acc + l.y + l.height / 2, 0) / sel.length;
                return prev.map((l) =>
                    selectedIds.includes(l.id) ? { ...l, y: avgCenterY - l.height / 2 } : l
                );
            }
            if (mode === 'top') {
                const minTop = Math.min(...sel.map((l) => l.y));
                return prev.map((l) =>
                    selectedIds.includes(l.id) ? { ...l, y: minTop } : l
                );
            }
            if (mode === 'matchHeight') {
                const refHeight = sel[0].height;
                return prev.map((l) => {
                    if (!selectedIds.includes(l.id)) return l;
                    const ratio = l.width / l.height;
                    const bottom = l.y + l.height;
                    return {
                        ...l,
                        height: refHeight,
                        width: refHeight * ratio,
                        y: bottom - refHeight,
                    };
                });
            }
            if (mode === 'distribute') {
                const sorted = [...sel].sort((a, b) => a.x - b.x);
                if (sorted.length < 3) return prev;
                const first = sorted[0];
                const last = sorted[sorted.length - 1];
                const totalWidths = sorted.reduce((acc, l) => acc + l.width, 0);
                const totalSpan = last.x + last.width - first.x;
                const gap = (totalSpan - totalWidths) / (sorted.length - 1);

                const newXMap = {};
                let cursorX = first.x;
                sorted.forEach((l) => {
                    newXMap[l.id] = cursorX;
                    cursorX += l.width + gap;
                });

                return prev.map((l) =>
                    newXMap[l.id] !== undefined ? { ...l, x: newXMap[l.id] } : l
                );
            }
            return prev;
        });
    };

    // --- LOSSLESS NATIVE-RESOLUTION EXPORT (INCLUDES BASE IMAGE ROTATION) ---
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

            // 1. Draw base image with its exact precision rotation
            ctx.save();
            ctx.translate(baseImage.naturalWidth / 2, baseImage.naturalHeight / 2);
            ctx.rotate((baseRotation * Math.PI) / 180);
            ctx.drawImage(
                baseImgEl,
                -baseImage.naturalWidth / 2,
                -baseImage.naturalHeight / 2,
                baseImage.naturalWidth,
                baseImage.naturalHeight
            );
            ctx.restore();

            // 2. Draw all SVG, PNG, and Whitebox layers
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
        setBaseRotation(0);
        setLayers([]);
        setHistory([[]]);
        setHistoryIdx(0);
        setSelectedIds([]);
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
                                        : 'Place, align, and match SVGs, PNGs & whiteboxes with zero quality loss.'}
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

                    {/* MAIN TOOLBAR */}
                    <div className={styles.layerToolbar}>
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
                                onClick={() => setZoom((z) => Math.min(5, Number((z + 0.25).toFixed(2))))}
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

                            <button
                                className={snapEnabled ? styles.activeToggleBtn : ''}
                                title="Toggle Smart Snapping & Size Match (Hold Alt to bypass)"
                                onClick={() => setSnapEnabled((s) => !s)}
                            >
                                <span className="material-icons-round">straighten</span>
                            </button>

                            <button title="Undo (Ctrl+Z)" disabled={historyIdx <= 0} onClick={handleUndo}>
                                <span className="material-icons-round">undo</span>
                            </button>
                            <button
                                title="Redo (Ctrl+Y)"
                                disabled={historyIdx >= history.length - 1}
                                onClick={handleRedo}
                            >
                                <span className="material-icons-round">redo</span>
                            </button>
                        </div>

                        <div className={styles.toolbarDivider} />

                        {selectedIds.length > 1 ? (
                            <div className={styles.selectedControls}>
                                <span className={styles.toolbarLabel}>{selectedIds.length} items selected</span>
                                <div className={styles.multiAlignGroup}>
                                    <button onClick={() => alignSelected('bottom')} title="Align Bottom (Same Baseline)">
                                        <span className="material-icons-round">align_vertical_bottom</span> Baseline
                                    </button>
                                    <button onClick={() => alignSelected('middle')} title="Align Middle">
                                        <span className="material-icons-round">align_vertical_center</span> Middle
                                    </button>
                                    <button onClick={() => alignSelected('top')} title="Align Top">
                                        <span className="material-icons-round">align_vertical_top</span> Top
                                    </button>
                                    <button onClick={() => alignSelected('matchHeight')} title="Match Height to First Selected">
                                        <span className="material-icons-round">height</span> Match Height
                                    </button>
                                    <button
                                        onClick={() => alignSelected('distribute')}
                                        disabled={selectedIds.length < 3}
                                        title="Evenly Space Horizontally (3+ items)"
                                    >
                                        <span className="material-icons-round">horizontal_distribute</span> Space
                                    </button>
                                </div>
                                <div className={styles.toolbarActions}>
                                    <button title="Duplicate All" onClick={duplicateSelected}>
                                        <span className="material-icons-round">content_copy</span>
                                    </button>
                                    <button title="Delete All" className={styles.btnDangerIcon} onClick={deleteSelected}>
                                        <span className="material-icons-round">delete</span>
                                    </button>
                                </div>
                            </div>
                        ) : selectedLayer ? (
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
                                Shift+Click to multi-select a line • Space+Drag to pan • Ctrl+Scroll to zoom • Alt disables snap
                            </span>
                        )}
                    </div>

                    {/* PRECISION MAIN IMAGE ROTATION / STRAIGHTEN BAR */}
                    {baseImage && (
                        <div className={styles.baseRotateBar}>
                            <div className={styles.baseRotateLabel}>
                                <span className="material-icons-round">rotate_right</span>
                                <span>Align Main Image</span>
                            </div>

                            <input
                                type="range"
                                className={styles.precisionSlider}
                                min="-45"
                                max="45"
                                step="0.1"
                                value={Math.max(-45, Math.min(45, baseRotation))}
                                onPointerDown={() => setIsRotatingBase(true)}
                                onPointerUp={() => setIsRotatingBase(false)}
                                onBlur={() => setIsRotatingBase(false)}
                                onChange={(e) => setBaseRotation(parseFloat(e.target.value))}
                            />

                            <div className={styles.baseRotateControls}>
                                <input
                                    type="number"
                                    step="0.1"
                                    className={styles.numberInput}
                                    value={Number(baseRotation.toFixed(1))}
                                    onFocus={() => setIsRotatingBase(true)}
                                    onBlur={() => setIsRotatingBase(false)}
                                    onChange={(e) => setBaseRotation(parseFloat(e.target.value) || 0)}
                                />
                                <span className={styles.degUnit}>°</span>

                                <button
                                    title="Rotate -90°"
                                    onClick={() => setBaseRotation((r) => Number((r - 90).toFixed(1)))}
                                >
                                    -90°
                                </button>
                                <button
                                    title="Rotate +90°"
                                    onClick={() => setBaseRotation((r) => Number((r + 90).toFixed(1)))}
                                >
                                    +90°
                                </button>
                                <button
                                    title="Reset to 0°"
                                    disabled={baseRotation === 0}
                                    onClick={() => setBaseRotation(0)}
                                >
                                    Reset
                                </button>
                            </div>
                        </div>
                    )}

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
                                Drag items onto the image—guides snap them to the same line and match nearby character heights.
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
                                    className={`${styles.stageViewport} ${isSpaceDown ? styles.panCursor : ''}`}
                                    onPointerDown={handleViewportPointerDown}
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
                                            {/* CLIPPED & ROTATABLE BASE IMAGE */}
                                            <div className={styles.baseImageClip}>
                                                <img
                                                    src={baseImage.url}
                                                    alt="Base"
                                                    className={styles.baseImage}
                                                    style={{ transform: `rotate(${baseRotation}deg)` }}
                                                    draggable={false}
                                                />
                                                {isRotatingBase && <div className={styles.alignGridOverlay} />}
                                            </div>

                                            {displayWidth > 0 &&
                                                layers.map((layer) => {
                                                    const isSelected = selectedIds.includes(layer.id);
                                                    const isSingleSelected = selectedIds.length === 1 && isSelected;
                                                    const isSizeMatched =
                                                        guides.sizeMatch &&
                                                        (guides.sizeMatch.activeId === layer.id ||
                                                            guides.sizeMatch.targetId === layer.id);

                                                    const dispX = layer.x / scaleX;
                                                    const dispY = layer.y / scaleY;
                                                    const dispW = layer.width / scaleX;
                                                    const dispH = layer.height / scaleY;

                                                    return (
                                                        <div
                                                            key={layer.id}
                                                            className={`${styles.svgLayer} ${isSelected ? styles.svgLayerSelected : ''} ${isSizeMatched ? styles.svgLayerMatched : ''}`}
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

                                                            {isSizeMatched && guides.sizeMatch.axis === 'height' && (
                                                                <div className={styles.matchHeightBar}>
                                                                    <span>= H {guides.sizeMatch.value}px</span>
                                                                </div>
                                                            )}
                                                            {isSizeMatched && guides.sizeMatch.axis === 'width' && (
                                                                <div className={styles.matchWidthBar}>
                                                                    <span>= W {guides.sizeMatch.value}px</span>
                                                                </div>
                                                            )}

                                                            {isSingleSelected && (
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

                                            {/* SMART ALIGNMENT GUIDE LINES */}
                                            {displayWidth > 0 &&
                                                guides.vertical.map((g, i) => (
                                                    <div
                                                        key={`vg-${i}`}
                                                        className={styles.guideVertical}
                                                        style={{
                                                            left: `${g.x / scaleX}px`,
                                                            top: `${g.y1 / scaleY}px`,
                                                            height: `${(g.y2 - g.y1) / scaleY}px`,
                                                        }}
                                                    />
                                                ))}

                                            {displayWidth > 0 &&
                                                guides.horizontal.map((g, i) => (
                                                    <div
                                                        key={`hg-${i}`}
                                                        className={styles.guideHorizontal}
                                                        style={{
                                                            top: `${g.y / scaleY}px`,
                                                            left: `${g.x1 / scaleX}px`,
                                                            width: `${(g.x2 - g.x1) / scaleX}px`,
                                                        }}
                                                    />
                                                ))}

                                            {/* LIVE RESIZE DIMENSION BADGE */}
                                            {displayWidth > 0 && guides.resizeReadout && (
                                                <div
                                                    className={`${styles.resizeBadge} ${guides.sizeMatch ? styles.resizeBadgeMatched : ''}`}
                                                    style={{
                                                        left: `${guides.resizeReadout.x / scaleX}px`,
                                                        top: `${guides.resizeReadout.y / scaleY + 10}px`,
                                                    }}
                                                >
                                                    {guides.resizeReadout.width} × {guides.resizeReadout.height}px
                                                    {guides.sizeMatch ? ` • Matched ${guides.sizeMatch.axis === 'height' ? 'Height' : 'Width'}` : ''}
                                                </div>
                                            )}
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
