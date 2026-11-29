// @ts-check
// Story-cast portraits for ui/portraits.js: The Chorus, Line 07, Woken Pilot, Hatchlings and System console.
import { Theme } from '../core/theme.js';
import { S, put, rect, ball, poly, line, figure, wall, backdrop, ramp, mix, mul, dith, eye } from './portraits-kit.js';

/** The Chorus: grown banquet guests down the Long Table before mission 9; small hatchlings in oversized chairs after it.
 * @param {number} t @param {string} mood @param {boolean} known */
export function chorus(t, mood, known) {
  const war = Theme.idx, pink = war ? 0xff78dc : 0xd07cff;
  const cloth = ramp(war ? 0x3b223c : 0xfff8ee, war ? 0x120610 : 0x9a7898, 0xffffff);
  const runner = ramp(war ? 0x6e2458 : 0xb83b5e, 0x24081c, 0xffb8d8);
  const skin = ramp(war ? 0xf0bcd8 : 0xffdfc2, war ? 0x3a1030 : 0x8a4a68);
  const down = ramp(war ? 0xf0dc9e : 0xffeba2, war ? 0x3a1430 : 0xa86842, 0xffffff);
  const ink = war ? 0x22081c : 0x3a1e36, robe = ramp(war ? 0x6e3468 : 0xc89be8, war ? 0x120610 : 0x4e2c6e);
  /* Rich banquet hall wall so the warm tablecloth pops with high contrast in both layers */
  wall(war ? 0x180b17 : 0x4c2b42, war ? 0x090409 : 0x2b1726);
  /* Receding chandeliers / Choir Taps overhead with soft light halos */
  for (let i = 0; i < 5; i++) {
    const x = 32 + (i - 2) * 11, y = 3 + Math.abs(i - 2);
    if (war && i < 4) line(x, y + 1, x + 11, 3 + Math.abs(i - 1), 0x4a1e42);
    rect(x, 0, 1, y, war ? 0x6a2c5e : 0xc89a62);
    ball(x + 0.5, y + 2, 4.2, 3.6, war ? 0x381232 : 0x6e4254);
    ball(x + 0.5, y + 2, 2.3, 2.1, war ? pink : 0xffe898);
    put(x, y + 1, 0xffffff);
  }
  /* Long Table perspective with wood apron & velvet centre runner */
  const edge = (/** @type {number} */ y) => 6.5 + ((y - 25) / 39) * 22.5;
  for (let y = 25; y < S; y++) {
    const w = edge(y);
    for (let x = Math.round(32 - w); x < Math.round(32 + w); x++) {
      const u = (x - 32) / w, au = Math.abs(u);
      const c = au > 0.9 ? (war ? 0x241222 : 0x8c5838) : au < 0.2 ? runner[u < 0 ? 3 : 2] : cloth[au > 0.78 ? 1 : u < 0 ? 4 : 3];
      put(x, y, c);
    }
    for (const sg of [-1, 1]) put(32 + sg * 0.21 * w, y, war ? pink : 0xf2c868);
  }
  /* Covered silver cloches & plates down both sides */
  for (const [y, r] of [[56, 3.4], [46, 2.6], [38, 2.0], [32, 1.5]]) {
    for (const sg of [-1, 1]) {
      const px = 32 + sg * edge(y) * 0.56;
      ball(px, y, r * 1.55, r * 0.78, war ? 0x6a3a66 : 0xffffff);
      ball(px, y - r * 0.35, r * 1.05, r * 0.75, ramp(war ? 0x8a5284 : 0xdce4ec, 0x2a1830, 0xffffff), { clip: (x, py) => py <= y });
      put(px, y - r * 1.1, war ? pink : 0xf2c868);
    }
  }
  const seats = [[28, 2.5], [32.5, 3.3], [38, 4.3], [45, 5.5], [53.5, 7.1]];
  const at = (/** @type {number} */ i, /** @type {number} */ sg) => {
    const [ty, sz] = seats[i];
    return [Math.round(32 + sg * (edge(ty) + sz * (known ? 0.32 : 0.72))), ty + Math.round(sz * 0.4), sz];
  };
  const faceOn = (/** @type {number} */ x, /** @type {number} */ fy, /** @type {number} */ hr, /** @type {number} */ i, /** @type {number} */ sg, /** @type {boolean} */ near) => {
    const blink = Math.sin(t * 2.2 + i * 1.7 + sg) > 0.9, e = Math.max(1, Math.round(hr * (known ? 0.34 : 0.26))), gap = Math.max(1, Math.round(hr * 0.46));
    for (const s2 of [-1, 1]) {
      const ex = Math.round(x + s2 * gap - (s2 > 0 ? e - 1 : 0)), ey = Math.round(fy - e / 2);
      if (blink && mood !== 'shock') rect(ex, ey + (e >> 1), e, 1, ink);
      else {
        rect(ex, ey, e, e + (known && near ? 1 : 0), known ? ink : (war ? pink : 0x5c2468));
        if (e > 1) put(ex, ey, 0xffffff);
      }
      if (near && (mood === 'concerned' || mood === 'angry' || mood === 'resolved')) {
        line(ex + (s2 < 0 ? 0 : e - 1), ey - 2 + (mood === 'concerned' ? 1 : -1), ex + (s2 < 0 ? e - 1 : 0), ey - 2 + (mood === 'concerned' ? -1 : 1), ink);
      }
    }
    if (hr < 3) return;
    const my = Math.round(fy + hr * 0.48);
    if (known) {
      rect(x - 1, my, 2, 1, 0xf2903a);
      if (near) { put(x - 1, my + 1, 0xc86a1e); put(x, my + 1, mood === 'shock' ? ink : 0xc86a1e); }
    } else if (mood === 'shock') rect(x - 1, my, 2, 2, ink);
    else if (mood === 'bright' || mood === 'overconfident') {
      rect(x - 1, my + 1, near ? 3 : 2, 1, ink); put(x - 2, my, ink); put(x + (near ? 2 : 1), my, ink);
    } else rect(x - 1, my, near ? 3 : 2, 1, ink);
  };
  /* Far head of the table */
  for (let i = -2; i <= 2; i++) {
    const x = 32 + i * 3, y = 24 - (i === 0 ? 1 : 0);
    rect(x - 1, y - (known ? 1 : 3), 2, known ? 2 : 3, known ? down[2] : skin[2]);
    put(x - 1 + ((i + 2) % 2), y - (known ? 1 : 2), ink);
  }
  if (!known) {
    for (let i = 0; i < seats.length; i++) for (const sg of [-1, 1]) {
      const [x, ty, sz] = at(i, sg), hr = sz * 0.94, fy = ty - sz * 1.72;
      figure(() => {
        ball(x, ty + sz * 0.1, sz * 1.25, sz * 1.3, robe, { clip: (/** @type {number} */ px, /** @type {number} */ py) => py <= ty + 1 });
        rect(x - sz * 0.45, ty - sz * 0.85, Math.max(1, sz * 0.9), 2, war ? pink : 0xfff4ea);
        ball(x, fy, hr, hr * 1.05, skin);
      }, 0.34, war ? 0xb870a8 : 0);
      faceOn(x, fy, hr, i, sg, i === seats.length - 1);
    }
  } else {
    for (let i = 0; i < seats.length; i++) for (const sg of [-1, 1]) {
      const [x, ty, sz] = at(i, sg), cx = x + sg * sz * 0.68, h = sz * 2.9, w = Math.max(2, Math.round(sz * 1.8));
      figure(() => {
        rect(cx - w / 2, ty - h, w, h + 1, war ? 0x3a1a36 : 0x9c6cb8);
        rect(cx - w / 2, ty - h, w, 1, war ? 0x7a4274 : 0xe2c4f2);
      }, 0.45);
    }
    for (const sg of [-1, 1]) for (let i = 0; i < seats.length - 1; i++) {
      const a = at(i, sg), b = at(i + 1, sg), on = Math.sin(t * 3 - i * 0.9) > -0.3;
      line(a[0], a[1] - 1, b[0], b[1] - 1, on ? mix(pink, 0xffffff, 0.45) : pink);
    }
    rect(26, 26, 13, 1, pink);
    for (let i = 0; i < seats.length; i++) for (const sg of [-1, 1]) {
      const [x, ty, sz] = at(i, sg), hr = sz * 0.9, fy = ty - sz * 0.5;
      figure(() => {
        ball(x, fy, hr, hr * 0.95, down);
        if (sz > 3) { put(x - 1, fy - hr - 0.4, down[2]); put(x, fy - hr - 1.4, down[4]); put(x + 1, fy - hr - 0.4, down[2]); }
      }, 0.36);
      faceOn(x, fy + (hr > 4 ? 0 : 0.5), hr, i, sg, i === seats.length - 1);
    }
  }
  /* Foreground place setting kept for you */
  const pulse = 0.5 + 0.5 * Math.sin(t * 2);
  ball(32, 59.5, 7.5, 3.2, war ? 0x7a4074 : 0xffffff);
  ball(32, 59.5, 4.8, 2.0, mix(war ? 0x2e142a : 0xf6dce8, 0xffffff, pulse * 0.6));
  rect(21, 57, 1, 5, war ? pink : 0xe8c468);
  rect(43, 57, 1, 5, war ? pink : 0xe8c468);
  rect(42, 57, 1, 2, war ? pink : 0xe8c468);
}

