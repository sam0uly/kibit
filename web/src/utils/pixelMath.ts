export const BAYER_4X4 = [
    [0, 8, 2, 10],
    [12, 4, 14, 6],
    [3, 11, 1, 9],
    [15, 7, 13, 5]
] as const;
export function hash2D(x: number, y: number, seed = 0): number {
    const n = Math.sin((x + seed * 13.37) * 127.1 + (y + seed * 7.91) * 311.7) * 43758.5453123;
    return n - Math.floor(n);
}
export function seededRand(seed: number): number {
    const x = Math.sin(seed * 12.9898 + 78.233) * 43758.5453;
    return x - Math.floor(x);
}
export function prefersReducedMotion(): boolean {
    return (typeof window !== 'undefined' &&
        typeof window.matchMedia === 'function' &&
        window.matchMedia('(prefers-reduced-motion: reduce)').matches);
}
export function organicDitherThreshold(gx: number, gy: number, seed = 0): number {
    const bx = ((gx & 3) + 4) & 3;
    const by = ((gy & 3) + 4) & 3;
    const bayer = (BAYER_4X4[by][bx] + 0.5) / 16;
    const fine = hash2D(gx, gy, seed + 17);
    const micro = hash2D(Math.floor(gx / 2), Math.floor(gy / 2), seed + 41);
    return bayer * 0.28 + fine * 0.52 + micro * 0.2;
}
export function organicEdgeWarp(gx: number, gy: number, seed = 0): number {
    const mx = Math.floor(gx / 4);
    const my = Math.floor(gy / 4);
    const fx = (gx / 4) - mx;
    const fy = (gy / 4) - my;
    const ux = fx * fx * (3 - 2 * fx);
    const uy = fy * fy * (3 - 2 * fy);
    const a = hash2D(mx, my, seed + 5);
    const b = hash2D(mx + 1, my, seed + 5);
    const c = hash2D(mx, my + 1, seed + 5);
    const d = hash2D(mx + 1, my + 1, seed + 5);
    const macro = a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy;
    const wave = 0.5 + 0.5 * Math.sin(gx * 0.26 + gy * 0.21 + seed * 1.3);
    const grain = hash2D(Math.floor(gx / 2), Math.floor(gy / 2), seed + 29);
    return (macro * 0.54 + wave * 0.22 + grain * 0.24 - 0.5) * 2;
}
export function releaseCanvas(canvas: HTMLCanvasElement | null | undefined): void {
    if (!canvas)
        return;
    canvas.width = 0;
    canvas.height = 0;
}
