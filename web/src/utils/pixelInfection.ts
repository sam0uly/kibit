import { useEffect, useRef } from 'react';
import { hash2D, prefersReducedMotion } from './pixelMath';
export type InfectionOrigin = 'center' | 'radial' | 'top' | 'bottom' | 'left' | 'right' | 'edges' | 'scatter';
export interface PixelSurfaceInfectionHandle {
    setProgress: (progress: number, origin?: InfectionOrigin) => void;
}
function smoothClusterNoise(x: number, y: number, seed: number): number {
    const ix = Math.floor(x);
    const iy = Math.floor(y);
    const fx = x - ix;
    const fy = y - iy;
    const ux = fx * fx * (3 - 2 * fx);
    const uy = fy * fy * (3 - 2 * fy);
    const a = hash2D(ix, iy, seed);
    const b = hash2D(ix + 1, iy, seed);
    const c = hash2D(ix, iy + 1, seed);
    const d = hash2D(ix + 1, iy + 1, seed);
    return a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy;
}
export function infectionThreshold(gx: number, gy: number, cols: number, rows: number, origin: InfectionOrigin, seed: number): number {
    const nx = cols > 1 ? gx / (cols - 1) : 0.5;
    const ny = rows > 1 ? gy / (rows - 1) : 0.5;
    let originBias = 0.5;
    let biasWeight = 0.44;
    let clusterWeight = 0.36;
    let sporeWeight = 0.2;
    switch (origin) {
        case 'left':
            originBias = nx;
            break;
        case 'right':
            originBias = 1 - nx;
            break;
        case 'top':
            originBias = ny;
            break;
        case 'bottom':
            originBias = 1 - ny;
            break;
        case 'edges': {
            const edgeDist = Math.min(nx, 1 - nx, ny, 1 - ny) * 2;
            originBias = Math.min(1, edgeDist);
            biasWeight = 0.66;
            clusterWeight = 0.22;
            sporeWeight = 0.12;
            break;
        }
        case 'radial': {
            const d = Math.hypot((nx - 0.5) * 1.08, (ny - 0.5) * 1.08);
            originBias = Math.min(1, d * 1.42);
            biasWeight = 0.62;
            clusterWeight = 0.24;
            sporeWeight = 0.14;
            break;
        }
        case 'scatter': {
            const s1x = 0.18 + hash2D(1, 2, seed) * 0.24;
            const s1y = 0.2 + hash2D(3, 4, seed) * 0.25;
            const s2x = 0.58 + hash2D(5, 6, seed) * 0.26;
            const s2y = 0.28 + hash2D(7, 8, seed) * 0.28;
            const s3x = 0.34 + hash2D(9, 10, seed) * 0.36;
            const s3y = 0.65 + hash2D(11, 12, seed) * 0.24;
            const d1 = Math.hypot((nx - s1x) * 1.15, ny - s1y);
            const d2 = Math.hypot((nx - s2x) * 1.15, ny - s2y);
            const d3 = Math.hypot((nx - s3x) * 1.15, ny - s3y);
            originBias = Math.min(1, Math.min(d1, d2, d3) * 1.85);
            break;
        }
        case 'center':
        default: {
            const cx1 = 0.44 + hash2D(2, 5, seed) * 0.12;
            const cy1 = 0.42 + hash2D(6, 3, seed) * 0.12;
            const cx2 = 0.56 - hash2D(4, 7, seed) * 0.12;
            const cy2 = 0.58 - hash2D(8, 1, seed) * 0.12;
            const d1 = Math.hypot(nx - cx1, ny - cy1);
            const d2 = Math.hypot(nx - cx2, ny - cy2);
            originBias = Math.min(1, Math.min(d1, d2) * 1.52);
            break;
        }
    }
    const macro = smoothClusterNoise(gx / 3.4, gy / 3.4, seed + 17);
    const micro = smoothClusterNoise(gx / 1.65, gy / 1.65, seed + 53);
    const cluster = macro * 0.64 + micro * 0.36;
    const spore = hash2D(gx, gy, seed + 97);
    const raw = originBias * biasWeight + cluster * clusterWeight + spore * sporeWeight;
    return Math.max(0.015, Math.min(0.985, raw));
}
export function precomputeThresholds(cols: number, rows: number, origin: InfectionOrigin, seed: number): Float32Array {
    const table = new Float32Array(cols * rows);
    let idx = 0;
    for (let y = 0; y < rows; y++) {
        for (let x = 0; x < cols; x++) {
            table[idx++] = infectionThreshold(x, y, cols, rows, origin, seed);
        }
    }
    return table;
}
export function buildInfectionMaskUrl(cols: number, rows: number, progress: number, thresholds: Float32Array): string | null {
    if (progress >= 0.995)
        return null;
    if (progress <= 0.005) {
        return `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 ${cols} ${rows}' preserveAspectRatio='none'%3E%3C/svg%3E")`;
    }
    let path = '';
    for (let y = 0; y < rows; y++) {
        const rowOff = y * cols;
        let runStart = -1;
        for (let x = 0; x <= cols; x++) {
            const infected = x < cols && progress >= thresholds[rowOff + x];
            if (infected && runStart < 0) {
                runStart = x;
            }
            else if (!infected && runStart >= 0) {
                const w = x - runStart;
                path += `M${runStart},${y}h${w}v1h-${w}z`;
                runStart = -1;
            }
        }
    }
    if (!path) {
        return `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 ${cols} ${rows}' preserveAspectRatio='none'%3E%3C/svg%3E")`;
    }
    return `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 ${cols} ${rows}' preserveAspectRatio='none' shape-rendering='crispEdges'%3E%3Cpath fill='%23fff' d='${path}'/%3E%3C/svg%3E")`;
}
export interface UsePixelInfectionOptions {
    surfaceRef?: React.RefObject<PixelSurfaceInfectionHandle | null>;
    contentRef?: React.RefObject<HTMLElement | null>;
    origin?: InfectionOrigin;
    seed?: number;
    duration?: number;
    delay?: number;
    maskCell?: number;
    textLag?: number;
    triggerKey?: string | number;
    enabled?: boolean;
}
export function usePixelInfection({ surfaceRef, contentRef, origin = 'center', seed = 11, duration = 340, delay = 0, maskCell = 10, textLag = 0.14, triggerKey = 0, enabled = true }: UsePixelInfectionOptions): void {
    const rafRef = useRef<number>(0);
    useEffect(() => {
        const clearMask = (el: HTMLElement | null) => {
            if (!el)
                return;
            el.style.maskImage = '';
            el.style.webkitMaskImage = '';
            el.style.maskSize = '';
            el.style.webkitMaskSize = '';
            el.style.maskRepeat = '';
            el.style.webkitMaskRepeat = '';
        };
        if (!enabled || prefersReducedMotion()) {
            surfaceRef?.current?.setProgress(1, origin);
            clearMask(contentRef?.current ?? null);
            return;
        }
        const startTime = performance.now() + delay;
        const totalSteps = Math.max(9, Math.round(duration / 36));
        let lastStep = -2;
        let maskCols = 0;
        let maskRows = 0;
        let maskTable: Float32Array | null = null;
        const initMaskTable = (el: HTMLElement) => {
            const rect = el.getBoundingClientRect();
            const w = Math.max(16, Math.round(rect.width));
            const h = Math.max(12, Math.round(rect.height));
            maskCols = Math.max(6, Math.min(48, Math.ceil(w / maskCell)));
            maskRows = Math.max(3, Math.min(48, Math.ceil(h / maskCell)));
            maskTable = precomputeThresholds(maskCols, maskRows, origin, seed + 3);
        };
        const applyProgress = (p: number) => {
            surfaceRef?.current?.setProgress(p, origin);
            const el = contentRef?.current ?? null;
            if (!el)
                return;
            const textP = Math.max(0, Math.min(1, (p - textLag) / Math.max(0.1, 1 - textLag)));
            if (textP >= 0.995) {
                clearMask(el);
                return;
            }
            if (!maskTable)
                initMaskTable(el);
            const maskUrl = buildInfectionMaskUrl(maskCols, maskRows, textP, maskTable!);
            if (maskUrl) {
                el.style.maskImage = maskUrl;
                el.style.webkitMaskImage = maskUrl;
                el.style.maskSize = '100% 100%';
                el.style.webkitMaskSize = '100% 100%';
                el.style.maskRepeat = 'no-repeat';
                el.style.webkitMaskRepeat = 'no-repeat';
            }
            else {
                clearMask(el);
            }
        };
        applyProgress(0);
        const tick = (now: number) => {
            const elapsed = now - startTime;
            if (elapsed <= 0) {
                rafRef.current = requestAnimationFrame(tick);
                return;
            }
            const raw = Math.min(1, elapsed / duration);
            const contagion = Math.pow(raw, 1.25);
            const stepIdx = raw >= 1 ? totalSteps : Math.floor(contagion * totalSteps);
            if (stepIdx !== lastStep) {
                lastStep = stepIdx;
                const p = stepIdx >= totalSteps ? 1 : (stepIdx + 0.5) / totalSteps;
                applyProgress(p);
            }
            if (raw < 1) {
                rafRef.current = requestAnimationFrame(tick);
            }
            else {
                applyProgress(1);
                maskTable = null;
                rafRef.current = 0;
            }
        };
        rafRef.current = requestAnimationFrame(tick);
        return () => {
            if (rafRef.current) {
                cancelAnimationFrame(rafRef.current);
                rafRef.current = 0;
            }
            maskTable = null;
        };
    }, [surfaceRef, contentRef, origin, seed, duration, delay, maskCell, textLag, triggerKey, enabled]);
}
