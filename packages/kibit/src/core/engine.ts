import type { AgentIconData, AgentPalette, AgentRenderOptions, PixelChar, PixelLayer, RenderedPixel, ResolvedPalette } from './types.js';
export const GRID_SIZE = 16;
function clamp(n: number, min: number, max: number): number {
    return Math.max(min, Math.min(max, n));
}
function parseHex(hex: string): [
    number,
    number,
    number
] | null {
    const clean = hex.trim().replace(/^#/, '');
    if (/^[0-9a-fA-F]{3}$/.test(clean)) {
        return [
            parseInt(clean[0] + clean[0], 16),
            parseInt(clean[1] + clean[1], 16),
            parseInt(clean[2] + clean[2], 16)
        ];
    }
    if (/^[0-9a-fA-F]{6}$/.test(clean)) {
        return [
            parseInt(clean.slice(0, 2), 16),
            parseInt(clean.slice(2, 4), 16),
            parseInt(clean.slice(4, 6), 16)
        ];
    }
    return null;
}
function toHex(r: number, g: number, b: number): string {
    const h = (v: number) => clamp(Math.round(v), 0, 255).toString(16).padStart(2, '0');
    return `#${h(r)}${h(g)}${h(b)}`;
}
export function shadeColor(hex: string, amount: number): string {
    const rgb = parseHex(hex);
    if (!rgb)
        return hex;
    const [r, g, b] = rgb;
    if (amount >= 0) {
        return toHex(r + (255 - r) * amount, g + (255 - g) * amount, b + (255 - b) * amount);
    }
    const factor = 1 + amount;
    return toHex(r * factor, g * factor, b * factor);
}
export function resolvePalette(base: AgentPalette, overrides?: Partial<AgentPalette>, flat = false): ResolvedPalette {
    const primary = overrides?.primary ?? base.primary;
    const accent = overrides?.accent ?? base.accent;
    const eye = overrides?.eye ?? base.eye;
    const screen = overrides?.screen ?? base.screen;
    const shade = overrides?.shade ?? base.shade ?? (flat ? primary : shadeColor(primary, -0.26));
    const highlight = overrides?.highlight ?? base.highlight ?? (flat ? primary : shadeColor(primary, 0.28));
    const mouth = overrides?.mouth ?? base.mouth ?? accent;
    return {
        primary,
        shade,
        highlight,
        accent,
        screen,
        eye,
        mouth
    };
}
function charToLayer(ch: PixelChar): PixelLayer | null {
    switch (ch) {
        case 'P':
            return 'primary';
        case 'S':
            return 'shade';
        case 'H':
            return 'highlight';
        case 'A':
            return 'accent';
        case 'B':
            return 'screen';
        case 'E':
            return 'eye';
        case 'M':
            return 'mouth';
        default:
            return null;
    }
}
function layerToColor(layer: PixelLayer, palette: ResolvedPalette): string {
    switch (layer) {
        case 'primary':
            return palette.primary;
        case 'shade':
            return palette.shade;
        case 'highlight':
            return palette.highlight;
        case 'accent':
        case 'spark':
            return palette.accent;
        case 'screen':
            return palette.screen;
        case 'eye':
            return palette.eye;
        case 'mouth':
            return palette.mouth;
        case 'custom':
            return palette.accent;
    }
}
export function computeEyeOffset(pointerX: number, pointerY: number, rect: {
    left: number;
    top: number;
    width: number;
    height: number;
}): {
    x: number;
    y: number;
} {
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const dx = pointerX - cx;
    const dy = pointerY - cy;
    const dist = Math.hypot(dx, dy);
    if (dist < Math.max(rect.width * 0.14, 10)) {
        return { x: 0, y: 0 };
    }
    const nx = dx / dist;
    const ny = dy / dist;
    return {
        x: nx > 0.36 ? 1 : nx < -0.36 ? -1 : 0,
        y: ny > 0.42 ? 1 : ny < -0.42 ? -1 : 0
    };
}
export function computeAgentFrame(icon: AgentIconData, options: AgentRenderOptions = {}): RenderedPixel[] {
    const { state = 'idle', colors, flavor, flat = false, pixelRadius = 0, pixelGap = 0, eyeTrack = true, hoverEffect = 'none', clickEffect = 'none', speed = 1, pixelOverrides, eyeOffset = { x: 0, y: 0 }, hovered = false, clickProgress = 0, time = 0 } = options;
    const effectiveFlavor = flavor ?? (flat ? '2d' : '3d');
    const palette = resolvePalette(icon.defaultColors, colors, effectiveFlavor === '2d');
    const brightHighlight = shadeColor(palette.highlight, 0.24);
    const midShade = shadeColor(palette.primary, -0.14);
    const deepShade = shadeColor(palette.primary, -0.44);
    const accentLight = shadeColor(palette.accent, 0.22);
    const accentShade = shadeColor(palette.accent, -0.24);
    const screenTint = shadeColor(palette.screen, 0.16);
    const BAYER_4X4 = [
        [0, 8, 2, 10],
        [12, 4, 14, 6],
        [3, 11, 1, 9],
        [15, 7, 13, 5]
    ] as const;
    const charAt = (gx: number, gy: number): PixelChar => {
        if (gx < 0 || gy < 0 || gx >= GRID_SIZE || gy >= GRID_SIZE)
            return '.';
        return icon.grid[gy][gx] as PixelChar;
    };
    const t = time * Math.max(0.2, speed);
    const cellSize = clamp(1 - clamp(pixelGap, 0, 0.4), 0.55, 1);
    const offsetPad = (1 - cellSize) / 2;
    const radius = clamp(pixelRadius, 0, 0.5) * cellSize;
    const effHover = hoverEffect === 'bounce'
        ? 'hop'
        : hoverEffect === 'ripple'
            ? 'float'
            : hoverEffect === 'scatter'
                ? 'wave'
                : hoverEffect === 'glitch'
                    ? 'wiggle'
                    : hoverEffect;
    const effClick = clickEffect === 'burst'
        ? 'confetti'
        : clickEffect === 'scramble'
            ? 'spark'
            : clickEffect;
    const blinkCycle = t % 4.2;
    const isIdleBlink = state === 'idle' && blinkCycle > 4.02;
    const isWinking = effClick === 'wink' && clickProgress > 0 && clickProgress < 0.78;
    let ex = eyeTrack ? clamp(Math.round(eyeOffset.x), -1, 1) : 0;
    let ey = eyeTrack ? clamp(Math.round(eyeOffset.y), -1, 1) : 0;
    if (state === 'thinking') {
        ex = Math.round(Math.sin(t * 4.5));
        ey = -1;
    }
    else if (state === 'sleep') {
        ex = 0;
        ey = 0;
    }
    else if (hovered && effHover === 'peek') {
        ey = -1;
    }
    const baseEyeCoords: Array<{
        x: number;
        y: number;
    }> = [];
    let minEyeY = 16;
    let maxEyeY = -1;
    let minEyeX = 16;
    let maxEyeX = -1;
    for (let y = 0; y < GRID_SIZE; y++) {
        const row = icon.grid[y];
        for (let x = 0; x < GRID_SIZE; x++) {
            if (row[x] === 'E') {
                baseEyeCoords.push({ x, y });
                if (y < minEyeY)
                    minEyeY = y;
                if (y > maxEyeY)
                    maxEyeY = y;
                if (x < minEyeX)
                    minEyeX = x;
                if (x > maxEyeX)
                    maxEyeX = x;
            }
        }
    }
    const midEyeX = (minEyeX + maxEyeX) / 2;
    const eyeBgLayer: PixelLayer = icon.eyeBgChar === 'B' ? 'screen' : icon.eyeBgChar === 'A' ? 'accent' : 'primary';
    const shiftedEyes = new Map<string, {
        color: string;
        opacity: number;
    }>();
    for (const pt of baseEyeCoords) {
        const isRightEye = pt.x > midEyeX;
        const tx = clamp(pt.x + ex, 0, GRID_SIZE - 1);
        const ty = clamp(pt.y + ey, 0, GRID_SIZE - 1);
        const closed = state === 'sleep' ||
            isIdleBlink ||
            (isWinking && (baseEyeCoords.length > 4 ? isRightEye : true));
        if (closed) {
            if (pt.y === maxEyeY) {
                shiftedEyes.set(`${tx},${ty}`, {
                    color: palette.eye,
                    opacity: state === 'sleep' ? 0.65 : 1
                });
            }
            continue;
        }
        if (state === 'happy') {
            const localTop = pt.y === minEyeY;
            if (localTop) {
                shiftedEyes.set(`${tx},${ty}`, { color: palette.eye, opacity: 1 });
            }
            continue;
        }
        const alertColor = state === 'alert' && Math.floor(t * 7) % 2 === 0 ? '#FF4D4F' : palette.eye;
        shiftedEyes.set(`${tx},${ty}`, { color: alertColor, opacity: 1 });
    }
    const clickWave = clickProgress > 0 ? Math.sin(clickProgress * Math.PI) : 0;
    let globalDy = 0;
    let globalDx = 0;
    if (state === 'idle') {
        globalDy = Math.sin(t * 2.4) * 0.14;
    }
    else if (state === 'happy') {
        globalDy = -Math.abs(Math.sin(t * 6.5)) * 0.45;
    }
    else if (state === 'sleep') {
        globalDy = Math.sin(t * 1.4) * 0.12;
    }
    else if (state === 'alert') {
        globalDx = Math.sin(t * 28) * 0.22;
    }
    if (hovered) {
        if (effHover === 'hop') {
            globalDy -= Math.abs(Math.sin(t * 7.5)) * 0.68;
        }
        else if (effHover === 'float') {
            globalDy += Math.sin(t * 3.8) * 0.42 - 0.36;
        }
        else if (effHover === 'wave') {
            globalDx += Math.sin(t * 5.2) * 0.36;
            globalDy -= Math.abs(Math.sin(t * 5.2)) * 0.32;
        }
        else if (effHover === 'peek') {
            globalDy -= 0.52;
        }
        else if (effHover === 'shiver') {
            globalDx += Math.sin(t * 34) * 0.24;
        }
    }
    if (clickWave > 0) {
        if (effClick === 'jump') {
            globalDy -= clickWave * 1.4;
        }
        else if (effClick === 'confetti' || effClick === 'blush') {
            globalDy -= clickWave * 0.5;
        }
        else if (effClick === 'nod') {
            globalDy += Math.sin(clickProgress * Math.PI * 4) * 0.46;
        }
    }
    const wiggleTilt = hovered && effHover === 'wiggle' ? Math.sin(t * 11) * 0.48 : 0;
    const pulseExpand = hovered && effHover === 'pulse' ? Math.sin(t * 7.5) * 0.045 : 0;
    const spinCos = clickWave > 0 && effClick === 'spin' ? Math.cos(clickProgress * Math.PI * 2) : 1;
    const squashAmt = clickWave > 0 && effClick === 'squash' ? Math.sin(clickProgress * Math.PI * 2) * 0.17 : 0;
    const pixels: RenderedPixel[] = [];
    for (let y = 0; y < GRID_SIZE; y++) {
        const row = icon.grid[y];
        for (let x = 0; x < GRID_SIZE; x++) {
            const coordKey = `${x},${y}`;
            const override = pixelOverrides ? pixelOverrides[coordKey] : undefined;
            if (override === null)
                continue;
            const rawChar = row[x] as PixelChar;
            let layer = charToLayer(rawChar);
            let fill = '';
            let opacity = 1;
            if (override !== undefined) {
                layer = 'custom';
                fill = override;
            }
            else if (shiftedEyes.has(coordKey)) {
                const eyeInfo = shiftedEyes.get(coordKey)!;
                layer = 'eye';
                fill = eyeInfo.color;
                opacity = eyeInfo.opacity;
            }
            else if (rawChar === 'E') {
                layer = eyeBgLayer;
                fill = layerToColor(eyeBgLayer, palette);
            }
            else if (layer) {
                fill = layerToColor(layer, palette);
            }
            else {
                continue;
            }
            if (layer === 'mouth' && state === 'speaking') {
                const wave = Math.sin(t * 14 + x * 1.3);
                if (wave < -0.35) {
                    opacity = 0.25;
                }
            }
            if (layer === 'accent' && (state === 'thinking' || (hovered && effHover === 'pulse'))) {
                const pulse = 0.62 + 0.38 * Math.sin(t * 7.5 + x * 0.8 + y * 0.5);
                opacity *= pulse;
            }
            let dx = globalDx;
            let dy = globalDy;
            let scaleX = 1;
            let scaleY = 1;
            if (wiggleTilt !== 0) {
                dx += ((10 - y) / 10) * wiggleTilt;
            }
            if (pulseExpand !== 0) {
                dx += (x - 7.5) * pulseExpand;
                dy += (y - 7.5) * pulseExpand;
                scaleX *= 1 + pulseExpand;
                scaleY *= 1 + pulseExpand;
            }
            if (clickWave > 0 && effClick === 'spin') {
                const flippedX = 7.5 + (x - 7.5) * spinCos;
                dx += flippedX - x;
                scaleX *= Math.max(0.28, Math.abs(spinCos));
            }
            if (squashAmt !== 0) {
                dx += (x - 7.5) * squashAmt;
                dy += (13.5 - y) * squashAmt * 0.85;
                scaleX *= Math.max(0.45, 1 + squashAmt);
                scaleY *= Math.max(0.45, 1 - squashAmt * 0.85);
            }
            const finalW = cellSize * scaleX;
            const finalH = cellSize * scaleY;
            const finalSize = Math.max(finalW, finalH);
            const centerPadX = (1 - finalW) / 2;
            const centerPadY = (1 - finalH) / 2;
            const baseDrawX = x + centerPadX + dx;
            const baseDrawY = y + centerPadY + dy;
            const clampedOpacity = Number(clamp(opacity, 0, 1).toFixed(3));
            const rScale = Math.min(scaleX, scaleY);
            pixels.push({
                key: coordKey,
                x,
                y,
                drawX: Number(baseDrawX.toFixed(4)),
                drawY: Number(baseDrawY.toFixed(4)),
                size: Number(finalSize.toFixed(4)),
                width: Number(finalW.toFixed(4)),
                height: Number(finalH.toFixed(4)),
                radius: Number((radius * rScale).toFixed(3)),
                fill,
                opacity: clampedOpacity,
                layer
            });
            if (effectiveFlavor === 'dither' &&
                override === undefined &&
                layer !== 'eye' &&
                layer !== 'mouth') {
                const subW = Number((finalW * 0.5).toFixed(4));
                const subH = Number((finalH * 0.5).toFixed(4));
                const subSize = Number((finalSize * 0.5).toFixed(4));
                const subRadius = Number((radius * rScale * 0.5).toFixed(3));
                const above = charAt(x, y - 1);
                const below = charAt(x, y + 1);
                const left = charAt(x - 1, y);
                const right = charAt(x + 1, y);
                const nearHighlight = above === 'H' || left === 'H' || above === '.';
                const nearShade = below === 'S' || right === 'S' || below === '.';
                const nearPrimaryUp = above === 'P' || left === 'P';
                for (let sy = 0; sy < 2; sy++) {
                    for (let sx = 0; sx < 2; sx++) {
                        const bayer = BAYER_4X4[(y * 2 + sy) & 3][(x * 2 + sx) & 3];
                        let dotFill: string | null = null;
                        if (layer === 'highlight') {
                            if (sy === 0 && sx === 0 && bayer < 6) {
                                dotFill = brightHighlight;
                            }
                            else if ((sy === 1 || right === 'P') && bayer >= 10) {
                                dotFill = palette.primary;
                            }
                        }
                        else if (layer === 'primary') {
                            if (nearShade) {
                                if (bayer < 7)
                                    dotFill = palette.shade;
                            }
                            else if (nearHighlight && y <= 8) {
                                if (bayer < 5)
                                    dotFill = palette.highlight;
                            }
                            else if (y >= 10) {
                                if (bayer < 5)
                                    dotFill = palette.shade;
                            }
                            else if (y <= 5) {
                                if (bayer < 4)
                                    dotFill = palette.highlight;
                            }
                            else if (bayer < 3) {
                                dotFill = midShade;
                            }
                        }
                        else if (layer === 'shade') {
                            if (nearPrimaryUp && sy === 0 && bayer < 5) {
                                dotFill = palette.primary;
                            }
                            else if (bayer >= 8 || (below === '.' && sy === 1 && bayer >= 4)) {
                                dotFill = deepShade;
                            }
                        }
                        else if (layer === 'accent') {
                            if (sy === 0 && bayer < 3) {
                                dotFill = accentLight;
                            }
                            else if (sy === 1 && bayer >= 12) {
                                dotFill = accentShade;
                            }
                        }
                        else if (layer === 'screen') {
                            if (bayer < 3) {
                                dotFill = screenTint;
                            }
                        }
                        if (dotFill && dotFill !== fill) {
                            pixels.push({
                                key: `${coordKey}:d${sx}${sy}`,
                                x,
                                y,
                                drawX: Number((baseDrawX + sx * finalW * 0.5).toFixed(4)),
                                drawY: Number((baseDrawY + sy * finalH * 0.5).toFixed(4)),
                                size: subSize,
                                width: subW,
                                height: subH,
                                radius: subRadius,
                                fill: dotFill,
                                opacity: clampedOpacity,
                                layer
                            });
                        }
                    }
                }
            }
        }
    }
    const pushSpark = (key: string, px: number, py: number, sparkFill: string, sparkScale = 0.7, sparkOp = 1) => {
        const sz = Number((cellSize * sparkScale).toFixed(3));
        const spPad = (1 - sz) / 2;
        pixels.push({
            key,
            x: Math.round(px),
            y: Math.round(py),
            drawX: Number((px + spPad).toFixed(3)),
            drawY: Number((py + spPad).toFixed(3)),
            size: sz,
            radius: Number((radius * sparkScale).toFixed(3)),
            fill: sparkFill,
            opacity: Number(clamp(sparkOp, 0, 1).toFixed(3)),
            layer: 'spark'
        });
    };
    if (hovered) {
        if (effHover === 'float') {
            const f1 = (t * 1.6) % 1;
            const f2 = (t * 1.6 + 0.5) % 1;
            pushSpark('hover-float-0', 1.5, 5 - f1 * 3.5, palette.accent, 0.58, 1 - f1);
            pushSpark('hover-float-1', 13.5, 4.5 - f2 * 3.5, palette.highlight, 0.58, 1 - f2);
        }
        else if (effHover === 'wave' || effHover === 'peek') {
            const tw = 0.5 + 0.5 * Math.sin(t * 9);
            pushSpark('hover-twinkle-0', 13.5, 1.5, palette.accent, 0.65, tw);
        }
        else if (effHover === 'shiver') {
            const on = Math.floor(t * 14) % 2 === 0;
            if (on) {
                pushSpark('hover-shv-l', 0.5, 6.5, palette.accent, 0.55, 0.9);
                pushSpark('hover-shv-r', 14.5, 6.5, palette.accent, 0.55, 0.9);
            }
        }
    }
    if (clickWave > 0) {
        if (effClick === 'confetti') {
            const confColors = [palette.accent, '#FACC15', '#38BDF8', '#4ADE80', '#FB7185', palette.highlight];
            for (let i = 0; i < 8; i++) {
                const ang = (i / 8) * Math.PI * 2 + 0.3;
                const dist = 3.6 + clickProgress * 4.2;
                const cx = 7.5 + Math.cos(ang) * dist;
                const cy = 7.2 + Math.sin(ang) * dist - clickWave * 1.1;
                pushSpark(`click-conf-${i}`, cx, cy, confColors[i % confColors.length], 0.68, 1 - clickProgress * 0.85);
            }
        }
        else if (effClick === 'spark') {
            for (let i = 0; i < 8; i++) {
                const ang = (i / 8) * Math.PI * 2;
                const dist = 4.2 + clickProgress * 3.4;
                const sx = 7.5 + Math.cos(ang) * dist;
                const sy = 7.5 + Math.sin(ang) * dist;
                pushSpark(`click-spk-${i}`, sx, sy, i % 2 === 0 ? palette.accent : '#FEF08A', 0.62, clickWave);
            }
        }
        else if (effClick === 'jump') {
            const dustSpread = clickProgress * 2.2;
            pushSpark('click-dust-l', 4.5 - dustSpread, 14.2, palette.highlight, 0.6, clickWave * 0.8);
            pushSpark('click-dust-r', 10.5 + dustSpread, 14.2, palette.highlight, 0.6, clickWave * 0.8);
        }
        else if (effClick === 'wink') {
            pushSpark('click-wink-0', 13.5, 3 - clickProgress * 2.2, '#FB7185', 0.72, clickWave);
        }
        else if (effClick === 'blush' && baseEyeCoords.length > 0) {
            const blushY = clamp(maxEyeY + 1, 0, 15) + globalDy;
            pushSpark('click-blush-l', clamp(minEyeX - 1, 1, 14), blushY, '#FF7A90', 0.78, clickWave * 0.95);
            pushSpark('click-blush-r', clamp(maxEyeX + 1, 1, 14), blushY, '#FF7A90', 0.78, clickWave * 0.95);
        }
    }
    if (state === 'thinking') {
        const activeDot = Math.floor(t * 4) % 3;
        for (let i = 0; i < 3; i++) {
            const px = 12 + i;
            const py = 1 - (i === activeDot ? 0.35 : 0);
            pixels.push({
                key: `spark-think-${i}`,
                x: px,
                y: 1,
                drawX: Number((px + offsetPad).toFixed(3)),
                drawY: Number((py + offsetPad).toFixed(3)),
                size: Number((cellSize * 0.78).toFixed(3)),
                radius: Number(radius.toFixed(3)),
                fill: palette.accent,
                opacity: i === activeDot ? 1 : 0.35,
                layer: 'spark'
            });
        }
    }
    else if (state === 'sleep') {
        const drift = (t * 0.8) % 1;
        pixels.push({
            key: 'spark-sleep-0',
            x: 13,
            y: 2,
            drawX: Number((13 + Math.sin(t * 2) * 0.3 + offsetPad).toFixed(3)),
            drawY: Number((2.5 - drift * 2.2 + offsetPad).toFixed(3)),
            size: Number((cellSize * 0.72).toFixed(3)),
            radius: Number(radius.toFixed(3)),
            fill: palette.accent,
            opacity: Number((1 - drift).toFixed(3)),
            layer: 'spark'
        });
    }
    else if (state === 'alert') {
        const on = Math.floor(t * 6) % 2 === 0;
        if (on) {
            pixels.push({
                key: 'spark-alert-0',
                x: 14,
                y: 1,
                drawX: Number((14 + offsetPad).toFixed(3)),
                drawY: Number((1 + offsetPad).toFixed(3)),
                size: Number(cellSize.toFixed(3)),
                radius: Number(radius.toFixed(3)),
                fill: '#FF4D4F',
                opacity: 1,
                layer: 'spark'
            }, {
                key: 'spark-alert-1',
                x: 14,
                y: 2,
                drawX: Number((14 + offsetPad).toFixed(3)),
                drawY: Number((2 + offsetPad).toFixed(3)),
                size: Number(cellSize.toFixed(3)),
                radius: Number(radius.toFixed(3)),
                fill: '#FF4D4F',
                opacity: 1,
                layer: 'spark'
            }, {
                key: 'spark-alert-2',
                x: 14,
                y: 4,
                drawX: Number((14 + offsetPad).toFixed(3)),
                drawY: Number((4 + offsetPad).toFixed(3)),
                size: Number(cellSize.toFixed(3)),
                radius: Number(radius.toFixed(3)),
                fill: '#FF4D4F',
                opacity: 1,
                layer: 'spark'
            });
        }
    }
    return pixels;
}
export function renderAgentSvg(icon: AgentIconData, options: AgentRenderOptions = {}): string {
    const size = options.size ?? 64;
    const pixelGap = options.pixelGap ?? 0;
    const pixelRadius = options.pixelRadius ?? 0;
    const pixels = computeAgentFrame(icon, options);
    const rects = pixels
        .map((p) => {
        const bleed = pixelGap === 0 && pixelRadius === 0 && p.layer !== 'spark' && !p.key.includes(':d')
            ? 0.03
            : 0;
        const w = Number(((p.width ?? p.size) + bleed).toFixed(4));
        const h = Number(((p.height ?? p.size) + bleed).toFixed(4));
        const rxAttr = p.radius > 0 ? ` rx="${p.radius}"` : '';
        const opAttr = p.opacity < 1 ? ` opacity="${p.opacity}"` : '';
        return `  <rect x="${p.drawX}" y="${p.drawY}" width="${w}" height="${h}" fill="${p.fill}"${rxAttr}${opAttr} data-x="${p.x}" data-y="${p.y}" data-layer="${p.layer}" />`;
    })
        .join('\n');
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16" width="${size}" height="${size}" shape-rendering="${pixelRadius > 0 ? 'geometricPrecision' : 'crispEdges'}" role="img" aria-label="${icon.name}">\n${rects}\n</svg>`;
}
