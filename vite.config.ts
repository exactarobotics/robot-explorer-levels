import { cpSync, mkdirSync } from 'node:fs';
import { defineConfig } from 'vite';

// Python for the missions (Pyodide) is served from this site, not from a CDN,
// so it also works on school networks that block other hosts.
const files = ['pyodide.mjs', 'pyodide.asm.mjs', 'pyodide.asm.wasm', 'python_stdlib.zip', 'pyodide-lock.json'];
mkdirSync('public/pyodide', { recursive: true });
for (const f of files) cpSync(`node_modules/pyodide/${f}`, `public/pyodide/${f}`);

export default defineConfig({
  base: process.env.BASE_PATH || './',
  build: { target: 'es2023', rolldownOptions: { input: ['index.html', 'intermediate.html', 'advanced.html', 'missions.html', 'calibrate.html', 'account.html', 'certificate.html', 'planar.html', 'planar-missions.html', 'planar-setup.html'] }, chunkSizeWarningLimit: 1500 },
  worker: { format: 'es' },
});
