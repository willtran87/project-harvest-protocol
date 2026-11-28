// Dialogue portraits, drawn on a 64x64 pixel grid and scaled up by CSS (image-rendering: pixelated).
// Every speaker shares one face routine, so the six moods the script uses (bright, concerned, shock, skeptical, resolved,
// angry) plus overconfident and glitch change the eyes, brows and mouth on whoever is talking.
import './story.css';
import { Theme } from '../core/theme.js';

const S = 64;
const hex = (n) => (typeof n === 'number' ? '#' + n.toString(16).padStart(6, '0') : n || '#888888');
const shade = (c, k) => { const n = parseInt(hex(c).slice(1), 16), f = (v) => Math.max(0, Math.min(255, Math.round(v * k))); return '#' + ((f(n >> 16) << 16) | (f((n >> 8) & 255) << 8) | f(n & 255)).toString(16).padStart(6, '0'); };

// eyes, brows and mouth for a mood. ex = half the gap between the eyes, es = eye size.
function face(R, cx, cy, mood, t, o = {}) {
  const ex = o.ex || 9, es = o.es || 5, ink = o.ink || '#2a1d18', white = o.white || '#ffffff', iris = o.iris || ink, my = cy + (o.my || 11);
  const blink = Math.sin(t * 1.9 + (o.ph || 0)) > 0.985;
  for (const sg of [-1, 1]) {
    const x = cx + sg * ex - (es >> 1), y = cy - (es >> 1);
    if (blink && mood !== 'shock') { R(x, y + (es >> 1), es, 1, ink); continue; }
    if (mood === 'shock') { R(x - 1, y - 1, es + 2, es + 2, white); R(x + 1, y + 1, es - 2, es - 2, iris); R(x + 1, y + 1, 1, 1, white); }
    else if (mood === 'bright') { R(x, y, es, es, iris); R(x, y, 2, 2, white); R(x, y + es - 1, es, 1, shade(iris, 1.6)); }
    else if (mood === 'overconfident') { R(x, y + 2, es, 1, ink); R(x + 1, y + 1, es - 2, 1, ink); } // pleased, eyes shut in a curve
    else if (mood === 'skeptical') { R(x, y + (sg < 0 ? 0 : 2), es, es - (sg < 0 ? 0 : 2), iris); R(x, y + (sg < 0 ? 0 : 2), 1, 1, white); }
    else if (mood === 'angry') { R(x, y + 1, es, es - 1, iris); R(x + (sg < 0 ? es - 2 : 0), y + 1, 1, 1, white); }
    else { R(x, y, es, es, iris); R(x + (sg < 0 ? 0 : es - 2), y, 2, 2, white); }
    // brows
    const by = y - 4;
    // (y grows downwards: for the left eye the inner end is at i = es, for the right eye at i = 0)
    if (mood === 'concerned') { for (let i = 0; i < es + 1; i++) R(x + i - (sg < 0 ? 0 : 1), by + (sg < 0 ? Math.round((es - i) * 0.6) : Math.round(i * 0.6)) - 2, 1, 1, ink); } // inner ends up
    else if (mood === 'angry' || mood === 'resolved') { for (let i = 0; i < es + 1; i++) R(x + i - (sg < 0 ? 0 : 1), by + (sg < 0 ? Math.round(i * (mood === 'angry' ? 0.6 : 0.25)) : Math.round((es - i) * (mood === 'angry' ? 0.6 : 0.25))) + (mood === 'angry' ? 1 : 0), 1, mood === 'angry' ? 2 : 1, ink); } // inner ends down
    else if (mood === 'skeptical') R(x, by + (sg < 0 ? -2 : 1), es + 1, 1, ink);
    else if (mood === 'shock') R(x - 1, by - 3, es + 2, 1, ink);
    else if (mood === 'bright') R(x, by - 1, es + 1, 1, ink);
  }
  // mouth
  if (o.noMouth) return;
  if (mood === 'bright' || mood === 'overconfident') { R(cx - 5, my, 1, 1, ink); R(cx - 4, my + 1, 8, 1, ink); R(cx + 4, my, 1, 1, ink); if (mood === 'bright') R(cx - 3, my + 2, 6, 2, o.tongue || '#e0705a'); }
  else if (mood === 'shock') { R(cx - 2, my - 1, 4, 5, ink); R(cx - 1, my, 2, 3, o.tongue || '#7a2a22'); }
  else if (mood === 'angry') { R(cx - 5, my + 1, 10, 1, ink); R(cx - 5, my + 2, 1, 1, ink); R(cx + 4, my + 2, 1, 1, ink); R(cx - 3, my, 6, 1, white); }
  else if (mood === 'concerned') { R(cx - 4, my + 1, 1, 1, ink); R(cx - 3, my, 6, 1, ink); R(cx + 3, my + 1, 1, 1, ink); }
  else if (mood === 'skeptical') { R(cx - 4, my, 6, 1, ink); R(cx + 2, my - 1, 2, 1, ink); }
  else if (mood === 'resolved') R(cx - 4, my, 8, 2, ink);
  else R(cx - 3, my, 6, 1, ink);
}

