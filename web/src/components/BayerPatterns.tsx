import React from 'react';
import { BAYER_4X4 } from '../utils/pixelMath';

function buildBayerAuraPath(gridSize = 24): string {
  const half = (gridSize - 1) / 2;
  const maxR = gridSize * 0.49;
  const cmds: string[] = [];

  for (let y = 0; y < gridSize; y++) {
    for (let x = 0; x < gridSize; x++) {
      const dist = Math.hypot(x - half, y - half);
      const norm = 1 - dist / maxR;
      if (norm <= 0) continue;

      const intensity = Math.pow(norm, 1.35) * 0.88;
      const threshold = (BAYER_4X4[y & 3][x & 3] + 0.5) / 16;
      if (intensity > threshold) {
        cmds.push(`M${x} ${y}h1v1h-1z`);
      }
    }
  }
  return cmds.join('');
}

function buildDitherPedestalPath(): string {
  // 18x5 pixel elliptical 1-bit Bayer pedestal shadow beneath each floating specimen
  const w = 18;
  const h = 5;
  const cx = (w - 1) / 2;
  const cy = (h - 1) / 2;
  const cmds: string[] = [];

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const rx = (x - cx) / (w * 0.48);
      const ry = (y - cy) / (h * 0.48);
      const d = rx * rx + ry * ry;
      if (d > 1) continue;
      const intensity = (1 - d) * 0.92;
      const threshold = (BAYER_4X4[y & 3][x & 3] + 0.5) / 16;
      if (intensity > threshold) {
        cmds.push(`M${x} ${y}h1v1h-1z`);
      }
    }
  }
  return cmds.join('');
}

// Precomputed once at module load -> single <path> per specimen for locked 60fps performance
const AURA_PATH_D = buildBayerAuraPath(24);
const PEDESTAL_PATH_D = buildDitherPedestalPath();

export const BayerAura: React.FC<{ color: string; size?: number; className?: string }> = React.memo(
  ({ color, size = 120, className }) => (
    <svg
      className={className}
      width={size}
      height={size}
      viewBox="0 0 24 24"
      shapeRendering="crispEdges"
      aria-hidden="true"
    >
      <path d={AURA_PATH_D} fill={color} />
    </svg>
  )
);
BayerAura.displayName = 'BayerAura';

export const DitherPedestal: React.FC<{ width?: number; className?: string }> = React.memo(
  ({ width = 72, className }) => (
    <svg
      className={className}
      width={width}
      height={Math.round((width * 5) / 18)}
      viewBox="0 0 18 5"
      shapeRendering="crispEdges"
      aria-hidden="true"
    >
      <path d={PEDESTAL_PATH_D} fill="currentColor" />
    </svg>
  )
);
DitherPedestal.displayName = 'DitherPedestal';
