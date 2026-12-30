import React, { useLayoutEffect, useRef } from 'react';
import type { PixelFlavor } from 'kibit/core';
import { getPixelGridMetrics, getStudioThemeTokens, resolveSharedTransitionStart, THEME_SYNC, type StudioTheme } from '../styles/themeTokens';
import { hash2D, organicDitherThreshold, organicEdgeWarp, prefersReducedMotion, releaseCanvas } from '../utils/pixelMath';
import { infectionThreshold } from '../utils/pixelInfection';
function paintFullEdges(ctx: CanvasRenderingContext2D, vw: number, vh: number, dpr: number, flavor: PixelFlavor, theme: StudioTheme) {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, vw, vh);
    ctx.globalAlpha = 1;
    ctx.imageSmoothingEnabled = false;
    const tokens = getStudioThemeTokens(theme);
    const grid = getPixelGridMetrics(vw);
    if (flavor === 'dither') {
        const cell = grid.ditherStep;
        const cols = Math.ceil(vw / cell);
        const rows = Math.ceil(vh / cell);
        const depth = grid.edgeDitherDepth;
        const maxBand = Math.ceil(depth * 1.54);
        const [inkOuter, inkMid, inkSoft] = tokens.edgeDither;
        for (let gy = 0; gy < rows; gy++) {
            const py = gy * cell;
            const ch = Math.min(cell, vh - py);
            const distY = Math.min(py, Math.max(0, vh - (py + cell)));
            const syBand = Math.max(0, 1 - distY / maxBand);
            for (let gx = 0; gx < cols; gx++) {
                const px = gx * cell;
                const distX = Math.min(px, Math.max(0, vw - (px + cell)));
                const sxBand = Math.max(0, 1 - distX / maxBand);
                if (sxBand <= 0 && syBand <= 0) {
                    const jumpTo = cols - Math.ceil(maxBand / cell) - 1;
                    if (jumpTo > gx)
                        gx = jumpTo;
                    continue;
                }
                const cw = Math.min(cell, vw - px);
                const isOuterRim = gx === 0 || gx === cols - 1 || gy === 0 || gy === rows - 1;
                const warp = organicEdgeWarp(gx, gy, 7);
                const localDepth = depth * (1 + warp * 0.45);
                const baseSx = Math.max(0, 1 - distX / localDepth);
                const baseSy = Math.max(0, 1 - distY / localDepth);
                const strength = isOuterRim ? 1 : 1 - (1 - baseSx) * (1 - baseSy);
                if (strength <= 0.02)
                    continue;
                const threshold = organicDitherThreshold(gx, gy, 13);
                const outerDensity = Math.pow(strength, 2.05);
                const midDensity = Math.pow(strength, 1.32) * 0.96;
                const softDensity = Math.pow(strength, 0.92) * 0.84;
                if (isOuterRim || outerDensity > threshold) {
                    ctx.fillStyle = inkOuter;
                    ctx.fillRect(px, py, cw, ch);
                }
                else if (midDensity > threshold) {
                    ctx.fillStyle = inkMid;
                    ctx.fillRect(px, py, cw, ch);
                }
                else if (softDensity > threshold) {
                    ctx.fillStyle = inkSoft;
                    ctx.fillRect(px, py, cw, ch);
                }
            }
        }
        return;
    }
    const cell = grid.baseStep;
    const cols = Math.ceil(vw / cell);
    const rows = Math.ceil(vh / cell);
    const depth = grid.edgeDepth;
    const faces = tokens.edgeFaces;
    const hiBevels = tokens.edgeHi;
    const shBevels = tokens.edgeSh;
    for (let gy = 0; gy < rows; gy++) {
        const py = gy * cell;
        const ch = Math.min(cell, vh - py);
        const distY = Math.min(py, Math.max(0, vh - (py + cell)));
        const sy = Math.max(0, 1 - distY / depth);
        for (let gx = 0; gx < cols; gx++) {
            const px = gx * cell;
            const distX = Math.min(px, Math.max(0, vw - (px + cell)));
            const sx = Math.max(0, 1 - distX / depth);
            if (sx <= 0 && sy <= 0) {
                const jumpTo = cols - Math.ceil(depth / cell) - 1;
                if (jumpTo > gx)
                    gx = jumpTo;
                continue;
            }
            const cw = Math.min(cell, vw - px);
            const isOuterRim = gx === 0 || gx === cols - 1 || gy === 0 || gy === rows - 1;
            const strength = 1 - (1 - sx) * (1 - sy);
            const h = hash2D(gx, gy, 0);
            const ripple = 0.5 + 0.5 * Math.sin(gx * 0.68 + gy * 0.58);
            const level = isOuterRim ? 1 : strength - (h * 0.28 + ripple * 0.11);
            let idx = -1;
            if (isOuterRim || level >= 0.72)
                idx = 0;
            else if (level >= 0.48)
                idx = 1;
            else if (level >= 0.26)
                idx = 2;
            else if (level >= 0.1)
                idx = 3;
            if (idx < 0)
                continue;
            ctx.fillStyle = faces[idx];
            ctx.fillRect(px, py, cw, ch);
            if (flavor === '3d') {
                ctx.fillStyle = hiBevels[idx];
                ctx.fillRect(px, py, cw, 1);
                ctx.fillRect(px, py, 1, ch);
                ctx.fillStyle = shBevels[idx];
                ctx.fillRect(px, py + ch - 1, cw, 1);
                ctx.fillRect(px + cw - 1, py, 1, ch);
            }
        }
    }
}
export interface ViewportEdgesProps {
    flavor: PixelFlavor;
    theme: StudioTheme;
    onThemeSettled?: (theme: StudioTheme) => void;
}
export const ViewportEdges: React.FC<ViewportEdgesProps> = React.memo(({ flavor, theme, onThemeSettled }) => {
    const canvasRef = useRef<HTMLCanvasElement | null>(null);
    const prevStateRef = useRef<{
        flavor: PixelFlavor;
        theme: StudioTheme;
    } | null>(null);
    const morphSeedRef = useRef<number>(31);
    const onThemeSettledRef = useRef(onThemeSettled);
    onThemeSettledRef.current = onThemeSettled;
    useLayoutEffect(() => {
        const canvas = canvasRef.current;
        if (!canvas)
            return;
        let settledNotified = false;
        const notifySettled = () => {
            canvas.dataset.settled = 'true';
            if (!settledNotified) {
                settledNotified = true;
                onThemeSettledRef.current?.(theme);
            }
        };
        const prevState = prevStateRef.current;
        const isInitialMount = prevState === null;
        const isThemeSwitch = prevState !== null && prevState.theme !== theme;
        const isFlavorSwitch = prevState !== null && prevState.flavor !== flavor;
        prevStateRef.current = { flavor, theme };
        let rafId = 0;
        let vw = window.innerWidth;
        let vh = window.innerHeight;
        let dpr = Math.min(window.devicePixelRatio || 1, 2);
        let cwPx = Math.ceil(vw * dpr);
        let chPx = Math.ceil(vh * dpr);
        let nextBuf: HTMLCanvasElement | null = null;
        const cleanupBuffers = () => {
            releaseCanvas(nextBuf);
            nextBuf = null;
        };
        const syncCanvasSize = () => {
            if (canvas.width !== cwPx || canvas.height !== chPx) {
                canvas.width = cwPx;
                canvas.height = chPx;
                canvas.style.width = `${vw}px`;
                canvas.style.height = `${vh}px`;
            }
        };
        const shouldAnimate = !prefersReducedMotion() && (isInitialMount || isThemeSwitch || isFlavorSwitch);
        if (shouldAnimate) {
            let prevSnap: HTMLCanvasElement | null = null;
            if (!isInitialMount &&
                canvas.width > 0 &&
                canvas.height > 0 &&
                (canvas.width !== cwPx || canvas.height !== chPx)) {
                prevSnap = document.createElement('canvas');
                prevSnap.width = canvas.width;
                prevSnap.height = canvas.height;
                const pctx = prevSnap.getContext('2d');
                if (pctx) {
                    pctx.imageSmoothingEnabled = false;
                    pctx.drawImage(canvas, 0, 0);
                }
            }
            syncCanvasSize();
            const ctx = canvas.getContext('2d');
            if (ctx) {
                ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
                ctx.imageSmoothingEnabled = false;
                if (isInitialMount) {
                    ctx.clearRect(0, 0, vw, vh);
                }
                else if (prevSnap) {
                    ctx.clearRect(0, 0, vw, vh);
                    ctx.drawImage(prevSnap, 0, 0, prevSnap.width, prevSnap.height, 0, 0, vw, vh);
                    releaseCanvas(prevSnap);
                    prevSnap = null;
                }
            }
            nextBuf = document.createElement('canvas');
            nextBuf.width = cwPx;
            nextBuf.height = chPx;
            const nctx = nextBuf.getContext('2d');
            if (nctx) {
                paintFullEdges(nctx, vw, vh, dpr, flavor, theme);
            }
            morphSeedRef.current = (morphSeedRef.current + 19) % 97;
            const seed = morphSeedRef.current;
            const grid = getPixelGridMetrics(vw);
            const cell = grid.baseStep;
            const cols = Math.ceil(vw / cell);
            const rows = Math.ceil(vh / cell);
            const bandX = Math.max(grid.edgeDepth, Math.ceil(grid.edgeDitherDepth * 1.56)) + cell;
            const bandY = bandX;
            const cellXs: number[] = [];
            const cellYs: number[] = [];
            const cellWs: number[] = [];
            const cellHs: number[] = [];
            const cellThresh: number[] = [];
            const maxPerimeterDist = Math.hypot(vw * 0.5, vh);
            for (let gy = 0; gy < rows; gy++) {
                const py = gy * cell;
                const ch = Math.min(cell, vh - py);
                const distY = Math.min(py, Math.max(0, vh - (py + cell)));
                const sy = Math.max(0, 1 - distY / bandY);
                for (let gx = 0; gx < cols; gx++) {
                    const px = gx * cell;
                    const distX = Math.min(px, Math.max(0, vw - (px + cell)));
                    const sx = Math.max(0, 1 - distX / bandX);
                    if (sx <= 0 && sy <= 0) {
                        const jumpTo = cols - Math.ceil(bandX / cell) - 1;
                        if (jumpTo > gx)
                            gx = jumpTo;
                        continue;
                    }
                    const cw = Math.min(cell, vw - px);
                    const strength = 1 - (1 - sx) * (1 - sy);
                    const clusterT = infectionThreshold(gx, gy, cols, rows, 'scatter', seed);
                    let t: number;
                    if (isFlavorSwitch && !isThemeSwitch) {
                        const distFromDock = Math.hypot(px + cw * 0.5 - vw * 0.5, vh - (py + ch * 0.5));
                        const wave = Math.min(1, distFromDock / Math.max(1, maxPerimeterDist));
                        t = wave * 0.68 + clusterT * 0.32;
                    }
                    else if (isThemeSwitch) {
                        const localDepth = 1 - strength;
                        t = 0.01 + localDepth * 0.27 + clusterT * 0.12;
                    }
                    else {
                        const localDepth = 1 - strength;
                        t = localDepth * 0.58 + clusterT * 0.42;
                    }
                    cellXs.push(px);
                    cellYs.push(py);
                    cellWs.push(cw);
                    cellHs.push(ch);
                    cellThresh.push(Math.max(0.01, Math.min(0.99, t)));
                }
            }
            const count = cellXs.length;
            let prevP = -1;
            const copyCellFromNext = (ctx2d: CanvasRenderingContext2D, idx: number) => {
                if (!nextBuf)
                    return;
                const px = cellXs[idx];
                const py = cellYs[idx];
                const cw = cellWs[idx];
                const ch = cellHs[idx];
                ctx2d.clearRect(px, py, cw, ch);
                const sxPx = Math.round(px * dpr);
                const syPx = Math.round(py * dpr);
                const swPx = Math.max(1, Math.min(nextBuf.width - sxPx, Math.round(cw * dpr)));
                const shPx = Math.max(1, Math.min(nextBuf.height - syPx, Math.round(ch * dpr)));
                if (swPx > 0 && shPx > 0) {
                    ctx2d.drawImage(nextBuf, sxPx, syPx, swPx, shPx, px, py, cw, ch);
                }
            };
            const applyDeltaStep = (p: number) => {
                const ctx2d = canvas.getContext('2d');
                if (!ctx2d || !nextBuf)
                    return;
                ctx2d.setTransform(dpr, 0, 0, dpr, 0, 0);
                ctx2d.imageSmoothingEnabled = false;
                for (let i = 0; i < count; i++) {
                    const t = cellThresh[i];
                    if (t <= prevP || t > p)
                        continue;
                    copyCellFromNext(ctx2d, i);
                }
                prevP = p;
            };
            const commitSettled = () => {
                const ctx2d = canvas.getContext('2d');
                if (ctx2d && nextBuf) {
                    ctx2d.setTransform(1, 0, 0, 1, 0, 0);
                    ctx2d.clearRect(0, 0, canvas.width, canvas.height);
                    ctx2d.imageSmoothingEnabled = false;
                    ctx2d.drawImage(nextBuf, 0, 0);
                }
                cleanupBuffers();
                notifySettled();
            };
            canvas.dataset.settled = 'false';
            const duration = isInitialMount
                ? 620
                : isThemeSwitch
                    ? THEME_SYNC.themeDuration
                    : THEME_SYNC.flavorDuration;
            const totalSteps = isInitialMount
                ? 15
                : isThemeSwitch
                    ? THEME_SYNC.themeSteps
                    : THEME_SYNC.flavorSteps;
            let startTime = 0;
            let lastStep = -1;
            const tick = (now: number) => {
                if (startTime === 0) {
                    startTime = isInitialMount
                        ? now
                        : resolveSharedTransitionStart(isThemeSwitch ? 'theme' : 'flavor', isThemeSwitch ? theme : flavor, now);
                }
                const raw = Math.min(1, Math.max(0, (now - startTime) / duration));
                const contagion = Math.pow(raw, 1.15);
                const stepIdx = raw >= 1 ? totalSteps : Math.floor(contagion * totalSteps);
                if (stepIdx !== lastStep) {
                    lastStep = stepIdx;
                    if (stepIdx >= totalSteps) {
                        commitSettled();
                    }
                    else {
                        const p = (stepIdx + 0.5) / totalSteps;
                        if (isThemeSwitch && p >= 0.44) {
                            commitSettled();
                            rafId = 0;
                            return;
                        }
                        applyDeltaStep(p);
                    }
                }
                if (raw < 1) {
                    rafId = requestAnimationFrame(tick);
                }
                else {
                    if (nextBuf)
                        commitSettled();
                    else
                        notifySettled();
                    rafId = 0;
                }
            };
            rafId = requestAnimationFrame(tick);
        }
        else {
            syncCanvasSize();
            const ctx = canvas.getContext('2d');
            if (ctx) {
                paintFullEdges(ctx, vw, vh, dpr, flavor, theme);
            }
            notifySettled();
        }
        const onResize = () => {
            if (rafId) {
                cancelAnimationFrame(rafId);
                rafId = 0;
            }
            cleanupBuffers();
            vw = window.innerWidth;
            vh = window.innerHeight;
            dpr = Math.min(window.devicePixelRatio || 1, 2);
            cwPx = Math.ceil(vw * dpr);
            chPx = Math.ceil(vh * dpr);
            syncCanvasSize();
            const ctx = canvas.getContext('2d');
            if (ctx) {
                paintFullEdges(ctx, vw, vh, dpr, flavor, theme);
            }
            notifySettled();
        };
        window.addEventListener('resize', onResize);
        return () => {
            if (rafId)
                cancelAnimationFrame(rafId);
            cleanupBuffers();
            window.removeEventListener('resize', onResize);
        };
    }, [flavor, theme]);
    return (<canvas ref={canvasRef} id="viewport-flavor-edges" className="viewport-edges" data-flavor={flavor} data-theme={theme} aria-hidden="true"/>);
});
ViewportEdges.displayName = 'ViewportEdges';
