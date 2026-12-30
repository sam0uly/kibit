import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
const __dirname = dirname(fileURLToPath(import.meta.url));
const webRoot = resolve(__dirname, '..');
const repoRoot = resolve(webRoot, '..');
const publicDir = resolve(webRoot, 'public');
const distCorePath = resolve(repoRoot, 'packages/kibit/dist/core/index.js');
const { AGENT_CATEGORIES, AGENT_ICONS } = await import(distCorePath);
const SITE_URL = 'https://kibitars.fly.dev';
const iconsByCategory = new Map();
for (const icon of AGENT_ICONS) {
    const list = iconsByCategory.get(icon.category) ?? [];
    list.push(icon);
    iconsByCategory.set(icon.category, list);
}
const llmsLines = [
    '# kibit',
    '',
    `> ${AGENT_ICONS.length} hackable 16x16 pixel dudes across ${AGENT_CATEGORIES.length} worlds in 2d, 3d, and 32x32 micro-Bayer dither flavors — with live mouse eye-tracking, state animations, zero-dependency Web Audio SFX, and React, Vue 3, Svelte, Vanilla JS, and Elm support.`,
    '',
    '## Install',
    '',
    '```bash',
    'bun add kibit',
    '```',
    '',
    '## Docs',
    '',
    `- [Full Catalog & Code Reference](${SITE_URL}/llms-full.txt): Complete API, framework examples, and every dude with import/usage code and 16x16 pixel grid.`,
    `- [Interactive Studio](${SITE_URL}/): Browse, customize, and export all ${AGENT_ICONS.length} dudes across ${AGENT_CATEGORIES.length} worlds.`,
    '',
    '## Entry Points',
    '',
    '- `kibit` — Vanilla DOM (`mountAgent`, `createAgentElement`), SVG (`renderAgentSvg`), core engine (`computeAgentFrame`, `computeEyeOffset`, `resolvePalette`, `playAgentSound`), and catalog (`AGENT_ICONS`, `AGENT_CATEGORIES`, `getAgentIcon`, `getIconsByCategory`).',
    '- `kibit/core` — Core types, engine, sound, styles, and icon data.',
    '- `kibit/icons` — Icon catalog exports only.',
    '- `kibit/react` — `PixelAgent` plus all named React components (e.g. `import { Motchi, BitBot } from "kibit/react"`).',
    '- `kibit/vue` — `PixelAgent` plus all named Vue 3 components (e.g. `import { Motchi, BitBot } from "kibit/vue"`).',
    '- `kibit/svelte` — `PixelAgent` plus all named Svelte components (e.g. `import { Motchi, BitBot } from "kibit/svelte"`).',
    '- `kibit/elm` — `generateElmModule(icon, options)` standalone `.elm` source generator.',
    '- `kibit/styles.css` — Optional base stylesheet.',
    '',
    '## Quick Usage',
    '',
    '### React',
    '```tsx',
    "import { BitBot, Motchi } from 'kibit/react';",
    '',
    '<BitBot size={64} state="idle" flavor="2d" eyeTrack hoverEffect="hop" clickEffect="confetti" sound="blip" />',
    '<Motchi size={64} state="happy" flavor="2d" eyeTrack clickEffect="squash" sound="pop" />',
    '```',
    '',
    '### Vue 3',
    '```vue',
    '<script setup lang="ts">',
    "import { Motchi } from 'kibit/vue';",
    '</script>',
    '<template>',
    '  <Motchi :size="64" state="happy" flavor="2d" eye-track click-effect="squash" sound="pop" />',
    '</template>',
    '```',
    '',
    '### Svelte',
    '```svelte',
    '<script>',
    "  import { Motchi } from 'kibit/svelte';",
    '</script>',
    '<Motchi size={64} state="happy" flavor="2d" eyeTrack clickEffect="squash" sound="pop" />',
    '```',
    '',
    '### Vanilla JS / SVG',
    '```ts',
    "import { getAgentIcon, mountAgent, renderAgentSvg } from 'kibit';",
    '',
    "const handle = mountAgent(document.querySelector('#slot')!, 'motchi', { size: 64, flavor: '2d', eyeTrack: true });",
    "const svg = renderAgentSvg(getAgentIcon('motchi'), { size: 64, flavor: '2d' });",
    '```',
    '',
    '### Elm',
    '```ts',
    "import { getAgentIcon } from 'kibit/core';",
    "import { generateElmModule } from 'kibit/elm';",
    '',
    "const elmSource = generateElmModule(getAgentIcon('motchi'), { size: 64, flavor: '2d', eyeTrack: true, tailwind: true });",
    '```',
    '',
    `## Worlds (${AGENT_CATEGORIES.length})`,
    '',
    ...AGENT_CATEGORIES.map((cat) => {
        const items = iconsByCategory.get(cat.id) ?? [];
        return `- **${cat.code} · ${cat.label}** (\`${cat.id}\`, ${items.length} dudes) — ${cat.subtitle} — ${SITE_URL}/?world=${cat.id}`;
    }),
    ''
];
const fullLines = [
    '# kibit — Complete LLM Reference & Code Catalog',
    '',
    `> ${AGENT_ICONS.length} hackable 16x16 pixel dudes across ${AGENT_CATEGORIES.length} worlds. Zero runtime dependencies. Supports React, Vue 3, Svelte, Vanilla JS, SVG SSR, and Elm.`,
    '',
    '## Installation',
    '',
    '```bash',
    'bun add kibit',
    '```',
    '',
    '## Core Props & Options',
    '',
    '- `size`: `number` (px, default `48`)',
    "- `state`: `'idle' | 'thinking' | 'speaking' | 'happy' | 'sleep' | 'alert'`",
    "- `flavor`: `'2d' | '3d' | 'dither'` (default `'3d'`, or pass `flat` for `'2d'`)",
    '- `colors`: `{ primary?, accent?, eye?, screen?, shade?, highlight?, mouth? }`',
    '- `pixelGap`: `number` (`0` to `0.4`)',
    '- `pixelRadius`: `number` (`0` to `0.5`)',
    '- `eyeTrack`: `boolean` (cursor-following eyes)',
    "- `hoverEffect`: `'none' | 'hop' | 'float' | 'wiggle' | 'pulse' | 'wave' | 'peek' | 'shiver'`",
    "- `clickEffect`: `'none' | 'jump' | 'wink' | 'confetti' | 'spin' | 'squash' | 'nod' | 'spark' | 'blush'`",
    "- `sound`: `'none' | 'blip' | 'pop' | 'chime' | 'coin' | 'synth'`",
    '- `speed`: `number` (animation speed multiplier)',
    '- `pixelOverrides`: `Record<"x,y", string | null>` (per-pixel color override or erase)',
    '- Pixel events: `onPixelClick`, `onPixelEnter`, `onPixelLeave`',
    '',
    '## Framework Templates',
    '',
    'Replace `<ComponentName>` and `<id>` with any dude from the catalog below.',
    '',
    '### React (`kibit/react`)',
    '```tsx',
    "import { <ComponentName> } from 'kibit/react';",
    '',
    '<ComponentName size={64} state="idle" flavor="2d" eyeTrack hoverEffect="hop" clickEffect="confetti" sound="blip" />',
    '```',
    '',
    '### Vue 3 (`kibit/vue`)',
    '```vue',
    '<script setup lang="ts">',
    "import { <ComponentName> } from 'kibit/vue';",
    '</script>',
    '<template>',
    '  <ComponentName :size="64" state="idle" flavor="2d" eye-track hover-effect="hop" click-effect="confetti" sound="blip" />',
    '</template>',
    '```',
    '',
    '### Svelte (`kibit/svelte`)',
    '```svelte',
    '<script>',
    "  import { <ComponentName> } from 'kibit/svelte';",
    '</script>',
    '<ComponentName size={64} state="idle" flavor="2d" eyeTrack hoverEffect="hop" clickEffect="confetti" sound="blip" />',
    '```',
    '',
    '### Vanilla DOM & SVG (`kibit`)',
    '```ts',
    "import { getAgentIcon, mountAgent, renderAgentSvg } from 'kibit';",
    '',
    "mountAgent(document.getElementById('app')!, '<id>', { size: 64, flavor: '2d', eyeTrack: true });",
    "const svgMarkup = renderAgentSvg(getAgentIcon('<id>'), { size: 64, flavor: '2d' });",
    '```',
    '',
    '### Elm (`kibit/elm`)',
    '```ts',
    "import { getAgentIcon } from 'kibit/core';",
    "import { generateElmModule } from 'kibit/elm';",
    '',
    "const elmModule = generateElmModule(getAgentIcon('<id>'), { size: 64, flavor: '2d', eyeTrack: true, tailwind: true });",
    '```',
    '',
    '## Pixel Grid Legend (16x16)',
    '',
    '- `.` transparent',
    '- `P` primary',
    '- `S` shade',
    '- `H` highlight',
    '- `A` accent',
    '- `B` screen',
    '- `E` eye (moves with `eyeTrack`)',
    '- `M` mouth',
    '',
    `## Complete Catalog (${AGENT_ICONS.length} Dudes Across ${AGENT_CATEGORIES.length} Worlds)`,
    ''
];
for (const cat of AGENT_CATEGORIES) {
    const items = iconsByCategory.get(cat.id) ?? [];
    fullLines.push(`### ${cat.code} · ${cat.label} (\`${cat.id}\`, ${items.length} dudes)`);
    fullLines.push('');
    fullLines.push(`${cat.subtitle} — ${SITE_URL}/?world=${cat.id}`);
    fullLines.push('');
    for (const icon of items) {
        const c = icon.defaultColors;
        const colorPairs = Object.entries(c)
            .filter(([, v]) => v !== undefined)
            .map(([k, v]) => `${k}: "${v}"`)
            .join(', ');
        const sound = icon.defaultSound ?? 'blip';
        fullLines.push(`#### #${icon.index} ${icon.componentName} (\`${icon.id}\`)`);
        fullLines.push(`- Role: ${icon.role} | World: \`${icon.category}\` | Hover: \`${icon.defaultHover}\` | Click: \`${icon.defaultClick}\` | Sound: \`${sound}\``);
        fullLines.push(`- Tagline: ${icon.tagline}`);
        fullLines.push(`- Palette: { ${colorPairs} }`);
        fullLines.push(`- React: \`import { ${icon.componentName} } from 'kibit/react'; <${icon.componentName} size={64} flavor="2d" eyeTrack hoverEffect="${icon.defaultHover}" clickEffect="${icon.defaultClick}" sound="${sound}" />\``);
        fullLines.push(`- Vue 3: \`import { ${icon.componentName} } from 'kibit/vue'; <${icon.componentName} :size="64" flavor="2d" eye-track hover-effect="${icon.defaultHover}" click-effect="${icon.defaultClick}" sound="${sound}" />\``);
        fullLines.push(`- Svelte: \`import { ${icon.componentName} } from 'kibit/svelte'; <${icon.componentName} size={64} flavor="2d" eyeTrack hoverEffect="${icon.defaultHover}" clickEffect="${icon.defaultClick}" sound="${sound}" />\``);
        fullLines.push(`- Vanilla: \`mountAgent(el, '${icon.id}', { size: 64, flavor: '2d', eyeTrack: true, hoverEffect: '${icon.defaultHover}', clickEffect: '${icon.defaultClick}', sound: '${sound}' })\``);
        fullLines.push(`- Elm: \`generateElmModule(getAgentIcon('${icon.id}'), { size: 64, flavor: '2d', eyeTrack: true })\``);
        fullLines.push('```text');
        for (const row of icon.grid) {
            fullLines.push(row);
        }
        fullLines.push('```');
        fullLines.push('');
    }
}
mkdirSync(publicDir, { recursive: true });
writeFileSync(resolve(publicDir, 'llms.txt'), llmsLines.join('\n'), 'utf8');
writeFileSync(resolve(publicDir, 'llms-full.txt'), fullLines.join('\n'), 'utf8');
console.log(`Generated llms.txt and llms-full.txt (${AGENT_ICONS.length} dudes across ${AGENT_CATEGORIES.length} worlds) -> ${publicDir}`);
