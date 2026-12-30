import { computed, defineComponent, h, onBeforeUnmount, onMounted, ref, type PropType } from 'vue';
import { computeAgentFrame, computeEyeOffset, getAgentIcon, playAgentSound, type AgentId, type AgentPalette, type AgentState, type ClickEffect, type HoverEffect, type PixelEvent, type PixelFlavor, type PixelOverrideMap, type SoundEffect } from '../core/index.js';
export type { AgentCategory, AgentIconData, AgentId, AgentPalette, AgentState, CategoryMeta, ClickEffect, HoverEffect, PixelEvent, PixelFlavor, PixelLayer, PixelOverrideMap, SoundEffect } from '../core/index.js';
export const sharedProps = {
    size: { type: Number, default: 64 },
    state: { type: String as PropType<AgentState>, default: 'idle' },
    colors: { type: Object as PropType<Partial<AgentPalette>>, default: undefined },
    flavor: { type: String as PropType<PixelFlavor | undefined>, default: undefined },
    flat: { type: Boolean, default: false },
    pixelRadius: { type: Number, default: 0 },
    pixelGap: { type: Number, default: 0 },
    eyeTrack: { type: Boolean, default: true },
    hoverEffect: { type: String as PropType<HoverEffect>, default: 'none' },
    clickEffect: { type: String as PropType<ClickEffect>, default: 'none' },
    sound: { type: String as PropType<SoundEffect>, default: 'none' },
    speed: { type: Number, default: 1 },
    interactive: { type: Boolean, default: true },
    pixelOverrides: { type: Object as PropType<PixelOverrideMap>, default: undefined },
    title: { type: String, default: undefined },
    animated: { type: Boolean, default: true }
} as const;
export const PixelAgent = defineComponent({
    name: 'PixelAgent',
    props: {
        name: { type: String as PropType<AgentId>, required: true },
        ...sharedProps
    },
    emits: {
        'pixel-click': (_pixel: PixelEvent) => true,
        'pixel-enter': (_pixel: PixelEvent) => true,
        'pixel-leave': (_pixel: PixelEvent) => true,
        'agent-click': () => true
    },
    setup(props, { emit, attrs }) {
        const rootRef = ref<HTMLElement | null>(null);
        const hovered = ref(false);
        const eyeOffset = ref({ x: 0, y: 0 });
        const time = ref(0);
        const clickProgress = ref(0);
        let rafId = 0;
        let clickStart: number | null = null;
        let pointerRaf = false;
        let lastPointerX = 0;
        let lastPointerY = 0;
        const icon = computed(() => getAgentIcon(props.name));
        const updateEye = () => {
            pointerRaf = false;
            if (!props.eyeTrack || !rootRef.value)
                return;
            const rect = rootRef.value.getBoundingClientRect();
            if (rect.width === 0 || rect.height === 0)
                return;
            const next = computeEyeOffset(lastPointerX, lastPointerY, rect);
            if (next.x !== eyeOffset.value.x || next.y !== eyeOffset.value.y) {
                eyeOffset.value = next;
            }
        };
        const handlePointerMove = (e: PointerEvent) => {
            if (!props.eyeTrack)
                return;
            lastPointerX = e.clientX;
            lastPointerY = e.clientY;
            if (!pointerRaf) {
                pointerRaf = true;
                requestAnimationFrame(updateEye);
            }
        };
        onMounted(() => {
            if (typeof window === 'undefined')
                return;
            window.addEventListener('pointermove', handlePointerMove, { passive: true });
            if (!props.animated)
                return;
            const start = performance.now();
            const loop = (now: number) => {
                time.value = (now - start) / 1000;
                if (clickStart !== null) {
                    const duration = 480 / Math.max(0.35, props.speed);
                    const p = (now - clickStart) / duration;
                    if (p >= 1) {
                        clickStart = null;
                        clickProgress.value = 0;
                    }
                    else {
                        clickProgress.value = p;
                    }
                }
                rafId = requestAnimationFrame(loop);
            };
            rafId = requestAnimationFrame(loop);
        });
        onBeforeUnmount(() => {
            if (typeof window !== 'undefined') {
                window.removeEventListener('pointermove', handlePointerMove);
            }
            if (rafId)
                cancelAnimationFrame(rafId);
        });
        const resolvedFlavor = computed<PixelFlavor>(() => props.flavor ?? (props.flat ? '2d' : '3d'));
        const pixels = computed(() => computeAgentFrame(icon.value, {
            size: props.size,
            state: props.state,
            colors: props.colors,
            flavor: resolvedFlavor.value,
            flat: props.flat,
            pixelRadius: props.pixelRadius,
            pixelGap: props.pixelGap,
            eyeTrack: props.eyeTrack,
            hoverEffect: props.hoverEffect,
            clickEffect: props.clickEffect,
            speed: props.speed,
            pixelOverrides: props.pixelOverrides,
            eyeOffset: props.eyeTrack ? eyeOffset.value : { x: 0, y: 0 },
            hovered: hovered.value,
            clickProgress: clickProgress.value,
            time: time.value
        }));
        const onTriggerClick = () => {
            if (props.interactive) {
                if (props.clickEffect !== 'none') {
                    clickStart = performance.now();
                    clickProgress.value = 0.01;
                }
                playAgentSound(props.sound, 'click');
            }
            emit('agent-click');
        };
        return () => h('span', {
            ...attrs,
            ref: rootRef,
            class: ['kibit', 'pixagent', attrs.class],
            'data-agent': icon.value.id,
            'data-state': props.state,
            'data-flavor': resolvedFlavor.value,
            'data-flat': resolvedFlavor.value === '2d' ? 'true' : 'false',
            'data-interactive': props.interactive ? 'true' : 'false',
            style: [
                {
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    width: `${props.size}px`,
                    height: `${props.size}px`,
                    lineHeight: 0,
                    userSelect: 'none',
                    cursor: props.interactive ? 'pointer' : undefined
                },
                attrs.style as Record<string, string> | undefined
            ],
            onMouseenter: () => {
                if (!props.interactive)
                    return;
                hovered.value = true;
                playAgentSound(props.sound, 'hover');
            },
            onMouseleave: () => {
                hovered.value = false;
            },
            onClick: onTriggerClick
        }, [
            h('svg', {
                xmlns: 'http://www.w3.org/2000/svg',
                viewBox: '0 0 16 16',
                width: props.size,
                height: props.size,
                'shape-rendering': props.pixelRadius > 0 ? 'geometricPrecision' : 'crispEdges',
                role: 'img',
                'aria-label': props.title ?? icon.value.name,
                style: { display: 'block', overflow: 'visible' }
            }, pixels.value.map((px) => {
                const bleed = props.pixelGap === 0 &&
                    props.pixelRadius === 0 &&
                    px.layer !== 'spark' &&
                    !px.key.includes(':d')
                    ? 0.03
                    : 0;
                return h('rect', {
                    key: px.key,
                    x: px.drawX,
                    y: px.drawY,
                    width: (px.width ?? px.size) + bleed,
                    height: (px.height ?? px.size) + bleed,
                    rx: px.radius > 0 ? px.radius : undefined,
                    fill: px.fill,
                    opacity: px.opacity < 1 ? px.opacity : undefined,
                    'data-x': px.x,
                    'data-y': px.y,
                    'data-layer': px.layer,
                    onClick: () => emit('pixel-click', {
                        x: px.x,
                        y: px.y,
                        layer: px.layer,
                        color: px.fill,
                        agentId: icon.value.id
                    }),
                    onMouseenter: () => emit('pixel-enter', {
                        x: px.x,
                        y: px.y,
                        layer: px.layer,
                        color: px.fill,
                        agentId: icon.value.id
                    }),
                    onMouseleave: () => emit('pixel-leave', {
                        x: px.x,
                        y: px.y,
                        layer: px.layer,
                        color: px.fill,
                        agentId: icon.value.id
                    })
                });
            }))
        ]);
    }
});
export function createNamedVueAgent(id: AgentId, componentName: string) {
    return defineComponent({
        name: componentName,
        props: sharedProps,
        emits: ['pixel-click', 'pixel-enter', 'pixel-leave', 'agent-click'],
        setup(props, { emit, attrs }) {
            return () => h(PixelAgent, {
                ...attrs,
                ...props,
                name: id,
                'onPixel-click': (p: PixelEvent) => emit('pixel-click', p),
                'onPixel-enter': (p: PixelEvent) => emit('pixel-enter', p),
                'onPixel-leave': (p: PixelEvent) => emit('pixel-leave', p),
                'onAgent-click': () => emit('agent-click')
            });
        }
    });
}
