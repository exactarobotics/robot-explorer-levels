import { cpSync, mkdirSync } from 'node:fs';
import { defineConfig } from 'vite';

// Python for the missions (Pyodide) is served from this site, not from a CDN,
// so it also works on school networks that block other hosts.
const files = ['pyodide.mjs', 'pyodide.asm.mjs', 'pyodide.asm.wasm', 'python_stdlib.zip', 'pyodide-lock.json'];
mkdirSync('public/pyodide', { recursive: true });
for (const f of files) cpSync(`node_modules/pyodide/${f}`, `public/pyodide/${f}`);

// After an update, a page the browser still remembers asks for files that are gone,
// and its buttons would do nothing. Load the page again then, but only once a minute.
const fresh = `addEventListener('error', (e) => {
  if (!e.target || !/^(SCRIPT|LINK)$/.test(e.target.tagName)) return;
  try { if (Date.now() - (Number(sessionStorage.getItem('reloaded')) || 0) < 60000) return; sessionStorage.setItem('reloaded', Date.now()); } catch { return; }
  location.reload();
}, true);`;

export default defineConfig({
  plugins: [{ name: 'fresh', transformIndexHtml: () => [{ tag: 'script', children: fresh, injectTo: 'head-prepend' }] }],
  base: process.env.BASE_PATH || './',
  build: { target: 'es2023', rolldownOptions: { input: ['index.html', 'intermediate.html', 'advanced.html', 'missions.html', 'calibrate.html', 'account.html', 'certificate.html', 'planar.html', 'planar-missions.html', 'planar-setup.html'] }, chunkSizeWarningLimit: 1500 },
  worker: { format: 'es' },
});
