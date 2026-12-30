import { execFileSync } from 'node:child_process';
import { copyFileSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const pkgRoot = resolve(__dirname, '..');
const distDir = resolve(pkgRoot, 'dist');
const reactDist = resolve(distDir, 'react');
const vueDist = resolve(distDir, 'vue');
const svelteDist = resolve(distDir, 'svelte');

rmSync(distDir, { recursive: true, force: true });

const tscBin = resolve(pkgRoot, '../../node_modules/.bin/tsc');
execFileSync(tscBin, ['-p', resolve(pkgRoot, 'tsconfig.json')], {
  cwd: pkgRoot,
  stdio: 'inherit'
});

const { KIBIT_CSS } = await import(resolve(distDir, 'core/styles.js'));
const { AGENT_ICONS } = await import(resolve(distDir, 'core/icons.js'));
const { AGENT_CATEGORIES } = await import(resolve(distDir, 'core/types.js'));
writeFileSync(resolve(distDir, 'styles.css'), KIBIT_CSS, 'utf8');

const reactIndexJs =
  [
    `export * from './base.js';`,
    `import { createNamedAgent } from './base.js';`,
    ...AGENT_ICONS.map(
      (icon) =>
        `export const ${icon.componentName} = createNamedAgent('${icon.id}', '${icon.componentName}');`
    )
  ].join('\n') + '\n';

const reactIndexDts =
  [
    `import type React from 'react';`,
    `import type { NamedReactAgentProps } from './base.js';`,
    `export * from './base.js';`,
    ...AGENT_ICONS.map(
      (icon) => `export declare const ${icon.componentName}: React.FC<NamedReactAgentProps>;`
    )
  ].join('\n') + '\n';

writeFileSync(resolve(reactDist, 'index.js'), reactIndexJs, 'utf8');
writeFileSync(resolve(reactDist, 'index.d.ts'), reactIndexDts, 'utf8');

// 5. Generate Vue 3 index.js + index.d.ts exporting PixelAgent + all named components
const vueIndexJs =
  [
    `export * from './base.js';`,
    `import { createNamedVueAgent } from './base.js';`,
    ...AGENT_ICONS.map(
      (icon) =>
        `export const ${icon.componentName} = createNamedVueAgent('${icon.id}', '${icon.componentName}');`
    )
  ].join('\n') + '\n';

const vueIndexDts =
  [
    `import type { createNamedVueAgent } from './base.js';`,
    `export * from './base.js';`,
    `type NamedVueAgent = ReturnType<typeof createNamedVueAgent>;`,
    ...AGENT_ICONS.map((icon) => `export declare const ${icon.componentName}: NamedVueAgent;`)
  ].join('\n') + '\n';

writeFileSync(resolve(vueDist, 'index.js'), vueIndexJs, 'utf8');
writeFileSync(resolve(vueDist, 'index.d.ts'), vueIndexDts, 'utf8');

// 6. Emit Svelte components (base + all named wrappers + index.js + index.d.ts)
mkdirSync(svelteDist, { recursive: true });
copyFileSync(
  resolve(pkgRoot, 'src/svelte/PixelAgent.svelte'),
  resolve(svelteDist, 'PixelAgent.svelte')
);

for (const icon of AGENT_ICONS) {
  const wrapperSvelte = `<script>
  import PixelAgent from './PixelAgent.svelte';
</script>

<PixelAgent name="${icon.id}" {...$$props} on:pixelClick on:pixelEnter on:pixelLeave on:agentClick />
`;
  writeFileSync(resolve(svelteDist, `${icon.componentName}.svelte`), wrapperSvelte, 'utf8');
}

const svelteIndexJs =
  [
    `export { default as PixelAgent } from './PixelAgent.svelte';`,
    ...AGENT_ICONS.map(
      (icon) =>
        `export { default as ${icon.componentName} } from './${icon.componentName}.svelte';`
    )
  ].join('\n') + '\n';

const svelteIndexDts = `import type { Component } from 'svelte';
import type { AgentComponentProps, AgentId } from '../core/types.js';

export type SveltePixelAgentProps = AgentComponentProps & {
  name: AgentId;
  class?: string;
  animated?: boolean;
};

export type NamedSvelteAgentProps = Omit<SveltePixelAgentProps, 'name'>;

export declare const PixelAgent: Component<SveltePixelAgentProps>;
${AGENT_ICONS.map((icon) => `export declare const ${icon.componentName}: Component<NamedSvelteAgentProps>;`).join('\n')}
`;

writeFileSync(resolve(svelteDist, 'index.js'), svelteIndexJs, 'utf8');
writeFileSync(resolve(svelteDist, 'index.d.ts'), svelteIndexDts, 'utf8');

console.log(
  `Built kibit (${AGENT_ICONS.length} dudes across ${AGENT_CATEGORIES.length} worlds, React/Vue/Svelte/Elm/Core/CSS) -> ${distDir}`
);