/** Line 07, the Dutch-Oven Tortoise Warden who holds the larder doors.
 * @param {number} t @param {string} [text] */
export function line07(t, text) {
  const war = Theme.idx, soft = /not holding|standing here/i.test(text || '');
  const pot = ramp(war ? 0x4d5956 : 0x5c463e, 0x10141c, 0xdce8e4);
  const brass = ramp(0xd9a042, 0x4a2a12, 0xfff4b8);
  const turtle = ramp(war ? 0x7e8768 : 0x8ea362, 0x1c2024, 0xeeffbe);
  const amber = 0xf5b038;
  wall(war ? 0x131718 : 0x36261e, war ? 0x080a0b : 0x1c130f);
  /* Heavy doorway arch & warm sunbeams once opened */
  rect(10, 2, 44, 3, 0x6b5848); rect(10, 2, 3, 62, 0x564638); rect(51, 2, 3, 62, 0x46382c);
  for (let y = 5; y < S; y++) for (let x = 13; x < 51; x++) {
    put(x, y, soft ? (y / S + dith(x, y) * 0.4 > 0.55 ? 0xf5ca86 : 0xfff0c4) : (war ? 0x0b0e0f : 0x221712));
  }
  if (!soft && war) {
    for (let x = 13; x < 51; x++) put(x, 6, ((x >> 1) % 2) ? 0xc88a28 : 0x181c1a);
  }
  figure(() => {
    /* Broad armoured tortoise shoulders + brass collar rivets */
    ball(32, 71, 32, 20, pot);
    for (const sg of [-1, 1]) {
      ball(32 + sg * 24, 58, 11, 8, pot, { b: sg < 0 ? 0.16 : -0.05 });
      /* Cast-iron dutch-oven side loop handles! */
      rect(32 + sg * 24 - 3, 24, 6, 4, pot[sg < 0 ? 3 : 1]);
      rect(32 + sg * 24 - 1, 25, 2, 2, war ? 0x0b0e0f : 0x221712);
    }
    /* Tortoise face under the heavy dutch-oven lid */
    ball(32, 41, 15.5, 13, turtle);
    poly([[17, 44], [47, 44], [42, 56], [22, 56]], (x) => turtle[x < 26 ? 3 : x > 39 ? 0 : 2]);
    /* Enameled cast-iron Dutch Oven lid + rim highlight + gleaming brass knob */
    ball(32, 22, 23.5, 14.5, pot, { b: 0.1, clip: (/** @type {number} */ x, /** @type {number} */ y) => y <= 28 });
    line(14, 15, 25, 11, pot[4]);
    rect(7, 27, 50, 4, pot[2]); rect(7, 27, 50, 1, pot[4]); rect(7, 30, 50, 1, pot[0]);
    ball(32, 7.5, 5.5, 3.6, brass, { b: 0.15 });
    rect(30, 10, 4, 3, brass[1]);
    for (const x of [13, 23, 41, 51]) put(x, 29, brass[3]);
    /* Recessed visor hearth slit & amber eyes */
    rect(18, 35, 28, 7, 0x100e0d);
    rect(19, 36, 26, 5, 0x241a10);
    for (const sg of [-1, 1]) {
      const ex = 32 + sg * 7;
      if (soft) {
        for (let dx = -3; dx <= 3; dx++) {
          const y = 37 + Math.round((dx * dx) * 0.22);
          put(ex + dx, y, 0xffe29a); put(ex + dx, y + 1, amber);
        }
      } else if (Math.sin(t * 1.3) > 0.985) {
        rect(ex - 3, 38, 7, 1, amber);
      } else {
        rect(ex - 3, 37, 7, 3, amber);
        rect(ex - 3, 37, 7, 1, 0xffe6a0);
        rect(ex - 1, 38, 2, 2, 0x5a3208);
      }
    }
    rect(26, 47, 12, soft ? 1 : 2, 0x12100e);
    if (soft) { put(25, 46, 0x12100e); put(38, 46, 0x12100e); }
    for (const x of [21, 43]) ball(x, 51, 1.8, 1.8, brass);
    rect(27, 59, 10, 3, amber); rect(27, 59, 10, 1, 0xffe8a8);
  }, 0.32, war ? 0x9ab4b0 : 0);
}

