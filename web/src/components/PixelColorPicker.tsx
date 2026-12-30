import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import type { PixelFlavor } from 'kibit/core';
import type { StudioTheme } from '../styles/themeTokens';
import { PixelSurface } from './PixelSurface';
import { PixelTooltip } from './PixelTooltip';

export type ColorChannelKey = 'primary' | 'accent' | 'eye' | 'screen';

export interface PixelColorPickerProps {
  open: boolean;
  anchorEl: HTMLElement | null;
  activeChannel: ColorChannelKey;
  colors: Record<ColorChannelKey, string>;
  defaultColors: Record<ColorChannelKey, string>;
  flavor: PixelFlavor;
  theme: StudioTheme;
  onSelectChannel: (key: ColorChannelKey) => void;
  onChangeColor: (key: ColorChannelKey, hex: string) => void;
  onClose: () => void;
}

const CHANNELS: ReadonlyArray<{ key: ColorChannelKey; short: string; full: string }> = [
  { key: 'primary', short: 'pri', full: 'primary body' },
  { key: 'accent', short: 'acc', full: 'accent & brush' },
  { key: 'eye', short: 'eye', full: 'eye glow' },
  { key: 'screen', short: 'scr', full: 'screen / visor' }
];

const STUDIO_SWATCHES: readonly string[] = [
  '#E54424', '#FF6B4A', '#FF9F1C', '#FACC15',
  '#4ADE80', '#2DD4BF', '#38BDF8', '#2F6FED',
  '#6366F1', '#A855F7', '#F472B6', '#FB7185',
  '#F5F1E8', '#B8B0A0', '#475569', '#151412'
];

function clamp(n: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, n));
}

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

function hexToRgb(hex: string): [number, number, number] {
  const norm = normalizeHex(hex) ?? '#151412';
  return [
    parseInt(norm.slice(1, 3), 16),
    parseInt(norm.slice(3, 5), 16),
    parseInt(norm.slice(5, 7), 16)
  ];
}

function rgbToHex(r: number, g: number, b: number): string {
  const h = (v: number) => clamp(Math.round(v), 0, 255).toString(16).padStart(2, '0');
  return `#${h(r)}${h(g)}${h(b)}`.toUpperCase();
}

function rgbToHsv(r: number, g: number, b: number): [number, number, number] {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const d = max - min;
  let h = 0;
  if (d !== 0) {
    if (max === rn) h = ((gn - bn) / d) % 6;
    else if (max === gn) h = (bn - rn) / d + 2;
    else h = (rn - gn) / d + 4;
    h *= 60;
    if (h < 0) h += 360;
  }
  const s = max === 0 ? 0 : d / max;
  return [h, s, max];
}

function hsvToRgb(h: number, s: number, v: number): [number, number, number] {
  const c = v * s;
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
  const m = v - c;
  let r1 = 0;
  let g1 = 0;
  let b1 = 0;
  if (h < 60) [r1, g1, b1] = [c, x, 0];
  else if (h < 120) [r1, g1, b1] = [x, c, 0];
  else if (h < 180) [r1, g1, b1] = [0, c, x];
  else if (h < 240) [r1, g1, b1] = [0, x, c];
  else if (h < 300) [r1, g1, b1] = [x, 0, c];
  else [r1, g1, b1] = [c, 0, x];
  return [Math.round((r1 + m) * 255), Math.round((g1 + m) * 255), Math.round((b1 + m) * 255)];
}

function mixHex(a: string, b: string, ratio: number): string {
  const [r1, g1, b1] = hexToRgb(a);
  const [r2, g2, b2] = hexToRgb(b);
  const t = clamp(ratio, 0, 1);
  return rgbToHex(r1 + (r2 - r1) * t, g1 + (g2 - g1) * t, b1 + (b2 - b1) * t);
}

function shadeDelta(hex: string, amount: number): string {
  const [r, g, b] = hexToRgb(hex);
  if (amount >= 0) {
    return rgbToHex(r + (255 - r) * amount, g + (255 - g) * amount, b + (255 - b) * amount);
  }
  const f = 1 + amount;
  return rgbToHex(r * f, g * f, b * f);
}

