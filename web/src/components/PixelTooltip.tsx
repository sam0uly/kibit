import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import type { PixelFlavor } from 'kibit/core';
import type { StudioTheme } from '../styles/themeTokens';
import { PixelSurface } from './PixelSurface';
export interface PixelTooltipProps {
    content: string;
    kbd?: string;
    placement?: 'top' | 'bottom';
    delay?: number;
    flavor: PixelFlavor;
    theme: StudioTheme;
    disabled?: boolean;
    children: React.ReactElement;
}
export const PixelTooltip: React.FC<PixelTooltipProps> = ({ content, kbd, placement = 'top', delay = 260, flavor, theme, disabled = false, children }) => {
    const [open, setOpen] = useState(false);
    const [pos, setPos] = useState<{
        left: number;
        top: number;
        actualPlacement: 'top' | 'bottom';
        arrowLeft: number;
    }>({
        left: -9999,
        top: -9999,
        actualPlacement: placement,
        arrowLeft: 0
    });
    const anchorRef = useRef<HTMLElement | null>(null);
    const tipRef = useRef<HTMLDivElement | null>(null);
    const timerRef = useRef<number | null>(null);
    const clearTimer = useCallback(() => {
        if (timerRef.current !== null) {
            window.clearTimeout(timerRef.current);
            timerRef.current = null;
        }
    }, []);
    const hide = useCallback(() => {
        clearTimer();
        setOpen(false);
    }, [clearTimer]);
    const scheduleOpen = useCallback(() => {
        if (disabled || !content)
            return;
        clearTimer();
        timerRef.current = window.setTimeout(() => {
            timerRef.current = null;
            setOpen(true);
        }, delay);
    }, [disabled, content, delay, clearTimer]);
    useEffect(() => {
        if (disabled)
            hide();
    }, [disabled, hide]);
    useEffect(() => () => clearTimer(), [clearTimer]);
    useEffect(() => {
        if (!open)
            return;
        const onDismiss = () => hide();
        const onKey = (e: KeyboardEvent) => {
            if (e.key === 'Escape')
                hide();
        };
        window.addEventListener('scroll', onDismiss, true);
        window.addEventListener('pointerdown', onDismiss, true);
        window.addEventListener('keydown', onKey);
        return () => {
            window.removeEventListener('scroll', onDismiss, true);
            window.removeEventListener('pointerdown', onDismiss, true);
            window.removeEventListener('keydown', onKey);
        };
    }, [open, hide]);
    useLayoutEffect(() => {
        if (!open || !anchorRef.current || !tipRef.current)
            return;
        const ar = anchorRef.current.getBoundingClientRect();
        const tr = tipRef.current.getBoundingClientRect();
        const vw = window.innerWidth;
        const vh = window.innerHeight;
        const gap = 10;
        const pad = 10;
        let actualPlacement: 'top' | 'bottom' = placement;
        if (placement === 'top' && ar.top - tr.height - gap < pad) {
            actualPlacement = 'bottom';
        }
        else if (placement === 'bottom' && ar.bottom + tr.height + gap > vh - pad) {
            actualPlacement = 'top';
        }
        const anchorCenterX = ar.left + ar.width / 2;
        const rawLeft = anchorCenterX - tr.width / 2;
        const left = Math.round(Math.max(pad, Math.min(vw - tr.width - pad, rawLeft)));
        const top = Math.round(actualPlacement === 'top' ? ar.top - tr.height - gap : ar.bottom + gap);
        const arrowLeft = Math.round(Math.max(10, Math.min(tr.width - 10, anchorCenterX - left)));
        setPos({ left, top, actualPlacement, arrowLeft });
    }, [open, placement, content, kbd]);
    const childProps = children.props as Record<string, unknown>;
    const merged = React.cloneElement(children, {
        ref: (node: HTMLElement | null) => {
            anchorRef.current = node;
            const origRef = (children as unknown as {
                ref?: React.Ref<HTMLElement>;
            }).ref;
            if (typeof origRef === 'function')
                origRef(node);
            else if (origRef && typeof origRef === 'object') {
                (origRef as React.MutableRefObject<HTMLElement | null>).current = node;
            }
        },
        onMouseEnter: (e: React.MouseEvent) => {
            (childProps.onMouseEnter as ((ev: React.MouseEvent) => void) | undefined)?.(e);
            scheduleOpen();
        },
        onMouseLeave: (e: React.MouseEvent) => {
            (childProps.onMouseLeave as ((ev: React.MouseEvent) => void) | undefined)?.(e);
            hide();
        },
        onFocus: (e: React.FocusEvent) => {
            (childProps.onFocus as ((ev: React.FocusEvent) => void) | undefined)?.(e);
            if (e.currentTarget.matches?.(':focus-visible'))
                scheduleOpen();
        },
        onBlur: (e: React.FocusEvent) => {
            (childProps.onBlur as ((ev: React.FocusEvent) => void) | undefined)?.(e);
            hide();
        },
        onClick: (e: React.MouseEvent) => {
            hide();
            (childProps.onClick as ((ev: React.MouseEvent) => void) | undefined)?.(e);
        }
    } as Record<string, unknown>);
    return (<>
      {merged}
      {open && typeof document !== 'undefined'
            ? createPortal(<div ref={tipRef} role="tooltip" className="pixel-tooltip" data-theme={theme} data-flavor={flavor} data-placement={pos.actualPlacement} style={{ left: `${pos.left}px`, top: `${pos.top}px` }}>
              <PixelSurface flavor={flavor} theme={theme} tone="dock" seed={733} bleed={3} compact snapToGrid={false} morphMode="none"/>
              <span className="pixel-tooltip-arrow" style={{ left: `${pos.arrowLeft}px` }} aria-hidden="true"/>
              <span className="pixel-tooltip-text">{content}</span>
              {kbd ? <span className="pixel-tooltip-kbd">{kbd}</span> : null}
            </div>, document.body)
            : null}
    </>);
};