function cat(R, t, mood, war) {
  // Tabs. Market: a ginger kitchen cat with a neckerchief. War (T.A.B.S.): the same cat seen plainly - grey fur, a worn
  // headset, one notched ear, steady amber eyes. Tired and on your side: no red eyes, no scanlines.
  const fur = war ? '#7d8a84' : '#f0a04a', furD = war ? '#56625c' : '#c8742a', furL = war ? '#a3b0a8' : '#fbc27a', muz = war ? '#c9d2cc' : '#fbe1b8';
  R(0, 0, S, S, war ? '#101a18' : '#fbe6b8');
  if (war) { for (let i = 0; i < 6; i++) R(4 + i * 10, 50 + ((i * 7) % 5), 6, 14, '#16231f'); } else { for (let i = 0; i < 8; i++) R(i * 8, 4 + ((i * 5) % 3), 6, 3, i % 2 ? '#f4cf8a' : '#e9b46a'); }
  for (let i = 0; i < 13; i++) { R(9 + (i >> 1), 6 + i, 4 + i, 1, fur); R(S - 13 - i - (i >> 1), 6 + i, 4 + i, 1, fur); } // ears
  for (let i = 0; i < 6; i++) { R(13 + (i >> 1), 12 + i, 1 + i, 1, war ? '#3a4440' : '#f7b4a0'); R(S - 14 - i - (i >> 1), 12 + i, 1 + i, 1, war ? '#3a4440' : '#f7b4a0'); }
  if (war) { R(S - 15, 6, 4, 4, '#101a18'); } // the notch
  R(8, 20, 48, 28, fur); R(10, 48, 44, 4, fur); R(14, 52, 36, 3, fur); R(8, 20, 48, 3, furL);
  R(27, 20, 2, 7, furD); R(31, 20, 2, 9, furD); R(35, 20, 2, 7, furD); R(8, 33, 5, 2, furD); R(51, 33, 5, 2, furD); R(8, 38, 4, 2, furD); R(52, 38, 4, 2, furD);
  R(20, 37, 24, 13, muz); R(30, 37, 4, 3, war ? '#3a4440' : '#e0705a');
  R(4, 40, 10, 1, furD); R(4, 44, 10, 1, furD); R(50, 40, 10, 1, furD); R(50, 44, 10, 1, furD);
  face(R, 32, 31, mood === 'glitch' ? 'concerned' : mood, t, { ex: 11, es: 6, ink: war ? '#0e1513' : '#3a2a22', iris: war ? '#e8a23a' : '#3a2a22', my: 13, tongue: '#e0705a' });
  if (war) { R(6, 22, 3, 22, '#2a3531'); R(4, 30, 6, 10, '#3a4844'); R(8, 44, 14, 2, '#2a3531'); R(20, 45, 4, 3, '#4ad8ff'); R(8, 16, 48, 2, '#2a3531'); } // headset and boom mic with a lit tip
  else { R(16, 54, 32, 6, '#d8553a'); R(28, 54, 8, 6, '#fbf1dc'); R(20, 56, 3, 2, '#fbf1dc'); R(42, 56, 3, 2, '#fbf1dc'); }
  if (war) { R(14, 56, 36, 8, '#2f3c37'); R(28, 57, 8, 3, '#e8a23a'); }
}

