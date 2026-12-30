import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AGENT_CATEGORIES,
  AGENT_ICONS,
  computeAgentFrame,
  type AgentIconData,
  type PixelFlavor
} from 'kibit/core';
import { getDudeNormalName } from '../data/dudeNames';
import type { StudioTheme } from '../styles/themeTokens';
import {
  usePixelInfection,
  type InfectionOrigin,
  type PixelSurfaceInfectionHandle
} from '../utils/pixelInfection';
import { releaseCanvas } from '../utils/pixelMath';
import { PixelSurface } from './PixelSurface';

export interface SearchModalProps {
  flavor: PixelFlavor;
  theme: StudioTheme;
  infectOrigin?: InfectionOrigin;
  onSelect: (icon: AgentIconData) => void;
  onClose: () => void;
}

const CATEGORY_LABEL_MAP: Record<string, { label: string; subtitle: string }> =
  AGENT_CATEGORIES.reduce<Record<string, { label: string; subtitle: string }>>((acc, c) => {
    acc[c.id] = { label: c.label, subtitle: c.subtitle };
    return acc;
  }, {});

interface IndexedDude {
  icon: AgentIconData;
  nameLower: string;
  normalLower: string;
  idLower: string;
  roleLower: string;
  worldLower: string;
  taglineLower: string;
  worldLabel: string;
}

const SEARCH_INDEX: readonly IndexedDude[] = AGENT_ICONS.map((icon) => {
  const cat = CATEGORY_LABEL_MAP[icon.category];
  const worldLabel = cat?.label ?? icon.category;
  return {
    icon,
    nameLower: icon.name.toLowerCase(),
    normalLower: getDudeNormalName(icon),
    idLower: icon.id.toLowerCase(),
    roleLower: icon.role.toLowerCase(),
    worldLower: `${worldLabel} ${cat?.subtitle ?? ''} ${icon.category}`.toLowerCase(),
    taglineLower: icon.tagline.toLowerCase(),
    worldLabel
  };
});

// Precomputed default browse order (newest worlds first + classics) -> zero slice/concat per render!
const DEFAULT_ORDERED_INDEX: readonly IndexedDude[] = [
  ...SEARCH_INDEX.slice(-100),
  ...SEARCH_INDEX.slice(0, SEARCH_INDEX.length - 100)
];

const QUICK_TAGS = [
  'desert',
  'dojo',
  'circus',
  'arctic',
  'film',
  'cat',
  'robot',
  'dragon',
  'ramen'
] as const;

// Bounded LRU cache of 32x32 PNG data URLs (1 DOM <img> vs 250+ SVG <rect>s per dude!)
const MAX_THUMB_CACHE = 240;
let sharedThumbCanvas: HTMLCanvasElement | null = null;
const THUMB_URL_CACHE = new Map<string, string>();

function evictOtherThumbFlavors(keepFlavor: PixelFlavor): void {
  const suffix = `:${keepFlavor}`;
  for (const key of THUMB_URL_CACHE.keys()) {
    if (!key.endsWith(suffix)) {
      THUMB_URL_CACHE.delete(key);
    }
  }
}

function releaseSharedThumbCanvas(): void {
  releaseCanvas(sharedThumbCanvas);
  sharedThumbCanvas = null;
}

