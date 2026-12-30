import { useEffect, useId, useRef, useState } from 'react';
import type { PixelFlavor } from 'kibit/core';
import type { StudioTheme } from '../styles/themeTokens';
import {
  usePixelInfection,
  type PixelSurfaceInfectionHandle
} from '../utils/pixelInfection';
import { PixelSurface } from './PixelSurface';

export interface PixelDropdownOption<T extends string> {
  value: T;
  label: string;
  meta?: string | number;
}

export interface PixelDropdownProps<T extends string> {
  id?: string;
  value: T;
  options: readonly PixelDropdownOption<T>[];
  onChange: (value: T) => void;
  ariaLabel: string;
  prefix?: string;
  variant?: 'dock' | 'card';
  placement?: 'up' | 'down';
  align?: 'left' | 'right';
  mobileAlign?: 'left' | 'right';
  minMenuWidth?: number;
  flavor?: PixelFlavor;
  theme?: StudioTheme;
  surfaceSeed?: number;
}

export function PixelDropdown<T extends string>({
  id,
  value,
  options,
  onChange,
  ariaLabel,
  prefix,
  variant = 'dock',
  placement = 'up',
  align = 'left',
  mobileAlign,
  minMenuWidth,
  flavor = '2d',
  theme = 'light',
  surfaceSeed = 61
}: PixelDropdownProps<T>) {
  const [open, setOpen] = useState(false);
  const [focusIdx, setFocusIdx] = useState<number>(() =>
    Math.max(
      0,
      options.findIndex((o) => o.value === value)
    )
  );
  const focusIdxRef = useRef(focusIdx);
  focusIdxRef.current = focusIdx;

  const rootRef = useRef<HTMLDivElement | null>(null);
  const menuRef = useRef<HTMLDivElement | null>(null);
  const popoverSurfRef = useRef<PixelSurfaceInfectionHandle | null>(null);
  const listId = useId();

  const infectOrigin = placement === 'up' ? 'bottom' : 'top';

  usePixelInfection({
    surfaceRef: popoverSurfRef,
    contentRef: menuRef,
    origin: infectOrigin,
    seed: surfaceSeed,
    duration: 320,
    maskCell: 6,
    textLag: 0.14,
    enabled: open,
    triggerKey: open ? 1 : 0
  });

  const activeOption = options.find((o) => o.value === value) ?? options[0];

  useEffect(() => {
    if (!open) return;
    const idx = Math.max(
      0,
      options.findIndex((o) => o.value === value)
    );
    setFocusIdx(idx);
    focusIdxRef.current = idx;

    const rafId = requestAnimationFrame(() => {
      const menu = menuRef.current;
      const sel = menu?.querySelector<HTMLElement>('[data-selected="true"]');
      if (menu && sel) {
        const top = sel.offsetTop;
        const bottom = top + sel.offsetHeight;
        if (top < menu.scrollTop || bottom > menu.scrollTop + menu.clientHeight) {
          menu.scrollTop = Math.max(0, top - menu.clientHeight / 2 + sel.offsetHeight / 2);
        }
      }
    });
    return () => cancelAnimationFrame(rafId);

  }, [open]);

  useEffect(() => {
    if (!open) return;

    const onPointerDown = (e: PointerEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        setOpen(false);
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        const next = (focusIdxRef.current + 1) % options.length;
        focusIdxRef.current = next;
        setFocusIdx(next);
        const target = menuRef.current?.children[next] as HTMLElement | undefined;
        target?.scrollIntoView({ block: 'nearest' });
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        const next = (focusIdxRef.current - 1 + options.length) % options.length;
        focusIdxRef.current = next;
        setFocusIdx(next);
        const target = menuRef.current?.children[next] as HTMLElement | undefined;
        target?.scrollIntoView({ block: 'nearest' });
      } else if (e.key === 'Enter' || e.key === ' ') {
        if (document.activeElement && rootRef.current?.contains(document.activeElement)) {
          e.preventDefault();
          const chosen = options[focusIdxRef.current];
          if (chosen) {
            onChange(chosen.value);
            setOpen(false);
          }
        }
      }
    };

    window.addEventListener('pointerdown', onPointerDown, true);
    window.addEventListener('keydown', onKeyDown, true);
    return () => {
      window.removeEventListener('pointerdown', onPointerDown, true);
      window.removeEventListener('keydown', onKeyDown, true);
    };
  }, [open, options, onChange]);

  const mobileAlignCls = mobileAlign ? `px-dd-menu--m-${mobileAlign}` : '';

  return (
    <div
      ref={rootRef}
      className={`px-dd px-dd--${variant}`}
      data-open={open ? 'true' : 'false'}
      data-flavor={flavor}
    >
      <button
        id={id}
        type="button"
        className="px-dd-trigger"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={listId}
        aria-label={ariaLabel}
        onClick={() => setOpen((o) => !o)}
      >
        <PixelSurface
          flavor={flavor}
          theme={theme}
          tone={variant === 'dock' ? 'control-dock' : 'control-card'}
          seed={surfaceSeed + 100}
          bleed={3}
          compact
        />
        <span className="px-dd-trigger-text">
          {prefix ? <span className="px-dd-prefix">{prefix}</span> : null}
          <span className="px-dd-value">{activeOption?.label}</span>
          {activeOption?.meta !== undefined ? (
            <span className="px-dd-meta">{activeOption.meta}</span>
          ) : null}
        </span>

        <svg
          className="px-dd-caret"
          width="9"
          height="6"
          viewBox="0 0 9 6"
          shapeRendering="crispEdges"
          fill="currentColor"
          aria-hidden="true"
        >
          {placement === 'up' && open ? (
            <>
              <rect x="4" y="0" width="1" height="2" />
              <rect x="3" y="2" width="3" height="1" />
              <rect x="2" y="3" width="5" height="1" />
              <rect x="1" y="4" width="7" height="1" />
              <rect x="0" y="5" width="9" height="1" />
            </>
          ) : (
            <>
              <rect x="0" y="0" width="9" height="1" />
              <rect x="1" y="1" width="7" height="1" />
              <rect x="2" y="2" width="5" height="1" />
              <rect x="3" y="3" width="3" height="1" />
              <rect x="4" y="4" width="1" height="2" />
            </>
          )}
        </svg>
      </button>

      {open ? (
        <div
          className={`px-dd-popover px-dd-menu--${placement} px-dd-menu--${align} ${mobileAlignCls}`.trim()}
          style={minMenuWidth ? { minWidth: minMenuWidth } : undefined}
        >
          <PixelSurface
            ref={popoverSurfRef}
            flavor={flavor}
            theme={theme}
            tone={variant === 'dock' ? 'dock' : 'card'}
            seed={surfaceSeed}
            bleed={8}
            accentTop
            initialProgress={0}
            infectOrigin={infectOrigin}
          />
          <div
            ref={menuRef}
            id={listId}
            role="listbox"
            aria-label={ariaLabel}
            className="px-dd-menu"
            onWheel={(e) => e.stopPropagation()}
            onTouchMove={(e) => e.stopPropagation()}
          >
            {options.map((opt, idx) => {
              const selected = opt.value === value;
              return (
                <button
                  key={opt.value}
                  id={id ? `${id}-opt-${opt.value}` : undefined}
                  type="button"
                  role="option"
                  aria-selected={selected}
                  className="px-dd-option"
                  data-selected={selected ? 'true' : 'false'}
                  data-focused={idx === focusIdx ? 'true' : 'false'}
                  onMouseEnter={() => {
                    focusIdxRef.current = idx;
                    setFocusIdx(idx);
                  }}
                  onClick={() => {
                    onChange(opt.value);
                    setOpen(false);
                  }}
                >
                  <span className="px-dd-pip" aria-hidden="true" />
                  <span className="px-dd-opt-label">{opt.label}</span>
                  {opt.meta !== undefined ? (
                    <span className="px-dd-opt-meta">{opt.meta}</span>
                  ) : null}
                </button>
              );
            })}
          </div>
        </div>
      ) : null}
    </div>
  );
}