function you(R, t, mood, paint, head) {
  // the player: their own frame's paint, with ears read off the head they have fitted
  const A = hex(paint && paint.A), B = hex(paint && paint.B), G = hex(paint && paint.G), war = Theme.idx;
  const h = String(head || '');
  R(0, 0, S, S, war ? '#0d1614' : '#e6f0e2');
  for (let i = 0; i < 6; i++) R(i * 11, 54 + (i % 2) * 2, 9, 10, war ? '#14211e' : '#d4e4d0');
  const kind = /bat|fox|lynx|tiger|cheetah|hare|chameleon/.test(h) ? 'point' : /mammoth|walrus|boar|yeti|goat/.test(h) ? 'tusk' : /tortoise|armadillo|crab|lobster|oyster|golem/.test(h) ? 'shell' : /penguin|dodo|goose|owl/.test(h) ? 'beak' : 'round';
  if (kind === 'point') { for (let i = 0; i < 14; i++) { R(10 + (i >> 1), 4 + i, 3 + i, 1, A); R(S - 13 - i - (i >> 1), 4 + i, 3 + i, 1, A); } }
  else if (kind === 'round') { R(8, 10, 12, 12, A); R(44, 10, 12, 12, A); R(11, 13, 6, 6, shade(A, 0.7)); R(47, 13, 6, 6, shade(A, 0.7)); }
  else if (kind === 'shell') { R(12, 8, 40, 8, B); R(16, 5, 32, 4, B); R(22, 8, 4, 8, shade(B, 0.7)); R(38, 8, 4, 8, shade(B, 0.7)); }
  R(10, 16, 44, 32, A); R(12, 48, 40, 4, A); R(10, 16, 44, 3, shade(A, 1.25)); R(10, 44, 44, 4, shade(A, 0.75));
  R(14, 24, 36, 12, '#1c1e24'); R(15, 25, 34, 10, shade(G, 0.35)); // visor
  face(R, 32, 30, mood, t, { ex: 9, es: 5, ink: '#0c0d10', iris: G, white: '#ffffff', noMouth: true });
  R(15, 25, 34, 1, shade(G, 0.9));
  if (kind === 'beak') { R(27, 37, 10, 5, B); R(29, 42, 6, 2, shade(B, 0.7)); }
  if (kind === 'tusk') { R(16, 40, 4, 12, '#f4ecd8'); R(44, 40, 4, 12, '#f4ecd8'); }
  // mouth plate reads the mood too
  const my = 42; R(24, my - 2, 16, 7, shade(A, 0.6));
  if (mood === 'shock') R(29, my - 1, 6, 5, '#0c0d10'); else if (mood === 'angry') { R(26, my, 12, 2, '#0c0d10'); R(27, my, 2, 1, '#fff'); R(35, my, 2, 1, '#fff'); } else if (mood === 'resolved') R(26, my, 12, 2, '#0c0d10'); else if (mood === 'bright') { R(26, my, 12, 1, '#0c0d10'); R(27, my + 1, 10, 1, '#0c0d10'); } else if (mood === 'skeptical') { R(26, my + 1, 8, 1, '#0c0d10'); R(34, my, 4, 1, '#0c0d10'); } else R(27, my, 10, 1, '#0c0d10');
  R(6, 52, 52, 12, '#3a3f4a'); R(22, 52, 20, 5, '#23252d'); R(4, 56, 12, 8, A); R(48, 56, 12, 8, A); R(28, 58, 8, 3, B);
}

