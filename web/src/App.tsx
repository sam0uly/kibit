import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AGENT_CATEGORIES,
  AGENT_ICON_MAP,
  AGENT_ICONS,
  type AgentCategory,
  type AgentIconData,
  type AgentState,
  type PixelFlavor
} from 'kibit/core';
import type { StudioTheme } from './styles/themeTokens';
import { useCopyFeedback } from './utils/clipboard';
import {
  usePixelInfection,
  type InfectionOrigin,
  type PixelSurfaceInfectionHandle
} from './utils/pixelInfection';
import { DragStage, type DragStageHandle } from './components/DragStage';
import { ViewportEdges } from './components/ViewportEdges';
import { DockHud } from './components/DockHud';
import { InspectorModal } from './components/InspectorModal';
import { PixelBackdrop } from './components/PixelBackdrop';
import { PixelSurface } from './components/PixelSurface';
import { PixelTooltip } from './components/PixelTooltip';
import { KibitLogo } from './components/KibitLogo';
import { SearchModal } from './components/SearchModal';
import { ThemeWallTransition } from './components/ThemeWallTransition';

const VALID_CATEGORIES = new Set<string>(AGENT_CATEGORIES.map((c) => c.id));

function readCategoryFromUrl(): 'all' | AgentCategory {
  if (typeof window === 'undefined') return 'all';
  const param = new URLSearchParams(window.location.search).get('world')?.trim().toLowerCase();
  if (param && VALID_CATEGORIES.has(param)) {
    return param as AgentCategory;
  }
  return 'all';
}

function writeCategoryToUrl(category: 'all' | AgentCategory): void {
  if (typeof window === 'undefined') return;
  const url = new URL(window.location.href);
  if (category === 'all') {
    url.searchParams.delete('world');
  } else {
    url.searchParams.set('world', category);
  }
  const next = `${url.pathname}${url.search}${url.hash}`;
  const current = `${window.location.pathname}${window.location.search}${window.location.hash}`;
  if (next !== current) {
    window.history.pushState(null, '', next);
  }
}