/** Woken sheep pilot wrapped in a woven blanket, cradling a sleeping hatchling.
 * @param {number} t @param {string} mood */
export function pilot(t, mood) {
  const war = Theme.idx;
  const wool = ramp(war ? 0xdadce0 : 0xfffaf0, 0x525272, 0xffffff);
  const face = ramp(war ? 0x827068 : 0x9c7864, 0x241624, 0xffead4);
  const blanket = ramp(war ? 0x627368 : 0xe8a84c, war ? 0x16201e : 0x7a3622, 0xffe8a8);
  const check = war ? 0x46544c : 0xc97432;
  const ink = 0x261618;
  backdrop(war, war ? 0x2a3642 : 0xd4e6f6, t);
  const blink = Math.sin(t * 1.5) > 0.96;
  figure(() => {
    /* Woven plaid blanket over shoulders + soft rolled collar */
    ball(32, 62, 30, 20, blanket, { d: 0.35 });
    for (let y = 44; y < S; y++) for (let x = 4; x < 60; x++) {
      if (y > 46 && (((x >> 2) % 3 === 0) || ((y >> 2) % 3 === 0)) && (x + y) % 2 === 0) {
        const cur = (x - 32) ** 2 / 900 + (y - 62) ** 2 / 400;
        if (cur <= 0.95) put(x, y, check);
      }
    }
    poly([[12, 46], [33, 43], [36, 51], [10, 53]], blanket[4]);
    line(12, 53, 36, 51, blanket[0]);
    /* Fluffy sheep wool crown */
    for (const [x, y, r] of [[18, 16, 7.2], [26, 10, 7.8], [36, 9.5, 7.8], [45, 15, 7.2], [32, 13, 8.5], [14, 24, 5.2], [50, 24, 5.2]]) {
      ball(x, y, r, r, wool, { d: 0.4 });
    }
    /* Gentle horizontal sheep ears with warm pink insides */
    for (const sg of [-1, 1]) {
      poly([[32 + sg * 9, 27], [32 + sg * 24, 30], [32 + sg * 22, 35], [32 + sg * 10, 33]], face[sg < 0 ? 3 : 1]);
      poly([[32 + sg * 12, 29.5], [32 + sg * 21, 31.5], [32 + sg * 19, 33.5], [32 + sg * 12, 32]], 0xe89e98);
    }
    /* Warm sheep face & muzzle */
    ball(32, 30, 10, 11.2, face, { d: 0.4 });
    ball(32, 39.5, 7.8, 6.8, face, { b: 0.22, d: 0.35 });
    for (const [x, y, r] of [[25, 18.5, 4.6], [32, 16.8, 5.2], [39, 18.5, 4.6]]) ball(x, y, r, r, wool, { d: 0.35 });
    const eo = { ink, iris: 0xd89c2b, skin: face[1], white: 0xfffaf0, tired: 0.16, bag: face[0], irisK: 0.85, brow: face[0] };
    eye(25.5, 30, 7.5, 6.5, mood === 'glitch' ? 'concerned' : mood, -1, eo, blink);
    eye(38.5, 30, 7.5, 6.5, mood === 'glitch' ? 'concerned' : mood, 1, eo, blink);
    /* Cute sheep nose & gentle expression */
    poly([[29, 39], [35, 39], [32, 42]], 0x3a2024);
    line(32, 42, 32, 44, ink);
    for (const sg of [-1, 1]) { put(32 + sg, 45, ink); put(32 + sg * 2, 45, ink); put(32 + sg * 3, 44, ink); }
    /* Sleeping golden hatchling tucked safely in the blanket crook! */
    const chick = ramp(0xffe37e, 0x9a5832, 0xffffff);
    ball(46.5, 51.5, 7.2, 6.5, chick, { d: 0.35 });
    put(45, 44, chick[3]); put(46, 43, chick[4]); put(47, 44, chick[3]);
    line(43, 51, 45, 52, ink); line(48, 51, 50, 52, ink);
    put(42, 53, 0xff9a8a); put(51, 53, 0xff9a8a);
    poly([[45, 53], [48, 53], [46.5, 55.5]], 0xf58e2e);
    /* Blanket fold tucked gently over the hatchling */
    poly([[36, 56], [57, 54], [60, 64], [34, 64]], (x, y) => (y < 57 ? blanket[4] : blanket[2]));
  }, 0.32, war ? 0x9ab0c0 : 0);
}

