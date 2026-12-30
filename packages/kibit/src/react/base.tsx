import React, { useEffect, useMemo, useRef, useState } from 'react';
import { computeAgentFrame, computeEyeOffset, getAgentIcon, playAgentSound, type AgentComponentProps, type AgentId, type RenderedPixel } from '../core/index.js';
export type { AgentCategory, AgentComponentProps, AgentIconData, AgentId, AgentPalette, AgentState, CategoryMeta, ClickEffect, HoverEffect, PixelEvent, PixelFlavor, PixelLayer, PixelOverrideMap, SoundEffect } from '../core/index.js';
export interface ReactPixelAgentProps extends AgentComponentProps {
    name: AgentId;
    style?: React.CSSProperties;
    externalEyeOffset?: {
        x: number;
        y: number;
    } | null;
    animated?: boolean;
    externalTime?: number;
}
export type NamedReactAgentProps = Omit<ReactPixelAgentProps, 'name'>;
export const PixelAgent: React.FC<ReactPixelAgentProps> = ({ name, size = 64, state = 'idle', colors, flavor, flat = false, pixelRadius = 0, pixelGap = 0, eyeTrack = true, hoverEffect = 'none', clickEffect = 'none', sound = 'none', speed = 1, interactive = true, pixelOverrides, className, style, title, externalEyeOffset = null, animated = true, externalTime, onPixelClick, onPixelEnter, onPixelLeave, onAgentClick }) => {
    const icon = useMemo(() => getAgentIcon(name), [name]);
    const rootRef = useRef<HTMLSpanElement | null>(null);
    const [hovered, setHovered] = useState(false);
    const [eyeOffset, setEyeOffset] = useState<{
        x: number;
        y: number;
    }>({ x: 0, y: 0 });
    const [time, setTime] = useState(0);
    const [clickProgress, setClickProgress] = useState(0);
    const clickStartRef = useRef<number | null>(null);
    useEffect(() => {
        if (!eyeTrack || externalEyeOffset !== null) {
            if (!eyeTrack)
                setEyeOffset({ x: 0, y: 0 });
            return;
        }
        let rafId = 0;
        let lastX = 0;
        let lastY = 0;
        const updateEye = () => {
            rafId = 0;
            const el = rootRef.current;
            if (!el)
                return;
            const rect = el.getBoundingClientRect();
            if (rect.width === 0 || rect.height === 0)
                return;
            const next = computeEyeOffset(lastX, lastY, rect);
            setEyeOffset((prev) => (prev.x === next.x && prev.y === next.y ? prev : next));
        };
        const handleMove = (e: PointerEvent) => {
            lastX = e.clientX;
            lastY = e.clientY;
            if (!rafId) {
                rafId = requestAnimationFrame(updateEye);
            }
        };
        window.addEventListener('pointermove', handleMove, { passive: true });
        return () => {
            window.removeEventListener('pointermove', handleMove);
            if (rafId) {
                cancelAnimationFrame(rafId);
                rafId = 0;
            }
        };
    }, [eyeTrack, externalEyeOffset]);
    useEffect(() => {
        if (!animated)
            return;
        let frameId = 0;
        const start = performance.now();
        const tick = (now: number) => {
            const elapsed = (now - start) / 1000;
            setTime(elapsed);
            if (clickStartRef.current !== null) {
                const duration = 480 / Math.max(0.35, speed);
                const progress = (now - clickStartRef.current) / duration;
                if (progress >= 1) {
                    clickStartRef.current = null;
                    setClickProgress(0);
                }
                else {
                    setClickProgress(progress);
                }
            }
            frameId = requestAnimationFrame(tick);
        };
        frameId = requestAnimationFrame(tick);
        return () => cancelAnimationFrame(frameId);
    }, [animated, speed]);
    const effectiveEye = externalEyeOffset ?? eyeOffset;
    const effectiveTime = externalTime !== undefined ? externalTime : time;
    const resolvedFlavor = flavor ?? (flat ? '2d' : '3d');
    const pixels = useMemo<RenderedPixel[]>(() => computeAgentFrame(icon, {
        size,
        state,
        colors,
        flavor: resolvedFlavor,
        flat,
        pixelRadius,
        pixelGap,
        eyeTrack,
        hoverEffect,
        clickEffect,
        speed,
        pixelOverrides,
        eyeOffset: effectiveEye,
        hovered,
        clickProgress,
        time: effectiveTime
    }), [
        icon,
        size,
        state,
        colors,
        resolvedFlavor,
        flat,
        pixelRadius,
        pixelGap,
        eyeTrack,
        hoverEffect,
        clickEffect,
        speed,
        pixelOverrides,
        effectiveEye,
        hovered,
        clickProgress,
        effectiveTime
    ]);
    const triggerClick = () => {
        if (interactive) {
            if (clickEffect !== 'none') {
                clickStartRef.current = performance.now();
                setClickProgress(0.01);
            }
            playAgentSound(sound, 'click');
        }
        onAgentClick?.();
    };
    return (<span ref={rootRef} className={className ? `kibit pixagent ${className}` : 'kibit pixagent'} data-agent={icon.id} data-state={state} data-flavor={resolvedFlavor} data-flat={resolvedFlavor === '2d' ? 'true' : 'false'} data-interactive={interactive ? 'true' : 'false'} style={{
            display: 'inline-flex',
            alignItems: 'center',
            justifyContent: 'center',
            width: size,
            height: size,
            lineHeight: 0,
            userSelect: 'none',
            cursor: interactive ? 'pointer' : undefined,
            ...style
        }} onMouseEnter={() => {
            if (!interactive)
                return;
            setHovered(true);
            playAgentSound(sound, 'hover');
        }} onMouseLeave={() => setHovered(false)} onClick={triggerClick}>
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16" width={size} height={size} shapeRendering={pixelRadius > 0 ? 'geometricPrecision' : 'crispEdges'} role="img" aria-label={title ?? icon.name} style={{ display: 'block', overflow: 'visible' }}>
        {title ? <title>{title}</title> : null}
        {pixels.map((px) => {
            const bleed = pixelGap === 0 && pixelRadius === 0 && px.layer !== 'spark' && !px.key.includes(':d')
                ? 0.03
                : 0;
            return (<rect key={px.key} x={px.drawX} y={px.drawY} width={(px.width ?? px.size) + bleed} height={(px.height ?? px.size) + bleed} rx={px.radius > 0 ? px.radius : undefined} fill={px.fill} opacity={px.opacity < 1 ? px.opacity : undefined} data-x={px.x} data-y={px.y} data-layer={px.layer} onClick={onPixelClick
                    ? () => onPixelClick({
                        x: px.x,
                        y: px.y,
                        layer: px.layer,
                        color: px.fill,
                        agentId: icon.id
                    })
                    : undefined} onMouseEnter={onPixelEnter
                    ? () => onPixelEnter({
                        x: px.x,
                        y: px.y,
                        layer: px.layer,
                        color: px.fill,
                        agentId: icon.id
                    })
                    : undefined} onMouseLeave={onPixelLeave
                    ? () => onPixelLeave({
                        x: px.x,
                        y: px.y,
                        layer: px.layer,
                        color: px.fill,
                        agentId: icon.id
                    })
                    : undefined}/>);
        })}
      </svg>
    </span>);
};
export function createNamedAgent(id: AgentId, displayName: string): React.FC<NamedReactAgentProps> {
    const Component: React.FC<NamedReactAgentProps> = (props) => (<PixelAgent name={id} {...props}/>);
    Component.displayName = displayName;
    return Component;
}