export const App: React.FC = () => {
  const stageRef = useRef<DragStageHandle | null>(null);
  const [theme, setTheme] = useState<StudioTheme>('light');
  const [selectedCategory, setSelectedCategory] = useState<'all' | AgentCategory>(readCategoryFromUrl);
  const [globalState, setGlobalState] = useState<AgentState>('idle');
  const [globalFlavor, setGlobalFlavor] = useState<PixelFlavor>('2d');
  const [zoom, setZoom] = useState<number>(1);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [searchOpen, setSearchOpen] = useState(false);
  const [copiedBun, triggerCopyBun] = useCopyFeedback(1500);
  const [searchHover, setSearchHover] = useState(false);
  const [bunHover, setBunHover] = useState(false);
  const [themeHover, setThemeHover] = useState(false);

  // Page-load staggered cellular pixel infection for top floating plaques
  const brandSurfRef = useRef<PixelSurfaceInfectionHandle | null>(null);
  const brandContentRef = useRef<HTMLSpanElement | null>(null);
  const searchSurfRef = useRef<PixelSurfaceInfectionHandle | null>(null);
  const searchContentRef = useRef<HTMLSpanElement | null>(null);
  const bunSurfRef = useRef<PixelSurfaceInfectionHandle | null>(null);
  const bunContentRef = useRef<HTMLSpanElement | null>(null);
  const themeSurfRef = useRef<PixelSurfaceInfectionHandle | null>(null);
  const themeContentRef = useRef<HTMLSpanElement | null>(null);

  usePixelInfection({
    surfaceRef: brandSurfRef,
    contentRef: brandContentRef,
    origin: 'top',
    seed: 11,
    duration: 450,
    delay: 70,
    maskCell: 5,
    textLag: 0.16
  });
  usePixelInfection({
    surfaceRef: searchSurfRef,
    contentRef: searchContentRef,
    origin: 'top',
    seed: 19,
    duration: 430,
    delay: 130,
    maskCell: 5,
    textLag: 0.16
  });
  usePixelInfection({
    surfaceRef: bunSurfRef,
    contentRef: bunContentRef,
    origin: 'top',
    seed: 23,
    duration: 430,
    delay: 180,
    maskCell: 5,
    textLag: 0.16
  });
  usePixelInfection({
    surfaceRef: themeSurfRef,
    contentRef: themeContentRef,
    origin: 'top',
    seed: 37,
    duration: 430,
    delay: 230,
    maskCell: 5,
    textLag: 0.16
  });

  const visibleIcons = useMemo(
    () =>
      selectedCategory === 'all'
        ? AGENT_ICONS
        : AGENT_ICONS.filter((ic) => ic.category === selectedCategory),
    [selectedCategory]
  );

  const selectedIndex = useMemo(
    () => (selectedId ? visibleIcons.findIndex((ic) => ic.id === selectedId) : -1),
    [selectedId, visibleIcons]
  );

  const selectedIcon: AgentIconData | null =
    selectedIndex >= 0
      ? visibleIcons[selectedIndex]
      : selectedId
        ? (AGENT_ICON_MAP[selectedId] ?? null)
        : null;

  // Track modal-to-modal transitions so switching Search <-> Inspector infects seamlessly in place!
  const activeModal: 'none' | 'search' | 'inspector' = searchOpen
    ? 'search'
    : selectedIcon
      ? 'inspector'
      : 'none';

  const prevModalRef = useRef<'none' | 'search' | 'inspector'>('none');
  const modalOriginRef = useRef<InfectionOrigin>('center');
  if (prevModalRef.current !== activeModal) {
    modalOriginRef.current =
      prevModalRef.current !== 'none' && activeModal !== 'none'
        ? 'scatter'
        : activeModal === 'search'
          ? 'top'
          : 'center';
    prevModalRef.current = activeModal;
  }
  const modalOrigin = modalOriginRef.current;

  const handleCategoryChange = useCallback((next: 'all' | AgentCategory) => {
    setSelectedCategory(next);
    writeCategoryToUrl(next);
  }, []);

  useEffect(() => {
    const onPopState = () => {
      setSelectedCategory(readCategoryFromUrl());
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const handleSelectIcon = useCallback((icon: AgentIconData) => {
    setSelectedId(icon.id);
  }, []);

  const handleSelectFromSearch = useCallback(
    (icon: AgentIconData) => {
      setSearchOpen(false);
      if (selectedCategory !== 'all' && icon.category !== selectedCategory) {
        handleCategoryChange('all');
      }
      setSelectedId(icon.id);
    },
    [selectedCategory, handleCategoryChange]
  );

  // Global Search Hijack: Ctrl+F / Cmd+F, Ctrl+K / Cmd+K, and `/`
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const key = e.key.toLowerCase();
      if ((e.ctrlKey || e.metaKey) && (key === 'f' || key === 'k')) {
        e.preventDefault();
        e.stopPropagation();
        setSearchOpen(true);
        return;
      }

      if (e.key === '/' && !e.ctrlKey && !e.metaKey && !e.altKey) {
        const target = e.target as HTMLElement | null;
        const isTyping =
          target &&
          (target.tagName === 'INPUT' ||
            target.tagName === 'TEXTAREA' ||
            target.tagName === 'SELECT' ||
            target.isContentEditable);
        if (!isTyping) {
          e.preventDefault();
          e.stopPropagation();
          setSearchOpen(true);
        }
      }
    };

    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, []);

  const stepSelected = useCallback(
    (delta: number) => {
      if (selectedIndex < 0 || visibleIcons.length === 0) return;
      const next = (selectedIndex + delta + visibleIcons.length) % visibleIcons.length;
      setSelectedId(visibleIcons[next].id);
    },
    [selectedIndex, visibleIcons]
  );

  return (
    <div className="exhibition-shell" data-theme={theme} data-flavor={globalFlavor}>
      {/* Unified Progressive Cellular Pixel Wall Transition (0ms lockstep with ViewportEdges!) */}
      <ThemeWallTransition theme={theme} />

      {/* Flush Top-Left Brand Tab (merges into ViewportEdges on top & left, sweeps top-down in lockstep) */}
      <div className="float-brand" aria-label="kibit studio">
        <PixelSurface
          ref={brandSurfRef}
          flavor={globalFlavor}
          theme={theme}
          tone="edge"
          shape="edge-tab"
          flushTop
          flushLeft
          seed={11}
          bleed={24}
          initialProgress={0}
          infectOrigin="top"
          morphMode="style"
          morphOrigin="top"
        />
        <span ref={brandContentRef} className="infect-inline-row">
          <KibitLogo
            size={22}
            state={globalState}
            flavor={globalFlavor}
            theme={theme}
          />
          <h1 className="float-brand-title">kibit</h1>
        </span>
      </div>

      {/* Flush Top-Right Utility Tabs (progressive edge coloring + irregular canvas-facing pixel fringes) */}
      <div className="float-actions">
        <PixelTooltip
          content={`search all ${AGENT_ICONS.length} dudes`}
          kbd="/"
          placement="bottom"
          flavor={globalFlavor}
          theme={theme}
        >
          <button
            id="open-search-pill"
            type="button"
            className="float-pill float-search-btn"
            onClick={() => setSearchOpen(true)}
            onMouseEnter={() => setSearchHover(true)}
            onMouseLeave={() => setSearchHover(false)}
            onBlur={() => setSearchHover(false)}
            aria-label="Search all dudes"
          >
            <PixelSurface
              ref={searchSurfRef}
              flavor={globalFlavor}
              theme={theme}
              tone={searchHover ? 'inverted' : 'edge'}
              shape="edge-tab"
              flushTop
              seed={19}
              bleed={24}
              initialProgress={0}
              infectOrigin="top"
              morphMode="style"
              morphOrigin="top"
            />
            <span ref={searchContentRef} className="infect-inline-row">
              <svg
                className="float-search-icon"
                width="12"
                height="12"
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
              <span className="float-search-label">find</span>
              <span className="float-pill-tag float-kbd-tag">
                <PixelSurface
                  flavor={globalFlavor}
                  theme={theme}
                  tone={searchHover ? 'accent' : 'inverted'}
                  seed={17}
                  bleed={2}
                  compact
                />
                /
              </span>
            </span>
          </button>
        </PixelTooltip>

        <PixelTooltip
          content="copy install command"
          placement="bottom"
          flavor={globalFlavor}
          theme={theme}
        >
          <button
            id="copy-bun-pill"
            type="button"
            className="float-pill"
            onClick={() => triggerCopyBun('bun add kibit')}
            onMouseEnter={() => setBunHover(true)}
            onMouseLeave={() => setBunHover(false)}
            onBlur={() => setBunHover(false)}
          >
            <PixelSurface
              ref={bunSurfRef}
              flavor={globalFlavor}
              theme={theme}
              tone={bunHover ? 'inverted' : 'edge'}
              shape="edge-tab"
              flushTop
              seed={23}
              bleed={24}
              initialProgress={0}
              infectOrigin="top"
              morphMode="style"
              morphOrigin="top"
            />
            <span ref={bunContentRef} className="infect-inline-row">
              <span className="float-bun-cmd">$ bun add kibit</span>
              <span className="float-pill-tag" data-copied={copiedBun ? 'true' : 'false'}>
                <PixelSurface
                  flavor={globalFlavor}
                  theme={theme}
                  tone={bunHover || copiedBun ? 'accent' : 'inverted'}
                  seed={29}
                  bleed={2}
                  compact
                />
                {copiedBun ? 'ok' : 'bun'}
              </span>
            </span>
          </button>
        </PixelTooltip>

        <PixelTooltip
          content={`switch to ${theme === 'light' ? 'dark' : 'light'} studio`}
          placement="bottom"
          flavor={globalFlavor}
          theme={theme}
        >
          <button
            id="toggle-studio-theme"
            type="button"
            className="float-theme-btn"
            onClick={() => setTheme((t) => (t === 'light' ? 'dark' : 'light'))}
            onMouseEnter={() => setThemeHover(true)}
            onMouseLeave={() => setThemeHover(false)}
            onBlur={() => setThemeHover(false)}
            aria-label="Toggle light or dark gallery surface"
          >
            <PixelSurface
              ref={themeSurfRef}
              flavor={globalFlavor}
              theme={theme}
              tone={themeHover ? 'inverted' : 'edge'}
              shape="edge-tab"
              flushTop
              flushRight
              seed={37}
              bleed={24}
              initialProgress={0}
              infectOrigin="top"
              morphMode="style"
              morphOrigin="top"
            />
            <span ref={themeContentRef} className="infect-inline-row">
              {theme === 'light' ? 'dark' : 'light'}
            </span>
          </button>
        </PixelTooltip>
      </div>

      {/* 120fps Frustum-Culled Organic Constellation Canvas */}
      <DragStage
        ref={stageRef}
        icons={visibleIcons}
        categoryKey={selectedCategory}
        globalState={globalState}
        globalFlavor={globalFlavor}
        theme={theme}
        modalOpen={activeModal !== 'none'}
        onSelectIcon={handleSelectIcon}
        onZoomChange={setZoom}
      />

      {/* 100% Opaque Flush Progressive Inner Shadow Frame (0ms lockstep with top pills & wall!) */}
      <ViewportEdges
        flavor={globalFlavor}
        theme={theme}
      />

      {/* Floating Centered Non-Wrapping Bottom Command Dock */}
      <DockHud
        selectedCategory={selectedCategory}
        globalState={globalState}
        globalFlavor={globalFlavor}
        theme={theme}
        zoom={zoom}
        onCategoryChange={handleCategoryChange}
        onStateChange={setGlobalState}
        onFlavorChange={setGlobalFlavor}
        onZoomIn={() => stageRef.current?.setZoomDelta(0.18)}
        onZoomOut={() => stageRef.current?.setZoomDelta(-0.18)}
        onFitAll={() => stageRef.current?.fitAll()}
        onRecenter={() => stageRef.current?.recenter()}
      />

      {/* Shared Persistent Cellular Pixel-Infecting Modal Backdrop (Zero Flash on Switch!) */}
      {activeModal !== 'none' ? (
        <div
          id={activeModal === 'search' ? 'search-modal-backdrop' : 'inspector-modal-backdrop'}
          className="modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label={
            activeModal === 'search'
              ? 'Search kibit dudes'
              : `Customize ${selectedIcon?.name ?? 'dude'}`
          }
          onClick={(e) => {
            if (e.target === e.currentTarget) {
              if (searchOpen) setSearchOpen(false);
              else setSelectedId(null);
            }
          }}
        >
          <PixelBackdrop theme={theme} origin={modalOrigin} />

          {activeModal === 'inspector' && selectedIcon ? (
            <InspectorModal
              icon={selectedIcon}
              initialState={globalState}
              initialFlavor={globalFlavor}
              studioTheme={theme}
              infectOrigin={modalOrigin}
              onClose={() => setSelectedId(null)}
              onPrev={() => stepSelected(-1)}
              onNext={() => stepSelected(1)}
            />
          ) : null}

          {activeModal === 'search' ? (
            <SearchModal
              flavor={globalFlavor}
              theme={theme}
              infectOrigin={modalOrigin}
              onSelect={handleSelectFromSearch}
              onClose={() => setSearchOpen(false)}
            />
          ) : null}
        </div>
      ) : null}
    </div>
  );
};
