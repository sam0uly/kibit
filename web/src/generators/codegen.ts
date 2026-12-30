import { computeAgentFrame, resolvePalette, shadeColor, type AgentIconData, type AgentPalette, type AgentState, type ClickEffect, type HoverEffect, type PixelFlavor, type PixelOverrideMap, type SoundEffect } from 'kibit/core';
import { generateElmModule } from 'kibit/elm';
export type FrameworkId = 'react' | 'vue' | 'svelte' | 'elm';
export type CodeMode = 'bun' | 'source';
export interface InspectorSettings {
    size: number;
    state: AgentState;
    flavor: PixelFlavor;
    colors: AgentPalette;
    pixelGap: number;
    eyeTrack: boolean;
    hoverEffect: HoverEffect;
    clickEffect: ClickEffect;
    sound: SoundEffect;
    speed: number;
    interactivePixels: boolean;
    pixelOverrides: PixelOverrideMap;
}
export interface GeneratedCodeResult {
    filename: string;
    language: 'tsx' | 'vue' | 'svelte' | 'elm';
    code: string;
    installCmd: string | null;
    lineCount: number;
}
function normalizeHover(h: HoverEffect): HoverEffect {
    if (h === 'bounce')
        return 'hop';
    if (h === 'ripple')
        return 'float';
    if (h === 'scatter')
        return 'wave';
    if (h === 'glitch')
        return 'wiggle';
    return h;
}
function normalizeClick(c: ClickEffect): ClickEffect {
    if (c === 'burst')
        return 'confetti';
    if (c === 'scramble')
        return 'spark';
    return c;
}
export function createDefaultSettings(icon: AgentIconData, initialState: AgentState, initialFlavor: PixelFlavor): InspectorSettings {
    return {
        size: 80,
        state: initialState,
        flavor: initialFlavor,
        colors: { ...icon.defaultColors },
        pixelGap: 0,
        eyeTrack: true,
        hoverEffect: normalizeHover(icon.defaultHover),
        clickEffect: normalizeClick(icon.defaultClick),
        sound: icon.defaultSound ?? 'blip',
        speed: 1,
        interactivePixels: true,
        pixelOverrides: {}
    };
}
function getTailwindWrapperClasses(s: InspectorSettings): string {
    const classes = [
        'inline-flex items-center justify-center select-none transition-transform duration-150'
    ];
    if (s.hoverEffect === 'hop' || s.hoverEffect === 'peek')
        classes.push('hover:-translate-y-1');
    else if (s.hoverEffect === 'wiggle' || s.hoverEffect === 'shiver')
        classes.push('hover:-rotate-3');
    else if (s.hoverEffect === 'float' || s.hoverEffect === 'pulse' || s.hoverEffect === 'wave')
        classes.push('hover:scale-105');
    if (s.clickEffect !== 'none' || s.interactivePixels) {
        classes.push('cursor-pointer active:scale-95');
    }
    return classes.join(' ');
}
function hasColorDiff(icon: AgentIconData, colors: AgentPalette): boolean {
    return (colors.primary.toLowerCase() !== icon.defaultColors.primary.toLowerCase() ||
        colors.accent.toLowerCase() !== icon.defaultColors.accent.toLowerCase() ||
        colors.eye.toLowerCase() !== icon.defaultColors.eye.toLowerCase() ||
        colors.screen.toLowerCase() !== icon.defaultColors.screen.toLowerCase());
}
function formatOverridesObj(overrides: PixelOverrideMap): string | null {
    const entries = Object.entries(overrides);
    if (entries.length === 0)
        return null;
    return `{ ${entries.map(([k, v]) => `'${k}': ${v === null ? 'null' : `'${v}'`}`).join(', ')} }`;
}
function compactPixelList(icon: AgentIconData, s: InspectorSettings) {
    const palette = resolvePalette(icon.defaultColors, s.colors, false);
    const deepShade = shadeColor(palette.primary, -0.44);
    const screenTint = shadeColor(palette.screen, 0.16);
    const frame = computeAgentFrame(icon, {
        size: s.size,
        state: 'idle',
        colors: s.colors,
        flavor: '3d',
        pixelRadius: 0,
        pixelGap: 0,
        eyeTrack: false,
        pixelOverrides: s.pixelOverrides,
        time: 0
    });
    return {
        palette,
        deepShade,
        screenTint,
        pixels: frame.map((p) => ({ x: p.x, y: p.y, layer: p.layer, fill: p.fill }))
    };
}
function generateReactPackage(icon: AgentIconData, s: InspectorSettings, tailwind: boolean): string {
    const props: string[] = [];
    props.push(`      size={${s.size}}`);
    props.push(`      state="${s.state}"`);
    if (s.flavor !== '3d')
        props.push(`      flavor="${s.flavor}"`);
    if (hasColorDiff(icon, s.colors)) {
        props.push(`      colors={{ primary: '${s.colors.primary}', accent: '${s.colors.accent}', eye: '${s.colors.eye}', screen: '${s.colors.screen}' }}`);
    }
    if (s.pixelGap > 0)
        props.push(`      pixelGap={${s.pixelGap}}`);
    props.push(s.eyeTrack ? `      eyeTrack` : `      eyeTrack={false}`);
    if (s.hoverEffect !== 'none')
        props.push(`      hoverEffect="${s.hoverEffect}"`);
    if (s.clickEffect !== 'none')
        props.push(`      clickEffect="${s.clickEffect}"`);
    if (s.sound !== 'none')
        props.push(`      sound="${s.sound}"`);
    if (s.speed !== 1)
        props.push(`      speed={${s.speed}}`);
    const overridesStr = formatOverridesObj(s.pixelOverrides);
    if (overridesStr) {
        props.push(`      pixelOverrides={${overridesStr}}`);
    }
    if (tailwind) {
        props.push(`      className="${getTailwindWrapperClasses(s)}"`);
    }
    else {
        props.push(`      className="kibit-avatar"`);
    }
    if (s.interactivePixels) {
        props.push(`      onPixelEnter={(px) => console.log('hover', px.x, px.y, px.layer)}`);
        props.push(`      onPixelClick={(px) => console.log('click', px.x, px.y, px.layer)}`);
    }
    const cssImport = tailwind ? '' : `import 'kibit/styles.css';\n`;
    const plainCssNote = tailwind
        ? ''
        : `
`;
    return `import { ${icon.componentName} } from 'kibit/react';
${cssImport}
export function AgentAvatar() {
  return (
    <${icon.componentName}
${props.join('\n')}
    />
  );
}${plainCssNote}
`;
}
function generateReactSource(icon: AgentIconData, s: InspectorSettings, tailwind: boolean): string {
    const { palette, deepShade, screenTint, pixels } = compactPixelList(icon, s);
    const twClasses = getTailwindWrapperClasses(s);
    const pixelLines = pixels
        .map((p) => `  [${p.x}, ${p.y}, '${p.layer}', '${p.fill}']`)
        .join(',\n');
    const wrapperProps = tailwind
        ? `className="${twClasses}"`
        : `style={{
        display: 'inline-flex',
        alignItems: 'center',
        justifyContent: 'center',
        lineHeight: 0,
        userSelect: 'none',
        cursor: '${s.clickEffect !== 'none' || s.interactivePixels ? 'pointer' : 'default'}',
        transition: 'transform 140ms steps(4)',
        transform: hovered ? '${s.hoverEffect === 'bounce'
            ? 'translateY(-4px)'
            : s.hoverEffect === 'glitch'
                ? 'skewX(3deg)'
                : s.hoverEffect === 'scatter' || s.hoverEffect === 'ripple'
                    ? 'scale(1.05)'
                    : 'none'}' : 'none'
      }}`;
    return `import React, { useEffect, useRef, useState } from 'react';

export interface PixelHit {
  x: number;
  y: number;
  layer: string;
  color: string;
}

export interface ${icon.componentName}Props {
  size?: number;
  state?: 'idle' | 'thinking' | 'speaking' | 'happy' | 'sleep' | 'alert';
  flavor?: '2d' | '3d' | 'dither';
  eyeTrack?: boolean;
  pixelGap?: number;
  onPixelClick?: (pixel: PixelHit) => void;
  onPixelEnter?: (pixel: PixelHit) => void;
}

const PIXELS: ReadonlyArray<readonly [number, number, string, string]> = [
${pixelLines}
];

function microDot(x: number, y: number, layer: string): [number, number, string] | null {
  const even = (x + y) % 2 === 0;
  if (layer === 'primary') {
    if (y >= 10) return [even ? 0 : 0.5, 0.5, '${palette.shade}'];
    if (y <= 5) return [even ? 0 : 0.5, 0, '${palette.highlight}'];
    if (even) return [0.5, 0.5, '${palette.shade}'];
  } else if (layer === 'highlight') {
    return [0.5, 0.5, '${palette.primary}'];
  } else if (layer === 'shade') {
    return [even ? 0 : 0.5, 0.5, '${deepShade}'];
  } else if (layer === 'screen' && even) {
    return [0, 0, '${screenTint}'];
  }
  return null;
}

export const ${icon.componentName}: React.FC<${icon.componentName}Props> = ({
  size = ${s.size},
  state = '${s.state}',
  flavor = '${s.flavor}',
  eyeTrack = ${s.eyeTrack},
  pixelGap = ${s.pixelGap},
  onPixelClick,
  onPixelEnter
}) => {
  const ref = useRef<HTMLSpanElement | null>(null);
  const [hovered, setHovered] = useState(false);
  const [eye, setEye] = useState({ x: 0, y: 0 });
  const [burst, setBurst] = useState(false);

  useEffect(() => {
    if (!eyeTrack) return;
    const onMove = (e: PointerEvent) => {
      const rect = ref.current?.getBoundingClientRect();
      if (!rect) return;
      const dx = e.clientX - (rect.left + rect.width / 2);
      const dy = e.clientY - (rect.top + rect.height / 2);
      const dist = Math.hypot(dx, dy) || 1;
      setEye({
        x: dist < 12 ? 0 : dx / dist > 0.36 ? 1 : dx / dist < -0.36 ? -1 : 0,
        y: dist < 12 ? 0 : dy / dist > 0.42 ? 1 : dy / dist < -0.42 ? -1 : 0
      });
    };
    window.addEventListener('pointermove', onMove, { passive: true });
    return () => window.removeEventListener('pointermove', onMove);
  }, [eyeTrack]);

  const cell = Math.max(0.55, 1 - pixelGap);
  const pad = (1 - cell) / 2;

  const triggerClick = () => {
    setBurst(true);
    setTimeout(() => setBurst(false), ${Math.round(380 / s.speed)});
  };

  return (
    <span
      ref={ref}
      ${wrapperProps}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      onClick={triggerClick}
    >
      <svg
        viewBox="0 0 16 16"
        width={size}
        height={size}
        shapeRendering="crispEdges"
        role="img"
        aria-label="${icon.name}"
      >
        {PIXELS.map(([x, y, layer, color]) => {
          const isEye = layer === 'eye';
          const bx = x + pad + (isEye && eyeTrack ? eye.x : burst && '${s.clickEffect}' === 'burst' ? (x - 7.5) * 0.14 : 0);
          const by = y + pad + (isEye && eyeTrack ? eye.y : burst && '${s.clickEffect}' === 'jump' ? -1.1 : 0);
          const fill = isEye && state === 'alert'
            ? '#FF4D4F'
            : flavor === '2d' && (layer === 'shade' || layer === 'highlight')
              ? '${palette.primary}'
              : color;
          const dot = flavor === 'dither' ? microDot(x, y, layer) : null;
          return (
            <React.Fragment key={\`\${x}-\${y}\`}>
              <rect
                x={bx}
                y={by}
                width={cell}
                height={cell}
                fill={fill}${s.interactivePixels
        ? `
                onMouseEnter={() => onPixelEnter?.({ x, y, layer, color: fill })}
                onClick={() => onPixelClick?.({ x, y, layer, color: fill })}`
        : ''}
              />
              {dot ? (
                <rect
                  x={bx + dot[0] * cell}
                  y={by + dot[1] * cell}
                  width={cell * 0.5}
                  height={cell * 0.5}
                  fill={dot[2]}
                />
              ) : null}
            </React.Fragment>
          );
        })}
      </svg>
    </span>
  );
};
`;
}
function generateVuePackage(icon: AgentIconData, s: InspectorSettings, tailwind: boolean): string {
    const attrs: string[] = [];
    attrs.push(`    :size="${s.size}"`);
    attrs.push(`    state="${s.state}"`);
    if (s.flavor !== '3d')
        attrs.push(`    flavor="${s.flavor}"`);
    if (hasColorDiff(icon, s.colors)) {
        attrs.push(`    :colors="{ primary: '${s.colors.primary}', accent: '${s.colors.accent}', eye: '${s.colors.eye}', screen: '${s.colors.screen}' }"`);
    }
    if (s.pixelGap > 0)
        attrs.push(`    :pixel-gap="${s.pixelGap}"`);
    attrs.push(`    :eye-track="${s.eyeTrack}"`);
    if (s.hoverEffect !== 'none')
        attrs.push(`    hover-effect="${s.hoverEffect}"`);
    if (s.clickEffect !== 'none')
        attrs.push(`    click-effect="${s.clickEffect}"`);
    if (s.sound !== 'none')
        attrs.push(`    sound="${s.sound}"`);
    if (s.speed !== 1)
        attrs.push(`    :speed="${s.speed}"`);
    const overridesStr = formatOverridesObj(s.pixelOverrides);
    if (overridesStr) {
        attrs.push(`    :pixel-overrides="${overridesStr}"`);
    }
    attrs.push(tailwind ? `    class="${getTailwindWrapperClasses(s)}"` : `    class="kibit-avatar"`);
    if (s.interactivePixels) {
        attrs.push(`    @pixel-enter="onPixelEnter"`);
        attrs.push(`    @pixel-click="onPixelClick"`);
    }
    const handlers = s.interactivePixels
        ? `
function onPixelEnter(px: PixelEvent) {
  console.log('hover', px.x, px.y, px.layer);
}

function onPixelClick(px: PixelEvent) {
  console.log('click', px.x, px.y, px.layer);
}`
        : '';
    const styleBlock = tailwind
        ? ''
        : `
<style scoped>
.kibit-avatar {
  display: inline-flex;
  cursor: pointer;
  transition: transform 140ms steps(4);
}
.kibit-avatar:hover { transform: translateY(-4px); }
</style>`;
    return `<script setup lang="ts">
import { ${icon.componentName}${s.interactivePixels ? ', type PixelEvent' : ''} } from 'kibit/vue';${tailwind ? '' : "\nimport 'kibit/styles.css';"}${handlers}
</script>

<template>
  <${icon.componentName}
${attrs.join('\n')}
  />
</template>${styleBlock}
`;
}
function generateVueSource(icon: AgentIconData, s: InspectorSettings, tailwind: boolean): string {
    const { palette, deepShade, screenTint, pixels } = compactPixelList(icon, s);
    const pixelLines = pixels
        .map((p) => `  { x: ${p.x}, y: ${p.y}, layer: '${p.layer}', fill: '${p.fill}' }`)
        .join(',\n');
    const wrapperClass = tailwind ? getTailwindWrapperClasses(s) : 'kibit-root';
    const styleBlock = tailwind
        ? ''
        : `
<style scoped>
.kibit-root {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  line-height: 0;
  user-select: none;
  cursor: ${s.clickEffect !== 'none' || s.interactivePixels ? 'pointer' : 'default'};
  transition: transform 140ms steps(4);
}
.kibit-root:hover {
  transform: ${s.hoverEffect === 'bounce'
            ? 'translateY(-4px)'
            : s.hoverEffect === 'glitch'
                ? 'skewX(3deg)'
                : s.hoverEffect === 'scatter' || s.hoverEffect === 'ripple'
                    ? 'scale(1.05)'
                    : 'none'};
}
</style>`;
    return `<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue';

const props = withDefaults(
  defineProps<{
    size?: number;
    state?: 'idle' | 'thinking' | 'speaking' | 'happy' | 'sleep' | 'alert';
    flavor?: '2d' | '3d' | 'dither';
    eyeTrack?: boolean;
    pixelGap?: number;
  }>(),
  {
    size: ${s.size},
    state: '${s.state}',
    flavor: '${s.flavor}',
    eyeTrack: ${s.eyeTrack},
    pixelGap: ${s.pixelGap}
  }
);

const emit = defineEmits<{
  (e: 'pixel-click', px: { x: number; y: number; layer: string; color: string }): void;
  (e: 'pixel-enter', px: { x: number; y: number; layer: string; color: string }): void;
}>();

const PIXELS = [
${pixelLines}
] as const;

const rootRef = ref<HTMLElement | null>(null);
const eye = ref({ x: 0, y: 0 });
const burst = ref(false);

const cell = computed(() => Math.max(0.55, 1 - props.pixelGap));
const pad = computed(() => (1 - cell.value) / 2);

function pixelFill(px: (typeof PIXELS)[number]) {
  if (px.layer === 'eye' && props.state === 'alert') return '#FF4D4F';
  if (props.flavor === '2d' && (px.layer === 'shade' || px.layer === 'highlight')) return '${palette.primary}';
  return px.fill;
}

function microDot(px: (typeof PIXELS)[number]) {
  if (props.flavor !== 'dither') return null;
  const even = (px.x + px.y) % 2 === 0;
  if (px.layer === 'primary') {
    if (px.y >= 10) return { ox: even ? 0 : 0.5, oy: 0.5, fill: '${palette.shade}' };
    if (px.y <= 5) return { ox: even ? 0 : 0.5, oy: 0, fill: '${palette.highlight}' };
    if (even) return { ox: 0.5, oy: 0.5, fill: '${palette.shade}' };
  } else if (px.layer === 'highlight') {
    return { ox: 0.5, oy: 0.5, fill: '${palette.primary}' };
  } else if (px.layer === 'shade') {
    return { ox: even ? 0 : 0.5, oy: 0.5, fill: '${deepShade}' };
  } else if (px.layer === 'screen' && even) {
    return { ox: 0, oy: 0, fill: '${screenTint}' };
  }
  return null;
}

function onPointerMove(e: PointerEvent) {
  if (!props.eyeTrack || !rootRef.value) return;
  const r = rootRef.value.getBoundingClientRect();
  const dx = e.clientX - (r.left + r.width / 2);
  const dy = e.clientY - (r.top + r.height / 2);
  const d = Math.hypot(dx, dy) || 1;
  eye.value = {
    x: d < 12 ? 0 : dx / d > 0.36 ? 1 : dx / d < -0.36 ? -1 : 0,
    y: d < 12 ? 0 : dy / d > 0.42 ? 1 : dy / d < -0.42 ? -1 : 0
  };
}

function triggerClick() {
  burst.value = true;
  setTimeout(() => (burst.value = false), ${Math.round(380 / s.speed)});
}

onMounted(() => window.addEventListener('pointermove', onPointerMove, { passive: true }));
onBeforeUnmount(() => window.removeEventListener('pointermove', onPointerMove));
</script>

<template>
  <span ref="rootRef" class="${wrapperClass}" @click="triggerClick">
    <svg
      viewBox="0 0 16 16"
      :width="props.size"
      :height="props.size"
      shape-rendering="crispEdges"
      role="img"
      aria-label="${icon.name}"
    >
      <template v-for="px in PIXELS" :key="\`\${px.x}-\${px.y}\`">
        <rect
          :x="px.x + pad + (px.layer === 'eye' && props.eyeTrack ? eye.x : burst && '${s.clickEffect}' === 'burst' ? (px.x - 7.5) * 0.14 : 0)"
          :y="px.y + pad + (px.layer === 'eye' && props.eyeTrack ? eye.y : burst && '${s.clickEffect}' === 'jump' ? -1.1 : 0)"
          :width="cell"
          :height="cell"
          :fill="pixelFill(px)"${s.interactivePixels
        ? `
          @mouseenter="emit('pixel-enter', { x: px.x, y: px.y, layer: px.layer, color: pixelFill(px) })"
          @click="emit('pixel-click', { x: px.x, y: px.y, layer: px.layer, color: pixelFill(px) })"`
        : ''}
        />
        <rect
          v-if="microDot(px)"
          :x="px.x + pad + microDot(px)!.ox * cell"
          :y="px.y + pad + microDot(px)!.oy * cell"
          :width="cell * 0.5"
          :height="cell * 0.5"
          :fill="microDot(px)!.fill"
        />
      </template>
    </svg>
  </span>
</template>${styleBlock}
`;
}
function generateSveltePackage(icon: AgentIconData, s: InspectorSettings, tailwind: boolean): string {
    const props: string[] = [];
    props.push(`  size={${s.size}}`);
    props.push(`  state="${s.state}"`);
    if (s.flavor !== '3d')
        props.push(`  flavor="${s.flavor}"`);
    if (hasColorDiff(icon, s.colors)) {
        props.push(`  colors={{ primary: '${s.colors.primary}', accent: '${s.colors.accent}', eye: '${s.colors.eye}', screen: '${s.colors.screen}' }}`);
    }
    if (s.pixelGap > 0)
        props.push(`  pixelGap={${s.pixelGap}}`);
    props.push(`  eyeTrack={${s.eyeTrack}}`);
    if (s.hoverEffect !== 'none')
        props.push(`  hoverEffect="${s.hoverEffect}"`);
    if (s.clickEffect !== 'none')
        props.push(`  clickEffect="${s.clickEffect}"`);
    if (s.sound !== 'none')
        props.push(`  sound="${s.sound}"`);
    if (s.speed !== 1)
        props.push(`  speed={${s.speed}}`);
    const overridesStr = formatOverridesObj(s.pixelOverrides);
    if (overridesStr) {
        props.push(`  pixelOverrides={${overridesStr}}`);
    }
    props.push(tailwind ? `  class="${getTailwindWrapperClasses(s)}"` : `  class="kibit-avatar"`);
    if (s.interactivePixels) {
        props.push(`  onPixelEnter={(px) => console.log('hover', px.x, px.y, px.layer)}`);
        props.push(`  onPixelClick={(px) => console.log('click', px.x, px.y, px.layer)}`);
    }
    const styleBlock = tailwind
        ? ''
        : `
<style>
  :global(.kibit-avatar) {
    display: inline-flex;
    cursor: pointer;
    transition: transform 140ms steps(4);
  }
  :global(.kibit-avatar:hover) { transform: translateY(-4px); }
</style>`;
    return `<script lang="ts">
  import { ${icon.componentName} } from 'kibit/svelte';${tailwind ? '' : "\n  import 'kibit/styles.css';"}
</script>

<${icon.componentName}
${props.join('\n')}
/>${styleBlock}
`;
}
function generateSvelteSource(icon: AgentIconData, s: InspectorSettings, tailwind: boolean): string {
    const { palette, deepShade, screenTint, pixels } = compactPixelList(icon, s);
    const pixelLines = pixels
        .map((p) => `    { x: ${p.x}, y: ${p.y}, layer: '${p.layer}', fill: '${p.fill}' }`)
        .join(',\n');
    const wrapperClass = tailwind ? getTailwindWrapperClasses(s) : 'kibit-root';
    const styleBlock = tailwind
        ? ''
        : `
<style>
  .kibit-root {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    line-height: 0;
    user-select: none;
    cursor: ${s.clickEffect !== 'none' || s.interactivePixels ? 'pointer' : 'default'};
    transition: transform 140ms steps(4);
  }
  .kibit-root:hover {
    transform: ${s.hoverEffect === 'bounce'
            ? 'translateY(-4px)'
            : s.hoverEffect === 'glitch'
                ? 'skewX(3deg)'
                : s.hoverEffect === 'scatter' || s.hoverEffect === 'ripple'
                    ? 'scale(1.05)'
                    : 'none'};
  }
</style>`;
    return `<script lang="ts">
  import { onDestroy, onMount } from 'svelte';

  export let size = ${s.size};
  export let state: 'idle' | 'thinking' | 'speaking' | 'happy' | 'sleep' | 'alert' = '${s.state}';
  export let flavor: '2d' | '3d' | 'dither' = '${s.flavor}';
  export let eyeTrack = ${s.eyeTrack};
  export let pixelGap = ${s.pixelGap};
  export let onPixelClick: ((px: { x: number; y: number; layer: string; color: string }) => void) | undefined = undefined;
  export let onPixelEnter: ((px: { x: number; y: number; layer: string; color: string }) => void) | undefined = undefined;

  const PIXELS = [
${pixelLines}
  ];

  let rootEl: HTMLSpanElement;
  let eye = { x: 0, y: 0 };
  let burst = false;

  $: cell = Math.max(0.55, 1 - pixelGap);
  $: pad = (1 - cell) / 2;

  function pixelFill(px: (typeof PIXELS)[number]) {
    if (px.layer === 'eye' && state === 'alert') return '#FF4D4F';
    if (flavor === '2d' && (px.layer === 'shade' || px.layer === 'highlight')) return '${palette.primary}';
    return px.fill;
  }

  function microDot(px: (typeof PIXELS)[number]) {
    if (flavor !== 'dither') return null;
    const even = (px.x + px.y) % 2 === 0;
    if (px.layer === 'primary') {
      if (px.y >= 10) return { ox: even ? 0 : 0.5, oy: 0.5, fill: '${palette.shade}' };
      if (px.y <= 5) return { ox: even ? 0 : 0.5, oy: 0, fill: '${palette.highlight}' };
      if (even) return { ox: 0.5, oy: 0.5, fill: '${palette.shade}' };
    } else if (px.layer === 'highlight') {
      return { ox: 0.5, oy: 0.5, fill: '${palette.primary}' };
    } else if (px.layer === 'shade') {
      return { ox: even ? 0 : 0.5, oy: 0.5, fill: '${deepShade}' };
    } else if (px.layer === 'screen' && even) {
      return { ox: 0, oy: 0, fill: '${screenTint}' };
    }
    return null;
  }

  function onPointerMove(e: PointerEvent) {
    if (!eyeTrack || !rootEl) return;
    const r = rootEl.getBoundingClientRect();
    const dx = e.clientX - (r.left + r.width / 2);
    const dy = e.clientY - (r.top + r.height / 2);
    const d = Math.hypot(dx, dy) || 1;
    eye = {
      x: d < 12 ? 0 : dx / d > 0.36 ? 1 : dx / d < -0.36 ? -1 : 0,
      y: d < 12 ? 0 : dy / d > 0.42 ? 1 : dy / d < -0.42 ? -1 : 0
    };
  }

  function triggerClick() {
    burst = true;
    setTimeout(() => (burst = false), ${Math.round(380 / s.speed)});
  }

  onMount(() => window.addEventListener('pointermove', onPointerMove, { passive: true }));
  onDestroy(() => typeof window !== 'undefined' && window.removeEventListener('pointermove', onPointerMove));
</script>

<!-- svelte-ignore a11y_click_events_have_key_events -->
<!-- svelte-ignore a11y_no_static_element_interactions -->
<span bind:this={rootEl} class="${wrapperClass}" on:click={triggerClick}>
  <svg
    viewBox="0 0 16 16"
    width={size}
    height={size}
    shape-rendering="crispEdges"
    role="img"
    aria-label="${icon.name}"
  >
    {#each PIXELS as px}
      {@const dot = microDot(px)}
      <rect
        x={px.x + pad + (px.layer === 'eye' && eyeTrack ? eye.x : burst && '${s.clickEffect}' === 'burst' ? (px.x - 7.5) * 0.14 : 0)}
        y={px.y + pad + (px.layer === 'eye' && eyeTrack ? eye.y : burst && '${s.clickEffect}' === 'jump' ? -1.1 : 0)}
        width={cell}
        height={cell}
        fill={pixelFill(px)}${s.interactivePixels
        ? `
        on:mouseenter={() => onPixelEnter?.({ x: px.x, y: px.y, layer: px.layer, color: pixelFill(px) })}
        on:click={() => onPixelClick?.({ x: px.x, y: px.y, layer: px.layer, color: pixelFill(px) })}`
        : ''}
      />
      {#if dot}
        <rect
          x={px.x + pad + dot.ox * cell}
          y={px.y + pad + dot.oy * cell}
          width={cell * 0.5}
          height={cell * 0.5}
          fill={dot.fill}
        />
      {/if}
    {/each}
  </svg>
</span>${styleBlock}
`;
}
export function generateFrameworkCode(icon: AgentIconData, settings: InspectorSettings, framework: FrameworkId, mode: CodeMode, tailwind: boolean): GeneratedCodeResult {
    if (framework === 'elm') {
        const code = generateElmModule(icon, {
            size: settings.size,
            state: settings.state,
            colors: settings.colors,
            flavor: settings.flavor,
            pixelRadius: 0,
            pixelGap: settings.pixelGap,
            eyeTrack: settings.eyeTrack,
            hoverEffect: settings.hoverEffect,
            clickEffect: settings.clickEffect,
            sound: settings.sound,
            speed: settings.speed,
            interactivePixels: settings.interactivePixels,
            tailwind,
            pixelOverrides: settings.pixelOverrides
        });
        return {
            filename: `Kibit/${icon.componentName}.elm`,
            language: 'elm',
            code,
            installCmd: null,
            lineCount: code.split('\n').length
        };
    }
    if (framework === 'react') {
        const code = mode === 'bun'
            ? generateReactPackage(icon, settings, tailwind)
            : generateReactSource(icon, settings, tailwind);
        return {
            filename: mode === 'bun' ? `AgentAvatar.tsx` : `${icon.componentName}.tsx`,
            language: 'tsx',
            code,
            installCmd: mode === 'bun' ? 'bun add kibit' : null,
            lineCount: code.split('\n').length
        };
    }
    if (framework === 'vue') {
        const code = mode === 'bun'
            ? generateVuePackage(icon, settings, tailwind)
            : generateVueSource(icon, settings, tailwind);
        return {
            filename: mode === 'bun' ? `AgentAvatar.vue` : `${icon.componentName}.vue`,
            language: 'vue',
            code,
            installCmd: mode === 'bun' ? 'bun add kibit' : null,
            lineCount: code.split('\n').length
        };
    }
    const code = mode === 'bun'
        ? generateSveltePackage(icon, settings, tailwind)
        : generateSvelteSource(icon, settings, tailwind);
    return {
        filename: mode === 'bun' ? `AgentAvatar.svelte` : `${icon.componentName}.svelte`,
        language: 'svelte',
        code,
        installCmd: mode === 'bun' ? 'bun add kibit' : null,
        lineCount: code.split('\n').length
    };
}
