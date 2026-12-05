// @ts-check
// Headless browser for game checks: no window, its own process, no background throttling.
//
//   import { open, serve } from './lib/headless.mjs';
//   const site = await serve('dist');                       // static server for a built copy (or pass a URL to open())
//   const { page, errors, close } = await open(site.url);   // waits for window.__hp
//   ... page.evaluate / page.screenshot({ path }) ...
//   await close(); await site.close();
//
// The debug hooks (window.__hp) exist on localhost and with ?debug in the address; open() adds ?debug for you.
// GPU: on by default (ANGLE D3D11 on Windows). Set HP_SOFTWARE_GL=1 (CI does) to use the software renderer.
// Storage: every open() adds ?save=test-<n>, a throwaway save namespace, so a test can never touch a real save.
import { chromium } from 'playwright';
import http from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize, resolve } from 'node:path';

const SOFT = !!process.env.HP_SOFTWARE_GL;
const GPU_ARGS = SOFT
  ? ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist']
  : ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'];
export const ARGS = [...GPU_ARGS, '--disable-backgrounding-occluded-windows', '--disable-renderer-backgrounding', '--disable-background-timer-throttling'];

let nth = 0;
export function withFlags(url) {
  const u = new URL(url);
  if (!u.searchParams.has('debug')) u.searchParams.set('debug', '1');
  if (!u.searchParams.has('save')) u.searchParams.set('save', 'test-' + process.pid + '-' + (nth++));
  return u.toString();
}

/** @param {string} url @param {{ width?: number, height?: number, wait?: boolean, flags?: boolean, seed?: number | false | null }} [opts] */
export async function open(url, { width = 1280, height = 720, wait = true, flags = true, seed = BASE_SEED } = {}) {
  const browser = await chromium.launch({ headless: true, args: ARGS });
  const page = await browser.newPage({ viewport: { width, height } });
  if (typeof seed === 'number' && Number.isFinite(seed)) {
    await page.addInitScript((s) => {
      let a = s >>> 0;
      Math.random = () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
    }, seed >>> 0);
  }
  const errors = [];
  page.on('pageerror', (e) => errors.push('pageerror: ' + String(e.stack || e.message).slice(0, 600)));
  page.on('console', (m) => {
    if (m.type() !== 'error' && m.type() !== 'warning') return;
    const t = m.text().slice(0, 400);
    if (/KHR_parallel_shader_compile|GL Driver Message|GPU stall/i.test(t)) return; // software renderer WebGL chatter in CI
    errors.push(m.type() + ': ' + t);
  });
  await page.goto(flags ? withFlags(url) : url);
  if (wait) await page.waitForFunction(() => window.__hp, null, { timeout: 60000 });
  return { browser, page, errors, close: () => browser.close() };
}

// A tiny static file server for a built copy of the game (vite build output). Picks a free port.
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.png': 'image/png', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.woff': 'font/woff', '.map': 'application/json', '.ico': 'image/x-icon' };
// HP_DIST=<folder> serves that build wherever a test asks for the default ./dist (a build made outside the project).
export async function serve(dir = 'dist', port = 0) {
  if (dir === 'dist' && process.env.HP_DIST) dir = process.env.HP_DIST;
  const root = resolve(dir);
  const server = http.createServer(async (req, res) => {
    try {
      let p = decodeURIComponent(new URL(req.url || '/', 'http://x').pathname);
      if (p.endsWith('/')) p += 'index.html';
      const file = normalize(join(root, p));
      if (!file.startsWith(root)) { res.writeHead(403).end(); return; }
      const body = await readFile(file);
      res.writeHead(200, { 'content-type': TYPES[extname(file)] || 'application/octet-stream', 'cache-control': 'no-store' }).end(body);
    } catch { res.writeHead(404).end('not found'); }
  });
  await new Promise((r) => server.listen(port, '127.0.0.1', () => r(null)));
  const addr = server.address();
  const url = `http://127.0.0.1:${addr && typeof addr === 'object' ? addr.port : port}/`;
  return { url, close: () => new Promise((r) => server.close(() => r(null))) };
}

// Seeded random source for tests: mulberry32. seedOf() reads --seed=N or HP_SEED, else picks one and returns it so a
// failing test can print the seed that reproduces it. open() installs the same stream on the page's Math.random.
export function rng(seed) { let a = seed >>> 0; return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
export function seedOf(argv = process.argv) { const a = argv.find((x) => x.startsWith('--seed=')), raw = a ? a.slice(7) : process.env.HP_SEED; const s = raw === 'random' || raw === undefined || raw === '' ? (Date.now() % 2147483647) || 1 : +raw; return Number.isFinite(s) ? s : 1; }
const BASE_SEED = seedOf();
process.on('exit', (code) => { if (code && !process.env.__HP_SEEDED) console.error(`[seed] this run used HP_SEED=${BASE_SEED}; set it to reproduce`); });
