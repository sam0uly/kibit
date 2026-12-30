import React, { useEffect, useImperativeHandle, useLayoutEffect, useRef } from 'react';
import type { PixelFlavor } from 'kibit/core';
import { getPixelGridMetrics, getStudioThemeTokens, getSurfacePalette, resolveSharedTransitionStart, THEME_SYNC, type PixelSurfaceTone, type StudioTheme } from '../styles/themeTokens';
import { infectionThreshold, precomputeThresholds, type InfectionOrigin, type PixelSurfaceInfectionHandle } from '../utils/pixelInfection';
import { hash2D, organicDitherThreshold, organicEdgeWarp, prefersReducedMotion, releaseCanvas } from '../utils/pixelMath';
export type { PixelSurfaceTone };
export type PixelSurfaceShape = 'organic' | 'edge-tab';
const gridResizeListeners = new Set<() => void>();
let gridResizeRaf = 0;
function onSharedWindowResize() {
    if (gridResizeRaf)
        return;
    gridResizeRaf = requestAnimationFrame(() => {
        gridResizeRaf = 0;
        gridResizeListeners.forEach((fn) => fn());
    });
}
function subscribeGridResize(fn: () => void): () => void {
    if (typeof window === 'undefined')
        return () => { };
    if (gridResizeListeners.size === 0) {
        window.addEventListener('resize', onSharedWindowResize, { passive: true });
    }
    gridResizeListeners.add(fn);
    return () => {
        gridResizeListeners.delete(fn);
        if (gridResizeListeners.size === 0) {
            window.removeEventListener('resize', onSharedWindowResize);
            if (gridResizeRaf) {
                cancelAnimationFrame(gridResizeRaf);
                gridResizeRaf = 0;
            }
        }
    };
}
export interface PixelSurfaceProps {
    flavor: PixelFlavor;
    theme: StudioTheme;
    tone?: PixelSurfaceTone;
    shape?: PixelSurfaceShape;
    flushTop?: boolean;
    flushLeft?: boolean;
    flushRight?: boolean;
    seed?: number;
    bleed?: number;
    cell?: number;
    snapToGrid?: boolean;
    accentTop?: boolean;
    compact?: boolean;
    initialProgress?: number;
    infectOrigin?: InfectionOrigin;
    morphMode?: 'none' | 'style' | 'all';
    morphOrigin?: InfectionOrigin;
    morphDuration?: number;
    className?: string;
}
export const PixelSurface = React.memo(React.forwardRef<PixelSurfaceInfectionHandle, PixelSurfaceProps>(({ flavor, theme, tone = 'card', shape = 'organic', flushTop = false, flushLeft = false, flushRight = false, seed = 1, bleed = 16, cell, snapToGrid, accentTop = false, compact = false, initialProgress = 1, infectOrigin = 'center', morphMode = 'style', morphOrigin = 'scatter', morphDuration = THEME_SYNC.flavorDuration, className }, ref) => {
    const canvasRef = useRef<HTMLCanvasElement | null>(null);
    const progressRef = useRef<number>(initialProgress);
    const originRef = useRef<InfectionOrigin>(infectOrigin);
    const drawRef = useRef<() => void>(() => { });
    const cancelMorphRef = useRef<() => void>(() => { });
    const geomKeyRef = useRef<string>('');
    const lastLayoutRef = useRef({ left: 0, top: 0, w: 0, h: 0 });
    const lastStyleRef = useRef<{
        flavor: PixelFlavor;
        theme: StudioTheme;
        tone: PixelSurfaceTone;
    } | null>(null);
    const morphSeedRef = useRef<number>(seed);
    const useGridSnap = snapToGrid ?? (!compact && bleed > 0);
    useImperativeHandle(ref, () => ({
        setProgress(progress: number, origin?: InfectionOrigin) {
            cancelMorphRef.current();
            progressRef.current = progress;
            if (origin)
                originRef.current = origin;
            drawRef.current();
        }
    }), []);
    useEffect(() => {
        return () => {
            geomKeyRef.current = '';
            releaseCanvas(canvasRef.current);
        };
    }, []);
    useLayoutEffect(() => {
        const canvas = canvasRef.current;
        const parent = canvas?.parentElement;
        if (!canvas || !parent)
            return;
        let morphRafId = 0;
        let activeNextBuf: HTMLCanvasElement | null = null;
        let activePrevSnap: HTMLCanvasElement | null = null;
        const releaseMorphBuffers = () => {
            releaseCanvas(activeNextBuf);
            releaseCanvas(activePrevSnap);
            activeNextBuf = null;
            activePrevSnap = null;
        };
        const cancelMorph = () => {
            if (morphRafId) {
                cancelAnimationFrame(morphRafId);
                morphRafId = 0;
            }
            releaseMorphBuffers();
        };
        cancelMorphRef.current = cancelMorph;
        const computeGeom = () => {
            const rect = parent.getBoundingClientRect();
            const w = Math.round(rect.width);
            const h = Math.round(rect.height);
            if (w <= 0 || h <= 0)
                return null;
            const grid = getPixelGridMetrics();
            const step = cell !== undefined
                ? flavor === 'dither'
                    ? Math.max(2, Math.round(cell / 2))
                    : cell
                : compact
                    ? flavor === 'dither'
                        ? grid.compactDitherStep
                        : grid.compactStep
                    : flavor === 'dither'
                        ? grid.ditherStep
                        : grid.baseStep;
            const targetBleed = bleed <= 0
                ? 0
                : compact
                    ? bleed
                    : grid.isMobile
                        ? Math.min(bleed, grid.baseStep * 3)
                        : bleed;
            let rings: number;
            if (targetBleed <= 0) {
                rings = 0;
            }
            else if (shape === 'edge-tab') {
                rings =
                    flavor === 'dither'
                        ? Math.max(4, Math.round(targetBleed / step))
                        : Math.max(2, Math.min(4, Math.round(targetBleed / step)));
            }
            else if (flavor === 'dither') {
                rings = compact
                    ? Math.max(1, Math.ceil(targetBleed / step))
                    : Math.max(2, Math.round(targetBleed / step));
            }
            else {
                rings = compact ? 1 : Math.max(1, Math.min(2, Math.round(targetBleed / step)));
            }
            const ringsTop = shape === 'edge-tab' && flushTop ? 0 : rings;
            const ringsLeft = shape === 'edge-tab' && flushLeft ? 0 : rings;
            const ringsRight = shape === 'edge-tab' && flushRight ? 0 : rings;
            const ringsBottom = rings;
            let coreCols: number;
            let coreRows: number;
            let totalCols: number;
            let totalRows: number;
            let leftCss: number;
            let topCss: number;
            let gridOriginX = 0;
            let gridOriginY = 0;
            if (useGridSnap) {
                const vw = window.innerWidth;
                const snappedCoreLeft = flushLeft ? 0 : Math.floor((rect.left + 0.25) / step) * step;
                const snappedCoreTop = flushTop ? 0 : Math.floor((rect.top + 0.25) / step) * step;
                const snappedCoreRight = flushRight
                    ? Math.ceil(vw / step) * step
                    : Math.ceil((rect.right - 0.25) / step) * step;
                const snappedCoreBottom = Math.ceil((rect.bottom - 0.25) / step) * step;
                const snappedLeft = Math.max(0, snappedCoreLeft - ringsLeft * step);
                const snappedTop = Math.max(0, snappedCoreTop - ringsTop * step);
                const snappedRight = flushRight
                    ? snappedCoreRight
                    : snappedCoreRight + ringsRight * step;
                const snappedBottom = snappedCoreBottom + ringsBottom * step;
                coreCols = Math.max(1, Math.round((snappedCoreRight - snappedCoreLeft) / step));
                coreRows = Math.max(1, Math.round((snappedCoreBottom - snappedCoreTop) / step));
                totalCols = Math.max(1, Math.round((snappedRight - snappedLeft) / step));
                totalRows = Math.max(1, Math.round((snappedBottom - snappedTop) / step));
                leftCss = Number((snappedLeft - rect.left).toFixed(2));
                topCss = Number((snappedTop - rect.top).toFixed(2));
                gridOriginX = Math.round(snappedLeft / step);
                gridOriginY = Math.round(snappedTop / step);
            }
            else {
                coreCols = Math.ceil(w / step);
                coreRows = Math.ceil(h / step);
                const padX = coreCols * step - w;
                const padY = coreRows * step - h;
                const offX = Math.floor(padX / 2);
                const offY = Math.floor(padY / 2);
                totalCols = coreCols + ringsLeft + ringsRight;
                totalRows = coreRows + ringsTop + ringsBottom;
                leftCss = -(ringsLeft * step + offX);
                topCss = -(ringsTop * step + offY);
            }
            const totalW = totalCols * step;
            const totalH = totalRows * step;
            const dpr = Math.min(window.devicePixelRatio || 1, 2);
            const cwPx = Math.ceil(totalW * dpr);
            const chPx = Math.ceil(totalH * dpr);
            return {
                w,
                h,
                step,
                rings,
                ringsTop,
                ringsLeft,
                ringsRight,
                ringsBottom,
                coreCols,
                coreRows,
                totalCols,
                totalRows,
                totalW,
                totalH,
                dpr,
                cwPx,
                chPx,
                leftCss,
                topCss,
                gridOriginX,
                gridOriginY
            };
        };
        const applyGeomToCanvas = (geom: NonNullable<ReturnType<typeof computeGeom>>) => {
            const geomKey = `${geom.cwPx}|${geom.chPx}|${geom.leftCss}|${geom.topCss}|${geom.totalW}|${geom.totalH}`;
            if (geomKeyRef.current !== geomKey ||
                canvas.width !== geom.cwPx ||
                canvas.height !== geom.chPx) {
                geomKeyRef.current = geomKey;
                canvas.width = geom.cwPx;
                canvas.height = geom.chPx;
                canvas.style.left = `${geom.leftCss}px`;
                canvas.style.top = `${geom.topCss}px`;
                canvas.style.width = `${geom.totalW}px`;
                canvas.style.height = `${geom.totalH}px`;
            }
            lastLayoutRef.current = {
                left: geom.leftCss,
                top: geom.topCss,
                w: geom.totalW,
                h: geom.totalH
            };
        };
        const paintSurface = (ctx: CanvasRenderingContext2D, geom: NonNullable<ReturnType<typeof computeGeom>>, infProg: number, infOrigin: InfectionOrigin) => {
            const { step, rings, ringsTop, ringsLeft, ringsRight, ringsBottom, coreCols, coreRows, totalCols, totalRows, totalW, totalH, dpr, gridOriginX, gridOriginY } = geom;
            ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
            ctx.clearRect(0, 0, totalW, totalH);
            if (infProg <= 0.001)
                return;
            const infecting = infProg < 0.999;
            ctx.globalAlpha = 1;
            ctx.imageSmoothingEnabled = false;
            const pal = getSurfacePalette(tone, theme);
            if (shape === 'edge-tab') {
                const grid = getPixelGridMetrics();
                const vw = window.innerWidth;
                const coreMinX = ringsLeft;
                const coreMaxX = totalCols - ringsRight - 1;
                const coreMinY = ringsTop;
                const coreMaxY = totalRows - ringsBottom - 1;
                const edgeDepthPx = flavor === 'dither' ? grid.edgeDitherDepth : grid.edgeDepth;
                const ditherRamp = tone === 'edge'
                    ? getStudioThemeTokens(theme).edgeDither
                    : ([pal.cores[0], pal.cores[2], pal.mid] as const);
                const evalCoreField = (cx: number, cy: number): number => {
                    if ((flushTop && cy === 0) ||
                        (flushLeft && cx === 0) ||
                        (flushRight && cx === totalCols - 1)) {
                        return 1;
                    }
                    const fy = flushTop
                        ? Math.max(0, 1 - (cy / Math.max(1, coreRows)) * 0.5)
                        : 0.62;
                    if (flushLeft) {
                        const fx = Math.max(0, 1 - (cx / Math.max(1, coreCols)) * 0.5);
                        return Math.max(0.5, 1 - (1 - fx) * (1 - fy));
                    }
                    if (flushRight) {
                        const fx = Math.max(0, 1 - ((totalCols - 1 - cx) / Math.max(1, coreCols)) * 0.5);
                        return Math.max(0.5, 1 - (1 - fx) * (1 - fy));
                    }
                    return Math.max(0.5, fy);
                };
                for (let gy = 0; gy < totalRows; gy++) {
                    const py = gy * step;
                    const wy = gy + gridOriginY;
                    const dyOut = gy < coreMinY ? coreMinY - gy : gy > coreMaxY ? gy - coreMaxY : 0;
                    const clampedY = Math.max(coreMinY, Math.min(coreMaxY, gy));
                    for (let gx = 0; gx < totalCols; gx++) {
                        if (infecting) {
                            const thresh = infectionThreshold(gx, gy, totalCols, totalRows, infOrigin, seed);
                            if (infProg < thresh)
                                continue;
                        }
                        const px = gx * step;
                        const wx = gx + gridOriginX;
                        const dxOut = gx < coreMinX ? coreMinX - gx : gx > coreMaxX ? gx - coreMaxX : 0;
                        const inCore = dxOut === 0 && dyOut === 0;
                        const clampedX = Math.max(coreMinX, Math.min(coreMaxX, gx));
                        const isViewportRim = (flushTop && gy === 0) ||
                            (flushLeft && gx === 0) ||
                            (flushRight && gx === totalCols - 1);
                        let vpEdgeStrength = 0;
                        if (tone === 'edge') {
                            const topS = flushTop ? Math.max(0, 1 - (wy * step) / edgeDepthPx) : 0;
                            const sideS = flushLeft
                                ? Math.max(0, 1 - (wx * step) / edgeDepthPx)
                                : flushRight
                                    ? Math.max(0, 1 - Math.max(0, vw - (wx + 1) * step) / edgeDepthPx)
                                    : 0;
                            vpEdgeStrength = 1 - (1 - topS) * (1 - sideS);
                        }
                        const boundaryField = evalCoreField(clampedX, clampedY);
                        if (flavor === 'dither') {
                            const [inkOuter, inkMid, inkSoft] = ditherRamp;
                            const warpSeed = tone === 'edge' ? 7 : seed + 7;
                            const threshSeed = tone === 'edge' ? 13 : seed + 13;
                            const warp = organicEdgeWarp(wx, wy, warpSeed);
                            const threshold = organicDitherThreshold(wx, wy, threshSeed);
                            if (inCore) {
                                const strength = isViewportRim
                                    ? 1
                                    : Math.max(0.42, Math.min(1, boundaryField + warp * 0.12));
                                if (isViewportRim || Math.pow(strength, 2.05) > threshold) {
                                    ctx.fillStyle = inkOuter;
                                }
                                else if (Math.pow(strength, 1.05) > threshold) {
                                    ctx.fillStyle = inkMid;
                                }
                                else {
                                    ctx.fillStyle = inkSoft;
                                }
                                ctx.fillRect(px, py, step, step);
                                continue;
                            }
                            const localRings = Math.max(1.2, rings * (0.72 + warp * 0.38));
                            const outDist = Math.hypot(dxOut, dyOut) / localRings;
                            const decay = Math.max(0, 1 - outDist);
                            const tabStrength = boundaryField * decay;
                            if (tabStrength <= 0.03)
                                continue;
                            if (tone === 'edge' && tabStrength <= vpEdgeStrength)
                                continue;
                            const outerD = Math.pow(tabStrength, 2.05);
                            const midD = Math.pow(tabStrength, 1.32) * 0.96;
                            const softD = Math.pow(tabStrength, 0.92) * 0.84;
                            if (outerD > threshold) {
                                ctx.fillStyle = inkOuter;
                                ctx.fillRect(px, py, step, step);
                            }
                            else if (midD > threshold) {
                                ctx.fillStyle = inkMid;
                                ctx.fillRect(px, py, step, step);
                            }
                            else if (softD > threshold) {
                                ctx.fillStyle = inkSoft;
                                ctx.fillRect(px, py, step, step);
                            }
                            continue;
                        }
                        const h = hash2D(wx, wy, tone === 'edge' ? 0 : seed);
                        const ripple = 0.5 + 0.5 * Math.sin(wx * 0.68 + wy * 0.58);
                        let idx = -1;
                        if (inCore) {
                            const level = isViewportRim ? 1 : boundaryField - (h * 0.24 + ripple * 0.1);
                            if (isViewportRim || level >= 0.72)
                                idx = 0;
                            else if (level >= 0.44)
                                idx = 1;
                            else
                                idx = 2;
                        }
                        else {
                            const warp = organicEdgeWarp(wx, wy, tone === 'edge' ? 3 : seed + 3);
                            const localRings = Math.max(1.1, rings * (0.82 + warp * 0.4));
                            const outDist = Math.hypot(dxOut, dyOut) / localRings;
                            if (outDist >= 1)
                                continue;
                            const tabStrength = boundaryField * (1 - outDist);
                            if (tone === 'edge' && tabStrength <= vpEdgeStrength)
                                continue;
                            const level = tabStrength - (h * 0.24 + ripple * 0.1);
                            if (level >= 0.52)
                                idx = 1;
                            else if (level >= 0.25)
                                idx = 2;
                            else if (level >= 0.08)
                                idx = 3;
                        }
                        if (idx < 0)
                            continue;
                        ctx.fillStyle = pal.cores[idx];
                        ctx.fillRect(px, py, step, step);
                        if (flavor === '3d') {
                            ctx.fillStyle = pal.coreHi[idx];
                            ctx.fillRect(px, py, step, 1);
                            ctx.fillRect(px, py, 1, step);
                            ctx.fillStyle = pal.coreSh[idx];
                            ctx.fillRect(px, py + step - 1, step, 1);
                            ctx.fillRect(px + step - 1, py, 1, step);
                        }
                    }
                }
                return;
            }
            const maxColSpan = Math.max(1, coreCols - 1);
            const maxRowSpan = Math.max(1, coreRows - 1);
            for (let iy = 0; iy < coreRows; iy++) {
                const gy = ringsTop + iy;
                const py = gy * step;
                const wy = gy + gridOriginY;
                const ny = coreRows > 1 ? Math.abs((iy + 0.5) / coreRows - 0.5) * 2 : 0;
                const dirY = (iy / maxRowSpan) * 0.18 - 0.09;
                for (let ix = 0; ix < coreCols; ix++) {
                    const gx = ringsLeft + ix;
                    if (infecting) {
                        const thresh = infectionThreshold(gx, gy, totalCols, totalRows, infOrigin, seed);
                        if (infProg < thresh)
                            continue;
                    }
                    const px = gx * step;
                    const wx = gx + gridOriginX;
                    const nx = coreCols > 1 ? Math.abs((ix + 0.5) / coreCols - 0.5) * 2 : 0;
                    const dirX = (ix / maxColSpan) * 0.14 - 0.07;
                    const radial = Math.min(1, Math.hypot(nx * 0.9, ny * 0.9));
                    const prog = Math.max(0, Math.min(1, radial * 0.88 + dirX + dirY + 0.04));
                    if (flavor === 'dither') {
                        const scaled = prog * 2.95;
                        const band = Math.min(2, Math.floor(scaled));
                        const frac = scaled - band;
                        const threshold = organicDitherThreshold(wx, wy, seed + 11);
                        const toneIdx = frac > threshold ? band + 1 : band;
                        ctx.fillStyle = pal.cores[toneIdx];
                        ctx.fillRect(px, py, step, step);
                        continue;
                    }
                    const clusterH = hash2D(Math.floor(gx / 2) + seed * 17, Math.floor(gy / 2) + seed * 31, 0);
                    const cellH = hash2D(gx + seed * 7, gy + seed * 19, 0);
                    const jitter = (clusterH * 0.56 + cellH * 0.44 - 0.5) * 0.3;
                    const v = prog + jitter;
                    const idx = v < 0.25 ? 0 : v < 0.53 ? 1 : v < 0.8 ? 2 : 3;
                    ctx.globalAlpha = 1;
                    ctx.fillStyle = pal.cores[idx];
                    ctx.fillRect(px, py, step, step);
                    if (flavor === '3d') {
                        ctx.globalAlpha = compact ? 0.38 : 0.72;
                        ctx.fillStyle = pal.coreHi[idx];
                        ctx.fillRect(px, py, step, 1);
                        ctx.fillRect(px, py, 1, step);
                        ctx.fillStyle = pal.coreSh[idx];
                        ctx.fillRect(px, py + step - 1, step, 1);
                        ctx.fillRect(px + step - 1, py, 1, step);
                        ctx.globalAlpha = 1;
                    }
                }
            }
            if (rings <= 0)
                return;
            if (flavor === 'dither') {
                for (let gy = 0; gy < totalRows; gy++) {
                    const cy = gy < ringsTop
                        ? ringsTop - gy
                        : gy >= ringsTop + coreRows
                            ? gy - (ringsTop + coreRows - 1)
                            : 0;
                    const py = gy * step;
                    const wy = gy + gridOriginY;
                    const isTop = gy < ringsTop;
                    const isBottom = gy >= ringsTop + coreRows;
                    for (let gx = 0; gx < totalCols; gx++) {
                        const cx = gx < ringsLeft
                            ? ringsLeft - gx
                            : gx >= ringsLeft + coreCols
                                ? gx - (ringsLeft + coreCols - 1)
                                : 0;
                        if (cx === 0 && cy === 0) {
                            gx = ringsLeft + coreCols - 1;
                            continue;
                        }
                        const dist = Math.hypot(cx, cy);
                        if (dist > rings + 0.55)
                            continue;
                        if (infecting) {
                            const thresh = infectionThreshold(gx, gy, totalCols, totalRows, infOrigin, seed);
                            if (infProg < thresh)
                                continue;
                        }
                        const px = gx * step;
                        const wx = gx + gridOriginX;
                        const isRight = gx >= ringsLeft + coreCols;
                        const isShadowSide = isRight || isBottom;
                        const warp = organicEdgeWarp(wx, wy, seed + 5);
                        const localRings = Math.max(1.1, rings * (0.8 + warp * 0.28));
                        const norm = (dist - 0.38) / localRings;
                        const strength = Math.max(0, Math.min(1, 1 - norm));
                        if (strength <= 0.03)
                            continue;
                        const threshold = organicDitherThreshold(wx, wy, seed + 19);
                        if (accentTop && isTop && cx <= 1) {
                            const topDensity = Math.pow(strength, 1.15);
                            if (topDensity > threshold) {
                                ctx.fillStyle = cy <= 2 ? pal.accent : cy <= 3 ? pal.mid : pal.rim;
                                ctx.fillRect(px, py, step, step);
                            }
                            continue;
                        }
                        const coreDensity = Math.pow(strength, 1.5);
                        const midDensity = Math.pow(strength, 1.12) * 0.94;
                        const rimDensity = Math.pow(strength, 0.88) * (isShadowSide ? 0.9 : 0.78);
                        if (coreDensity > threshold) {
                            ctx.fillStyle = pal.cores[3];
                            ctx.fillRect(px, py, step, step);
                        }
                        else if (midDensity > threshold) {
                            ctx.fillStyle = pal.mid;
                            ctx.fillRect(px, py, step, step);
                        }
                        else if (rimDensity > threshold) {
                            ctx.fillStyle = isShadowSide && dist > rings * 0.58 ? pal.drop : pal.rim;
                            ctx.fillRect(px, py, step, step);
                        }
                    }
                }
                return;
            }
            for (let gy = 0; gy < totalRows; gy++) {
                const cy = gy < rings
                    ? rings - gy
                    : gy >= rings + coreRows
                        ? gy - (rings + coreRows - 1)
                        : 0;
                const py = gy * step;
                const isTop = gy < rings;
                const isBottom = gy >= rings + coreRows;
                for (let gx = 0; gx < totalCols; gx++) {
                    const cx = gx < rings
                        ? rings - gx
                        : gx >= rings + coreCols
                            ? gx - (rings + coreCols - 1)
                            : 0;
                    if (cx === 0 && cy === 0) {
                        gx = rings + coreCols - 1;
                        continue;
                    }
                    const dist = Math.hypot(cx, cy);
                    if (dist > rings + 0.35)
                        continue;
                    if (infecting) {
                        const thresh = infectionThreshold(gx, gy, totalCols, totalRows, infOrigin, seed);
                        if (infProg < thresh)
                            continue;
                    }
                    const px = gx * step;
                    const isRight = gx >= rings + coreCols;
                    const isShadowSide = isRight || isBottom;
                    const isOrthRing1 = (cx === 1 && cy === 0) || (cx === 0 && cy === 1);
                    const isCornerRing1 = cx === 1 && cy === 1;
                    const clusterH = hash2D(Math.floor(gx / 2) + seed * 11, Math.floor(gy / 2) + seed * 23, 0);
                    const cellH = hash2D(gx + seed * 13, gy + seed * 29, 0);
                    const organic = clusterH * 0.58 + cellH * 0.42;
                    const wave = 0.5 + 0.5 * Math.sin(gx * 0.68 + gy * 0.58 + seed * 2.1);
                    const norm = (dist - 0.45) / rings;
                    const depthBoost = isShadowSide && flavor === '3d' ? 0.16 : 0;
                    const level = 1 - norm + depthBoost - (organic * 0.52 + wave * 0.16);
                    if (accentTop && isTop && cx === 0) {
                        const drawTop = (cy === 1 && organic > 0.18) || (cy === 2 && level >= 0.2 && cellH > 0.44);
                        if (!drawTop)
                            continue;
                        const isAcc = cy === 1 || cellH > 0.62;
                        ctx.fillStyle = isAcc ? pal.accent : pal.rim;
                        ctx.fillRect(px, py, step, step);
                        if (flavor === '3d') {
                            ctx.fillStyle = isAcc ? pal.accentHi : pal.hiRim;
                            ctx.fillRect(px, py, step, 1);
                            ctx.fillRect(px, py, 1, step);
                            ctx.fillStyle = isAcc ? pal.accentSh : pal.shRim;
                            ctx.fillRect(px, py + step - 1, step, 1);
                            ctx.fillRect(px + step - 1, py, 1, step);
                        }
                        continue;
                    }
                    let face: string | null = null;
                    let hi = pal.hiRim;
                    let sh = pal.shRim;
                    if (isOrthRing1) {
                        if (organic > 0.46) {
                            face = pal.cores[3];
                            hi = pal.coreHi[3];
                            sh = pal.coreSh[3];
                        }
                        else if (organic > 0.22) {
                            face = pal.mid;
                            hi = pal.hiMid;
                            sh = pal.shMid;
                        }
                        else if (organic > 0.1 || (isShadowSide && flavor === '3d')) {
                            face = isShadowSide && flavor === '3d' ? pal.drop : pal.rim;
                            hi = isShadowSide && flavor === '3d' ? pal.hiDrop : pal.hiRim;
                            sh = isShadowSide && flavor === '3d' ? pal.shDrop : pal.shRim;
                        }
                    }
                    else if (isCornerRing1) {
                        const cornerCut = compact ? 0.68 : 0.62;
                        if (organic > cornerCut) {
                            face = pal.mid;
                            hi = pal.hiMid;
                            sh = pal.shMid;
                        }
                        else if ((!compact && organic > 0.36) ||
                            (isShadowSide && flavor === '3d' && organic > (compact ? 0.48 : 0.22))) {
                            face = isShadowSide && flavor === '3d' ? pal.drop : pal.rim;
                            hi = isShadowSide && flavor === '3d' ? pal.hiDrop : pal.hiRim;
                            sh = isShadowSide && flavor === '3d' ? pal.shDrop : pal.shRim;
                        }
                    }
                    else if (dist <= 2.25) {
                        if (level >= 0.34) {
                            face = pal.mid;
                            hi = pal.hiMid;
                            sh = pal.shMid;
                        }
                        else if (level >= 0.13) {
                            face = isShadowSide && flavor === '3d' ? pal.drop : pal.rim;
                            hi = isShadowSide && flavor === '3d' ? pal.hiDrop : pal.hiRim;
                            sh = isShadowSide && flavor === '3d' ? pal.shDrop : pal.shRim;
                        }
                    }
                    else if (level >= 0.04 && cellH > 0.58) {
                        face = isShadowSide && flavor === '3d' ? pal.drop : pal.rim;
                        hi = isShadowSide && flavor === '3d' ? pal.hiDrop : pal.hiRim;
                        sh = isShadowSide && flavor === '3d' ? pal.shDrop : pal.shRim;
                    }
                    if (!face)
                        continue;
                    ctx.fillStyle = face;
                    ctx.fillRect(px, py, step, step);
                    if (flavor === '3d') {
                        ctx.fillStyle = hi;
                        ctx.fillRect(px, py, step, 1);
                        ctx.fillRect(px, py, 1, step);
                        ctx.fillStyle = sh;
                        ctx.fillRect(px, py + step - 1, step, 1);
                        ctx.fillRect(px + step - 1, py, 1, step);
                    }
                }
            }
        };
        const draw = () => {
            const geom = computeGeom();
            if (!geom)
                return;
            applyGeomToCanvas(geom);
            const ctx = canvas.getContext('2d');
            if (!ctx)
                return;
            paintSurface(ctx, geom, progressRef.current, originRef.current);
        };
        drawRef.current = draw;
        const prevStyle = lastStyleRef.current;
        const flavorChanged = prevStyle !== null && prevStyle.flavor !== flavor;
        const themeChanged = prevStyle !== null && prevStyle.theme !== theme;
        const toneChanged = prevStyle !== null && prevStyle.tone !== tone;
        lastStyleRef.current = { flavor, theme, tone };
        const shouldMorph = !prefersReducedMotion() &&
            progressRef.current >= 0.99 &&
            canvas.width > 0 &&
            canvas.height > 0 &&
            ((morphMode === 'style' && (flavorChanged || themeChanged)) ||
                (morphMode === 'all' && (flavorChanged || themeChanged || toneChanged)));
        let observedW = 0;
        let observedH = 0;
        if (shouldMorph) {
            activePrevSnap = document.createElement('canvas');
            activePrevSnap.width = canvas.width;
            activePrevSnap.height = canvas.height;
            const pctx = activePrevSnap.getContext('2d');
            if (pctx) {
                pctx.imageSmoothingEnabled = false;
                pctx.drawImage(canvas, 0, 0);
            }
            const oldLayout = { ...lastLayoutRef.current };
            const geom = computeGeom();
            if (geom) {
                observedW = geom.w;
                observedH = geom.h;
                applyGeomToCanvas(geom);
                const liveCtx = canvas.getContext('2d');
                if (liveCtx && activePrevSnap) {
                    const dx = oldLayout.left - geom.leftCss;
                    const dy = oldLayout.top - geom.topCss;
                    liveCtx.setTransform(geom.dpr, 0, 0, geom.dpr, 0, 0);
                    liveCtx.clearRect(0, 0, geom.totalW, geom.totalH);
                    liveCtx.imageSmoothingEnabled = false;
                    liveCtx.drawImage(activePrevSnap, 0, 0, activePrevSnap.width, activePrevSnap.height, dx, dy, oldLayout.w, oldLayout.h);
                    releaseCanvas(activePrevSnap);
                    activePrevSnap = null;
                }
                activeNextBuf = document.createElement('canvas');
                activeNextBuf.width = geom.cwPx;
                activeNextBuf.height = geom.chPx;
                const nctx = activeNextBuf.getContext('2d');
                if (nctx) {
                    paintSurface(nctx, geom, 1, morphOrigin);
                }
                morphSeedRef.current = (morphSeedRef.current + 17) % 97;
                const mSeed = morphSeedRef.current;
                const tile = Math.max(4, geom.step);
                const gCols = Math.ceil(geom.totalW / tile);
                const gRows = Math.ceil(geom.totalH / tile);
                const activeOrigin = flavorChanged && !themeChanged && !toneChanged ? 'scatter' : morphOrigin;
                const rawThresholds = precomputeThresholds(gCols, gRows, activeOrigin, mSeed);
                const isThemeOnly = themeChanged && !flavorChanged && !toneChanged;
                const isFlavorOnly = flavorChanged && !themeChanged && !toneChanged;
                const thresholds = new Float32Array(rawThresholds.length);
                if (isThemeOnly) {
                    const lo = shape === 'edge-tab' ? 0.01 : 0.16;
                    const span = shape === 'edge-tab' ? 0.43 : 0.42;
                    for (let i = 0; i < rawThresholds.length; i++) {
                        thresholds[i] = lo + rawThresholds[i] * span;
                    }
                }
                else {
                    thresholds.set(rawThresholds);
                }
                const effectiveDuration = isThemeOnly
                    ? THEME_SYNC.themeDuration
                    : isFlavorOnly
                        ? THEME_SYNC.flavorDuration
                        : morphDuration;
                const totalSteps = isThemeOnly
                    ? THEME_SYNC.themeSteps
                    : isFlavorOnly
                        ? THEME_SYNC.flavorSteps
                        : Math.max(10, Math.round(effectiveDuration / 32));
                const earlySettleP = isThemeOnly ? (shape === 'edge-tab' ? 0.48 : 0.64) : 1.05;
                let startTime = 0;
                let lastStep = -1;
                let prevP = -1;
                const copyTile = (ctx2d: CanvasRenderingContext2D, gx: number, gy: number) => {
                    if (!activeNextBuf)
                        return;
                    const px = gx * tile;
                    const py = gy * tile;
                    const cw = Math.min(tile, geom.totalW - px);
                    const ch = Math.min(tile, geom.totalH - py);
                    ctx2d.clearRect(px, py, cw, ch);
                    const sxPx = Math.round(px * geom.dpr);
                    const syPx = Math.round(py * geom.dpr);
                    const swPx = Math.max(1, Math.min(activeNextBuf.width - sxPx, Math.round(cw * geom.dpr)));
                    const shPx = Math.max(1, Math.min(activeNextBuf.height - syPx, Math.round(ch * geom.dpr)));
                    if (swPx > 0 && shPx > 0) {
                        ctx2d.drawImage(activeNextBuf, sxPx, syPx, swPx, shPx, px, py, cw, ch);
                    }
                };
                const commitSettled = () => {
                    const ctx2d = canvas.getContext('2d');
                    if (ctx2d && activeNextBuf) {
                        ctx2d.setTransform(1, 0, 0, 1, 0, 0);
                        ctx2d.clearRect(0, 0, canvas.width, canvas.height);
                        ctx2d.imageSmoothingEnabled = false;
                        ctx2d.drawImage(activeNextBuf, 0, 0);
                    }
                    releaseMorphBuffers();
                };
                const tick = (now: number) => {
                    if (startTime === 0) {
                        startTime = isThemeOnly
                            ? resolveSharedTransitionStart('theme', theme, now)
                            : isFlavorOnly
                                ? resolveSharedTransitionStart('flavor', flavor, now)
                                : now;
                    }
                    const raw = Math.min(1, Math.max(0, (now - startTime) / effectiveDuration));
                    const contagion = Math.pow(raw, 1.15);
                    const stepIdx = raw >= 1 ? totalSteps : Math.floor(contagion * totalSteps);
                    if (stepIdx !== lastStep) {
                        lastStep = stepIdx;
                        if (stepIdx >= totalSteps) {
                            commitSettled();
                        }
                        else {
                            const p = (stepIdx + 0.5) / totalSteps;
                            if (p >= earlySettleP) {
                                commitSettled();
                                morphRafId = 0;
                                return;
                            }
                            const ctx2d = canvas.getContext('2d');
                            if (ctx2d && activeNextBuf) {
                                ctx2d.setTransform(geom.dpr, 0, 0, geom.dpr, 0, 0);
                                ctx2d.imageSmoothingEnabled = false;
                                let idx = 0;
                                for (let gy = 0; gy < gRows; gy++) {
                                    for (let gx = 0; gx < gCols; gx++, idx++) {
                                        const t = thresholds[idx];
                                        if (t <= prevP || t > p)
                                            continue;
                                        copyTile(ctx2d, gx, gy);
                                    }
                                }
                                prevP = p;
                            }
                        }
                    }
                    if (raw < 1) {
                        morphRafId = requestAnimationFrame(tick);
                    }
                    else {
                        if (activeNextBuf)
                            commitSettled();
                        morphRafId = 0;
                    }
                };
                morphRafId = requestAnimationFrame(tick);
            }
            else {
                releaseMorphBuffers();
            }
        }
        else {
            const rect = parent.getBoundingClientRect();
            observedW = Math.round(rect.width);
            observedH = Math.round(rect.height);
            draw();
        }
        const handleResize = () => {
            const rect = parent.getBoundingClientRect();
            const rw = Math.round(rect.width);
            const rh = Math.round(rect.height);
            if (Math.abs(rw - observedW) <= 1 && Math.abs(rh - observedH) <= 1)
                return;
            observedW = rw;
            observedH = rh;
            cancelMorph();
            draw();
        };
        const handleWindowResize = () => {
            const rect = parent.getBoundingClientRect();
            observedW = Math.round(rect.width);
            observedH = Math.round(rect.height);
            cancelMorph();
            draw();
        };
        const ro = new ResizeObserver(handleResize);
        ro.observe(parent);
        const unsubscribeResize = useGridSnap ? subscribeGridResize(handleWindowResize) : null;
        return () => {
            cancelMorph();
            ro.disconnect();
            unsubscribeResize?.();
        };
    }, [
        flavor,
        theme,
        tone,
        shape,
        flushTop,
        flushLeft,
        flushRight,
        seed,
        bleed,
        cell,
        useGridSnap,
        accentTop,
        compact,
        morphMode,
        morphOrigin,
        morphDuration
    ]);
    return (<canvas ref={canvasRef} className={className ? `pixel-surface-canvas ${className}` : 'pixel-surface-canvas'} data-flavor={flavor} aria-hidden="true"/>);
}));
PixelSurface.displayName = 'PixelSurface';
