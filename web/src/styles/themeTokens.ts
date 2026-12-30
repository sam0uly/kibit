export type StudioTheme = 'light' | 'dark';
export type PixelSurfaceTone = 'edge' | 'card' | 'dock' | 'code' | 'inverted' | 'accent' | 'dock-active' | 'control-dock' | 'control-card' | 'control-subtle' | 'stage-light' | 'stage-dark';
export interface SurfacePalette {
    cores: readonly [
        string,
        string,
        string,
        string
    ];
    coreHi: readonly [
        string,
        string,
        string,
        string
    ];
    coreSh: readonly [
        string,
        string,
        string,
        string
    ];
    mid: string;
    rim: string;
    drop: string;
    hiMid: string;
    shMid: string;
    hiRim: string;
    shRim: string;
    hiDrop: string;
    shDrop: string;
    accent: string;
    accentHi: string;
    accentSh: string;
}
export interface StudioThemeTokens {
    fontPixel: string;
    wallBg: string;
    wallDot: string;
    wallFrontier: string;
    accent: string;
    accentHi: string;
    accentSh: string;
    modalOverlay: string;
    labelInk: string;
    normalInk: string;
    labelInvBg: string;
    labelInvInk: string;
    pedestalInk: string;
    edgeDither: readonly [
        string,
        string,
        string
    ];
    edgeFaces: readonly [
        string,
        string,
        string,
        string
    ];
    edgeHi: readonly [
        string,
        string,
        string,
        string
    ];
    edgeSh: readonly [
        string,
        string,
        string,
        string
    ];
    logo: {
        bodyFace: string;
        bodyDither: string;
        bodyHi: string;
        bodySh: string;
        rimFace: string;
        bitFace: string;
        bitDither: string;
        bitHi: string;
        bitSh: string;
        eyeFace: string;
    };
}
export const THEME_SYNC = {
    themeDuration: 420,
    themeSteps: 14,
    edgeDuration: 420,
    edgeSteps: 14,
    wallDuration: 420,
    wallSteps: 14,
    chromeDuration: 420,
    flavorDuration: 520,
    flavorSteps: 16
} as const;
interface SharedClockEntry {
    token: string;
    start: number;
}
const sharedClocks: Record<'theme' | 'flavor', SharedClockEntry> = {
    theme: { token: '', start: 0 },
    flavor: { token: '', start: 0 }
};
export function resolveSharedTransitionStart(channel: 'theme' | 'flavor', token: string, now: number): number {
    const entry = sharedClocks[channel];
    if (entry.token !== token || now - entry.start > 2000) {
        entry.token = token;
        entry.start = now;
    }
    return entry.start;
}
export const MOBILE_GRID_BREAKPOINT = 720;
export interface PixelGridMetrics {
    isMobile: boolean;
    baseStep: number;
    ditherStep: number;
    compactStep: number;
    compactDitherStep: number;
    edgeDepth: number;
    edgeDitherDepth: number;
}
let cachedDesktopCell: number | null = null;
let cachedMobileCell: number | null = null;
function readGridCells(): {
    desktop: number;
    mobile: number;
} {
    if (cachedDesktopCell !== null && cachedMobileCell !== null) {
        return { desktop: cachedDesktopCell, mobile: cachedMobileCell };
    }
    if (typeof window !== 'undefined' && typeof document !== 'undefined') {
        const cs = window.getComputedStyle(document.documentElement);
        const d = Number.parseInt(cs.getPropertyValue('--px-cell').trim(), 10);
        const m = Number.parseInt(cs.getPropertyValue('--px-cell-mobile').trim(), 10);
        if (Number.isFinite(d) && d >= 4)
            cachedDesktopCell = d;
        if (Number.isFinite(m) && m >= 4)
            cachedMobileCell = m;
    }
    return {
        desktop: cachedDesktopCell ?? 8,
        mobile: cachedMobileCell ?? 6
    };
}
export function getPixelGridMetrics(viewportWidth?: number): PixelGridMetrics {
    const vw = viewportWidth ?? (typeof window !== 'undefined' ? window.innerWidth : 1280);
    const isMobile = vw <= MOBILE_GRID_BREAKPOINT;
    const { desktop, mobile } = readGridCells();
    const baseStep = isMobile ? mobile : desktop;
    const ditherStep = Math.max(2, Math.round(baseStep / 2));
    return {
        isMobile,
        baseStep,
        ditherStep,
        compactStep: ditherStep,
        compactDitherStep: 2,
        edgeDepth: isMobile ? baseStep * 5 : baseStep * 6,
        edgeDitherDepth: isMobile ? ditherStep * 12 : ditherStep * 14
    };
}
const themeCache = new Map<StudioTheme, StudioThemeTokens>();
const paletteCache = new Map<string, SurfacePalette>();
function withThemeStyle<T>(theme: StudioTheme, reader: (cs: CSSStyleDeclaration) => T): T {
    if (typeof document === 'undefined') {
        throw new Error('CSS variables require DOM');
    }
    if (theme === 'light') {
        return reader(window.getComputedStyle(document.documentElement));
    }
    const existing = document.querySelector<HTMLElement>('.exhibition-shell[data-theme="dark"]');
    if (existing) {
        return reader(window.getComputedStyle(existing));
    }
    const probe = document.createElement('div');
    probe.setAttribute('data-theme', 'dark');
    probe.style.display = 'none';
    document.documentElement.appendChild(probe);
    try {
        return reader(window.getComputedStyle(probe));
    }
    finally {
        probe.remove();
    }
}
function cssVar(cs: CSSStyleDeclaration, name: string): string {
    return cs.getPropertyValue(name).trim();
}
function cssList(cs: CSSStyleDeclaration, name: string): string[] {
    return cssVar(cs, name).split(/\s+/).filter(Boolean);
}
export function getStudioThemeTokens(theme: StudioTheme): StudioThemeTokens {
    const cached = themeCache.get(theme);
    if (cached)
        return cached;
    const tokens = withThemeStyle(theme, (cs): StudioThemeTokens => {
        const dither = cssList(cs, '--edge-dither');
        const faces = cssList(cs, '--edge-faces');
        const hi = cssList(cs, '--edge-hi');
        const sh = cssList(cs, '--edge-sh');
        const logo = cssList(cs, '--logo-tokens');
        return {
            fontPixel: cssVar(cs, '--font-pixel') || '"Pixelify Sans", "Departure Mono", monospace',
            wallBg: cssVar(cs, '--surface-wall'),
            wallDot: cssVar(cs, '--surface-wall-dot'),
            wallFrontier: cssVar(cs, '--surface-wall-frontier'),
            accent: cssVar(cs, '--accent'),
            accentHi: cssVar(cs, '--accent-hi'),
            accentSh: cssVar(cs, '--accent-sh'),
            modalOverlay: cssVar(cs, '--modal-overlay'),
            labelInk: cssVar(cs, '--ink-secondary'),
            normalInk: cssVar(cs, '--ink-normal-hover'),
            labelInvBg: cssVar(cs, '--surface-inverted'),
            labelInvInk: cssVar(cs, '--ink-inv-canvas'),
            pedestalInk: cssVar(cs, '--pedestal-ink'),
            edgeDither: [dither[0], dither[1], dither[2]],
            edgeFaces: [faces[0], faces[1], faces[2], faces[3]],
            edgeHi: [hi[0], hi[1], hi[2], hi[3]],
            edgeSh: [sh[0], sh[1], sh[2], sh[3]],
            logo: {
                bodyFace: logo[0],
                bodyDither: logo[1],
                bodyHi: logo[2],
                bodySh: logo[3],
                rimFace: logo[4],
                bitFace: logo[5],
                bitDither: logo[6],
                bitHi: logo[7],
                bitSh: logo[8],
                eyeFace: logo[9]
            }
        };
    });
    themeCache.set(theme, tokens);
    return tokens;
}
export function getSurfacePalette(tone: PixelSurfaceTone, theme: StudioTheme): SurfacePalette {
    const key = `${tone}|${theme}`;
    const cached = paletteCache.get(key);
    if (cached)
        return cached;
    if (tone === 'edge') {
        const t = getStudioThemeTokens(theme);
        const palette: SurfacePalette = {
            cores: t.edgeFaces,
            coreHi: t.edgeHi,
            coreSh: t.edgeSh,
            mid: t.edgeFaces[1],
            rim: t.edgeFaces[2],
            drop: t.edgeFaces[3],
            hiMid: t.edgeHi[1],
            shMid: t.edgeSh[1],
            hiRim: t.edgeHi[2],
            shRim: t.edgeSh[2],
            hiDrop: t.edgeHi[3],
            shDrop: t.edgeSh[3],
            accent: t.accent,
            accentHi: t.accentHi,
            accentSh: t.accentSh
        };
        paletteCache.set(key, palette);
        return palette;
    }
    const palette = withThemeStyle(theme, (cs): SurfacePalette => {
        const prefix = `--ps-${tone}`;
        const cores = cssList(cs, `${prefix}-cores`);
        const coreHi = cssList(cs, `${prefix}-hi`);
        const coreSh = cssList(cs, `${prefix}-sh`);
        const outer = cssList(cs, `${prefix}-outer`);
        const bevel = cssList(cs, `${prefix}-bevel`);
        return {
            cores: [cores[0], cores[1], cores[2], cores[3]],
            coreHi: [coreHi[0], coreHi[1], coreHi[2], coreHi[3]],
            coreSh: [coreSh[0], coreSh[1], coreSh[2], coreSh[3]],
            mid: outer[0],
            rim: outer[1],
            drop: outer[2],
            hiMid: bevel[0],
            shMid: bevel[1],
            hiRim: bevel[2],
            shRim: bevel[3],
            hiDrop: bevel[4],
            shDrop: bevel[5],
            accent: cssVar(cs, '--accent'),
            accentHi: cssVar(cs, '--accent-hi'),
            accentSh: cssVar(cs, '--accent-sh')
        };
    });
    paletteCache.set(key, palette);
    return palette;
}