function complementHex(hex: string): string {
  const [r, g, b] = hexToRgb(hex);
  const [h, s, v] = rgbToHsv(r, g, b);
  const [nr, ng, nb] = hsvToRgb((h + 180) % 360, Math.max(0.25, s), Math.max(0.3, v));
  return rgbToHex(nr, ng, nb);
}

function tempShiftHex(hex: string, target: 'warm' | 'cool'): string {
  return mixHex(hex, target === 'warm' ? '#FF7A2F' : '#2F8BFF', 0.22);
}

/**
 * Custom studio-native pixel Color Picker & Color Mixer popover.
 * Features HSV pixel canvas, hue bar, RGB channels, editable hex input, 16-swatch pixel palette,
 * and a dedicated A <-> B color mixer with a 7-step clickable blend ramp & harmony actions.
 */
export const PixelColorPicker: React.FC<PixelColorPickerProps> = ({
  open,
  anchorEl,
  activeChannel,
  colors,
  defaultColors,
  flavor,
  theme,
  onSelectChannel,
  onChangeColor,
  onClose
}) => {
  const [tab, setTab] = useState<'pick' | 'mix'>('pick');
  const [hexDraft, setHexDraft] = useState(colors[activeChannel].toUpperCase());
  const [hsv, setHsv] = useState<[number, number, number]>(() => {
    const [r, g, b] = hexToRgb(colors[activeChannel]);
    return rgbToHsv(r, g, b);
  });

  // Mixer state
  const [mixA, setMixA] = useState<string>(colors.primary);
  const [mixB, setMixB] = useState<string>(colors.accent);
  const [mixRatio, setMixRatio] = useState<number>(0.5);
  const [activeWell, setActiveWell] = useState<'A' | 'B'>('A');

  const popoverRef = useRef<HTMLDivElement | null>(null);
  const svCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const hueCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const [pos, setPos] = useState<{ left: number; top: number }>({ left: -9999, top: -9999 });

  const currentHex = colors[activeChannel].toUpperCase();
  const [curR, curG, curB] = useMemo(() => hexToRgb(currentHex), [currentHex]);

  // Sync draft & HSV when active channel or external color changes
  useEffect(() => {
    setHexDraft(currentHex);
    const [r, g, b] = hexToRgb(currentHex);
    const [nh, ns, nv] = rgbToHsv(r, g, b);
    setHsv((prev) => [ns === 0 ? prev[0] : nh, ns, nv]);
  }, [currentHex, activeChannel]);

  // Seed mixer wells when opening
  useEffect(() => {
    if (!open) return;
    setMixA(colors[activeChannel]);
    const other: ColorChannelKey = activeChannel === 'primary' ? 'accent' : 'primary';
    setMixB(colors[other]);
    setMixRatio(0.5);
  }, [open, activeChannel]);

  // Close on Escape (stop propagation so Inspector stays open!) or outside pointerdown
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        onClose();
      }
    };
    const onPointerDown = (e: PointerEvent) => {
      const target = e.target as Node | null;
      if (!target) return;
      if (popoverRef.current?.contains(target)) return;
      if (anchorEl?.contains(target)) return;
      const chip = (target as HTMLElement).closest?.('[data-color-chip]');
      if (chip) return;
      onClose();
    };
    window.addEventListener('keydown', onKey, true);
    window.addEventListener('pointerdown', onPointerDown, true);
    return () => {
      window.removeEventListener('keydown', onKey, true);
      window.removeEventListener('pointerdown', onPointerDown, true);
    };
  }, [open, anchorEl, onClose]);

  // Smart positioning: prefer right side of inspector card so the dude stays visible live!
  useLayoutEffect(() => {
    if (!open || !popoverRef.current) return;
    const pr = popoverRef.current.getBoundingClientRect();
    const card = anchorEl?.closest('#inspector-card') ?? anchorEl;
    const cr = card?.getBoundingClientRect();
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const pad = 14;
    const gap = 16;

    let left = Math.round((vw - pr.width) / 2);
    let top = Math.round((vh - pr.height) / 2);

    if (cr) {
      // Desktop: dock beside the inspector card (right preferred, then left) so dude preview stays unobstructed
      if (cr.right + gap + pr.width <= vw - pad) {
        left = Math.round(cr.right + gap);
        top = Math.round(clamp(cr.bottom - pr.height, pad, vh - pr.height - pad));
      } else if (cr.left - gap - pr.width >= pad) {
        left = Math.round(cr.left - gap - pr.width);
        top = Math.round(clamp(cr.bottom - pr.height, pad, vh - pr.height - pad));
      } else if (anchorEl) {
        const ar = anchorEl.getBoundingClientRect();
        left = Math.round(clamp(ar.left + ar.width / 2 - pr.width / 2, pad, vw - pr.width - pad));
        const above = ar.top - pr.height - 10;
        top = Math.round(above >= pad ? above : clamp(ar.bottom + 10, pad, vh - pr.height - pad));
      }
    }

    setPos({ left, top });
  }, [open, anchorEl, tab]);

  // Paint crisp stepped pixel SV field
  useEffect(() => {
    if (!open || tab !== 'pick') return;
    const canvas = svCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const w = canvas.width;
    const h = canvas.height;
    const cols = 28;
    const rows = 16;
    const cw = w / cols;
    const ch = h / rows;
    ctx.imageSmoothingEnabled = false;

    for (let gy = 0; gy < rows; gy++) {
      const v = 1 - gy / (rows - 1);
      for (let gx = 0; gx < cols; gx++) {
        const s = gx / (cols - 1);
        const [r, g, b] = hsvToRgb(hsv[0], s, v);
        ctx.fillStyle = rgbToHex(r, g, b);
        const x0 = Math.floor(gx * cw);
        const y0 = Math.floor(gy * ch);
        const x1 = Math.floor((gx + 1) * cw);
        const y1 = Math.floor((gy + 1) * ch);
        ctx.fillRect(x0, y0, x1 - x0, y1 - y0);
      }
    }
  }, [open, tab, hsv[0]]);

  // Paint crisp stepped pixel Hue strip
  useEffect(() => {
    if (!open || tab !== 'pick') return;
    const canvas = hueCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const w = canvas.width;
    const h = canvas.height;
    const steps = 36;
    const sw = w / steps;
    ctx.imageSmoothingEnabled = false;
    for (let i = 0; i < steps; i++) {
      const [r, g, b] = hsvToRgb((i / steps) * 360, 1, 1);
      ctx.fillStyle = rgbToHex(r, g, b);
      const x0 = Math.floor(i * sw);
      const x1 = Math.floor((i + 1) * sw);
      ctx.fillRect(x0, 0, x1 - x0, h);
    }
  }, [open, tab]);

  const applyHsv = useCallback(
    (nh: number, ns: number, nv: number) => {
      setHsv([nh, ns, nv]);
      const [r, g, b] = hsvToRgb(nh, ns, nv);
      onChangeColor(activeChannel, rgbToHex(r, g, b));
    },
    [activeChannel, onChangeColor]
  );

  const handleSvPointer = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const s = clamp((e.clientX - rect.left) / rect.width, 0, 1);
    const v = clamp(1 - (e.clientY - rect.top) / rect.height, 0, 1);
    applyHsv(hsv[0], s, v);
  };

  const handleHuePointer = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const h = clamp(((e.clientX - rect.left) / rect.width) * 360, 0, 359.9);
    applyHsv(h, hsv[1], hsv[2]);
  };

  const handleRgbSlider = (idx: 0 | 1 | 2, val: number) => {
    const next: [number, number, number] = [curR, curG, curB];
    next[idx] = clamp(val, 0, 255);
    onChangeColor(activeChannel, rgbToHex(next[0], next[1], next[2]));
  };

  const handleHexInput = (val: string) => {
    setHexDraft(val);
    const parsed = normalizeHex(val);
    if (parsed) {
      onChangeColor(activeChannel, parsed);
    }
  };

  const handleMixApply = (a: string, b: string, ratio: number) => {
    setMixA(a);
    setMixB(b);
    setMixRatio(ratio);
    onChangeColor(activeChannel, mixHex(a, b, ratio));
  };

  const mixRamp = useMemo(
    () => [0, 1 / 6, 2 / 6, 3 / 6, 4 / 6, 5 / 6, 1].map((t) => mixHex(mixA, mixB, t)),
    [mixA, mixB]
  );

  const mixedHex = useMemo(() => mixHex(mixA, mixB, mixRatio), [mixA, mixB, mixRatio]);

  if (!open || typeof document === 'undefined') return null;

  return createPortal(
    <div
      ref={popoverRef}
      id="pixel-color-picker"
      className="pixel-color-popover"
      data-theme={theme}
      data-flavor={flavor}
      style={{ left: `${pos.left}px`, top: `${pos.top}px` }}
      role="dialog"
      aria-label="Custom pixel color picker and mixer"
    >
      <PixelSurface
        flavor={flavor}
        theme={theme}
        tone="card"
        seed={613}
        bleed={12}
        snapToGrid={false}
        morphMode="style"
        morphOrigin="scatter"
      />

      <div className="pcp-inner">
        {/* Top Row: Channel Tabs + Mode Switch (pick / mix) + Close */}
        <div className="pcp-header">
          <div className="pcp-channels" role="tablist" aria-label="Color channels">
            {CHANNELS.map((ch) => {
              const active = ch.key === activeChannel;
              return (
                <PixelTooltip
                  key={ch.key}
                  content={ch.full}
                  placement="top"
                  flavor={flavor}
                  theme={theme}
                >
                  <button
                    type="button"
                    role="tab"
                    aria-selected={active}
                    className="pcp-ch-btn"
                    data-active={active ? 'true' : 'false'}
                    onClick={() => onSelectChannel(ch.key)}
                  >
                    <span
                      className="pcp-ch-dot"
                      style={{ backgroundColor: colors[ch.key] }}
                      aria-hidden="true"
                    />
                    <span>{ch.short}</span>
                  </button>
                </PixelTooltip>
              );
            })}
          </div>

          <button
            type="button"
            className="pcp-close-btn"
            onClick={onClose}
            aria-label="Close color picker"
          >
            ×
          </button>
        </div>

        {/* Mode Tabs: Pick vs Mix + Current Preview & Reset */}
        <div className="pcp-toolbar">
          <div className="pcp-mode-group" role="group" aria-label="Picker mode">
            <button
              id="pcp-tab-pick"
              type="button"
              className="pcp-mode-btn"
              data-active={tab === 'pick' ? 'true' : 'false'}
              onClick={() => setTab('pick')}
            >
              pick
            </button>
            <button
              id="pcp-tab-mix"
              type="button"
              className="pcp-mode-btn"
              data-active={tab === 'mix' ? 'true' : 'false'}
              onClick={() => setTab('mix')}
            >
              mix
            </button>
          </div>

          <div className="pcp-current-group">
            <span
              className="pcp-live-swatch"
              style={{ backgroundColor: currentHex }}
              aria-hidden="true"
            />
            <input
              id="pcp-hex-input"
              type="text"
              className="pcp-hex-input"
              value={hexDraft}
              maxLength={7}
              spellCheck={false}
              aria-label="Hex color value"
              onChange={(e) => handleHexInput(e.target.value)}
              onBlur={() => setHexDraft(currentHex)}
            />
            <PixelTooltip
              content="reset channel to dude default"
              placement="top"
              flavor={flavor}
              theme={theme}
            >
              <button
                type="button"
                className="pcp-reset-btn"
                onClick={() => onChangeColor(activeChannel, defaultColors[activeChannel])}
                aria-label="Reset channel color"
              >
                ↺
              </button>
            </PixelTooltip>
          </div>
        </div>

        {tab === 'pick' ? (
          <div className="pcp-pick-body">
            {/* 2D Pixel Saturation / Value Canvas */}
            <div className="pcp-sv-wrap">
              <canvas
                ref={svCanvasRef}
                width={224}
                height={120}
                className="pcp-sv-canvas"
                onPointerDown={(e) => {
                  e.currentTarget.setPointerCapture(e.pointerId);
                  handleSvPointer(e);
                }}
                onPointerMove={(e) => {
                  if (e.buttons & 1) handleSvPointer(e);
                }}
              />
              <span
                className="pcp-sv-cursor"
                style={{
                  left: `${hsv[1] * 100}%`,
                  top: `${(1 - hsv[2]) * 100}%`
                }}
                aria-hidden="true"
              />
            </div>

            {/* Pixel Hue Bar */}
            <div className="pcp-hue-wrap">
              <canvas
                ref={hueCanvasRef}
                width={224}
                height={18}
                className="pcp-hue-canvas"
                onPointerDown={(e) => {
                  e.currentTarget.setPointerCapture(e.pointerId);
                  handleHuePointer(e);
                }}
                onPointerMove={(e) => {
                  if (e.buttons & 1) handleHuePointer(e);
                }}
              />
              <span
                className="pcp-hue-thumb"
                style={{ left: `${(hsv[0] / 360) * 100}%` }}
                aria-hidden="true"
              />
            </div>

            {/* Compact RGB Sliders */}
            <div className="pcp-rgb-grid">
              {(
                [
                  ['r', curR, 0, '#E54424'],
                  ['g', curG, 1, '#22C55E'],
                  ['b', curB, 2, '#2F6FED']
                ] as const
              ).map(([lbl, val, idx, col]) => (
                <div key={lbl} className="pcp-rgb-row">
                  <span className="pcp-rgb-lbl" style={{ color: col }}>
                    {lbl}
                  </span>
                  <input
                    type="range"
                    min={0}
                    max={255}
                    value={val}
                    aria-label={`${lbl.toUpperCase()} channel`}
                    className="range-input pcp-rgb-slider"
                    onChange={(e) => handleRgbSlider(idx, Number(e.target.value))}
                  />
                  <span className="pcp-rgb-val">{val}</span>
                </div>
              ))}
            </div>

            {/* 16-Color Curated Pixel Swatches */}
            <div className="pcp-palette-grid" role="group" aria-label="Studio pixel swatches">
              {STUDIO_SWATCHES.map((sw) => (
                <button
                  key={sw}
                  type="button"
                  className="pcp-swatch-btn"
                  data-active={currentHex === sw ? 'true' : 'false'}
                  style={{ backgroundColor: sw }}
                  aria-label={`Select color ${sw}`}
                  onClick={() => onChangeColor(activeChannel, sw)}
                />
              ))}
            </div>
          </div>
        ) : (
          <div className="pcp-mix-body">
            {/* Color Mixer: Well A <-> Well B */}
            <div className="pcp-wells-row">
              <button
                type="button"
                className="pcp-well"
                data-active={activeWell === 'A' ? 'true' : 'false'}
                onClick={() => setActiveWell('A')}
              >
                <span className="pcp-well-box" style={{ backgroundColor: mixA }} />
                <span className="pcp-well-meta">
                  <strong>mix a</strong>
                  <span>{mixA.toLowerCase()}</span>
                </span>
              </button>

              <PixelTooltip content="swap well a & b" placement="top" flavor={flavor} theme={theme}>
                <button
                  type="button"
                  className="pcp-swap-btn"
                  aria-label="Swap mixer colors"
                  onClick={() => handleMixApply(mixB, mixA, mixRatio)}
                >
                  ⇄
                </button>
              </PixelTooltip>

              <button
                type="button"
                className="pcp-well"
                data-active={activeWell === 'B' ? 'true' : 'false'}
                onClick={() => setActiveWell('B')}
              >
                <span className="pcp-well-box" style={{ backgroundColor: mixB }} />
                <span className="pcp-well-meta">
                  <strong>mix b</strong>
                  <span>{mixB.toLowerCase()}</span>
                </span>
              </button>
            </div>

            {/* 7-Step Clickable Pixel Blend Ramp */}
            <div className="pcp-ramp-block">
              <div className="pcp-ramp-head">
                <span>blend ramp</span>
                <span>{Math.round(mixRatio * 100)}%</span>
              </div>
              <div className="pcp-ramp-strip" role="group" aria-label="7-step color blend ramp">
                {mixRamp.map((hex, i) => {
                  const t = i / (mixRamp.length - 1);
                  const active = Math.abs(mixRatio - t) < 0.08 && currentHex === hex;
                  return (
                    <button
                      key={`${hex}-${i}`}
                      type="button"
                      className="pcp-ramp-step"
                      data-active={active ? 'true' : 'false'}
                      style={{ backgroundColor: hex }}
                      aria-label={`Apply ${Math.round(t * 100)}% mix ${hex}`}
                      onClick={() => handleMixApply(mixA, mixB, t)}
                    />
                  );
                })}
              </div>
              <input
                type="range"
                min={0}
                max={100}
                value={Math.round(mixRatio * 100)}
                aria-label="Mix ratio"
                className="range-input pcp-mix-slider"
                onChange={(e) => handleMixApply(mixA, mixB, Number(e.target.value) / 100)}
              />
            </div>

            {/* Load Well A/B from Dude Channels or Studio Palette */}
            <div className="pcp-load-row">
              <span className="pcp-load-lbl">load {activeWell.toLowerCase()}:</span>
              <div className="pcp-load-chips">
                {CHANNELS.map((ch) => (
                  <button
                    key={ch.key}
                    type="button"
                    className="pcp-load-chip"
                    onClick={() => {
                      const picked = colors[ch.key];
                      if (activeWell === 'A') handleMixApply(picked, mixB, mixRatio);
                      else handleMixApply(mixA, picked, mixRatio);
                    }}
                  >
                    <span className="pcp-ch-dot" style={{ backgroundColor: colors[ch.key] }} />
                    {ch.short}
                  </button>
                ))}
              </div>
            </div>

            <div className="pcp-palette-grid" role="group" aria-label="Load swatch into active mix well">
              {STUDIO_SWATCHES.map((sw) => (
                <button
                  key={sw}
                  type="button"
                  className="pcp-swatch-btn"
                  data-active={(activeWell === 'A' ? mixA : mixB).toUpperCase() === sw ? 'true' : 'false'}
                  style={{ backgroundColor: sw }}
                  aria-label={`Load ${sw} into mix ${activeWell}`}
                  onClick={() => {
                    if (activeWell === 'A') handleMixApply(sw, mixB, mixRatio);
                    else handleMixApply(mixA, sw, mixRatio);
                  }}
                />
              ))}
            </div>

            {/* Quick Pixel Harmony & Tint Actions */}
            <div className="pcp-harmony-row">
              <button
                type="button"
                className="pcp-action-btn"
                onClick={() => onChangeColor(activeChannel, shadeDelta(currentHex, -0.22))}
              >
                -shade
              </button>
              <button
                type="button"
                className="pcp-action-btn"
                onClick={() => onChangeColor(activeChannel, shadeDelta(currentHex, 0.24))}
              >
                +tint
              </button>
              <button
                type="button"
                className="pcp-action-btn"
                onClick={() => onChangeColor(activeChannel, complementHex(currentHex))}
              >
                comp
              </button>
              <button
                type="button"
                className="pcp-action-btn"
                onClick={() => onChangeColor(activeChannel, tempShiftHex(currentHex, 'warm'))}
              >
                warm
              </button>
              <button
                type="button"
                className="pcp-action-btn"
                onClick={() => onChangeColor(activeChannel, tempShiftHex(currentHex, 'cool'))}
              >
                cool
              </button>
              <button
                type="button"
                className="pcp-action-btn"
                onClick={() => {
                  const pick = STUDIO_SWATCHES[Math.floor(Math.random() * STUDIO_SWATCHES.length)];
                  onChangeColor(activeChannel, mixHex(pick, mixedHex, 0.35));
                }}
              >
                rand
              </button>
            </div>
          </div>
        )}
      </div>
    </div>,
    document.body
  );
};
