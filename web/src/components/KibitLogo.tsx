import React, { useEffect, useMemo, useRef, useState } from 'react';
import type { AgentState, PixelFlavor } from 'kibit/core';
import { getStudioThemeTokens, type StudioTheme } from '../styles/themeTokens';
export interface KibitLogoProps {
    size?: number;
    flavor: PixelFlavor;
    state: AgentState;
    theme: StudioTheme;
}
const BODY_ROWS: readonly string[] = [
    '................',
    '................',
    '................',
    '................',
    '..RRRRRRRR......',
    '.RBBBBBBBB......',
    '.RBBBBBBBB......',
    '.RBBBBBBBBBBB...',
    '.RBBBBBBBBBBB...',
    '.RBBBBBBBBBBB...',
    '.RBBBBBBBBBBB...',
    '.RBBBBBBBBBBB...',
    '.RBBBBBBBBBBB...',
    '.RBBBBBBBBBBB...',
    '..BBBBBBBBBB....',
    '................'
];
const BIT_CELLS: readonly {
    x: number;
    y: number;
    hi?: boolean;
}[] = [
    { x: 12, y: 1, hi: true },
    { x: 13, y: 1 },
    { x: 14, y: 1 },
    { x: 12, y: 2 },
    { x: 13, y: 2 },
    { x: 14, y: 2 },
    { x: 12, y: 3 },
    { x: 13, y: 3 },
    { x: 14, y: 3 }
];
function rectCmd(x: number, y: number, w = 1, h = 1): string {
    return `M${x} ${y}h${w}v${h}h-${w}z`;
}
export const KibitLogo: React.FC<KibitLogoProps> = React.memo(({ size = 22, flavor, state, theme }) => {
    const svgRef = useRef<SVGSVGElement | null>(null);
    const centerRef = useRef<{
        cx: number;
        cy: number;
    }>({ cx: 31, cy: 38 });
    const [gaze, setGaze] = useState<{
        dx: number;
        dy: number;
    }>({ dx: 0, dy: 0 });
    const [blink, setBlink] = useState(false);
    const [tick, setTick] = useState(0);
    useEffect(() => {
        const updateCenter = () => {
            const el = svgRef.current;
            if (!el)
                return;
            const rect = el.getBoundingClientRect();
            centerRef.current = {
                cx: rect.left + rect.width / 2,
                cy: rect.top + rect.height / 2
            };
        };
        updateCenter();
        window.addEventListener('resize', updateCenter, { passive: true });
        const onMove = (e: PointerEvent) => {
            const { cx, cy } = centerRef.current;
            const vx = e.clientX - cx;
            const vy = e.clientY - cy;
            const dx = Math.abs(vx) < 28 ? 0 : vx > 0 ? 1 : -1;
            const dy = Math.abs(vy) < 28 ? 0 : vy > 0 ? 1 : -1;
            setGaze((prev) => (prev.dx === dx && prev.dy === dy ? prev : { dx, dy }));
        };
        window.addEventListener('pointermove', onMove, { passive: true });
        return () => {
            window.removeEventListener('resize', updateCenter);
            window.removeEventListener('pointermove', onMove);
        };
    }, []);
    useEffect(() => {
        if (state === 'sleep') {
            setBlink(true);
            return;
        }
        setBlink(false);
        if (state === 'thinking' || state === 'speaking' || state === 'happy' || state === 'alert') {
            const iv = window.setInterval(() => setTick((t) => (t + 1) % 4), 280);
            return () => window.clearInterval(iv);
        }
        let cancelled = false;
        let outerId = 0;
        let innerId = 0;
        const scheduleBlink = () => {
            outerId = window.setTimeout(() => {
                if (cancelled)
                    return;
                setBlink(true);
                innerId = window.setTimeout(() => {
                    if (cancelled)
                        return;
                    setBlink(false);
                    scheduleBlink();
                }, 130);
            }, 3200 + Math.random() * 2400);
        };
        scheduleBlink();
        return () => {
            cancelled = true;
            window.clearTimeout(outerId);
            window.clearTimeout(innerId);
        };
    }, [state]);
    const logoColors = getStudioThemeTokens(theme).logo;
    const eyeFace = state === 'alert' ? logoColors.bitFace : logoColors.eyeFace;
    const layers = useMemo(() => {
        const bitOffsetY = (state === 'happy' || state === 'speaking' || state === 'alert') && tick % 2 === 0
            ? -1
            : 0;
        const bitOffsetX = state === 'thinking' && tick % 2 === 1 ? 1 : 0;
        const scanDx = state === 'thinking' ? (tick === 0 ? -1 : tick === 2 ? 1 : 0) : gaze.dx;
        const scanDy = state === 'thinking' ? 0 : gaze.dy;
        const lx = Math.max(3, Math.min(5, 4 + scanDx));
        const rx = Math.max(7, Math.min(9, 8 + scanDx));
        const ey = Math.max(7, Math.min(10, 8 + scanDy));
        const isEye = (x: number, y: number): boolean => {
            if (blink || state === 'sleep') {
                return y === ey + 1 && (x === lx || x === lx + 1 || x === rx || x === rx + 1);
            }
            if (state === 'happy') {
                return y === ey && (x === lx || x === lx + 1 || x === rx || x === rx + 1);
            }
            return ((y === ey || y === ey + 1) && (x === lx || x === lx + 1 || x === rx || x === rx + 1));
        };
        const isMouth = (x: number, y: number): boolean => {
            if (state === 'speaking' && tick % 2 === 0)
                return y === 12 && (x === 6 || x === 7);
            if (state === 'happy')
                return y === 11 && (x === 6 || x === 7);
            return false;
        };
        let bodyPath = '';
        let bodyDitherPath = '';
        let rimPath = '';
        let eyePath = '';
        let bitPath = '';
        let bitDitherPath = '';
        let bitHiPath = '';
        let bodyHiH = '';
        let bodyHiV = '';
        let bodyShH = '';
        let bodyShV = '';
        let bitBevelHiH = '';
        let bitBevelHiV = '';
        let bitBevelShH = '';
        let bitBevelShV = '';
        const addBodyBevel = (x: number, y: number) => {
            if (flavor !== '3d')
                return;
            bodyHiH += rectCmd(x, y, 1, 0.22);
            bodyHiV += rectCmd(x, y, 0.22, 1);
            bodyShH += rectCmd(x, y + 0.78, 1, 0.22);
            bodyShV += rectCmd(x + 0.78, y, 0.22, 1);
        };
        const addBitBevel = (x: number, y: number) => {
            if (flavor !== '3d')
                return;
            bitBevelHiH += rectCmd(x, y, 1, 0.22);
            bitBevelHiV += rectCmd(x, y, 0.22, 1);
            bitBevelShH += rectCmd(x, y + 0.78, 1, 0.22);
            bitBevelShV += rectCmd(x + 0.78, y, 0.22, 1);
        };
        for (let y = 0; y < 16; y++) {
            const row = BODY_ROWS[y];
            for (let x = 0; x < 16; x++) {
                const ch = row[x];
                if (ch === '.')
                    continue;
                if (isEye(x, y)) {
                    eyePath += rectCmd(x, y);
                }
                else if (isMouth(x, y)) {
                    bitPath += rectCmd(x, y);
                }
                else if (ch === 'R') {
                    if (flavor === '2d')
                        bodyPath += rectCmd(x, y);
                    else
                        rimPath += rectCmd(x, y);
                    addBodyBevel(x, y);
                }
                else {
                    if (flavor === 'dither' && (x + y) % 2 === 1 && y >= 10) {
                        bodyDitherPath += rectCmd(x, y);
                    }
                    else {
                        bodyPath += rectCmd(x, y);
                    }
                    addBodyBevel(x, y);
                }
            }
        }
        for (let i = 0; i < BIT_CELLS.length; i++) {
            const bc = BIT_CELLS[i];
            const x = Math.min(15, Math.max(0, bc.x + bitOffsetX));
            const y = Math.min(15, Math.max(0, bc.y + bitOffsetY));
            if (bc.hi && flavor !== '2d') {
                bitHiPath += rectCmd(x, y);
            }
            else if (flavor === 'dither' && (x + y) % 2 === 1) {
                bitDitherPath += rectCmd(x, y);
            }
            else {
                bitPath += rectCmd(x, y);
            }
            addBitBevel(x, y);
        }
        return {
            bodyPath,
            bodyDitherPath,
            rimPath,
            eyePath,
            bitPath,
            bitDitherPath,
            bitHiPath,
            bodyHiH,
            bodyHiV,
            bodyShH,
            bodyShV,
            bitBevelHiH,
            bitBevelHiV,
            bitBevelShH,
            bitBevelShV
        };
    }, [flavor, state, gaze.dx, gaze.dy, blink, tick]);
    return (<svg ref={svgRef} className="kibit-logo-mark" width={size} height={size} viewBox="0 0 16 16" shapeRendering="crispEdges" aria-hidden="true">
        {layers.bodyPath ? <path d={layers.bodyPath} fill={logoColors.bodyFace}/> : null}
        {layers.bodyDitherPath ? (<path d={layers.bodyDitherPath} fill={logoColors.bodyDither}/>) : null}
        {layers.rimPath ? <path d={layers.rimPath} fill={logoColors.rimFace}/> : null}
        {layers.eyePath ? <path d={layers.eyePath} fill={eyeFace}/> : null}
        {layers.bitPath ? <path d={layers.bitPath} fill={logoColors.bitFace}/> : null}
        {layers.bitDitherPath ? (<path d={layers.bitDitherPath} fill={logoColors.bitDither}/>) : null}
        {layers.bitHiPath ? <path d={layers.bitHiPath} fill={logoColors.bitHi}/> : null}
        {layers.bodyHiH ? (<path d={layers.bodyHiH} fill={logoColors.bodyHi} fillOpacity={0.55}/>) : null}
        {layers.bodyHiV ? (<path d={layers.bodyHiV} fill={logoColors.bodyHi} fillOpacity={0.45}/>) : null}
        {layers.bodyShH ? (<path d={layers.bodyShH} fill={logoColors.bodySh} fillOpacity={0.55}/>) : null}
        {layers.bodyShV ? (<path d={layers.bodyShV} fill={logoColors.bodySh} fillOpacity={0.45}/>) : null}
        {layers.bitBevelHiH ? (<path d={layers.bitBevelHiH} fill={logoColors.bitHi} fillOpacity={0.55}/>) : null}
        {layers.bitBevelHiV ? (<path d={layers.bitBevelHiV} fill={logoColors.bitHi} fillOpacity={0.45}/>) : null}
        {layers.bitBevelShH ? (<path d={layers.bitBevelShH} fill={logoColors.bitSh} fillOpacity={0.55}/>) : null}
        {layers.bitBevelShV ? (<path d={layers.bitBevelShV} fill={logoColors.bitSh} fillOpacity={0.45}/>) : null}
      </svg>);
});
KibitLogo.displayName = 'KibitLogo';
