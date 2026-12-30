import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { compile as compileSvelte } from 'svelte/compiler';
import { AGENT_CATEGORIES, AGENT_ICONS, computeAgentFrame, computeEyeOffset, getAgentIcon, playAgentSound, renderAgentSvg, resolvePalette } from '../dist/core/index.js';
import * as ReactAgents from '../dist/react/index.js';
import * as VueAgents from '../dist/vue/index.js';
import { generateElmModule } from '../dist/elm/generator.js';
const __dirname = dirname(fileURLToPath(import.meta.url));
const pkgRoot = resolve(__dirname, '..');
test('ships exactly 725 unique pixel dudes across 37 worlds with valid 16x16 grids', () => {
    assert.equal(AGENT_CATEGORIES.length, 37);
    assert.equal(AGENT_ICONS.length, 725);
    const validChars = new Set(['.', 'P', 'S', 'H', 'A', 'B', 'E', 'M']);
    const seenIds = new Set();
    const seenComponents = new Set();
    const perCategory = new Map();
    for (const icon of AGENT_ICONS) {
        assert.ok(!seenIds.has(icon.id), `duplicate id ${icon.id}`);
        assert.ok(!seenComponents.has(icon.componentName), `duplicate component ${icon.componentName}`);
        seenIds.add(icon.id);
        seenComponents.add(icon.componentName);
        perCategory.set(icon.category, (perCategory.get(icon.category) || 0) + 1);
        assert.equal(icon.grid.length, 16, `${icon.id} must have 16 rows`);
        let eyeCount = 0;
        for (let y = 0; y < 16; y++) {
            assert.equal(icon.grid[y].length, 16, `${icon.id} row ${y} has length ${icon.grid[y].length} (expected 16): "${icon.grid[y]}"`);
            for (const ch of icon.grid[y]) {
                assert.ok(validChars.has(ch), `${icon.id} row ${y} has invalid char "${ch}"`);
                if (ch === 'E')
                    eyeCount++;
            }
        }
        assert.ok(eyeCount >= 2, `${icon.id} needs eye pixels for mouse tracking (found ${eyeCount})`);
    }
    for (const cat of AGENT_CATEGORIES) {
        const count = perCategory.get(cat.id) || 0;
        assert.ok(count >= 1, `category "${cat.id}" has ${count} dudes (expected >= 1)`);
    }
});
test('Charm world includes the pink-eared Motchi and floating heart', () => {
    const icon = getAgentIcon('motchi');
    assert.equal(icon.category, 'charm');
    assert.equal(icon.componentName, 'Motchi');
    assert.equal(icon.defaultClick, 'squash');
    assert.equal(icon.defaultSound, 'pop');
    assert.equal(icon.defaultColors.accent, '#FF80D5');
    assert.equal(resolvePalette(icon.defaultColors, undefined, true).shade, '#CFCDD6');
    assert.equal(resolvePalette(icon.defaultColors, undefined, true).highlight, '#FFFFFF');
    assert.ok(icon.grid.some((row) => row.includes('A')));
});
test('2D flat mode collapses shade and highlight pixels cleanly to primary', () => {
    const icon = getAgentIcon('ramen-bwl');
    const shaded = resolvePalette(icon.defaultColors, undefined, false);
    const flat = resolvePalette(icon.defaultColors, undefined, true);
    assert.notEqual(shaded.shade, shaded.primary);
    assert.notEqual(shaded.highlight, shaded.primary);
    assert.equal(flat.shade, flat.primary);
    assert.equal(flat.highlight, flat.primary);
    const flatPixels = computeAgentFrame(icon, { flavor: '2d', time: 0 });
    const flattened = flatPixels.filter((p) => p.layer === 'shade' || p.layer === 'highlight');
    assert.ok(flattened.length > 0);
    for (const px of flattened) {
        assert.equal(px.fill, icon.defaultColors.primary);
    }
});
test('dither flavor preserves 16x16 silhouette while overlaying 32x32 micro-Bayer stipples', () => {
    const icon = getAgentIcon('sea-turt');
    const px3d = computeAgentFrame(icon, { flavor: '3d', time: 0 });
    const pxDither = computeAgentFrame(icon, { flavor: 'dither', time: 0 });
    const baseDither = pxDither.filter((p) => p.size === 1);
    const microDots = pxDither.filter((p) => p.size === 0.5);
    assert.equal(baseDither.length, px3d.length, 'base 16x16 silhouette pixels stay 100% intact');
    assert.ok(microDots.length > 20, `expected fine sub-pixel micro-Bayer dots (found ${microDots.length})`);
});
test('core engine computes frames across new hover/click effects and sound is SSR-safe', () => {
    const icon = getAgentIcon('tou-can');
    const hovers = ['hop', 'float', 'wiggle', 'pulse', 'wave', 'peek', 'shiver'];
    const clicks = ['jump', 'wink', 'confetti', 'spin', 'squash', 'nod', 'spark', 'blush'];
    for (const h of hovers) {
        const pixels = computeAgentFrame(icon, { hoverEffect: h, hovered: true, time: 0.7 });
        assert.ok(pixels.length > 30, `hover ${h} should render pixels`);
    }
    for (const c of clicks) {
        const pixels = computeAgentFrame(icon, { clickEffect: c, clickProgress: 0.4, time: 0.7 });
        assert.ok(pixels.length > 30, `click ${c} should render pixels`);
    }
    assert.doesNotThrow(() => playAgentSound('blip', 'click'));
    assert.doesNotThrow(() => playAgentSound('coin', 'hover'));
    const svg = renderAgentSvg(icon, { size: 96, flavor: 'dither', pixelGap: 0.1 });
    assert.ok(svg.startsWith('<svg'));
    assert.ok(svg.includes('width="96"'));
});
test('computeEyeOffset responds directionally around center', () => {
    const rect = { left: 100, top: 100, width: 100, height: 100 };
    assert.deepEqual(computeEyeOffset(150, 150, rect), { x: 0, y: 0 });
    assert.deepEqual(computeEyeOffset(300, 150, rect), { x: 1, y: 0 });
    assert.deepEqual(computeEyeOffset(0, 150, rect), { x: -1, y: 0 });
    assert.deepEqual(computeEyeOffset(150, 300, rect), { x: 0, y: 1 });
    assert.deepEqual(computeEyeOffset(150, 0, rect), { x: 0, y: -1 });
});
test('React adapter exports all 725 named components and renders SSR markup', () => {
    for (const icon of AGENT_ICONS) {
        const Comp = ReactAgents[icon.componentName];
        assert.equal(typeof Comp, 'function', `React export ${icon.componentName} missing`);
    }
    const sampleHtml = renderToStaticMarkup(React.createElement(ReactAgents.RocketX, { size: 48, state: 'happy', flavor: 'dither', sound: 'pop', animated: false }));
    assert.ok(sampleHtml.includes('data-agent="rocket-x"'));
    assert.ok(sampleHtml.includes('data-flavor="dither"'));
});
test('Vue 3 adapter exports PixelAgent and all 725 named components', () => {
    assert.ok(VueAgents.PixelAgent);
    for (const icon of AGENT_ICONS) {
        const Comp = VueAgents[icon.componentName];
        assert.ok(Comp, `Vue export ${icon.componentName} missing`);
        assert.equal(Comp.name, icon.componentName);
    }
});
test('Svelte base and sampled named wrappers compile cleanly with svelte/compiler', () => {
    const baseSource = readFileSync(resolve(pkgRoot, 'dist/svelte/PixelAgent.svelte'), 'utf8');
    const compiledBase = compileSvelte(baseSource, {
        filename: 'PixelAgent.svelte',
        generate: 'client'
    });
    assert.ok(compiledBase.js.code.length > 100);
    for (const icon of AGENT_ICONS.filter((_, i) => i % 20 === 0)) {
        const src = readFileSync(resolve(pkgRoot, `dist/svelte/${icon.componentName}.svelte`), 'utf8');
        const res = compileSvelte(src, {
            filename: `${icon.componentName}.svelte`,
            generate: 'client'
        });
        assert.ok(res.js.code.length > 50, `Svelte ${icon.componentName} failed to compile`);
    }
});
test('Elm generator reflects live flavor, new effects, and sound option', () => {
    const icon = getAgentIcon('kitsune-m');
    const withTwDither = generateElmModule(icon, {
        size: 80,
        state: 'thinking',
        colors: { primary: '#FAF8F2', accent: '#E54424' },
        flavor: 'dither',
        pixelRadius: 0,
        pixelGap: 0.1,
        eyeTrack: true,
        hoverEffect: 'wiggle',
        clickEffect: 'confetti',
        sound: 'chime',
        speed: 1,
        interactivePixels: true,
        tailwind: true
    });
    assert.ok(withTwDither.includes('module Kibit.KitsuneM exposing'));
    assert.ok(withTwDither.includes('flavor = Dither'));
    assert.ok(withTwDither.includes('hoverEffect = Wiggle'));
    assert.ok(withTwDither.includes('clickEffect = Confetti'));
    assert.ok(withTwDither.includes('sound = Chime'));
    assert.ok(withTwDither.includes('HtmlAttr.class "'));
});
