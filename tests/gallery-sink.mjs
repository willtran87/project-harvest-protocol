// @ts-check
// Regression picture set, step 1 of 2: run `node tests/gallery-sink.mjs`, then (with `npx vite` running) open
// http://127.0.0.1:5199/gallery.html?batch=1 in a browser tab and leave it in front. Every contact sheet (all parts,
// one frame per species, all hostiles, both layers) is rendered from the live builders and written to shots-models/.
// The page posts a PNG data URL per sheet: POST /save?name=x -> shots-models/x.png
import http from 'node:http'; import fs from 'node:fs';
fs.mkdirSync('shots-models', { recursive: true });
http.createServer((req, res) => {
  res.setHeader('Access-Control-Allow-Origin', '*'); res.setHeader('Access-Control-Allow-Headers', '*');
  if (req.method === 'OPTIONS') { res.end(); return; }
  const name = (new URL(req.url || '/', 'http://x').searchParams.get('name') || 'sheet').replace(/[^a-z0-9_-]/gi, '');
  const chunks = []; req.on('data', (c) => chunks.push(c)); req.on('end', () => { const s = Buffer.concat(chunks).toString(); fs.writeFileSync('shots-models/' + name + '.png', Buffer.from(s.split(',')[1] || '', 'base64')); res.end('ok'); });
}).listen(5198, '127.0.0.1');
