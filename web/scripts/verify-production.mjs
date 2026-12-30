import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const base = process.env.BASE_URL ?? 'http://127.0.0.1:4175';
let child;
if (!process.env.NO_SERVER) {
  child = spawn(process.execPath, [resolve(root, 'node_modules/vite/bin/vite.js'), 'preview', '--host', '127.0.0.1', '--port', '4175', '--strictPort'], { cwd: resolve(root, 'web'), stdio: 'ignore' });
}
async function get(pathname) {
  let lastError;
  for (let attempt = 0; attempt < 40; attempt++) {
    try {
      const response = await fetch(base + pathname);
      assert.equal(response.status, 200);
      return response.text();
    } catch (error) {
      lastError = error;
      await new Promise((resolve) => setTimeout(resolve, 250));
    }
  }
  throw lastError;
}
try {
  const html = await get('/');
  assert.match(html, /id="root"/);
  assert.ok(html.includes('/assets/index-'));
  assert.match(await get('/?world=charm'), /id="root"/);
  assert.match(await get('/llms.txt'), /kibit/);
  const full = await get('/llms-full.txt');
  assert.match(full, /Motchi/);
  assert.match(full, /725/);
  console.log('production routes verified', base);
} finally {
  child?.kill();
}
