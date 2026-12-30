import { computeAgentFrame, computeEyeOffset, getAgentIcon, type AgentComponentProps, type AgentId } from './core/index.js';
export * from './core/index.js';
export * from './elm/generator.js';
export interface MountPixelAgentOptions extends AgentComponentProps {
    name: AgentId;
    animated?: boolean;
}
export interface MountedPixelAgent {
    update: (next: Partial<MountPixelAgentOptions>) => void;
    destroy: () => void;
}
const SVG_NS = 'http://www.w3.org/2000/svg';
export function mountPixelAgent(container: HTMLElement, initialOptions: MountPixelAgentOptions): MountedPixelAgent {
    let opts: MountPixelAgentOptions = { ...initialOptions };
    let hovered = false;
    let eyeOffset = { x: 0, y: 0 };
    let clickStart: number | null = null;
    let clickProgress = 0;
    let rafId = 0;
    let destroyed = false;
    const wrapper = document.createElement('span');
    wrapper.className = opts.className ? `pixagent ${opts.className}` : 'pixagent';
    wrapper.style.display = 'inline-flex';
    wrapper.style.alignItems = 'center';
    wrapper.style.justifyContent = 'center';
    wrapper.style.lineHeight = '0';
    wrapper.style.userSelect = 'none';
    const svg = document.createElementNS(SVG_NS, 'svg');
    svg.setAttribute('viewBox', '0 0 16 16');
    svg.setAttribute('role', 'img');
    svg.style.display = 'block';
    svg.style.overflow = 'visible';
    wrapper.appendChild(svg);
    container.appendChild(wrapper);
    const render = (timeSec: number) => {
        const icon = getAgentIcon(opts.name);
        const size = opts.size ?? 64;
        const interactive = opts.interactive ?? true;
        wrapper.dataset.agent = icon.id;
        wrapper.dataset.state = opts.state ?? 'idle';
        wrapper.dataset.interactive = interactive ? 'true' : 'false';
        wrapper.style.width = `${size}px`;
        wrapper.style.height = `${size}px`;
        wrapper.style.cursor = interactive ? 'pointer' : '';
        svg.setAttribute('width', String(size));
        svg.setAttribute('height', String(size));
        svg.setAttribute('aria-label', opts.title ?? icon.name);
        svg.setAttribute('shape-rendering', (opts.pixelRadius ?? 0) > 0 ? 'geometricPrecision' : 'crispEdges');
        const pixels = computeAgentFrame(icon, {
            ...opts,
            eyeOffset: opts.eyeTrack === false ? { x: 0, y: 0 } : eyeOffset,
            hovered,
            clickProgress,
            time: timeSec
        });
        while (svg.childNodes.length > pixels.length) {
            svg.removeChild(svg.lastChild!);
        }
        for (let i = 0; i < pixels.length; i++) {
            const px = pixels[i];
            let rect = svg.childNodes[i] as SVGRectElement | undefined;
            if (!rect) {
                rect = document.createElementNS(SVG_NS, 'rect');
                svg.appendChild(rect);
            }
            const bleed = (opts.pixelGap ?? 0) === 0 &&
                (opts.pixelRadius ?? 0) === 0 &&
                px.layer !== 'spark' &&
                !px.key.includes(':d')
                ? 0.03
                : 0;
            rect.setAttribute('x', String(px.drawX));
            rect.setAttribute('y', String(px.drawY));
            rect.setAttribute('width', String((px.width ?? px.size) + bleed));
            rect.setAttribute('height', String((px.height ?? px.size) + bleed));
            rect.setAttribute('fill', px.fill);
            if (px.radius > 0)
                rect.setAttribute('rx', String(px.radius));
            else
                rect.removeAttribute('rx');
            if (px.opacity < 1)
                rect.setAttribute('opacity', String(px.opacity));
            else
                rect.removeAttribute('opacity');
            rect.dataset.x = String(px.x);
            rect.dataset.y = String(px.y);
            rect.dataset.layer = px.layer;
        }
    };
    const handlePointerMove = (e: PointerEvent) => {
        if (opts.eyeTrack === false)
            return;
        const rect = wrapper.getBoundingClientRect();
        if (rect.width === 0 || rect.height === 0)
            return;
        eyeOffset = computeEyeOffset(e.clientX, e.clientY, rect);
    };
    const handleMouseEnter = () => {
        if (opts.interactive ?? true)
            hovered = true;
    };
    const handleMouseLeave = () => {
        hovered = false;
    };
    const handleClick = (e: MouseEvent) => {
        if ((opts.interactive ?? true) && (opts.clickEffect ?? 'none') !== 'none') {
            clickStart = performance.now();
            clickProgress = 0.01;
        }
        const target = e.target as SVGElement | null;
        if (opts.onPixelClick && target && target.tagName.toLowerCase() === 'rect') {
            opts.onPixelClick({
                x: Number(target.dataset.x ?? 0),
                y: Number(target.dataset.y ?? 0),
                layer: (target.dataset.layer ?? 'primary') as never,
                color: target.getAttribute('fill') ?? '',
                agentId: opts.name
            });
        }
        opts.onAgentClick?.();
    };
    window.addEventListener('pointermove', handlePointerMove, { passive: true });
    wrapper.addEventListener('mouseenter', handleMouseEnter);
    wrapper.addEventListener('mouseleave', handleMouseLeave);
    wrapper.addEventListener('click', handleClick);
    const start = performance.now();
    const loop = (now: number) => {
        if (destroyed)
            return;
        if (clickStart !== null) {
            const duration = 480 / Math.max(0.35, opts.speed ?? 1);
            const p = (now - clickStart) / duration;
            if (p >= 1) {
                clickStart = null;
                clickProgress = 0;
            }
            else {
                clickProgress = p;
            }
        }
        render((now - start) / 1000);
        if (opts.animated !== false) {
            rafId = requestAnimationFrame(loop);
        }
    };
    rafId = requestAnimationFrame(loop);
    return {
        update(next) {
            opts = { ...opts, ...next };
            if (opts.animated === false)
                render(0);
        },
        destroy() {
            destroyed = true;
            cancelAnimationFrame(rafId);
            window.removeEventListener('pointermove', handlePointerMove);
            wrapper.removeEventListener('mouseenter', handleMouseEnter);
            wrapper.removeEventListener('mouseleave', handleMouseLeave);
            wrapper.removeEventListener('click', handleClick);
            wrapper.remove();
        }
    };
}
