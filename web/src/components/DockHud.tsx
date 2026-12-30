import React, { useMemo, useRef } from 'react';
import {
  AGENT_CATEGORIES,
  AGENT_ICONS,
  type AgentCategory,
  type AgentState,
  type PixelFlavor
} from 'kibit/core';
import type { StudioTheme } from '../styles/themeTokens';
import {
  usePixelInfection,
  type PixelSurfaceInfectionHandle
} from '../utils/pixelInfection';
import { PixelDropdown, type PixelDropdownOption } from './PixelDropdown';
import { PixelSurface } from './PixelSurface';
import { PixelTooltip } from './PixelTooltip';

const STATE_OPTIONS: readonly PixelDropdownOption<AgentState>[] = [
  { value: 'idle', label: 'Idle' },
  { value: 'thinking', label: 'Thinking' },
  { value: 'speaking', label: 'Speaking' },
  { value: 'happy', label: 'Happy' },
  { value: 'sleep', label: 'Sleep' },
  { value: 'alert', label: 'Alert' }
];

const FLAVORS: Array<{ id: PixelFlavor; label: string; tip: string }> = [
  { id: '2d', label: '2d', tip: 'pure flat 2d pixels' },
  { id: '3d', label: '3d', tip: 'beveled 3d shaded pixels' },
  { id: 'dither', label: 'dither', tip: 'micro-bayer dithered shading' }
];

const CATEGORY_COUNTS = AGENT_ICONS.reduce<Record<string, number>>((acc, ic) => {
  acc[ic.category] = (acc[ic.category] ?? 0) + 1;
  return acc;
}, {});

export interface DockHudProps {
  selectedCategory: 'all' | AgentCategory;
  globalState: AgentState;
  globalFlavor: PixelFlavor;
  theme: StudioTheme;
  zoom: number;
  onCategoryChange: (cat: 'all' | AgentCategory) => void;
  onStateChange: (state: AgentState) => void;
  onFlavorChange: (flavor: PixelFlavor) => void;
  onZoomIn: () => void;
  onZoomOut: () => void;
  onFitAll: () => void;
  onRecenter: () => void;
}

export const DockHud: React.FC<DockHudProps> = ({
  selectedCategory,
  globalState,
  globalFlavor,
  theme,
  zoom,
  onCategoryChange,
  onStateChange,
  onFlavorChange,
  onZoomIn,
  onZoomOut,
  onFitAll,
  onRecenter
}) => {
  const dockSurfRef = useRef<PixelSurfaceInfectionHandle | null>(null);
  const dockContentRef = useRef<HTMLDivElement | null>(null);

  usePixelInfection({
    surfaceRef: dockSurfRef,
    contentRef: dockContentRef,
    origin: 'bottom',
    seed: 53,
    duration: 500,
    delay: 160,
    maskCell: 7,
    textLag: 0.16
  });

  const categoryOptions = useMemo<PixelDropdownOption<'all' | AgentCategory>[]>(
    () => [
      { value: 'all', label: 'All dudes', meta: AGENT_ICONS.length },
      ...AGENT_CATEGORIES.map((cat) => ({
        value: cat.id as 'all' | AgentCategory,
        label: cat.label,
        meta: CATEGORY_COUNTS[cat.id] ?? 0
      }))
    ],
    []
  );

  return (
    <nav className="floating-dock" aria-label="Studio controls">
      <PixelSurface
        ref={dockSurfRef}
        flavor={globalFlavor}
        theme={theme}
        tone="dock"
        seed={53}
        bleed={16}
        accentTop
        initialProgress={0}
        infectOrigin="bottom"
        morphMode="style"
        morphOrigin="edges"
      />
      <div ref={dockContentRef} className="dock-infect-inner">
        <div className="dock-row-primary">

          <PixelDropdown
            id="dock-category-select"
            value={selectedCategory}
            options={categoryOptions}
            onChange={onCategoryChange}
            ariaLabel="Filter dudes by world"
            variant="dock"
            placement="up"
            align="left"
            mobileAlign="left"
            minMenuWidth={206}
            flavor={globalFlavor}
            theme={theme}
            surfaceSeed={61}
          />

          <span className="dock-sep dock-sep--desktop" aria-hidden="true" />

          <PixelDropdown
            id="dock-state-select"
            value={globalState}
            options={STATE_OPTIONS}
            onChange={onStateChange}
            ariaLabel="Select live agent state"
            prefix="state"
            variant="dock"
            placement="up"
            align="left"
            mobileAlign="right"
            minMenuWidth={146}
            flavor={globalFlavor}
            theme={theme}
            surfaceSeed={67}
          />
        </div>

        <span className="dock-sep dock-sep--desktop" aria-hidden="true" />

        <div className="dock-row-secondary">

        <div className="dock-group" role="group" aria-label="Pixel rendering flavor">
          {FLAVORS.map((fl, idx) => {
            const isActive = globalFlavor === fl.id;
            return (
              <PixelTooltip
                key={fl.id}
                content={fl.tip}
                placement="top"
                flavor={globalFlavor}
                theme={theme}
              >
                <button
                  id={`dock-flavor-${fl.id}`}
                  type="button"
                  className="dock-chip"
                  data-accent={fl.id === 'dither' ? 'true' : undefined}
                  data-active={isActive ? 'true' : 'false'}
                  onClick={() => onFlavorChange(fl.id)}
                >
                  <PixelSurface
                    flavor={globalFlavor}
                    theme={theme}
                    tone={
                      isActive
                        ? fl.id === 'dither'
                          ? 'accent'
                          : 'dock-active'
                        : 'control-dock'
                    }
                    seed={131 + idx * 17}
                    bleed={3}
                    compact
                  />
                  {fl.label}
                </button>
              </PixelTooltip>
            );
          })}
        </div>

        <span className="dock-sep" aria-hidden="true" />

        {/* Zoom Controls */}
        <div className="dock-group" role="group" aria-label="Canvas zoom">
          <button
            id="dock-zoom-out"
            type="button"
            className="dock-chip"
            onClick={onZoomOut}
            aria-label="Zoom out"
          >
            <PixelSurface
              flavor={globalFlavor}
              theme={theme}
              tone="control-dock"
              seed={181}
              bleed={2}
              compact
            />
            -
          </button>
          <PixelTooltip
            content="reset zoom & center"
            kbd="0"
            placement="top"
            flavor={globalFlavor}
            theme={theme}
          >
            <button
              id="dock-zoom-reset"
              type="button"
              className="dock-chip dock-zoom-pct"
              onClick={onRecenter}
            >
              <PixelSurface
                flavor={globalFlavor}
                theme={theme}
                tone="control-dock"
                seed={191}
                bleed={2}
                compact
              />
              {Math.round(zoom * 100)}%
            </button>
          </PixelTooltip>
          <button
            id="dock-zoom-in"
            type="button"
            className="dock-chip"
            onClick={onZoomIn}
            aria-label="Zoom in"
          >
            <PixelSurface
              flavor={globalFlavor}
              theme={theme}
              tone="control-dock"
              seed={199}
              bleed={2}
              compact
            />
            +
          </button>
          <PixelTooltip
            content="fit all visible dudes"
            placement="top"
            flavor={globalFlavor}
            theme={theme}
          >
            <button
              id="dock-fit-all"
              type="button"
              className="dock-chip"
              onClick={onFitAll}
            >
              <PixelSurface
                flavor={globalFlavor}
                theme={theme}
                tone="control-dock"
                seed={211}
                bleed={2}
                compact
              />
              fit
            </button>
          </PixelTooltip>
        </div>
      </div>
      </div>
    </nav>
  );
};
