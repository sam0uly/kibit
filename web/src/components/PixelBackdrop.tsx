import React, { useLayoutEffect, useRef } from 'react';
import { getStudioThemeTokens, type StudioTheme } from '../styles/themeTokens';
import { precomputeThresholds, type InfectionOrigin } from '../utils/pixelInfection';
import { prefersReducedMotion, releaseCanvas } from '../utils/pixelMath';
export interface PixelBackdropProps {
    theme: StudioTheme;
    origin?: InfectionOrigin;
}
export const PixelBackdrop: React.FC<PixelBackdropProps> = React.memo(({ theme, origin = 'center' }) => {
    const canvasRef = useRef<HTMLCanvasElement | null>(null);
    const hasInfectedRef = useRef<boolean>(false);
    useLayoutEffect(() => {
        const canvas = canvasRef.current;
        const backdropEl = canvas?.parentElement;
        if (!canvas || !backdropEl)
            return;
        if (hasInfectedRef.current || prefersReducedMotion()) {
            backdropEl.dataset.settled = 'true';
            releaseCanvas(canvas);
            return;
        }
        hasInfectedRef.current = true;
        backdropEl.dataset.settled = 'false';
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
        const veilColor = getStudioThemeTokens(theme).modalOverlay;
        const cell = vw < 640 ? 16 : 22;
        const cols = Math.ceil(vw / cell);
        const rows = Math.ceil(vh / cell);
        const thresholds = precomputeThresholds(cols, rows, origin, 43);
        const duration = 320;
        const totalSteps = 10;
        let startTime = 0;
        let lastStep = -1;
        let prevP = -1;
        let rafId = 0;
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        ctx.clearRect(0, 0, vw, vh);
        ctx.fillStyle = veilColor;
        const settle = () => {
            backdropEl.dataset.settled = 'true';
            releaseCanvas(canvas);
        };
        const tick = (now: number) => {
            if (startTime === 0)
                startTime = now;
            const raw = Math.min(1, Math.max(0, (now - startTime) / duration));
            const contagion = Math.pow(raw, 1.2);
            const stepIdx = raw >= 1 ? totalSteps : Math.floor(contagion * totalSteps);
            if (stepIdx !== lastStep) {
                lastStep = stepIdx;
                if (stepIdx >= totalSteps) {
                    settle();
                }
                else {
                    const p = (stepIdx + 0.5) / totalSteps;
                    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
                    ctx.fillStyle = veilColor;
                    let idx = 0;
                    for (let gy = 0; gy < rows; gy++) {
                        const py = gy * cell;
                        for (let gx = 0; gx < cols; gx++, idx++) {
                            const t = thresholds[idx];
                            if (t > prevP && t <= p) {
                                ctx.fillRect(gx * cell, py, cell, cell);
                            }
                        }
                    }
                    prevP = p;
                }
            }
            if (raw < 1) {
                rafId = requestAnimationFrame(tick);
            }
            else {
                settle();
                rafId = 0;
            }
        };
        rafId = requestAnimationFrame(tick);
        return () => {
            if (rafId)
                cancelAnimationFrame(rafId);
            releaseCanvas(canvas);
        };
    }, [theme, origin]);
    return (<canvas ref={canvasRef} className="modal-backdrop-canvas" aria-hidden="true"/>);
});
PixelBackdrop.displayName = 'PixelBackdrop';
