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

console.log(`Built kibit (${AGENT_ICONS.length} dudes across ${AGENT_CATEGORIES.length} worlds) -> ${distDir}`);