function chorus(R, t, mood, known) {
  // Before mission 9: grown faces down both sides of a long table, all turned to you, blinking out of step.
  // After it: the same table, and the faces are small. Forty-one hatchlings holding on to each other.
  const war = Theme.idx, pink = war ? '#ff78dc' : '#c48aff', skin = war ? '#ffd0e8' : '#fff4d8', ink = war ? '#3a1030' : '#5a3a52';
  R(0, 0, S, S, war ? '#1a0d18' : '#fbe6ee');
  for (let i = 0; i < 5; i++) R(6 + i * 12, 2, 4, 6, war ? '#2a1426' : '#f4d4e4'); // bunting / cable drops
  // the table, in perspective
  for (let y = 0; y < 20; y++) { const w2 = 8 + y; R(32 - w2, 40 + y, w2 * 2, 1, war ? '#2a1426' : '#f4d4e4'); }
  for (let y = 0; y < 20; y += 5) R(32 - 8 - y, 40 + y, (8 + y) * 2, 1, pink);
  const rows = known ? [[14, 4, 12], [22, 5, 10], [31, 6, 8]] : [[14, 5, 6], [26, 7, 4]];
  rows.forEach(([y0, sz, n], r) => {
    for (let i = 0; i < n; i++) {
      const sp = (S - 8) / n, x = Math.round(4 + sp * i + (sp - sz) / 2 + (r % 2 ? 1 : 0)), y = y0 + ((i * 3 + r) % 3), ph = i * 1.7 + r * 2.3;
      R(x, y, sz, sz, skin); if (known) { R(x, y - 1, sz, 1, shade(skin, 0.85)); } else { R(x - 1, y + sz, sz + 2, 3, pink); }
      const blink = Math.sin(t * 2.2 + ph) > 0.93, e = Math.max(1, sz >> 2);
      if (!blink) { R(x + 1, y + (sz >> 1) - 1, e, known ? e + 1 : e, ink); R(x + sz - 1 - e, y + (sz >> 1) - 1, e, known ? e + 1 : e, ink); }
      if (known && i < n - 1) R(x + sz, y + sz - 1, Math.round(sp - sz), 1, pink); // holding on to each other
      if (!known || sz > 4) R(x + (sz >> 1) - 1, y + sz - 2, 2, 1, mood === 'bright' ? ink : pink);
    }
  });
  const pulse = 0.5 + 0.5 * Math.sin(t * 2); R(28, 44, 8, 3, pulse > 0.5 ? '#ffffff' : pink); // the place kept for you
  R(30, 48, 4, 8, war ? '#3a1030' : '#e8c4d8');
}

function line22(R, t, mood) { // the wingmate: a sous chef, awake, same herd as you
  const war = Theme.idx, A = '#7fae5a', D = '#557a3c';
  R(0, 0, S, S, war ? '#101a18' : '#eef4dc');
  R(18, 2, 28, 14, '#f4f0e6'); R(14, 6, 36, 8, '#f4f0e6'); R(18, 14, 28, 4, '#d8d2c2'); R(22, 4, 2, 10, '#d8d2c2'); R(31, 3, 2, 11, '#d8d2c2'); R(40, 4, 2, 10, '#d8d2c2'); // the toque it kept
  R(12, 18, 40, 30, A); R(14, 48, 36, 4, A); R(12, 18, 40, 3, shade(A, 1.2)); R(12, 30, 4, 3, D); R(48, 30, 4, 3, D); R(24, 40, 16, 10, shade(A, 1.25));
  face(R, 32, 30, mood, t, { ex: 10, es: 5, ink: '#1d2a16', my: 13 });
  R(8, 52, 48, 12, war ? '#3a4844' : '#f4f0e6'); R(28, 52, 8, 12, war ? '#2a3531' : '#d8d2c2'); R(20, 56, 3, 3, '#d8553a'); R(41, 56, 3, 3, '#d8553a');
  if (war) { R(8, 26, 3, 16, '#2a3531'); R(8, 42, 12, 2, '#2a3531'); R(18, 43, 4, 3, '#4ad8ff'); }
}

function line07(R, t) { // the warden: a dutch-oven tortoise who holds doors
  R(0, 0, S, S, '#15110e');
  R(8, 10, 48, 14, '#3a332c'); R(12, 6, 40, 6, '#4a4138'); R(28, 2, 8, 5, '#6a5c4e'); R(8, 22, 48, 2, '#231e19');
  R(16, 24, 32, 26, '#8a7a56'); R(18, 50, 28, 4, '#8a7a56'); R(16, 24, 32, 3, '#a39268');
  face(R, 32, 34, 'resolved', t, { ex: 9, es: 5, ink: '#1d1812', my: 11 });
  R(6, 54, 52, 10, '#3a332c'); R(28, 56, 8, 3, '#e8a23a');
}

