import React, { useCallback, useEffect, useImperativeHandle, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { computeAgentFrame, computeEyeOffset, type AgentIconData, type AgentState, type PixelFlavor, type RenderedPixel } from 'kibit/core';
import { getDudeNormalName } from '../data/dudeNames';
import { getPixelGridMetrics, getStudioThemeTokens, resolveSharedTransitionStart, THEME_SYNC, type StudioTheme } from '../styles/themeTokens';
import { infectionThreshold, precomputeThresholds } from '../utils/pixelInfection';
import { BAYER_4X4, hash2D, prefersReducedMotion, releaseCanvas, seededRand } from '../utils/pixelMath';
const SPRITE_WORLD_SIZE = 64;
const HIT_HALF_W = 58;
const HIT_HALF_H = 62;
const MARGIN_X = 140;
const MARGIN_Y = 128;
export interface SpecimenPlacement {
    icon: AgentIconData;
    cx: number;
    cy: number;
}
interface ConstellationLayout {
    placements: SpecimenPlacement[];
    worldWidth: number;
    worldHeight: number;
    initialFocusX: number;
    initialFocusY: number;
}
function buildWeirdConstellation(icons: readonly AgentIconData[]): ConstellationLayout {
    const count = icons.length;
    if (count === 0) {
        return {
            placements: [],
            worldWidth: 600,
            worldHeight: 400,
            initialFocusX: 300,
            initialFocusY: 200
        };
    }
    const pts: Array<{
        x: number;
        y: number;
    }> = [];
    if (count <= 26) {
        const goldenAngle = Math.PI * (3 - Math.sqrt(5));
        const spread = 88;
        for (let i = 0; i < count; i++) {
            const r = spread * Math.sqrt(i + 0.65);
            const theta = i * goldenAngle + 0.35;
            const jitterX = (seededRand(i * 13 + 5) - 0.5) * 26;
            const jitterY = (seededRand(i * 29 + 11) - 0.5) * 26;
            pts.push({
                x: Math.cos(theta) * r * 1.24 + jitterX,
                y: Math.sin(theta) * r * 0.94 + jitterY
            });
        }
    }
    else {
        const cols = Math.ceil(Math.sqrt(count * 1.52));
        const pitchX = 152;
        const pitchY = 144;
        for (let i = 0; i < count; i++) {
            const col = i % cols;
            const row = Math.floor(i / cols);
            const staggerX = (row % 2) * (pitchX * 0.48);
            const waveY = Math.sin(col * 0.62 + row * 0.25) * 32;
            const waveX = Math.cos(row * 0.7 + col * 0.18) * 26;
            const jx = (seededRand(i * 17 + 3) - 0.5) * 44;
            const jy = (seededRand(i * 31 + 9) - 0.5) * 40;
            pts.push({
                x: col * pitchX + staggerX + waveX + jx,
                y: row * pitchY + waveY + jy
            });
        }
    }
    const minDist = 132;
    const minDistSq = minDist * minDist;
    for (let pass = 0; pass < 4; pass++) {
        for (let i = 0; i < pts.length; i++) {
            for (let j = i + 1; j < pts.length; j++) {
                const dx = pts[j].x - pts[i].x;
                const dy = pts[j].y - pts[i].y;
                const dSq = dx * dx + dy * dy;
                if (dSq > 0 && dSq < minDistSq) {
                    const d = Math.sqrt(dSq);
                    const push = (minDist - d) * 0.52;
                    const nx = dx / d;
                    const ny = dy / d;
                    pts[i].x -= nx * push;
                    pts[i].y -= ny * push;
                    pts[j].x += nx * push;
                    pts[j].y += ny * push;
                }
            }
        }
    }
    let minX = Infinity;
    let maxX = -Infinity;
    let minY = Infinity;
    let maxY = -Infinity;
    for (const p of pts) {
        if (p.x < minX)
            minX = p.x;
        if (p.x > maxX)
            maxX = p.x;
        if (p.y < minY)
            minY = p.y;
        if (p.y > maxY)
            maxY = p.y;
    }
    const worldWidth = Math.ceil(maxX - minX + MARGIN_X * 2);
    const worldHeight = Math.ceil(maxY - minY + MARGIN_Y * 2);
    const placements: SpecimenPlacement[] = icons.map((icon, i) => ({
        icon,
        cx: Math.round(pts[i].x - minX + MARGIN_X),
        cy: Math.round(pts[i].y - minY + MARGIN_Y)
    }));
    return {
        placements,
        worldWidth,
        worldHeight,
        initialFocusX: worldWidth / 2,
        initialFocusY: worldHeight / 2
    };
}
const MAX_SPRITE_CACHE = 768;
const MAX_AURA_CACHE = 64;
const MAX_PEDESTAL_CACHE = 8;
const spriteCache = new Map<string, HTMLCanvasElement>();
const auraCache = new Map<string, HTMLCanvasElement>();
const pedestalCache = new Map<string, HTMLCanvasElement>();
function touchLru<V>(map: Map<string, V>, key: string): V | undefined {
    const val = map.get(key);
    if (val !== undefined) {
        map.delete(key);
        map.set(key, val);
    }
    return val;
}
function setLruCanvas(map: Map<string, HTMLCanvasElement>, key: string, canvas: HTMLCanvasElement, maxSize: number): void {
    if (map.size >= maxSize && !map.has(key)) {
        const oldestKey = map.keys().next().value;
        if (oldestKey !== undefined) {
            releaseCanvas(map.get(oldestKey));
            map.delete(oldestKey);
        }
    }
    map.set(key, canvas);
}
function evictOtherFlavors(keepFlavor: PixelFlavor): void {
    const suffix = `|${keepFlavor}`;
    for (const [key, canvas] of spriteCache) {
        if (!key.endsWith(suffix)) {
            releaseCanvas(canvas);
            spriteCache.delete(key);
        }
    }
}
function getStaticSpriteCanvas(icon: AgentIconData, flavor: PixelFlavor): HTMLCanvasElement {
    const key = `${icon.id}|${flavor}`;
    const cached = touchLru(spriteCache, key);
    if (cached)
        return cached;
    const off = document.createElement('canvas');
    off.width = 32;
    off.height = 32;
    const ctx = off.getContext('2d');
    if (ctx) {
        ctx.imageSmoothingEnabled = false;
        const pixels = computeAgentFrame(icon, {
            size: 32,
            state: 'idle',
            flavor,
            eyeTrack: false,
            time: 0
        });
        for (let i = 0; i < pixels.length; i++) {
            const px = pixels[i];
            const pw = px.width ?? px.size;
            const ph = px.height ?? px.size;
            const x0 = Math.round(px.drawX * 2);
            const y0 = Math.round(px.drawY * 2);
            const x1 = Math.round((px.drawX + pw) * 2);
            const y1 = Math.round((px.drawY + ph) * 2);
            ctx.globalAlpha = px.opacity;
            ctx.fillStyle = px.fill;
            ctx.fillRect(x0, y0, Math.max(1, x1 - x0), Math.max(1, y1 - y0));
        }
        ctx.globalAlpha = 1;
    }
    setLruCanvas(spriteCache, key, off, MAX_SPRITE_CACHE);
    return off;
}
function getBayerAuraCanvas(color: string): HTMLCanvasElement {
    const cached = touchLru(auraCache, color);
    if (cached)
        return cached;
    const size = 24;
    const off = document.createElement('canvas');
    off.width = size;
    off.height = size;
    const ctx = off.getContext('2d');
    if (ctx) {
        ctx.fillStyle = color;
        const half = (size - 1) / 2;
        const maxR = size * 0.49;
        for (let y = 0; y < size; y++) {
            for (let x = 0; x < size; x++) {
                const dist = Math.hypot(x - half, y - half);
                const norm = 1 - dist / maxR;
                if (norm <= 0)
                    continue;
                const intensity = Math.pow(norm, 1.35) * 0.88;
                const threshold = (BAYER_4X4[y & 3][x & 3] + 0.5) / 16;
                if (intensity > threshold) {
                    ctx.fillRect(x, y, 1, 1);
                }
            }
        }
    }
    setLruCanvas(auraCache, color, off, MAX_AURA_CACHE);
    return off;
}
function getPedestalCanvas(color: string): HTMLCanvasElement {
    const cached = touchLru(pedestalCache, color);
    if (cached)
        return cached;
    const w = 18;
    const h = 5;
    const off = document.createElement('canvas');
    off.width = w;
    off.height = h;
    const ctx = off.getContext('2d');
    if (ctx) {
        ctx.fillStyle = color;
        const cx = (w - 1) / 2;
        const cy = (h - 1) / 2;
        for (let y = 0; y < h; y++) {
            for (let x = 0; x < w; x++) {
                const rx = (x - cx) / (w * 0.48);
                const ry = (y - cy) / (h * 0.48);
                const d = rx * rx + ry * ry;
                if (d > 1)
                    continue;
                const intensity = (1 - d) * 0.92;
                const threshold = (BAYER_4X4[y & 3][x & 3] + 0.5) / 16;
                if (intensity > threshold) {
                    ctx.fillRect(x, y, 1, 1);
                }
            }
        }
    }
    setLruCanvas(pedestalCache, color, off, MAX_PEDESTAL_CACHE);
    return off;
}
function drawCross(ctx: CanvasRenderingContext2D, cx: number, cy: number, arm: number): void {
    ctx.fillRect(cx - arm, cy, arm * 2 + 1, 1);
    ctx.fillRect(cx, cy - arm, 1, arm * 2 + 1);
}
function drawLiveSprite(ctx: CanvasRenderingContext2D, icon: AgentIconData, flavor: PixelFlavor, state: AgentState, hovered: boolean, eyeOffset: {
    x: number;
    y: number;
}, time: number, drawX: number, drawY: number, drawSize: number) {
    const pixels = computeAgentFrame(icon, {
        size: 64,
        state,
        flavor,
        eyeTrack: true,
        eyeOffset,
        hoverEffect: icon.defaultHover,
        hovered,
        time
    });
    const unit = drawSize / 16;
    for (let i = 0; i < pixels.length; i++) {
        const px = pixels[i];
        const pw = px.width ?? px.size;
        const ph = px.height ?? px.size;
        const x0 = Math.round(drawX + px.drawX * unit);
        const y0 = Math.round(drawY + px.drawY * unit);
        const x1 = Math.round(drawX + (px.drawX + pw) * unit);
        const y1 = Math.round(drawY + (px.drawY + ph) * unit);
        if (px.opacity < 1)
            ctx.globalAlpha = px.opacity;
        ctx.fillStyle = px.fill;
        ctx.fillRect(x0, y0, Math.max(1, x1 - x0), Math.max(1, y1 - y0));
        if (px.opacity < 1)
            ctx.globalAlpha = 1;
    }
}
const transientPixelCache = new Map<string, RenderedPixel[]>();
function getIdlePixels(icon: AgentIconData, flavor: PixelFlavor): RenderedPixel[] {
    const key = `${icon.id}|${flavor}`;
    let cached = transientPixelCache.get(key);
    if (!cached) {
        cached = computeAgentFrame(icon, {
            size: 64,
            state: 'idle',
            flavor,
            eyeTrack: false,
            time: 0
        });
        transientPixelCache.set(key, cached);
    }
    return cached;
}
const SPRITE_GRID_BANK_SIZE = 16;
const spriteGridBank: Array<Float32Array | null> = new Array(SPRITE_GRID_BANK_SIZE).fill(null);
function getSpriteThresholdGrid(seed: number): Float32Array {
    const slot = ((seed % SPRITE_GRID_BANK_SIZE) + SPRITE_GRID_BANK_SIZE) % SPRITE_GRID_BANK_SIZE;
    let grid = spriteGridBank[slot];
    if (!grid) {
        grid = precomputeThresholds(16, 16, 'scatter', slot * 13 + 7);
        spriteGridBank[slot] = grid;
    }
    return grid;
}
function drawInfectingSprite(ctx: CanvasRenderingContext2D, icon: AgentIconData, flavor: PixelFlavor, state: AgentState, time: number, drawX: number, drawY: number, drawSize: number, localP: number, dudeSeed: number) {
    const pixels = state === 'idle'
        ? getIdlePixels(icon, flavor)
        : computeAgentFrame(icon, {
            size: 64,
            state,
            flavor,
            eyeTrack: false,
            time
        });
    const steppedP = localP >= 0.99 ? 1 : Math.floor(localP * 11) / 11 + 0.04;
    const unit = drawSize / 16;
    const grid = getSpriteThresholdGrid(dudeSeed);
    for (let p = 0; p < pixels.length; p++) {
        const px = pixels[p];
        const gx = Math.max(0, Math.min(15, Math.floor(px.drawX)));
        const gy = Math.max(0, Math.min(15, Math.floor(px.drawY)));
        if (steppedP < grid[gy * 16 + gx])
            continue;
        const pw = px.width ?? px.size;
        const ph = px.height ?? px.size;
        const x0 = Math.round(drawX + px.drawX * unit);
        const y0 = Math.round(drawY + px.drawY * unit);
        const x1 = Math.round(drawX + (px.drawX + pw) * unit);
        const y1 = Math.round(drawY + (px.drawY + ph) * unit);
        if (px.opacity < 1)
            ctx.globalAlpha = px.opacity;
        ctx.fillStyle = px.fill;
        ctx.fillRect(x0, y0, Math.max(1, x1 - x0), Math.max(1, y1 - y0));
        if (px.opacity < 1)
            ctx.globalAlpha = 1;
    }
}
function drawInfectingLabel(ctx: CanvasRenderingContext2D, text: string, sx: number, labelY: number, fontSize: number, ink: string, textP: number, seed: number) {
    if (textP <= 0.02)
        return;
    if (textP >= 0.98) {
        ctx.fillStyle = ink;
        ctx.fillText(text, sx, labelY);
        return;
    }
    const stepped = Math.floor(textP * 9) / 9 + 0.04;
    const tw = Math.ceil(ctx.measureText(text).width) + 6;
    const th = fontSize + 6;
    const block = Math.max(3, Math.round(fontSize * 0.28));
    const cols = Math.max(4, Math.ceil(tw / block));
    const rows = Math.max(3, Math.ceil(th / block));
    const left = Math.round(sx - (cols * block) / 2);
    const top = Math.round(labelY - (rows * block) / 2);
    ctx.save();
    ctx.beginPath();
    for (let cy = 0; cy < rows; cy++) {
        for (let cx = 0; cx < cols; cx++) {
            if (stepped >= infectionThreshold(cx, cy, cols, rows, 'scatter', seed)) {
                ctx.rect(left + cx * block, top + cy * block, block, block);
            }
        }
    }
    ctx.clip();
    ctx.fillStyle = ink;
    ctx.fillText(text, sx, labelY);
    ctx.restore();
}
let morphScratchCanvas: HTMLCanvasElement | null = null;
function releaseMorphScratch(): void {
    releaseCanvas(morphScratchCanvas);
    morphScratchCanvas = null;
}
function drawMorphingSprite(ctx: CanvasRenderingContext2D, icon: AgentIconData, oldFlavor: PixelFlavor, newFlavor: PixelFlavor, drawX: number, drawY: number, drawSize: number, localP: number, dudeSeed: number) {
    const oldCanvas = getStaticSpriteCanvas(icon, oldFlavor);
    const newCanvas = getStaticSpriteCanvas(icon, newFlavor);
    if (localP <= 0.01) {
        ctx.drawImage(oldCanvas, drawX, drawY, drawSize, drawSize);
        return;
    }
    if (localP >= 0.99) {
        ctx.drawImage(newCanvas, drawX, drawY, drawSize, drawSize);
        return;
    }
    if (!morphScratchCanvas) {
        morphScratchCanvas = document.createElement('canvas');
        morphScratchCanvas.width = 32;
        morphScratchCanvas.height = 32;
    }
    const sctx = morphScratchCanvas.getContext('2d');
    if (!sctx) {
        ctx.drawImage(newCanvas, drawX, drawY, drawSize, drawSize);
        return;
    }
    sctx.imageSmoothingEnabled = false;
    sctx.clearRect(0, 0, 32, 32);
    sctx.drawImage(oldCanvas, 0, 0);
    const steppedP = Math.floor(localP * 11) / 11 + 0.04;
    const grid = getSpriteThresholdGrid(dudeSeed);
    let idx = 0;
    for (let gy = 0; gy < 16; gy++) {
        const sy = gy * 2;
        for (let gx = 0; gx < 16; gx++, idx++) {
            if (steppedP < grid[idx])
                continue;
            const sx = gx * 2;
            sctx.clearRect(sx, sy, 2, 2);
            sctx.drawImage(newCanvas, sx, sy, 2, 2, sx, sy, 2, 2);
        }
    }
    ctx.drawImage(morphScratchCanvas, drawX, drawY, drawSize, drawSize);
}
function drawMorphingLabel(ctx: CanvasRenderingContext2D, text: string, sx: number, labelY: number, fontSize: number, oldInk: string, newInk: string, p: number, seed: number) {
    if (p <= 0.02) {
        ctx.fillStyle = oldInk;
        ctx.fillText(text, sx, labelY);
        return;
    }
    if (p >= 0.98) {
        ctx.fillStyle = newInk;
        ctx.fillText(text, sx, labelY);
        return;
    }
    const stepped = Math.floor(p * 10) / 10 + 0.04;
    const tw = Math.ceil(ctx.measureText(text).width) + 6;
    const th = fontSize + 6;
    const block = Math.max(3, Math.round(fontSize * 0.28));
    const cols = Math.max(4, Math.ceil(tw / block));
    const rows = Math.max(3, Math.ceil(th / block));
    const left = Math.round(sx - (cols * block) / 2);
    const top = Math.round(labelY - (rows * block) / 2);
    ctx.save();
    ctx.beginPath();
    for (let cy = 0; cy < rows; cy++) {
        for (let cx = 0; cx < cols; cx++) {
            if (stepped < infectionThreshold(cx, cy, cols, rows, 'scatter', seed)) {
                ctx.rect(left + cx * block, top + cy * block, block, block);
            }
        }
    }
    ctx.clip();
    ctx.fillStyle = oldInk;
    ctx.fillText(text, sx, labelY);
    ctx.restore();
    ctx.save();
    ctx.beginPath();
    for (let cy = 0; cy < rows; cy++) {
        for (let cx = 0; cx < cols; cx++) {
            if (stepped >= infectionThreshold(cx, cy, cols, rows, 'scatter', seed)) {
                ctx.rect(left + cx * block, top + cy * block, block, block);
            }
        }
    }
    ctx.clip();
    ctx.fillStyle = newInk;
    ctx.fillText(text, sx, labelY);
    ctx.restore();
}
export interface DragStageHandle {
    setZoomDelta: (delta: number) => void;
    fitAll: () => void;
    recenter: () => void;
}
export interface DragStageProps {
    icons: readonly AgentIconData[];
    categoryKey: string;
    globalState: AgentState;
    globalFlavor: PixelFlavor;
    theme: StudioTheme;
    modalOpen: boolean;
    onSelectIcon: (icon: AgentIconData) => void;
    onZoomChange: (zoom: number) => void;
}
export const DragStage = React.forwardRef<DragStageHandle, DragStageProps>(({ icons, categoryKey, globalState, globalFlavor, theme, modalOpen, onSelectIcon, onZoomChange }, ref) => {
    const stageRef = useRef<HTMLDivElement | null>(null);
    const canvasRef = useRef<HTMLCanvasElement | null>(null);
    const ctxRef = useRef<CanvasRenderingContext2D | null>(null);
    const layout = useMemo(() => buildWeirdConstellation(icons), [icons]);
    const viewport = useRef({
        w: typeof window !== 'undefined' ? window.innerWidth : 1280,
        h: typeof window !== 'undefined' ? window.innerHeight : 720,
        dpr: typeof window !== 'undefined' ? Math.min(window.devicePixelRatio || 1, 2) : 1
    });
    const cam = useRef({
        x: 0,
        y: 0,
        scale: 1,
        vx: 0,
        vy: 0,
        targetX: null as number | null,
        targetY: null as number | null,
        targetScale: null as number | null
    });
    const pointer = useRef({
        x: -9999,
        y: -9999,
        smoothX: -9999,
        smoothY: -9999,
        active: false
    });
    const activePointers = useRef<Map<number, {
        x: number;
        y: number;
    }>>(new Map());
    const pinch = useRef<{
        dist: number;
        midX: number;
        midY: number;
    } | null>(null);
    const drag = useRef({
        active: false,
        pointerId: -1,
        lastX: 0,
        lastY: 0,
        lastTime: 0,
        distance: 0,
        moved: false
    });
    const hoveredRef = useRef<SpecimenPlacement | null>(null);
    const [hoveredId, setHoveredId] = useState<string>('');
    const [isDragging, setIsDragging] = useState(false);
    const stateRef = useRef({
        layout,
        globalState,
        globalFlavor,
        theme,
        modalOpen
    });
    const rafIdRef = useRef<number>(0);
    const animStartRef = useRef<number>(performance.now());
    const lastReportedZoom = useRef<number>(1);
    const introRef = useRef({
        active: !prefersReducedMotion(),
        start: 0,
        duration: 960,
        seed: 19,
        hasMounted: false
    });
    const morphRef = useRef({
        active: false,
        start: 0,
        duration: THEME_SYNC.wallDuration as number,
        seed: 31,
        prevFlavor: globalFlavor,
        prevTheme: theme,
        kind: 'flavor' as 'flavor' | 'theme'
    });
    const lastVisualRef = useRef({ flavor: globalFlavor, theme });
    const emitZoom = useCallback((scale: number) => {
        const rounded = Math.round(scale * 100);
        if (rounded !== lastReportedZoom.current) {
            lastReportedZoom.current = rounded;
            onZoomChange(scale);
        }
    }, [onZoomChange]);
    const getBounds = useCallback((scale: number, lay: ConstellationLayout) => {
        const { w: vw, h: vh } = viewport.current;
        const scaledW = lay.worldWidth * scale;
        const scaledH = lay.worldHeight * scale;
        const padX = Math.max(48, vw * 0.06);
        const padY = Math.max(68, vh * 0.09);
        let minX: number;
        let maxX: number;
        if (scaledW + padX * 2 <= vw) {
            const cx = (vw - scaledW) / 2;
            minX = cx - 44;
            maxX = cx + 44;
        }
        else {
            minX = vw - scaledW - padX;
            maxX = padX;
        }
        let minY: number;
        let maxY: number;
        if (scaledH + padY * 2 <= vh) {
            const cy = (vh - scaledH) / 2;
            minY = cy - 36;
            maxY = cy + 36;
        }
        else {
            minY = vh - scaledH - padY;
            maxY = padY;
        }
        return { minX, maxX, minY, maxY, vw, vh };
    }, []);
    const hitTest = useCallback((stageX: number, stageY: number): SpecimenPlacement | null => {
        const c = cam.current;
        const wx = (stageX - c.x) / c.scale;
        const wy = (stageY - c.y) / c.scale;
        const placements = stateRef.current.layout.placements;
        let best: SpecimenPlacement | null = null;
        let bestDistSq = Infinity;
        for (let i = 0; i < placements.length; i++) {
            const pl = placements[i];
            const dx = wx - pl.cx;
            const dy = wy - pl.cy;
            if (Math.abs(dx) <= HIT_HALF_W && Math.abs(dy) <= HIT_HALF_H) {
                const dSq = dx * dx + dy * dy;
                if (dSq < bestDistSq) {
                    bestDistSq = dSq;
                    best = pl;
                }
            }
        }
        return best;
    }, []);
    const drawFrame = useCallback((now: number) => {
        const canvas = canvasRef.current;
        if (!canvas)
            return;
        const ctx = ctxRef.current ?? (ctxRef.current = canvas.getContext('2d', { alpha: true }));
        if (!ctx)
            return;
        const { w: vw, h: vh, dpr } = viewport.current;
        const { layout: lay, globalState: gState, globalFlavor: gFlavor, theme: th, modalOpen: isModal } = stateRef.current;
        const c = cam.current;
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        ctx.clearRect(0, 0, vw, vh);
        ctx.imageSmoothingEnabled = false;
        const tokens = getStudioThemeTokens(th);
        const accentColor = tokens.accent;
        const labelInk = tokens.labelInk;
        const normalInk = tokens.normalInk;
        const labelInvBg = tokens.labelInvBg;
        const labelInvInk = tokens.labelInvInk;
        const pedestalInk = tokens.pedestalInk;
        const pedDefault = getPedestalCanvas(pedestalInk);
        const pedHover = getPedestalCanvas(accentColor);
        const scale = c.scale;
        const spritePx = Math.max(16, Math.round((SPRITE_WORLD_SIZE * scale) / 16) * 16);
        const auraPx = Math.round(108 * scale);
        const pedW = Math.round(62 * scale);
        const pedH = Math.max(4, Math.round((pedW * 5) / 18));
        const marginWorld = 120;
        const viewMinX = -c.x / scale - marginWorld;
        const viewMaxX = (vw - c.x) / scale + marginWorld;
        const viewMinY = -c.y / scale - marginWorld;
        const viewMaxY = (vh - c.y) / scale + marginWorld;
        const spotActive = pointer.current.active && !isModal;
        const spotWorldX = (pointer.current.smoothX - c.x) / scale;
        const spotWorldY = (pointer.current.smoothY - c.y) / scale;
        const innerR = 115 / Math.max(0.45, Math.min(1, scale));
        const outerR = 275 / Math.max(0.45, Math.min(1, scale));
        const hovered = hoveredRef.current;
        const elapsed = (now - animStartRef.current) / 1000;
        const intro = introRef.current;
        const introActive = intro.active && intro.start > 0;
        const gElapsed = introActive
            ? Math.max(0, Math.min(1, (now - intro.start) / intro.duration))
            : 1;
        const morph = morphRef.current;
        const morphActive = !introActive && morph.active;
        const morphElapsed = morphActive
            ? morph.start > 0
                ? Math.max(0, Math.min(1, (now - morph.start) / morph.duration))
                : 0
            : 1;
        const oldLabelInk = morphActive ? getStudioThemeTokens(morph.prevTheme).labelInk : labelInk;
        const wallInset = getPixelGridMetrics(vw).edgeDepth;
        const wallInsetX = wallInset;
        const wallInsetY = wallInset;
        const wallSpanX = Math.max(1, vw * 0.5 - wallInset);
        const wallSpanY = Math.max(1, vh * 0.5 - wallInset);
        const velSpeed = Math.hypot(c.vx, c.vy);
        const velEye = velSpeed > 6
            ? {
                x: Math.abs(c.vx) > 2.5 ? Math.sign(c.vx) : 0,
                y: Math.abs(c.vy) > 2.5 ? Math.sign(c.vy) : 0
            }
            : null;
        const showLabels = scale >= 0.42;
        const fontSize = Math.max(12, Math.min(16, Math.round(13.5 * scale)));
        const mainLabelFont = `500 ${fontSize}px ${tokens.fontPixel}`;
        if (showLabels) {
            ctx.font = mainLabelFont;
            const ctxWithSpacing = ctx as CanvasRenderingContext2D & {
                letterSpacing?: string;
            };
            if ('letterSpacing' in ctxWithSpacing) {
                ctxWithSpacing.letterSpacing = `${(0.025 * fontSize).toFixed(2)}px`;
            }
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
        }
        const placements = lay.placements;
        for (let i = 0; i < placements.length; i++) {
            const pl = placements[i];
            if (pl.cx < viewMinX || pl.cx > viewMaxX || pl.cy < viewMinY || pl.cy > viewMaxY) {
                continue;
            }
            const sx = Math.round(pl.cx * scale + c.x);
            const sy = Math.round(pl.cy * scale + c.y);
            if (introActive) {
                const distNorm = Math.min(1.05, Math.hypot((sx - vw / 2) / Math.max(1, vw * 0.58), (sy - vh / 2) / Math.max(1, vh * 0.58)));
                const jitter = hash2D(i, 7, intro.seed) * 0.18;
                const stagger = distNorm * 0.28 + jitter;
                const rawLocal = Math.max(0, Math.min(1, (gElapsed - stagger) / 0.52));
                const localP = Math.pow(rawLocal, 1.22);
                if (localP <= 0.01)
                    continue;
                if (localP < 0.99) {
                    const figX = Math.round(sx - spritePx / 2);
                    const figY = Math.round(sy - spritePx * 0.58);
                    const dudeSeed = intro.seed + ((i * 13) % 89);
                    drawInfectingSprite(ctx, pl.icon, gFlavor, gState, elapsed, figX, figY, spritePx, localP, dudeSeed);
                    if (showLabels) {
                        const labelY = Math.round(sy + spritePx * 0.36 + pedH + 10 * scale);
                        const textP = Math.max(0, Math.min(1, (localP - 0.16) / 0.8));
                        drawInfectingLabel(ctx, pl.icon.name, sx, labelY, fontSize, labelInk, textP, dudeSeed + 5);
                    }
                    continue;
                }
            }
            let dudeMorphP = 1;
            let dudeMorphSeed = 0;
            if (morphActive) {
                const jitter = hash2D(i, 11, morph.seed) * 0.12;
                if (morph.kind === 'theme') {
                    const nx = Math.max(0, Math.min(1, (Math.min(sx, vw - sx) - wallInsetX) / wallSpanX));
                    const ny = Math.max(0, Math.min(1, (Math.min(sy, vh - sy) - wallInsetY) / wallSpanY));
                    const edgeDist = Math.min(nx, ny);
                    const wallP = Math.pow(morphElapsed, 1.15);
                    const stagger = 0.18 + edgeDist * 0.58 + jitter;
                    const rawLocal = Math.max(0, Math.min(1, (wallP - stagger) / 0.22));
                    dudeMorphP = rawLocal;
                }
                else {
                    const waveDist = Math.min(1.1, Math.hypot((sx - vw * 0.5) / Math.max(1, vw * 0.68), (sy - vh * 0.96) / Math.max(1, vh * 1.02)));
                    const stagger = waveDist * 0.44 + jitter;
                    const rawLocal = Math.max(0, Math.min(1, (morphElapsed - stagger) / 0.44));
                    dudeMorphP = Math.pow(rawLocal, 1.15);
                }
                dudeMorphSeed = morph.seed + ((i * 17) % 89);
            }
            const isHov = hovered !== null && hovered.icon.id === pl.icon.id;
            let spot = 0;
            if (spotActive) {
                const d = Math.hypot(pl.cx - spotWorldX, pl.cy - spotWorldY);
                if (d <= innerR)
                    spot = 1;
                else if (d < outerR) {
                    const raw = 1 - (d - innerR) / (outerR - innerR);
                    spot = Math.round(raw * 4) / 4;
                }
            }
            if (spot > 0 || isHov) {
                const auraCanvas = getBayerAuraCanvas(pl.icon.defaultColors.primary);
                ctx.globalAlpha = isHov ? 0.46 : spot * 0.34;
                ctx.drawImage(auraCanvas, Math.round(sx - auraPx / 2), Math.round(sy - auraPx * 0.56), auraPx, auraPx);
                ctx.globalAlpha = 1;
            }
            if (spot > 0 || isHov) {
                const pw = isHov ? Math.round(pedW * 0.84) : pedW;
                ctx.globalAlpha = isHov ? 1 : spot * 0.85;
                ctx.drawImage(isHov ? pedHover : pedDefault, Math.round(sx - pw / 2), Math.round(sy + spritePx * 0.36), pw, pedH);
                ctx.globalAlpha = 1;
            }
            const liftY = isHov ? Math.round(-4 * scale) : 0;
            const figX = Math.round(sx - spritePx / 2);
            const figY = Math.round(sy - spritePx * 0.58 + liftY);
            if (isHov || gState !== 'idle' || velEye) {
                const eye = isHov && spotActive
                    ? computeEyeOffset(pointer.current.x, pointer.current.y, {
                        left: figX,
                        top: figY,
                        width: spritePx,
                        height: spritePx
                    })
                    : velEye ?? { x: 0, y: 0 };
                drawLiveSprite(ctx, pl.icon, gFlavor, gState, isHov, eye, elapsed, figX, figY, spritePx);
            }
            else if (morphActive && morph.kind === 'flavor' && dudeMorphP < 0.99) {
                drawMorphingSprite(ctx, pl.icon, morph.prevFlavor, gFlavor, figX, figY, spritePx, dudeMorphP, dudeMorphSeed);
            }
            else {
                const cached = getStaticSpriteCanvas(pl.icon, gFlavor);
                ctx.drawImage(cached, figX, figY, spritePx, spritePx);
            }
            if (isHov) {
                const normalName = getDudeNormalName(pl.icon);
                const topY = Math.round(sy - 54 * scale);
                const botY = Math.round(sy + 34 * scale);
                const arm = Math.max(3, Math.round(4 * scale));
                const topFontSize = Math.max(10, Math.min(13, Math.round(11.5 * scale)));
                ctx.font = `500 ${topFontSize}px ${tokens.fontPixel}`;
                ctx.textAlign = 'center';
                ctx.textBaseline = 'middle';
                const normalW = ctx.measureText(normalName).width;
                const halfBoxX = Math.max(Math.round(48 * scale), Math.ceil(normalW / 2 + arm + Math.max(8, Math.round(9 * scale))));
                ctx.fillStyle = normalInk;
                ctx.fillText(normalName, sx, topY);
                ctx.fillStyle = accentColor;
                drawCross(ctx, sx - halfBoxX, topY, arm);
                drawCross(ctx, sx + halfBoxX, topY, arm);
                drawCross(ctx, sx - halfBoxX, botY, arm);
                drawCross(ctx, sx + halfBoxX, botY, arm);
                if (showLabels) {
                    ctx.font = mainLabelFont;
                }
            }
            if (showLabels) {
                const labelY = Math.round(sy + spritePx * 0.36 + pedH + 10 * scale);
                if (isHov) {
                    const textW = ctx.measureText(pl.icon.name).width;
                    const padX = Math.max(5, Math.round(6 * scale));
                    const boxH = fontSize + 5;
                    ctx.fillStyle = labelInvBg;
                    ctx.fillRect(Math.round(sx - textW / 2 - padX), Math.round(labelY - boxH / 2), Math.round(textW + padX * 2), boxH);
                    ctx.fillStyle = labelInvInk;
                    ctx.fillText(pl.icon.name, sx, labelY);
                }
                else if (morphActive && morph.kind === 'theme' && dudeMorphP < 0.99) {
                    drawMorphingLabel(ctx, pl.icon.name, sx, labelY, fontSize, oldLabelInk, labelInk, dudeMorphP, dudeMorphSeed + 3);
                }
                else {
                    ctx.fillStyle = labelInk;
                    ctx.fillText(pl.icon.name, sx, labelY);
                }
            }
        }
    }, []);
    const startLoop = useCallback(() => {
        if (rafIdRef.current !== 0)
            return;
        const tick = (now: number) => {
            const c = cam.current;
            const lay = stateRef.current.layout;
            const b = getBounds(c.scale, lay);
            let needsNext = false;
            const intro = introRef.current;
            if (intro.active) {
                if (intro.start === 0)
                    intro.start = now;
                if (now - intro.start < intro.duration) {
                    needsNext = true;
                }
                else {
                    intro.active = false;
                    if (!morphRef.current.active) {
                        transientPixelCache.clear();
                    }
                }
            }
            const morph = morphRef.current;
            if (morph.active) {
                if (morph.start === 0) {
                    morph.start = resolveSharedTransitionStart(morph.kind, morph.kind === 'theme' ? stateRef.current.theme : stateRef.current.globalFlavor, now);
                }
                if (now - morph.start < morph.duration) {
                    needsNext = true;
                }
                else {
                    morph.active = false;
                    releaseMorphScratch();
                    if (!introRef.current.active) {
                        transientPixelCache.clear();
                    }
                    if (morph.kind === 'flavor') {
                        evictOtherFlavors(stateRef.current.globalFlavor);
                    }
                }
            }
            if (c.targetX !== null && c.targetY !== null && c.targetScale !== null) {
                c.x += (c.targetX - c.x) * 0.22;
                c.y += (c.targetY - c.y) * 0.22;
                c.scale += (c.targetScale - c.scale) * 0.22;
                emitZoom(c.scale);
                if (Math.abs(c.targetX - c.x) < 0.4 &&
                    Math.abs(c.targetY - c.y) < 0.4 &&
                    Math.abs(c.targetScale - c.scale) < 0.002) {
                    c.x = c.targetX;
                    c.y = c.targetY;
                    c.scale = c.targetScale;
                    c.targetX = null;
                    c.targetY = null;
                    c.targetScale = null;
                    emitZoom(c.scale);
                }
                else {
                    needsNext = true;
                }
            }
            else if (!drag.current.active && !pinch.current) {
                if (Math.abs(c.vx) >= 0.08 || Math.abs(c.vy) >= 0.08) {
                    c.x += c.vx;
                    c.y += c.vy;
                    c.vx *= 0.9;
                    c.vy *= 0.9;
                    if (Math.abs(c.vx) < 0.08)
                        c.vx = 0;
                    if (Math.abs(c.vy) < 0.08)
                        c.vy = 0;
                    needsNext = true;
                }
                if (c.x < b.minX - 0.5) {
                    c.x += (b.minX - c.x) * 0.2;
                    c.vx *= 0.6;
                    needsNext = true;
                }
                else if (c.x > b.maxX + 0.5) {
                    c.x += (b.maxX - c.x) * 0.2;
                    c.vx *= 0.6;
                    needsNext = true;
                }
                if (c.y < b.minY - 0.5) {
                    c.y += (b.minY - c.y) * 0.2;
                    c.vy *= 0.6;
                    needsNext = true;
                }
                else if (c.y > b.maxY + 0.5) {
                    c.y += (b.maxY - c.y) * 0.2;
                    c.vy *= 0.6;
                    needsNext = true;
                }
            }
            if (pointer.current.active && !stateRef.current.modalOpen) {
                const pdx = pointer.current.x - pointer.current.smoothX;
                const pdy = pointer.current.y - pointer.current.smoothY;
                if (Math.abs(pdx) > 0.5 || Math.abs(pdy) > 0.5) {
                    pointer.current.smoothX += pdx * 0.28;
                    pointer.current.smoothY += pdy * 0.28;
                    needsNext = true;
                }
            }
            if (!stateRef.current.modalOpen &&
                (hoveredRef.current !== null || stateRef.current.globalState !== 'idle')) {
                needsNext = true;
            }
            drawFrame(now);
            if (needsNext) {
                rafIdRef.current = requestAnimationFrame(tick);
            }
            else {
                rafIdRef.current = 0;
            }
        };
        rafIdRef.current = requestAnimationFrame(tick);
    }, [drawFrame, emitZoom, getBounds]);
    const requestRender = useCallback(() => {
        startLoop();
    }, [startLoop]);
    const centerOnPoint = useCallback((worldX: number, worldY: number, scale = 1, animate = false) => {
        const { w: vw, h: vh } = viewport.current;
        const nx = vw / 2 - worldX * scale;
        const ny = vh / 2 - worldY * scale;
        if (animate) {
            cam.current.targetX = nx;
            cam.current.targetY = ny;
            cam.current.targetScale = scale;
            cam.current.vx = 0;
            cam.current.vy = 0;
        }
        else {
            cam.current.x = nx;
            cam.current.y = ny;
            cam.current.scale = scale;
            cam.current.targetX = null;
            cam.current.targetY = null;
            cam.current.targetScale = null;
        }
        emitZoom(scale);
        requestRender();
    }, [emitZoom, requestRender]);
    useEffect(() => {
        const syncSize = () => {
            const el = stageRef.current;
            const canvas = canvasRef.current;
            if (!el || !canvas)
                return;
            const w = el.clientWidth || window.innerWidth;
            const h = el.clientHeight || window.innerHeight;
            const dpr = Math.min(window.devicePixelRatio || 1, 2);
            viewport.current = { w, h, dpr };
            canvas.width = Math.ceil(w * dpr);
            canvas.height = Math.ceil(h * dpr);
            canvas.style.width = `${w}px`;
            canvas.style.height = `${h}px`;
            ctxRef.current = canvas.getContext('2d', { alpha: true });
            const b = getBounds(cam.current.scale, stateRef.current.layout);
            cam.current.x = Math.max(b.minX, Math.min(b.maxX, cam.current.x));
            cam.current.y = Math.max(b.minY, Math.min(b.maxY, cam.current.y));
            requestRender();
        };
        syncSize();
        window.addEventListener('resize', syncSize);
        return () => {
            window.removeEventListener('resize', syncSize);
            if (rafIdRef.current) {
                cancelAnimationFrame(rafIdRef.current);
                rafIdRef.current = 0;
            }
            transientPixelCache.clear();
            releaseMorphScratch();
            ctxRef.current = null;
        };
    }, [getBounds, requestRender]);
    useEffect(() => {
        const { w: vw, h: vh } = viewport.current;
        let initialScale = vw < 640 ? 0.78 : 1;
        if (layout.placements.length <= 26) {
            const fit = Math.min((vw - 72) / layout.worldWidth, (vh - 154) / layout.worldHeight);
            initialScale = Number(Math.max(0.55, Math.min(1.02, fit)).toFixed(2));
        }
        hoveredRef.current = null;
        setHoveredId('');
        if (!introRef.current.hasMounted) {
            introRef.current.hasMounted = true;
        }
        else {
            introRef.current = {
                active: !prefersReducedMotion(),
                start: 0,
                duration: 500,
                seed: (introRef.current.seed + 17) % 97,
                hasMounted: true
            };
        }
        centerOnPoint(layout.initialFocusX, layout.initialFocusY, initialScale, false);
    }, [categoryKey, layout, centerOnPoint]);
    useLayoutEffect(() => {
        stateRef.current = { layout, globalState, globalFlavor, theme, modalOpen };
        const prev = lastVisualRef.current;
        const flavorChanged = prev.flavor !== globalFlavor;
        const themeChanged = prev.theme !== theme;
        lastVisualRef.current = { flavor: globalFlavor, theme };
        if (!prefersReducedMotion() && !introRef.current.active && (flavorChanged || themeChanged)) {
            morphRef.current = {
                active: true,
                start: 0,
                duration: flavorChanged ? THEME_SYNC.flavorDuration : THEME_SYNC.themeDuration,
                seed: (morphRef.current.seed + 19) % 97,
                prevFlavor: prev.flavor,
                prevTheme: prev.theme,
                kind: flavorChanged ? 'flavor' : 'theme'
            };
            drawFrame(performance.now());
        }
        else if (flavorChanged) {
            evictOtherFlavors(globalFlavor);
        }
        requestRender();
    }, [layout, globalFlavor, globalState, theme, modalOpen, drawFrame, requestRender]);
    useEffect(() => {
        let alive = true;
        if (typeof document !== 'undefined' && document.fonts?.ready) {
            document.fonts.ready.then(() => {
                if (alive)
                    requestRender();
            });
        }
        return () => {
            alive = false;
        };
    }, [requestRender]);
    useImperativeHandle(ref, () => ({
        setZoomDelta(delta: number) {
            const { w: vw, h: vh } = viewport.current;
            const prevScale = cam.current.targetScale ?? cam.current.scale;
            const nextScale = Math.max(0.22, Math.min(1.6, Number((prevScale + delta).toFixed(2))));
            const ratio = nextScale / prevScale;
            const curX = cam.current.targetX ?? cam.current.x;
            const curY = cam.current.targetY ?? cam.current.y;
            cam.current.targetScale = nextScale;
            cam.current.targetX = vw / 2 - (vw / 2 - curX) * ratio;
            cam.current.targetY = vh / 2 - (vh / 2 - curY) * ratio;
            emitZoom(nextScale);
            requestRender();
        },
        fitAll() {
            const { w: vw, h: vh } = viewport.current;
            const lay = stateRef.current.layout;
            const fitScale = Math.max(0.2, Math.min(1.04, Math.min((vw - 56) / lay.worldWidth, (vh - 136) / lay.worldHeight)));
            centerOnPoint(lay.worldWidth / 2, lay.worldHeight / 2, Number(fitScale.toFixed(2)), true);
        },
        recenter() {
            const baseScale = viewport.current.w < 640 ? 0.78 : 1;
            const lay = stateRef.current.layout;
            centerOnPoint(lay.initialFocusX, lay.initialFocusY, baseScale, true);
        }
    }), [centerOnPoint, emitZoom, requestRender]);
    useEffect(() => {
        if (modalOpen)
            return;
        const onKey = (e: KeyboardEvent) => {
            if (e.target instanceof HTMLInputElement || e.target instanceof HTMLSelectElement)
                return;
            if (e.key === 'ArrowRight') {
                cam.current.vx -= 20;
                requestRender();
            }
            else if (e.key === 'ArrowLeft') {
                cam.current.vx += 20;
                requestRender();
            }
            else if (e.key === 'ArrowDown') {
                cam.current.vy -= 18;
                requestRender();
            }
            else if (e.key === 'ArrowUp') {
                cam.current.vy += 18;
                requestRender();
            }
            else if (e.key === '0') {
                const lay = stateRef.current.layout;
                centerOnPoint(lay.initialFocusX, lay.initialFocusY, viewport.current.w < 640 ? 0.78 : 1, true);
            }
            else if (e.key === 'Enter' && hoveredRef.current) {
                onSelectIcon(hoveredRef.current.icon);
            }
        };
        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
    }, [modalOpen, centerOnPoint, requestRender, onSelectIcon]);
    useEffect(() => {
        const el = stageRef.current;
        if (!el)
            return;
        const onWheel = (e: WheelEvent) => {
            if (stateRef.current.modalOpen)
                return;
            e.preventDefault();
            cam.current.targetX = null;
            cam.current.targetY = null;
            cam.current.targetScale = null;
            if (e.ctrlKey || e.metaKey) {
                const mx = e.clientX;
                const my = e.clientY;
                const prev = cam.current.scale;
                const factor = Math.exp(-e.deltaY * 0.0045);
                const next = Math.max(0.22, Math.min(1.6, prev * factor));
                const ratio = next / prev;
                cam.current.x = mx - (mx - cam.current.x) * ratio;
                cam.current.y = my - (my - cam.current.y) * ratio;
                cam.current.scale = next;
                emitZoom(next);
            }
            else {
                cam.current.x -= e.deltaX * 0.95;
                cam.current.y -= e.deltaY * 0.95;
                cam.current.vx = -e.deltaX * 0.12;
                cam.current.vy = -e.deltaY * 0.12;
            }
            requestRender();
        };
        el.addEventListener('wheel', onWheel, { passive: false });
        return () => el.removeEventListener('wheel', onWheel);
    }, [emitZoom, requestRender]);
    const onPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
        if (stateRef.current.modalOpen)
            return;
        if (e.pointerType === 'mouse' && e.button !== 0)
            return;
        activePointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
        e.currentTarget.setPointerCapture(e.pointerId);
        if (activePointers.current.size === 2) {
            const pts = Array.from(activePointers.current.values());
            pinch.current = {
                dist: Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y) || 1,
                midX: (pts[0].x + pts[1].x) / 2,
                midY: (pts[0].y + pts[1].y) / 2
            };
            drag.current.active = false;
            setIsDragging(true);
            return;
        }
        cam.current.targetX = null;
        cam.current.targetY = null;
        cam.current.targetScale = null;
        cam.current.vx = 0;
        cam.current.vy = 0;
        drag.current = {
            active: true,
            pointerId: e.pointerId,
            lastX: e.clientX,
            lastY: e.clientY,
            lastTime: performance.now(),
            distance: 0,
            moved: false
        };
    };
    const onPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
        if (activePointers.current.has(e.pointerId)) {
            activePointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
        }
        if (activePointers.current.size === 2 && pinch.current) {
            const pts = Array.from(activePointers.current.values());
            const newDist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y) || 1;
            const newMidX = (pts[0].x + pts[1].x) / 2;
            const newMidY = (pts[0].y + pts[1].y) / 2;
            const prev = cam.current.scale;
            const next = Math.max(0.22, Math.min(1.6, prev * (newDist / pinch.current.dist)));
            const ratio = next / prev;
            cam.current.x = newMidX - (pinch.current.midX - cam.current.x) * ratio;
            cam.current.y = newMidY - (pinch.current.midY - cam.current.y) * ratio;
            cam.current.scale = next;
            pinch.current = { dist: newDist, midX: newMidX, midY: newMidY };
            emitZoom(next);
            requestRender();
            return;
        }
        if (e.pointerType !== 'touch') {
            if (!pointer.current.active) {
                pointer.current.smoothX = e.clientX;
                pointer.current.smoothY = e.clientY;
            }
            pointer.current.x = e.clientX;
            pointer.current.y = e.clientY;
            pointer.current.active = true;
            if (!drag.current.moved) {
                const hit = hitTest(e.clientX, e.clientY);
                const nextId = hit?.icon.id ?? '';
                if (hoveredRef.current?.icon.id !== hit?.icon.id) {
                    hoveredRef.current = hit;
                    setHoveredId(nextId);
                }
            }
            requestRender();
        }
        if (!drag.current.active || e.pointerId !== drag.current.pointerId)
            return;
        const dx = e.clientX - drag.current.lastX;
        const dy = e.clientY - drag.current.lastY;
        drag.current.distance += Math.hypot(dx, dy);
        if (drag.current.distance > 6 && !drag.current.moved) {
            drag.current.moved = true;
            setIsDragging(true);
            if (hoveredRef.current) {
                hoveredRef.current = null;
                setHoveredId('');
            }
        }
        if (drag.current.moved) {
            const b = getBounds(cam.current.scale, stateRef.current.layout);
            let effDx = dx;
            let effDy = dy;
            if (cam.current.x < b.minX || cam.current.x > b.maxX)
                effDx *= 0.3;
            if (cam.current.y < b.minY || cam.current.y > b.maxY)
                effDy *= 0.3;
            cam.current.x += effDx;
            cam.current.y += effDy;
            const now = performance.now();
            const dt = Math.max(8, now - drag.current.lastTime);
            cam.current.vx = (effDx / dt) * 16;
            cam.current.vy = (effDy / dt) * 16;
            drag.current.lastTime = now;
            requestRender();
        }
        drag.current.lastX = e.clientX;
        drag.current.lastY = e.clientY;
    };
    const endPointer = (e: React.PointerEvent<HTMLDivElement>) => {
        activePointers.current.delete(e.pointerId);
        if (e.currentTarget.hasPointerCapture(e.pointerId)) {
            e.currentTarget.releasePointerCapture(e.pointerId);
        }
        if (activePointers.current.size < 2 && pinch.current) {
            pinch.current = null;
            setIsDragging(false);
            requestRender();
            return;
        }
        if (!drag.current.active || e.pointerId !== drag.current.pointerId)
            return;
        const wasTap = !drag.current.moved;
        drag.current.active = false;
        drag.current.moved = false;
        setIsDragging(false);
        if (wasTap) {
            const hit = hitTest(e.clientX, e.clientY);
            if (hit) {
                onSelectIcon(hit.icon);
            }
        }
        else {
            requestRender();
        }
    };
    const onPointerLeave = () => {
        if (!drag.current.active) {
            pointer.current.active = false;
            if (hoveredRef.current) {
                hoveredRef.current = null;
                setHoveredId('');
            }
            requestRender();
        }
    };
    return (<main ref={stageRef} id="drag-explore-stage" className="drag-stage" data-dragging={isDragging ? 'true' : 'false'} data-hovering={hoveredId ? 'true' : 'false'} data-hovered-id={hoveredId} data-hovered-name={hoveredRef.current ? getDudeNormalName(hoveredRef.current.icon) : ''} data-count={icons.length} data-flavor={globalFlavor} data-state={globalState} onPointerDown={onPointerDown} onPointerMove={onPointerMove} onPointerUp={endPointer} onPointerCancel={endPointer} onPointerLeave={onPointerLeave} aria-label={`Draggable ${icons.length}-dude pixel constellation`}>
        <canvas ref={canvasRef} id="kibit-stage-canvas" className="stage-canvas"/>
      </main>);
});
DragStage.displayName = 'DragStage';
