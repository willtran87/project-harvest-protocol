import { defineConfig } from 'vite';
import { execSync } from 'node:child_process';
import { readFileSync } from 'node:fs';

// A build id for the title and pause screens: version, short commit and date. "dev" when git is not available.
const pkg = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8'));
let commit = 'dev';
try { commit = execSync('git rev-parse --short HEAD', { stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim() || 'dev'; } catch { /* not a checkout */ }
let dirty = '';
try { dirty = execSync('git status --porcelain', { stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim() ? '+' : ''; } catch { /* ignore */ }
const BUILD = { version: pkg.version, commit: commit + dirty, date: new Date().toISOString().slice(0, 10) };

export default defineConfig({
  base: './',
  define: { __BUILD__: JSON.stringify(BUILD) },
  server: { port: 5173, strictPort: false, host: '::' },
  optimizeDeps: {
    include: ['three', 'three/addons/utils/BufferGeometryUtils.js'],
  },
  build: {
    target: 'es2022',
    chunkSizeWarningLimit: 1200,
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('node_modules/three')) return 'vendor-three';
        },
      },
    },
  },
});