function getCachedThumbUrl(icon: AgentIconData, flavor: PixelFlavor): string {
  const key = `${icon.id}:${flavor}`;
  const cached = THUMB_URL_CACHE.get(key);
  if (cached) {
    THUMB_URL_CACHE.delete(key);
    THUMB_URL_CACHE.set(key, cached);
    return cached;
  }

  if (typeof document === 'undefined') return '';
  if (!sharedThumbCanvas) {
    sharedThumbCanvas = document.createElement('canvas');
    sharedThumbCanvas.width = 32;
    sharedThumbCanvas.height = 32;
  }
  const ctx = sharedThumbCanvas.getContext('2d');
  if (!ctx) return '';

  ctx.clearRect(0, 0, 32, 32);
  ctx.imageSmoothingEnabled = false;
  const pixels = computeAgentFrame(icon, {
    size: 32,
    state: 'idle',
    flavor,
    pixelRadius: 0,
    pixelGap: 0,
    eyeTrack: false,
    time: 0
  });
  for (let i = 0; i < pixels.length; i++) {
    const p = pixels[i];
    ctx.globalAlpha = p.opacity;
    ctx.fillStyle = p.fill;
    ctx.fillRect(
      Math.round(p.drawX * 2),
      Math.round(p.drawY * 2),
      Math.max(1, Math.round(p.size * 2)),
      Math.max(1, Math.round(p.size * 2))
    );
  }
  ctx.globalAlpha = 1;
  const url = sharedThumbCanvas.toDataURL('image/png');
  if (THUMB_URL_CACHE.size >= MAX_THUMB_CACHE) {
    const oldest = THUMB_URL_CACHE.keys().next().value;
    if (oldest !== undefined) THUMB_URL_CACHE.delete(oldest);
  }
  THUMB_URL_CACHE.set(key, url);
  return url;
}

interface SearchHitTileProps {
  entry: IndexedDude;
  idx: number;
  isActive: boolean;
  flavor: PixelFlavor;
  onHover: (idx: number) => void;
  onSelect: (icon: AgentIconData) => void;
}

const SearchHitTile: React.FC<SearchHitTileProps> = React.memo(
  ({ entry, idx, isActive, flavor, onHover, onSelect }) => {
    const thumbSrc = useMemo(() => getCachedThumbUrl(entry.icon, flavor), [entry.icon, flavor]);
    return (
      <button
        id={`search-hit-${entry.icon.id}`}
        type="button"
        role="option"
        aria-selected={isActive}
        data-search-idx={idx}
        data-active={isActive ? 'true' : 'false'}
        className="search-hit"
        onMouseEnter={() => onHover(idx)}
        onClick={() => onSelect(entry.icon)}
      >
        <img
          src={thumbSrc}
          alt=""
          width={34}
          height={34}
          className="search-thumb-img"
          decoding="async"
          draggable={false}
          aria-hidden="true"
        />
        <span className="search-hit-name">{entry.icon.name}</span>
        <span className="search-hit-meta">
          <span className="search-hit-role">{entry.normalLower}</span>
          <span className="search-hit-world">{entry.worldLabel.toLowerCase()}</span>
        </span>
      </button>
    );
  }
);
SearchHitTile.displayName = 'SearchHitTile';

function scoreMatch(entry: IndexedDude, tokens: string[]): number {
  let total = 0;
  for (let i = 0; i < tokens.length; i++) {
    const tok = tokens[i];
    let best = 0;
    if (entry.nameLower === tok || entry.idLower === tok || entry.normalLower === tok) best = 120;
    else if (
      entry.nameLower.startsWith(tok) ||
      entry.idLower.startsWith(tok) ||
      entry.normalLower.startsWith(tok)
    )
      best = 92;
    else if (
      entry.nameLower.includes(tok) ||
      entry.idLower.includes(tok) ||
      entry.normalLower.includes(tok)
    )
      best = 70;
    else if (entry.roleLower.startsWith(tok)) best = 58;
    else if (entry.roleLower.includes(tok)) best = 45;
    else if (entry.worldLower.includes(tok)) best = 36;
    else if (entry.taglineLower.includes(tok)) best = 20;

    if (best === 0) return 0;
    total += best;
  }
  return total;
}