/** Three small hatchlings awake in the dark ("SMALL VOICE").
 * @param {number} t */
export function hatchlings(t) {
  const war = Theme.idx, down = ramp(0xffe484, 0x7a4858, 0xffffff), ink = 0x26161a;
  wall(war ? 0x0f151d : 0x1e253b, war ? 0x06080c : 0x0f1322);
  /* Warm slanting light shaft from the open doorway */
  poly([[36, 0], [64, 0], [64, 44], [50, 64], [26, 64]], (x, y) => (dith(x, y) > 0.05 ? (war ? 0x2c3438 : 0x463d5c) : (war ? 0x1c2226 : 0x322d4a)));
  const k = [[13, 38, 9.2, 0], [33, 32.5, 11, 1], [52, 38.5, 8.8, 2]];
  for (const [x, y, r, i] of k) {
    const blink = Math.sin(t * 2.4 + i * 2.2) > 0.9, look = i === 1 ? 0 : i ? -1 : 1;
    figure(() => {
      ball(x, y + r * 1.45, r * 1.18, r * 1.25, down, { b: -0.1, d: 0.4 });
      ball(x, y, r, r * 0.96, down, { d: 0.4 });
      /* Fluffy head down tuft */
      put(x - 1, y - r - 1, down[3]); put(x, y - r - 2, down[4]); put(x + 1, y - r - 1, down[3]); put(x + 1, y - r, down[4]);
      /* Big sparkling eyes + rosy cheeks */
      for (const sg of [-1, 1]) {
        const ex = x + sg * r * 0.43 + look * 0.5, ey = y - r * 0.04;
        if (blink) rect(ex - 1, ey, 3, 1, ink);
        else {
          ball(ex + 0.5, ey + 0.5, r * 0.25, r * 0.32, ink);
          put(ex, ey - 1, 0xffffff);
          if (r > 9) { put(ex - 1, ey - 1, 0xffffff); put(ex + 1, ey + 1, 0xb8a8c8); }
        }
        put(x + sg * r * 0.65, y + r * 0.28, 0xff988a);
      }
      poly([[x - 2.2, y + r * 0.32], [x + 2.2, y + r * 0.32], [x, y + r * 0.32 + 3.4]], 0xf58e2e);
      line(x - 1, y + r * 0.32 + 1, x + 1, y + r * 0.32 + 1, 0xb86218);
    }, 0.36);
  }
  /* Little wings holding on to each other */
  ball(22.5, 44.5, 3, 2, down[2]); ball(43.5, 44.5, 3, 2, down[2]);
  const B = ramp(war ? 0x4c6073 : 0x8ab0dc, 0x101628, 0xe8f4ff);
  figure(() => {
    for (let x = 0; x < S; x++) {
      const y = 50 + Math.round(Math.sin(x * 0.35) * 1.5);
      rect(x, y, 1, S - y, B[x % 12 < 2 ? 1 : 2]);
      put(x, y, B[4]); put(x, y + 1, B[3]);
    }
  }, 0.5);
}

