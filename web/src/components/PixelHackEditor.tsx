import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  resolvePalette,
  type AgentIconData,
  type AgentPalette,
  type PixelChar,
  type PixelFlavor,
  type PixelOverrideMap
} from 'kibit/core';
import type { StudioTheme } from '../styles/themeTokens';
import { PixelSurface } from './PixelSurface';
import { PixelTooltip } from './PixelTooltip';

export type HackTool = 'paint' | 'erase' | 'fill' | 'pick';

export interface PixelHackEditorProps {
  icon: AgentIconData;
  colors: AgentPalette;
  flavor: PixelFlavor;
  theme: StudioTheme;
  surface: StudioTheme;
  overrides: PixelOverrideMap;
  onChangeOverrides: (next: PixelOverrideMap) => void;
  onStatus?: (msg: string) => void;
}

const STUDIO_SWATCHES: readonly string[] = [
  '#E54424',
  '#FF80D5',
  '#FF9F1C',
  '#FACC15',
  '#4ADE80',
  '#38BDF8',
  '#A855F7',
  '#F5F1E8',
  '#151412'
];

function normalizeHex(raw: string): string | null {
  const s = raw.trim().replace(/^#/, '');
  if (/^[0-9a-fA-F]{3}$/.test(s)) {
    return `#${s[0]}${s[0]}${s[1]}${s[1]}${s[2]}${s[2]}`.toUpperCase();
  }
  if (/^[0-9a-fA-F]{6}$/.test(s)) {
    return `#${s}`.toUpperCase();
  }
  return null;
}

function getBaseCellColor(
  icon: AgentIconData,
  x: number,
  y: number,
  palette: ReturnType<typeof resolvePalette>
): string | null {
  const ch = icon.grid[y]?.[x] as PixelChar | undefined;
  switch (ch) {
    case 'P':
      return palette.primary;
    case 'S':
      return palette.shade;
    case 'H':
      return palette.highlight;
    case 'A':
      return palette.accent;
    case 'B':
      return palette.screen;
    case 'E':
      return palette.eye;
    case 'M':
      return palette.mouth;
    default:
      return null;
  }
}

function getEffectiveColor(
  icon: AgentIconData,
  x: number,
  y: number,
  palette: ReturnType<typeof resolvePalette>,
  overrides: PixelOverrideMap
): string | null {
  const key = `${x},${y}`;
  if (key in overrides) {
    return overrides[key];
  }
  return getBaseCellColor(icon, x, y, palette);
}

function applyCellOverride(
  icon: AgentIconData,
  palette: ReturnType<typeof resolvePalette>,
  overrides: PixelOverrideMap,
  x: number,
  y: number,
  target: string | null
): PixelOverrideMap {
  if (x < 0 || x >= 16 || y < 0 || y >= 16) return overrides;
  const key = `${x},${y}`;
  const base = getBaseCellColor(icon, x, y, palette);
  const normalizedTarget = target === null ? null : target.toUpperCase();
  const normalizedBase = base === null ? null : base.toUpperCase();

  if (normalizedTarget === normalizedBase) {
    if (!(key in overrides)) return overrides;
    const next = { ...overrides };
    delete next[key];
    return next;
  }

  if (overrides[key]?.toUpperCase() === normalizedTarget || (overrides[key] === null && normalizedTarget === null)) {
    return overrides;
  }

  return { ...overrides, [key]: normalizedTarget };
}

function floodFillOverrides(
  icon: AgentIconData,
  palette: ReturnType<typeof resolvePalette>,
  overrides: PixelOverrideMap,
  startX: number,
  startY: number,
  fillColor: string | null
): PixelOverrideMap {
  const startColor = getEffectiveColor(icon, startX, startY, palette, overrides)?.toUpperCase() ?? null;
  const targetColor = fillColor?.toUpperCase() ?? null;
  if (startColor === targetColor) return overrides;

  let next = overrides;
  const visited = new Uint8Array(256);
  const queue: Array<[number, number]> = [[startX, startY]];

  while (queue.length > 0) {
    const [cx, cy] = queue.pop()!;
    const idx = cy * 16 + cx;
    if (visited[idx]) continue;
    visited[idx] = 1;

    const current = getEffectiveColor(icon, cx, cy, palette, overrides)?.toUpperCase() ?? null;
    if (current !== startColor) continue;

    next = applyCellOverride(icon, palette, next, cx, cy, targetColor);

    if (cx > 0) queue.push([cx - 1, cy]);
    if (cx < 15) queue.push([cx + 1, cy]);
    if (cy > 0) queue.push([cx, cy - 1]);
    if (cy < 15) queue.push([cx, cy + 1]);
  }

  return next;
}

export const PixelHackEditor: React.FC<PixelHackEditorProps> = ({
  icon,
  colors,
  flavor,
  theme,
  surface,
  overrides,
  onChangeOverrides,
  onStatus
}) => {
  const palette = useMemo(
    () => resolvePalette(icon.defaultColors, colors, flavor === '2d'),
    [icon.defaultColors, colors, flavor]
  );

  const [tool, setTool] = useState<HackTool>('paint');
  const [brushColor, setBrushColor] = useState<string>(() => colors.accent.toUpperCase());
  const [hexDraft, setHexDraft] = useState<string>(() => colors.accent.toUpperCase());
  const [mirrorX, setMirrorX] = useState<boolean>(false);
  const [showGrid, setShowGrid] = useState<boolean>(true);
  const [hoverCoord, setHoverCoord] = useState<{ x: number; y: number } | null>(null);
  const [history, setHistory] = useState<PixelOverrideMap[]>([]);
  const [future, setFuture] = useState<PixelOverrideMap[]>([]);

  const gridRef = useRef<HTMLDivElement | null>(null);
  const drawingRef = useRef<{ active: boolean; mode: 'paint' | 'erase'; snapshot: PixelOverrideMap } | null>(null);
  const overridesRef = useRef(overrides);
  overridesRef.current = overrides;

  useEffect(() => {
    const nextColor = colors.accent.toUpperCase();
    setBrushColor(nextColor);
    setHexDraft(nextColor);
    setHistory([]);
    setFuture([]);
  }, [icon.id]);

  const selectBrush = useCallback((hex: string) => {
    const upper = hex.toUpperCase();
    setBrushColor(upper);
    setHexDraft(upper);
    setTool((prev) => (prev === 'erase' || prev === 'pick' ? 'paint' : prev));
  }, []);

  const commitOverrides = useCallback(
    (next: PixelOverrideMap, snapshot?: PixelOverrideMap) => {
      if (next === overridesRef.current) return;
      setHistory((prev) => [...prev.slice(-39), snapshot ?? overridesRef.current]);
      setFuture([]);
      onChangeOverrides(next);
    },
    [onChangeOverrides]
  );

  const undo = useCallback(() => {
    setHistory((prev) => {
      if (prev.length === 0) return prev;
      const previous = prev[prev.length - 1];
      setFuture((f) => [...f.slice(-39), overridesRef.current]);
      onChangeOverrides(previous);
      onStatus?.('undo');
      return prev.slice(0, -1);
    });
  }, [onChangeOverrides, onStatus]);

  const redo = useCallback(() => {
    setFuture((prev) => {
      if (prev.length === 0) return prev;
      const restored = prev[prev.length - 1];
      setHistory((h) => [...h.slice(-39), overridesRef.current]);
      onChangeOverrides(restored);
      onStatus?.('redo');
      return prev.slice(0, -1);
    });
  }, [onChangeOverrides, onStatus]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      const key = e.key.toLowerCase();
      if ((e.ctrlKey || e.metaKey) && key === 'z') {
        e.preventDefault();
        if (e.shiftKey) redo();
        else undo();
      } else if ((e.ctrlKey || e.metaKey) && key === 'y') {
        e.preventDefault();
        redo();
      } else if (!e.ctrlKey && !e.metaKey && !e.altKey) {
        if (key === 'b' || key === 'p') setTool('paint');
        else if (key === 'e') setTool('erase');
        else if (key === 'g') setTool('fill');
        else if (key === 'i') setTool('pick');
        else if (key === 'm') setMirrorX((v) => !v);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [undo, redo]);

  const coordFromPointer = (clientX: number, clientY: number): { x: number; y: number } | null => {
    const el = gridRef.current;
    if (!el || el.clientWidth === 0 || el.clientHeight === 0) return null;
    const rect = el.getBoundingClientRect();
    const x = Math.floor(((clientX - rect.left - el.clientLeft) / el.clientWidth) * 16);
    const y = Math.floor(((clientY - rect.top - el.clientTop) / el.clientHeight) * 16);
    if (x < 0 || x >= 16 || y < 0 || y >= 16) return null;
    return { x, y };
  };

  const paintAt = useCallback(
    (x: number, y: number, mode: 'paint' | 'erase') => {
      const target = mode === 'erase' ? null : brushColor;
      let next = applyCellOverride(icon, palette, overridesRef.current, x, y, target);
      if (mirrorX) {
        next = applyCellOverride(icon, palette, next, 15 - x, y, target);
      }
      if (next !== overridesRef.current) {
        onChangeOverrides(next);
        onStatus?.(`${mode} (${x},${y})`);
      }
    },
    [brushColor, icon, mirrorX, onChangeOverrides, onStatus, palette]
  );

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.preventDefault();
    const pt = coordFromPointer(e.clientX, e.clientY);
    if (!pt) return;
    setHoverCoord(pt);

    const isRightClick = e.button === 2;
    if (!isRightClick && tool === 'pick') {
      const picked = getEffectiveColor(icon, pt.x, pt.y, palette, overridesRef.current);
      if (picked) {
        selectBrush(picked);
        onStatus?.(`picked ${picked.toUpperCase()}`);
      } else {
        setTool('erase');
        onStatus?.('picked empty');
      }
      return;
    }

    if (!isRightClick && tool === 'fill') {
      let next = floodFillOverrides(icon, palette, overridesRef.current, pt.x, pt.y, brushColor);
      if (mirrorX) {
        next = floodFillOverrides(icon, palette, next, 15 - pt.x, pt.y, brushColor);
      }
      if (next !== overridesRef.current) {
        commitOverrides(next);
        onStatus?.(`fill (${pt.x},${pt.y})`);
      }
      return;
    }

    const mode: 'paint' | 'erase' = isRightClick || tool === 'erase' ? 'erase' : 'paint';
    drawingRef.current = { active: true, mode, snapshot: overridesRef.current };
    e.currentTarget.setPointerCapture(e.pointerId);
    paintAt(pt.x, pt.y, mode);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const pt = coordFromPointer(e.clientX, e.clientY);
    setHoverCoord(pt);
    if (!pt || !drawingRef.current?.active) return;
    paintAt(pt.x, pt.y, drawingRef.current.mode);
  };

  const finishStroke = () => {
    const stroke = drawingRef.current;
    drawingRef.current = null;
    if (!stroke) return;
    if (overridesRef.current !== stroke.snapshot) {
      setHistory((prev) => [...prev.slice(-39), stroke.snapshot]);
      setFuture([]);
    }
  };

  const clearOverrides = () => {
    if (Object.keys(overridesRef.current).length === 0) return;
    commitOverrides({});
    onStatus?.('cleared hacks');
  };

  const dudePalette = useMemo(() => {
    const seen = new Set<string>();
    const entries: Array<{ label: string; hex: string }> = [];
    const candidates: Array<{ label: string; hex: string }> = [
      { label: 'primary', hex: palette.primary },
      { label: 'accent', hex: palette.accent },
      { label: 'eye', hex: palette.eye },
      { label: 'screen', hex: palette.screen },
      { label: 'shade', hex: palette.shade },
      { label: 'highlight', hex: palette.highlight },
      { label: 'mouth', hex: palette.mouth }
    ];
    for (const item of candidates) {
      const upper = item.hex.toUpperCase();
      if (!seen.has(upper)) {
        seen.add(upper);
        entries.push({ label: item.label, hex: upper });
      }
    }
    return entries;
  }, [palette]);

  const overrideCount = Object.keys(overrides).length;

  const tools: ReadonlyArray<{ id: HackTool; label: string; tip: string }> = [
    { id: 'paint', label: 'paint', tip: 'paint pixels (B) · drag to draw' },
    { id: 'erase', label: 'erase', tip: 'erase pixels (E) · or right-click' },
    { id: 'fill', label: 'fill', tip: 'flood-fill matching region (G)' },
    { id: 'pick', label: 'pick', tip: 'sample color from grid (I)' }
  ];

  return (
    <div className="hack-editor" id="pixel-hack-editor">
      <div className="hack-toolbar">
        <div className="hack-tool-group" role="group" aria-label="Pixel hack tools">
          {tools.map((item, idx) => {
            const active = tool === item.id;
            return (
              <PixelTooltip key={item.id} content={item.tip} placement="top" flavor={flavor} theme={theme}>
                <button
                  id={`hack-tool-${item.id}`}
                  type="button"
                  className="hack-btn"
                  data-active={active ? 'true' : 'false'}
                  onClick={() => setTool(item.id)}
                >
                  <PixelSurface
                    flavor={flavor}
                    theme={theme}
                    tone={active ? 'inverted' : 'control-card'}
                    seed={503 + idx * 7}
                    bleed={2}
                    compact
                  />
                  {item.label}
                </button>
              </PixelTooltip>
            );
          })}
        </div>

        <div className="hack-tool-group">
          <PixelTooltip content="horizontal mirror symmetry (M)" placement="top" flavor={flavor} theme={theme}>
            <button
              id="hack-toggle-mirror"
              type="button"
              className="hack-btn"
              data-active={mirrorX ? 'true' : 'false'}
              onClick={() => setMirrorX((v) => !v)}
            >
              <PixelSurface
                flavor={flavor}
                theme={theme}
                tone={mirrorX ? 'accent' : 'control-card'}
                seed={541}
                bleed={2}
                compact
              />
              mir
            </button>
          </PixelTooltip>

          <PixelTooltip content="toggle 16x16 grid lines" placement="top" flavor={flavor} theme={theme}>
            <button
              id="hack-toggle-grid"
              type="button"
              className="hack-btn"
              data-active={showGrid ? 'true' : 'false'}
              onClick={() => setShowGrid((v) => !v)}
            >
              <PixelSurface
                flavor={flavor}
                theme={theme}
                tone={showGrid ? 'inverted' : 'control-card'}
                seed={547}
                bleed={2}
                compact
              />
              grid
            </button>
          </PixelTooltip>
        </div>
      </div>

      <div className="hack-canvas-wrap">
        <div
          ref={gridRef}
          id="hack-pixel-grid"
          className="hack-grid"
          data-surface={surface}
          data-grid={showGrid ? 'true' : 'false'}
          data-tool={tool}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={finishStroke}
          onPointerCancel={finishStroke}
          onPointerLeave={() => {
            setHoverCoord(null);
            finishStroke();
          }}
          onContextMenu={(e) => e.preventDefault()}
          role="application"
          aria-label={`16 by 16 pixel editor for ${icon.name}`}
        >
          {Array.from({ length: 256 }, (_, idx) => {
            const x = idx % 16;
            const y = Math.floor(idx / 16);
            const key = `${x},${y}`;
            const fill = getEffectiveColor(icon, x, y, palette, overrides);
            const isOverridden = key in overrides;
            const isHovered =
              hoverCoord !== null &&
              ((hoverCoord.x === x && hoverCoord.y === y) ||
                (mirrorX && 15 - hoverCoord.x === x && hoverCoord.y === y));
            return (
              <div
                key={key}
                className="hack-cell"
                data-x={x}
                data-y={y}
                data-empty={fill === null ? 'true' : 'false'}
                data-modified={isOverridden ? 'true' : 'false'}
                data-hovered={isHovered ? 'true' : 'false'}
                style={fill ? { backgroundColor: fill } : undefined}
              />
            );
          })}
        </div>

        <div className="hack-meta-bar">
          <span className="hack-coord" id="hack-coord-readout">
            {hoverCoord ? `(${hoverCoord.x}, ${hoverCoord.y})` : 'drag to paint · right-click erase'}
          </span>
          <div className="hack-history-group">
            <button
              id="hack-btn-undo"
              type="button"
              className="hack-mini-btn"
              disabled={history.length === 0}
              onClick={undo}
            >
              undo
            </button>
            <button
              id="hack-btn-redo"
              type="button"
              className="hack-mini-btn"
              disabled={future.length === 0}
              onClick={redo}
            >
              redo
            </button>
            <button
              id="hack-btn-clear"
              type="button"
              className="hack-mini-btn"
              disabled={overrideCount === 0}
              onClick={clearOverrides}
            >
              clear{overrideCount > 0 ? `(${overrideCount})` : ''}
            </button>
          </div>
        </div>
      </div>

      <div className="hack-palette-section">
        <div className="hack-palette-row">
          <span className="hack-palette-label">dude</span>
          <div className="hack-swatches">
            {dudePalette.map((item) => (
              <button
                key={item.hex}
                type="button"
                className="hack-swatch"
                data-active={brushColor === item.hex ? 'true' : 'false'}
                style={{ backgroundColor: item.hex }}
                title={`${item.label} (${item.hex})`}
                aria-label={`Use ${item.label} color ${item.hex}`}
                onClick={() => selectBrush(item.hex)}
              />
            ))}
          </div>
        </div>

        <div className="hack-palette-row">
          <span className="hack-palette-label">ink</span>
          <div className="hack-swatches">
            {STUDIO_SWATCHES.map((hex) => (
              <button
                key={hex}
                type="button"
                className="hack-swatch"
                data-active={brushColor === hex ? 'true' : 'false'}
                style={{ backgroundColor: hex }}
                title={hex}
                aria-label={`Use color ${hex}`}
                onClick={() => selectBrush(hex)}
              />
            ))}
          </div>
          <input
            id="hack-hex-input"
            type="text"
            className="hack-hex-input"
            value={hexDraft}
            maxLength={7}
            spellCheck={false}
            aria-label="Custom brush hex color"
            onChange={(e) => {
              const raw = e.target.value;
              setHexDraft(raw);
              const parsed = normalizeHex(raw);
              if (parsed) {
                setBrushColor(parsed);
                if (tool === 'erase' || tool === 'pick') setTool('paint');
              }
            }}
            onBlur={() => setHexDraft(brushColor)}
          />
        </div>
      </div>
    </div>
  );
};