function pilot(R, t, small) { // a woken pilot under a blanket, or a hatchling
  const war = Theme.idx;
  R(0, 0, S, S, war ? '#12181c' : '#eef0f6');
  if (small) {
    for (let i = 0; i < 3; i++) { const x = 6 + i * 19, y = 22 + (i % 2) * 4; R(x, y, 16, 16, '#ffe9b0'); R(x + 2, y - 3, 12, 4, '#ffe9b0'); const b = Math.sin(t * 2.4 + i * 2) > 0.9; if (!b) { R(x + 3, y + 5, 3, 4, '#2a1d18'); R(x + 10, y + 5, 3, 4, '#2a1d18'); R(x + 3, y + 5, 1, 1, '#fff'); R(x + 10, y + 5, 1, 1, '#fff'); } R(x + 6, y + 11, 4, 2, '#e0705a'); if (i < 2) R(x + 16, y + 12, 3, 2, '#ffe9b0'); }
    R(0, 42, S, 22, war ? '#3a4a5a' : '#bcd0e8'); R(0, 42, S, 2, war ? '#52687c' : '#d8e6f6');
  } else {
    R(18, 12, 28, 26, '#c9b48a'); R(18, 12, 28, 3, '#dccaa2'); face(R, 32, 24, 'concerned', t, { ex: 8, es: 5, my: 10 });
    R(6, 38, 52, 26, war ? '#5a4a3a' : '#e8c890'); R(6, 38, 52, 3, war ? '#74604c' : '#f4dcae'); for (let i = 0; i < 6; i++) R(8 + i * 9, 44 + (i % 2) * 6, 5, 2, war ? '#4a3c2e' : '#d8b478');
  }
}

function system(R, text) {
  for (let y = 0; y < S; y += 4) for (let x = 0; x < S; x += 4) { const n = Math.random(); R(x, y, 4, 4, n > 0.8 ? '#ff3b2a' : n > 0.45 ? '#16201c' : '#0b1210'); }
  R(28, 14, 8, 24, '#ffe9a0'); R(28, 42, 8, 8, '#ffe9a0');
  if (/LARDER NINE/.test(text || '')) { R(6, 54, 52, 4, '#ffe9a0'); }
}

// speaker, mood, time, and what the portrait needs to know: paint, fitted head, whether mission 9 has been heard, the line itself
export function drawPortrait(cv, speaker, mood, t, ctx = {}) {
  if (cv.width !== S) { cv.width = S; cv.height = S; }
  const g = cv.getContext('2d');
  const R = (x, y, w, h, c) => { g.fillStyle = c; g.fillRect(x | 0, y | 0, Math.max(1, w | 0), Math.max(1, h | 0)); };
  const text = ctx.text || '';
  if (speaker === 'You') you(R, t, mood, ctx.paint, ctx.head);
  else if (speaker === 'The Chorus') chorus(R, t, mood, !!ctx.knowsChorus);
  else if (speaker === 'Line 22') line22(R, t, mood);
  else if (speaker === 'SYSTEM') { if (/SMALL VOICE/.test(text)) pilot(R, t, true); else if (/LINE 07/.test(text)) line07(R, t); else if (/WOKEN PILOTS/.test(text)) pilot(R, t, false); else system(R, text); }
  else cat(R, t, mood, speaker === 'T.A.B.S.');
  if (mood === 'glitch' && speaker !== 'SYSTEM') { // a signal hiccup, not a villain: two thin tears and a one-pixel shift
    for (let i = 0; i < 2; i++) { const y = (Math.random() * S) | 0; R((Math.random() * 20) | 0, y, 16 + Math.random() * 28, 1 + ((Math.random() * 2) | 0), i ? '#2ee6ff' : '#ffe9a0'); }
  }
}