/** Framed CRT tactical monitor / telemetry readout for SYSTEM lines.
 * @param {number} t @param {string} [text] */
export function system(t, text) {
  /* Outer monitor bezel & recessed phosphor CRT glass */
  rect(0, 0, S, S, 0x1c2624);
  rect(2, 2, S - 4, S - 4, 0x2c3a37);
  rect(4, 4, S - 8, S - 8, 0x08110f);
  for (const [bx, by] of [[2, 2], [60, 2], [2, 60], [60, 60]]) put(bx, by, 0x627872);
  for (let y = 5; y < S - 5; y += 2) rect(5, y, S - 10, 1, 0x0b1714);
  /* Alert header bar */
  rect(6, 6, 52, 7, 0x8f1e16); rect(6, 6, 52, 1, 0xe84434);
  for (let i = 0; i < 6; i++) rect(9 + i * 5, 8, 3, 3, i < 2 ? 0xffe9a0 : 0x4a100c);
  /* Live waveform + scrolling signal lines */
  for (let x = 7; x < 57; x++) {
    const wy = 20 + Math.round(Math.sin(x * 0.35 + t * 5) * 2.4 + Math.cos(x * 0.8 - t * 3) * 1.1);
    put(x, wy, 0x3ddc84); put(x, wy + 1, 0x185c38);
  }
  const roll = Math.floor(t * 2.5);
  for (let i = 0; i < 4; i++) {
    const w = 12 + ((i + roll) * 37) % 30;
    rect(7, 28 + i * 4, w, 2, i === 3 ? 0xffe9a0 : (i + roll) % 3 === 0 ? 0x4ad8ff : 0x3ddc84);
  }
  if (Math.sin(t * 6) > 0) rect(9 + (12 + ((3 + roll) * 37) % 30), 40, 3, 2, 0xffe9a0);
  /* Crisp warning triangle badge */
  figure(() => {
    poly([[23, 44], [33, 58], [13, 58]], 0xffd24a);
    rect(22, 48, 2, 5, 0x1a1408);
    rect(22, 55, 2, 2, 0x1a1408);
  }, 0.25);
  /* Radar dish / telemetry arc */
  const larder = /LARDER NINE/.test(text || '');
  const rc = larder ? 0x4ad8ff : 0x3ddc84;
  for (const r of [4, 8, 12]) for (let a = -2.5; a < -0.6; a += 0.1) put(49 + Math.cos(a) * r, 56 + Math.sin(a) * r, rc);
  rect(48, 55, 3, 3, 0xd8fff0);
}