export const SearchModal: React.FC<SearchModalProps> = ({
  flavor,
  theme,
  infectOrigin = 'top',
  onSelect,
  onClose
}) => {
  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);
  const [visibleLimit, setVisibleLimit] = useState(32);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const gridRef = useRef<HTMLDivElement | null>(null);
  const cardSurfRef = useRef<PixelSurfaceInfectionHandle | null>(null);
  const cardBodyRef = useRef<HTMLDivElement | null>(null);

  usePixelInfection({
    surfaceRef: cardSurfRef,
    contentRef: cardBodyRef,
    origin: infectOrigin,
    seed: 701,
    duration: 450,
    maskCell: 9,
    textLag: 0.14
  });

  useEffect(() => {
    evictOtherThumbFlavors(flavor);
  }, [flavor]);

  useEffect(() => {
    const rafId = requestAnimationFrame(() => {
      inputRef.current?.focus();
      inputRef.current?.select();
    });
    return () => {
      cancelAnimationFrame(rafId);
      releaseSharedThumbCanvas();
    };
  }, []);

  const allMatches = useMemo<readonly IndexedDude[]>(() => {
    const trimmed = query.trim().toLowerCase();
    if (!trimmed) {
      return DEFAULT_ORDERED_INDEX;
    }
    const tokens = trimmed.split(/\s+/).filter(Boolean);
    const scored: Array<{ entry: IndexedDude; score: number }> = [];
    for (let i = 0; i < SEARCH_INDEX.length; i++) {
      const entry = SEARCH_INDEX[i];
      const s = scoreMatch(entry, tokens);
      if (s > 0) scored.push({ entry, score: s });
    }
    scored.sort((a, b) => b.score - a.score || a.entry.nameLower.localeCompare(b.entry.nameLower));
    return scored.map((item) => item.entry);
  }, [query]);

  const displayed = useMemo(
    () => allMatches.slice(0, visibleLimit),
    [allMatches, visibleLimit]
  );

  const handleHoverIdx = useCallback((idx: number) => {
    setActiveIndex(idx);
  }, []);

  useEffect(() => {
    setActiveIndex(0);
    setVisibleLimit(32);
  }, [query]);

  useEffect(() => {
    const activeEl = gridRef.current?.querySelector<HTMLElement>(
      `[data-search-idx="${activeIndex}"]`
    );
    activeEl?.scrollIntoView({ block: 'nearest' });
  }, [activeIndex]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        onClose();
        return;
      }

      if ((e.ctrlKey || e.metaKey) && (e.key.toLowerCase() === 'f' || e.key.toLowerCase() === 'k')) {
        e.preventDefault();
        e.stopPropagation();
        inputRef.current?.focus();
        inputRef.current?.select();
        return;
      }

      if (displayed.length === 0) return;

      const cols = window.innerWidth <= 560 ? 2 : 4;
      const input = inputRef.current;
      if (e.key === 'ArrowRight') {
        if (input && document.activeElement === input && input.selectionStart !== input.value.length) {
          return;
        }
        e.preventDefault();
        setActiveIndex((idx) => (idx + 1) % displayed.length);
      } else if (e.key === 'ArrowLeft') {
        if (input && document.activeElement === input && input.selectionStart !== 0) {
          return;
        }
        e.preventDefault();
        setActiveIndex((idx) => (idx - 1 + displayed.length) % displayed.length);
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        setActiveIndex((idx) => Math.min(displayed.length - 1, idx + cols));
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        setActiveIndex((idx) => Math.max(0, idx - cols));
      } else if (e.key === 'Enter') {
        const chosen = displayed[activeIndex];
        if (chosen) {
          e.preventDefault();
          onSelect(chosen.icon);
        }
      }
    };

    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [displayed, activeIndex, onSelect, onClose]);

  const normalizedQuery = query.trim().toLowerCase();

  return (
    <div className="search-card" id="search-modal-card" data-flavor={flavor}>
      <PixelSurface
        ref={cardSurfRef}
        flavor={flavor}
        theme={theme}
        tone="card"
        seed={701}
        bleed={16}
        initialProgress={0}
        infectOrigin={infectOrigin}
        morphMode="style"
        morphOrigin="scatter"
      />

      <div ref={cardBodyRef} className="search-card-body">
        {/* Progressive Pixel Search Bar */}
        <div className="search-header">
          <div className="search-input-shell">
            <PixelSurface
              flavor={flavor}
              theme={theme}
              tone="control-card"
              seed={709}
              bleed={3}
              compact
            />
            <svg
              className="search-icon-svg"
              width="14"
              height="14"
              viewBox="0 0 14 14"
              shapeRendering="crispEdges"
              fill="currentColor"
              aria-hidden="true"
            >
              <rect x="3" y="1" width="5" height="2" />
              <rect x="1" y="3" width="2" height="5" />
              <rect x="8" y="3" width="2" height="5" />
              <rect x="3" y="8" width="5" height="2" />
              <rect x="9" y="9" width="2" height="2" />
              <rect x="11" y="11" width="2" height="2" />
            </svg>
            <input
              ref={inputRef}
              id="search-modal-input"
              type="text"
              className="search-input"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={`search ${AGENT_ICONS.length} dudes, worlds, roles...`}
              aria-label="Search dudes by name, role, world, or tagline"
              autoComplete="off"
              spellCheck={false}
            />
            {query ? (
              <button
                id="search-clear-btn"
                type="button"
                className="search-mini-btn"
                onClick={() => {
                  setQuery('');
                  inputRef.current?.focus();
                }}
                aria-label="Clear search"
              >
                <PixelSurface
                  flavor={flavor}
                  theme={theme}
                  tone="control-subtle"
                  seed={719}
                  bleed={2}
                  compact
                />
                clear
              </button>
            ) : null}
            <button
              id="search-close-btn"
              type="button"
              className="search-mini-btn"
              onClick={onClose}
              aria-label="Close search"
            >
              <PixelSurface
                flavor={flavor}
                theme={theme}
                tone="control-subtle"
                seed={727}
                bleed={2}
                compact
              />
              esc
            </button>
          </div>

          {/* Quick-Vibe Filter Chips */}
          <div className="search-quick-row" role="group" aria-label="Quick search tags">
            {QUICK_TAGS.map((tag, idx) => {
              const active = normalizedQuery === tag;
              return (
                <button
                  key={tag}
                  id={`search-tag-${tag}`}
                  type="button"
                  className="search-tag-chip"
                  data-active={active ? 'true' : 'false'}
                  onClick={() => {
                    setQuery(active ? '' : tag);
                    inputRef.current?.focus();
                  }}
                >
                  <PixelSurface
                    flavor={flavor}
                    theme={theme}
                    tone={active ? 'accent' : 'control-subtle'}
                    seed={743 + idx * 11}
                    bleed={2}
                    compact
                  />
                  {tag}
                </button>
              );
            })}
          </div>
        </div>

        {/* Instant Cached-Sprite Pixel Results Grid */}
        <div
          ref={gridRef}
          className="search-results-scroll"
          role="listbox"
          aria-label="Matching dudes"
          onWheel={(e) => e.stopPropagation()}
        >
          {displayed.length > 0 ? (
            <>
              <div className="search-results-grid">
                {displayed.map((entry, idx) => (
                  <SearchHitTile
                    key={entry.icon.id}
                    entry={entry}
                    idx={idx}
                    isActive={idx === activeIndex}
                    flavor={flavor}
                    onHover={handleHoverIdx}
                    onSelect={onSelect}
                  />
                ))}
              </div>

              {allMatches.length > displayed.length ? (
                <div className="search-more-wrap">
                  <button
                    id="search-load-more"
                    type="button"
                    className="search-more-btn"
                    onClick={() => setVisibleLimit((n) => n + 32)}
                  >
                    <PixelSurface
                      flavor={flavor}
                      theme={theme}
                      tone="control-subtle"
                      seed={911}
                      bleed={2}
                      compact
                    />
                    show more ({allMatches.length - displayed.length} left)
                  </button>
                </div>
              ) : null}
            </>
          ) : (
            <div className="search-empty">
              <p className="search-empty-title">no dude matched &ldquo;{query.trim()}&rdquo;</p>
              <button
                type="button"
                className="search-more-btn"
                onClick={() => {
                  setQuery('');
                  inputRef.current?.focus();
                }}
              >
                <PixelSurface
                  flavor={flavor}
                  theme={theme}
                  tone="accent"
                  seed={919}
                  bleed={2}
                  compact
                />
                reset search
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
