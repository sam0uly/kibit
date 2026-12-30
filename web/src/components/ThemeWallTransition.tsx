import React, { useLayoutEffect, useRef } from 'react';
import { getPixelGridMetrics, getStudioThemeTokens, resolveSharedTransitionStart, THEME_SYNC, type StudioTheme } from '../styles/themeTokens';
import { infectionThreshold } from '../utils/pixelInfection';
import { hash2D, prefersReducedMotion, releaseCanvas } from '../utils/pixelMath';
export interface ThemeWallTransitionProps {
    theme: StudioTheme;
}
export const ThemeWallTransition: React.FC<ThemeWallTransitionProps> = React.memo(({ theme }) => {
    const canvasRef = useRef<HTMLCanvasElement | null>(null);
    const prevThemeRef = useRef<StudioTheme>(theme);
    const seedRef = useRef<number>(47);
    useLayoutEffect(() => {
        const prevTheme = prevThemeRef.current;
        prevThemeRef.current = theme;
        const canvas = canvasRef.current;
        if (prevTheme === theme || prefersReducedMotion() || !canvas) {
            releaseCanvas(canvas);
            return;
        }
        const vw = window.innerWidth;
        const vh = window.innerHeight;
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        canvas.width = Math.ceil(vw * dpr);
        canvas.height = Math.ceil(vh * dpr);
        canvas.style.width = `${vw}px`;
        canvas.style.height = `${vh}px`;
        const ctx = canvas.getContext('2d');
        if (!ctx)
            return;
        const oldTokens = getStudioThemeTokens(prevTheme);
        const newTokens = getStudioThemeTokens(theme);
        const patCanvas = document.createElement('canvas');
        patCanvas.width = 8;
        patCanvas.height = 8;
        const pctx = patCanvas.getContext('2d');
        let wallPattern: CanvasPattern | null = null;
        if (pctx) {
            pctx.fillStyle = oldTokens.wallBg;
            pctx.fillRect(0, 0, 8, 8);
            pctx.fillStyle = oldTokens.wallDot;
            pctx.fillRect(0, 0, 1, 1);
            pctx.fillRect(4, 4, 1, 1);
            wallPattern = ctx.createPattern(patCanvas, 'repeat');
        }
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        ctx.fillStyle = wallPattern ?? oldTokens.wallBg;
        ctx.fillRect(0, 0, vw, vh);
        releaseCanvas(patCanvas);
        seedRef.current = (seedRef.current + 23) % 97;
        const seed = seedRef.current;
        const grid = getPixelGridMetrics(vw);
        const cell = grid.baseStep * 2;
        const cols = Math.ceil(vw / cell);
        const rows = Math.ceil(vh / cell);
        const inset = grid.edgeDepth;
        const spanX = Math.max(1, vw * 0.5 - inset);
        const spanY = Math.max(1, vh * 0.5 - inset);
        const thresholds = new Float32Array(cols * rows);
        let idx0 = 0;
        for (let gy = 0; gy < rows; gy++) {
            const py = gy * cell + cell * 0.5;
            const distY = Math.min(py, vh - py) - inset;
            const ny = Math.max(0, Math.min(1, distY / spanY));
            for (let gx = 0; gx < cols; gx++, idx0++) {
                const px = gx * cell + cell * 0.5;
                const distX = Math.min(px, vw - px) - inset;
                const nx = Math.max(0, Math.min(1, distX / spanX));
                const edgeDist = Math.min(nx, ny);
                const cluster = infectionThreshold(gx, gy, cols, rows, 'scatter', seed);
                thresholds[idx0] = Math.max(0.18, Math.min(0.99, 0.18 + edgeDist * 0.58 + cluster * 0.22));
            }
        }
        const frontierSpark = newTokens.wallFrontier;
        const prevFrontierIndices: number[] = [];
        const duration = THEME_SYNC.themeDuration;
        const totalSteps = THEME_SYNC.themeSteps;
        let startTime = 0;
        let lastStep = -1;
        let prevP = -1;
        let rafId = 0;
        const applyDelta = (p: number) => {
            ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
            for (let k = 0; k < prevFrontierIndices.length; k++) {
                const idx = prevFrontierIndices[k];
                const gx = idx % cols;
                const gy = (idx - gx) / cols;
                ctx.clearRect(gx * cell, gy * cell, cell, cell);
            }
            prevFrontierIndices.length = 0;
            let idx = 0;
            for (let gy = 0; gy < rows; gy++) {
                const py = gy * cell;
                for (let gx = 0; gx < cols; gx++, idx++) {
                    const t = thresholds[idx];
                    if (t <= prevP || t > p)
                        continue;
                    const px = gx * cell;
                    ctx.clearRect(px, py, cell, cell);
                    if (p < 0.94 && hash2D(gx, gy, seed + 11) > 0.76) {
                        ctx.fillStyle = frontierSpark;
                        ctx.fillRect(px, py, cell, cell);
                        prevFrontierIndices.push(idx);
                    }
                }
            }
            prevP = p;
        };
        const tick = (now: number) => {
            if (startTime === 0) {
                startTime = resolveSharedTransitionStart('theme', theme, now);
            }
            const raw = Math.min(1, Math.max(0, (now - startTime) / duration));
            const contagion = Math.pow(raw, 1.15);
            const stepIdx = raw >= 1 ? totalSteps : Math.floor(contagion * totalSteps);
            if (stepIdx !== lastStep) {
                lastStep = stepIdx;
                if (stepIdx >= totalSteps) {
                    releaseCanvas(canvas);
                }
                else {
                    applyDelta((stepIdx + 0.5) / totalSteps);
                }
            }
            if (raw < 1) {
                rafId = requestAnimationFrame(tick);
            }
            else {
                releaseCanvas(canvas);
                rafId = 0;
            }
        };
        rafId = requestAnimationFrame(tick);
        return () => {
            if (rafId)
                cancelAnimationFrame(rafId);
            releaseCanvas(canvas);
        };
    }, [theme]);
    return (<canvas ref={canvasRef} id="theme-wall-transition" className="theme-wall-transition" aria-hidden="true"/>);
});
ThemeWallTransition.displayName = 'ThemeWallTransition';
