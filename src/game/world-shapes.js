// @ts-check
// Arena footprints and district names: pure maths and labels shared with the mission list's level preview (no 3D scene imports).

export const SHAPE_OF = { cross: 'trail', piers: 'islands', ring: 'lake', line: 'ell', open: 'arena', maze: 'ringroad', parade: 'pier', halls: 'cross', gauntlet: 'crescent' };
const CHOKE = 4.9, STREET = 6.6; // half-widths: the narrowest lane still leaves a route its 6 clear after the edge wobble

export function makeShape(kind, h, seed, opts) {
  const P = /** @type {any[]} */ ([]), D = /** @type {any[]} */ ([]), ST = /** @type {any[]} */ ([]), GT = /** @type {any[]} */ ([]), HT = /** @type {[string, number, number, number, number][]} */ ([]);
  const disc = (u, v, r) => P.push([0, u * h, v * h, r * h]);
  const lane = (u0, v0, u1, v1, w) => P.push([1, u0 * h, v0 * h, u1 * h, v1 * h, w]);
  const room = (u, v, hu, hv) => P.push([4, u * h, v * h, hu * h, hv * h]);
  const dist = (u, v, r) => D.push({ x: u * h, z: v * h, r: r * h });
  const stage = (u, v, r) => ST.push({ x: u * h, z: v * h, r: r * h });
  const gate = (u0, v0, r0, u1, v1, r1, w) => { const d = Math.hypot(u1 - u0, v1 - v0), t = (r0 + (d - r0 - r1) / 2) / d; GT.push({ x: (u0 + (u1 - u0) * t) * h, z: (v0 + (v1 - v0) * t) * h, w, yaw: Math.atan2(u1 - u0, v1 - v0) }); };
  let edge = 'town';
  switch (kind) {
    case 'islands': edge = 'water';
      disc(0, 0, 0.3); dist(0, 0, 0.3);
      for (const [su, sv, r] of [[1, 1, 0.345], [-1, 1, 0.28], [1, -1, 0.31], [-1, -1, 0.33]]) { disc(su * 0.63, sv * 0.63, r); lane(0, 0, su * 0.63, sv * 0.63, CHOKE); if (su > 0 || sv > 0) dist(su * 0.63, sv * 0.63, r); }
      disc(-0.8, -0.36, 0.16); disc(-0.36, -0.82, 0.15); dist(-0.66, -0.64, 0.42);
      lane(0.63, 0.63, -0.63, 0.63, CHOKE); lane(0.63, -0.63, -0.63, -0.63, CHOKE);
      disc(0, 0.63, 0.17); dist(0, 0.63, 0.17);
      HT.push(['tiers', 4, 8, 6, 3], ['court', 1, 8, 6, 2]);
      break;
    case 'lake': edge = 'water';
      P.push([2, 0, 0, 0.56 * h, 0.93 * h]); disc(0, 0, 0.24); dist(0, 0, 0.3);
      disc(-0.47, -0.47, 0.24); dist(-0.5, -0.5, 0.44);
      for (const [u, v] of [[0, -1], [1, 0], [0, 1], [-1, 0]]) lane(0, 0, u * 0.62, v * 0.62, CHOKE);
      dist(0, -0.75, 0.3); dist(0.75, 0, 0.36); dist(0, 0.75, 0.3); dist(-0.75, 0, 0.26); dist(0.53, 0.53, 0.3);
      HT.push(['tiers', 1, 9, 7, 4], ['court', 3, 8, 6, 2]);
      break;
    case 'ringroad': edge = 'water';
      P.push([3, 0.5 * h, 0.9 * h]); disc(0, 0, 0.27); dist(0, 0, 0.3);
      disc(-0.52, -0.52, 0.26); dist(-0.64, -0.64, 0.46);
      for (const [u, v] of [[0, -1], [1, 0], [0, 1], [-1, 0]]) lane(0, 0, u * 0.56, v * 0.56, 5);
      dist(0.66, -0.5, 0.36); dist(0.5, 0.68, 0.4); dist(-0.7, 0.3, 0.3);
      HT.push(['tiers', 1, 9, 7, 3], ['court', 3, 8, 6, 2]);
      break;
    case 'ell':
      disc(0, 0, 0.3); room(0, 0.67, 0.37, 0.28); room(0.67, 0, 0.28, 0.37); lane(0, 0, 0, 0.6, CHOKE); lane(0, 0, 0.6, 0, CHOKE);
      disc(-0.56, -0.56, 0.39); room(-0.66, -0.52, 0.3, 0.24); disc(-0.3, -0.82, 0.15); lane(0, 0, -0.56, -0.56, STREET); disc(-0.7, 0.2, 0.22); lane(-0.56, -0.56, -0.7, 0.2, CHOKE); disc(0.2, -0.7, 0.27); lane(-0.56, -0.56, 0.2, -0.7, CHOKE);
      dist(0, 0, 0.3); dist(0, 0.67, 0.36); dist(0.67, 0, 0.36); dist(-0.6, -0.56, 0.46); dist(-0.7, 0.2, 0.24); dist(0.2, -0.7, 0.27);
      stage(0, 0, 0.3); stage(0, 0.67, 0.27); stage(0.67, 0, 0.27);
      gate(0, 0, 0.3, 0, 0.67, 0.27, CHOKE); gate(0, 0, 0.3, 0.67, 0, 0.27, CHOKE);
      HT.push(['tiers', 3, 10, 7, 3], ['court', 1, 9, 6, 2]);
      break;
    case 'cross':
      disc(0, 0, 0.3); dist(0, 0, 0.26);
      for (const [u, v, r] of [[0, -1, 0.3], [1, 0, 0.3], [0, 1, 0.26], [-1, 0, 0.26]]) { disc(u * 0.68, v * 0.68, 0.3); lane(0, 0, u * 0.68, v * 0.68, CHOKE); dist(u * 0.68, v * 0.68, r); }
      disc(-0.5, 0.5, 0.34); room(-0.58, 0.58, 0.26, 0.2); lane(-0.68, 0, -0.5, 0.5, CHOKE); lane(0, 0.68, -0.5, 0.5, CHOKE); dist(-0.52, 0.52, 0.42);
      disc(0.45, 0.63, 0.22); lane(0, 0.68, 0.45, 0.63, CHOKE); disc(-0.63, -0.45, 0.22); lane(-0.68, 0, -0.63, -0.45, CHOKE);
      stage(0, 0, 0.3); stage(0.68, 0, 0.3); stage(0, -0.68, 0.3);
      gate(0, 0, 0.3, 0.68, 0, 0.3, CHOKE); gate(0, 0, 0.3, 0, -0.68, 0.3, CHOKE);
      HT.push(['tiers', 5, 9, 7, 3], ['court', 1, 8, 6, 2]);
      break;
    case 'pier': edge = 'water';
      lane(0, -0.95, 0, 0.95, 9); disc(0, 0, 0.32); disc(0, 0.71, 0.27); disc(0, -0.71, 0.27);
      for (const [su, sv, r, r2] of [[1, 1, 0.24, 0.2], [-1, 1, 0.25, 0.22], [1, -1, 0.27, 0.18], [-1, -1, 0.3, 0.24]]) { lane(0, sv * 0.36, su * 0.65, sv * 0.36, CHOKE); disc(su * 0.65, sv * 0.36, r); lane(su * 0.65, sv * 0.36, su * 0.65, sv * 0.76, CHOKE); disc(su * 0.65, sv * 0.76, r2); }
      disc(-0.8, -0.56, 0.15);
      dist(0, 0, 0.26); dist(0, 0.72, 0.26); dist(0, -0.72, 0.26); dist(0.65, 0.36, 0.24); dist(0.65, -0.36, 0.27); dist(-0.65, 0.36, 0.25); dist(-0.66, -0.54, 0.42);
      HT.push(['tiers', 6, 8, 6, 3], ['tiers', 4, 5, 4, 2]);
      break;
    case 'crescent': edge = 'water';
      P.push([5, 0.94 * h, 0.7 * h, 0.52 * h]); disc(0.74, 0, 0.14); lane(0.1, 0, 0.74, 0, CHOKE);
      dist(0, 0, 0.22); dist(-0.58, 0, 0.46); dist(0.38, -0.74, 0.26); dist(0.38, 0.74, 0.3); dist(0.74, 0, 0.16);
      HT.push(['tiers', 1, 10, 8, 4], ['court', 1, 9, 7, 2]);
      break;
    case 'arena': { edge = 'cliff';
      disc(0, 0, 0.7); dist(0, 0, 0.4);
      const a0 = (seed % 7) * 0.9;
      for (const [da, q, r] of [[0.4, 0.62, 0.32], [2.6, 0.66, 0.27], [4.4, 0.7, 0.22]]) { const u = Math.cos(a0 + da) * q, v = Math.sin(a0 + da) * q; disc(u, v, r); dist(u, v, r - 0.02); }
      HT.push(['tiers', 1, 9, 7, 4], ['court', 2, 8, 6, 2]);
      break; }
    case 'bowl': { edge = 'cliff';
      disc(0, 0, 0.66); dist(0, 0, 0.36);
      const a0 = (seed % 7) * 0.9;
      for (const [da, q, r] of [[0.3, 0.64, 0.3], [1.7, 0.7, 0.22], [3.3, 0.66, 0.28], [4.9, 0.72, 0.2]]) { const u = Math.cos(a0 + da) * q, v = Math.sin(a0 + da) * q; disc(u, v, r); dist(u, v, r); }
      dist(Math.cos(a0 + 2.5) * 0.42, Math.sin(a0 + 2.5) * 0.42, 0.2);
      HT.push(['tiers', 1, 8, 6, 3], ['tiers', 3, 6, 5, 2], ['court', 5, 7, 6, 2]);
      break; }
    default:
      disc(0, 0, 0.32); disc(0.63, -0.36, 0.31); disc(0.04, -0.76, 0.23); disc(-0.62, 0.46, 0.35); disc(0.02, 0.71, 0.25);
      lane(0, 0, 0.63, -0.36, CHOKE); lane(0.63, -0.36, 0.04, -0.76, CHOKE); lane(0, 0, -0.62, 0.46, STREET); lane(0, 0, 0.02, 0.71, STREET);
      disc(-0.65, -0.33, 0.3); disc(-0.72, 0.07, 0.24); lane(0, 0, -0.65, -0.33, CHOKE); lane(-0.62, 0.46, -0.65, -0.33, CHOKE); disc(0.64, 0.54, 0.31); lane(0.02, 0.71, 0.64, 0.54, CHOKE);
      disc(-0.22, -0.74, 0.2);
      dist(0, 0, 0.3); dist(0.63, -0.36, 0.31); dist(0.04, -0.76, 0.24); dist(-0.67, 0.08, 0.5); dist(0.02, 0.71, 0.25); dist(0.64, 0.54, 0.3);
      stage(0, 0, 0.32); stage(0.63, -0.36, 0.31); stage(0.04, -0.76, 0.23);
      gate(0, 0, 0.32, 0.63, -0.36, 0.31, CHOKE); gate(0.63, -0.36, 0.31, 0.04, -0.76, 0.23, CHOKE);
      HT.push(['tiers', 3, 10, 7, 3], ['court', 5, 9, 7, 2]);
  }
  const need = (x, z, r) => { P.push([0, x, z, r]); if (Math.hypot(x, z) > 8) P.push([1, 0, 0, x, z, 5]); };
  if (opts.center) need(opts.center[0], opts.center[1], 15);
  if (opts.spawn) need(opts.spawn[0], opts.spawn[1], 9);
  for (const k of opts.keep || []) need(k.x, k.z, (k.r || 4) + 4);
  const s1 = seed * 0.37, s2 = seed * 0.71;
  const pn = P.length;
  const pType = new Uint8Array(pn), pA = new Float64Array(pn), pB = new Float64Array(pn), pC = new Float64Array(pn), pD = new Float64Array(pn), pE = new Float64Array(pn), pF = new Float64Array(pn);
  for (let i = 0; i < pn; i++) {
    const p = P[i], ty = p[0];
    pType[i] = ty;
    if (ty === 0) { pA[i] = p[1]; pB[i] = p[2]; pC[i] = p[3]; }
    else if (ty === 1) {
      const bx = p[3] - p[1], bz = p[4] - p[2], lenSq = bx * bx + bz * bz || 1;
      pA[i] = p[1]; pB[i] = p[2]; pC[i] = bx; pD[i] = bz; pE[i] = 1 / lenSq; pF[i] = p[5];
      p._invL = 1 / (Math.sqrt(bx * bx + bz * bz) || 1);
    } else if (ty === 2) { pA[i] = p[1]; pB[i] = p[2]; pC[i] = p[3]; pD[i] = p[4]; }
    else if (ty === 3) { pA[i] = p[1]; pB[i] = p[2]; }
    else if (ty === 4) { pA[i] = p[1]; pB[i] = p[2]; pC[i] = p[3]; pD[i] = p[4]; }
    else { pA[i] = p[1]; pB[i] = p[2]; pC[i] = p[3]; }
  }
  const onSpan = (i, x, z) => { const sp = P[i].spans, t = ((x - pA[i]) * pC[i] + (z - pB[i]) * pD[i]) * P[i]._invL; for (let k = 0; k < sp.length; k++) if (t > sp[k][0] && t < sp[k][1]) return true; return false; };
  const sdx = (x, z, skip) => {
    let m = -1e9;
    for (let i = 0; i < pn; i++) {
      const ty = pType[i]; let v;
      if (skip && ty === 1 && (skip === 1 || (skip === 2 ? P[i].spans && onSpan(i, x, z) : P[i] === skip))) continue;
      if (ty === 0) { const dx = x - pA[i], dz = z - pB[i]; v = pC[i] - Math.sqrt(dx * dx + dz * dz); }
      else if (ty === 1) { const ax = pA[i], az = pB[i], bx = pC[i], bz = pD[i]; let t = ((x - ax) * bx + (z - az) * bz) * pE[i]; t = t < 0 ? 0 : t > 1 ? 1 : t; const dx = x - ax - bx * t, dz = z - az - bz * t; v = pF[i] - Math.sqrt(dx * dx + dz * dz); }
      else if (ty === 2) { const dx = x - pA[i], dz = z - pB[i], d = Math.sqrt(dx * dx + dz * dz); v = Math.min(d - pC[i], pD[i] - d); }
      else if (ty === 3) { const d = Math.max(Math.abs(x), Math.abs(z)); v = Math.min(d - pA[i], pB[i] - d); }
      else if (ty === 4) { v = Math.min(pC[i] - Math.abs(x - pA[i]), pD[i] - Math.abs(z - pB[i])); }
      else { const d0 = Math.sqrt(x * x + z * z), dx1 = x - pB[i], d1 = Math.sqrt(dx1 * dx1 + z * z); v = Math.min(pA[i] - d0, d1 - pC[i]); }
      if (v > m) m = v;
    }
    m += Math.sin(x * 0.23 + s1) * 0.3 + Math.sin(z * 0.19 + s2) * 0.3 + Math.sin((x + z) * 0.11 + s1) * 0.25 - 0.3;
    return Math.min(m, h - 1.2 - Math.max(Math.abs(x), Math.abs(z)));
  };
  const sd = (x, z) => sdx(x, z, 0);
  const spans = [];
  if (edge === 'water') for (const p of P.filter((q) => q[0] === 1).sort((a, b) => b[5] - a[5])) {
    const bx = p[3] - p[1], bz = p[4] - p[2], L = Math.sqrt(bx * bx + bz * bz); if (L < 12) continue; const ux = bx / L, uz = bz / L, S = []; let run = -1;
    for (let t = 0; t <= L + 1; t += 1) { const wet = t <= L && sdx(p[1] + ux * t, p[2] + uz * t, p) < -1.2; if (wet && run < 0) run = t; else if (!wet && run >= 0) { if (run > 0.5 && t <= L && t - run >= 9) S.push([run - 0.5, t - 0.5]); run = -1; } }
    if (!S.length) continue; p.spans = S;
    for (const s of S) { const mx = p[1] + ux * (s[0] + s[1]) / 2, mz = p[2] + uz * (s[0] + s[1]) / 2; if (spans.some((q) => { const dx = mx - q.ax, dz = mz - q.az, t = dx * q.ux + dz * q.uz; return t > 0 && t < q.L && Math.abs(dx * q.uz - dz * q.ux) < q.w; })) continue; spans.push({ ax: p[1] + ux * s[0], az: p[2] + uz * s[0], bx: p[1] + ux * s[1], bz: p[2] + uz * s[1], ux, uz, L: s[1] - s[0], w: p[5] }); }
  }
  const corridor = (x, z, pad = 0) => {
    let inLane = false;
    for (let i = 0; i < pn; i++) { if (pType[i] !== 1 || pF[i] > 5.2) continue; const ax = pA[i], az = pB[i], bx = pC[i], bz = pD[i]; let t = ((x - ax) * bx + (z - az) * bz) * pE[i]; t = t < 0 ? 0 : t > 1 ? 1 : t; const dx = x - ax - bx * t, dz = z - az - bz * t; if (Math.sqrt(dx * dx + dz * dz) < pF[i] + pad + 1) { inLane = true; break; } }
    if (!inLane) return false;
    for (let i = 0; i < pn; i++) {
      const ty = pType[i];
      if (ty === 0) { const dx = x - pA[i], dz = z - pB[i]; if (pC[i] - Math.sqrt(dx * dx + dz * dz) > pad + 3) return false; }
      else if (ty === 4) { if (Math.min(pC[i] - Math.abs(x - pA[i]), pD[i] - Math.abs(z - pB[i])) > pad + 3) return false; }
      else if (ty === 2 || ty === 3 || ty === 5) { if (sdPrim(i, x, z) > pad + 3) return false; }
    }
    return true;
  };
  function sdPrim(i, x, z) { const ty = pType[i]; if (ty === 2) { const dx = x - pA[i], dz = z - pB[i], d = Math.sqrt(dx * dx + dz * dz); return Math.min(d - pC[i], pD[i] - d); } if (ty === 3) { const d = Math.max(Math.abs(x), Math.abs(z)); return Math.min(d - pA[i], pB[i] - d); } const d0 = Math.sqrt(x * x + z * z), dx1 = x - pB[i], d1 = Math.sqrt(dx1 * dx1 + z * z); return Math.min(pA[i] - d0, d1 - pC[i]); }
  return { kind, edge, sd, sdLand: spans.length ? (x, z) => sdx(x, z, 2) : sd, spans, corridor, prims: P, districts: D, stages: ST, gates: GT, heights: HT, travel: ST.length > 0 };
}

/** @type {Record<string, string[][]>} */
export const DISTRICT_NAMES = {
  patio: [['Bandstand Square', 'PARADE GROUND', 'plaza'], ['Food Court', 'MESS HALL', 'court'], ['Tea Garden', 'GRID T-1', 'garden'], ['Bakers Row', 'SUPPLY ROW', 'kitchen'], ['Picnic Green', 'DROP ZONE', 'garden'], ['Honey Steps', 'SIGNAL STEPS', 'court'], ['Kite Lawn', 'MORTAR LAWN', 'garden']],
  docks: [['Chowder Court', 'CANTEEN', 'court'], ['Fish Dock', 'PIER 9', 'dock'], ['Net Yard', 'CONTAINER YARD', 'yard'], ['Crab Shack Pier', 'FUEL PIER', 'dock'], ['Lighthouse Point', 'WATCH POINT', 'plaza'], ['Rope Walk', 'CABLE WALK', 'yard'], ['Oyster Landing', 'RELAY LANDING', 'dock']],
  festival: [['Lantern Lane', 'SEARCHLIGHT LANE', 'plaza'], ['Game Booths', 'CHECKPOINT ROW', 'bazaar'], ['Candy Corner', 'MUNITIONS CORNER', 'court'], ['Ferris Green', 'ANTENNA FIELD', 'garden'], ['Fireworks Dock', 'LAUNCH PAD', 'dock'], ['Toffee Steps', 'RELAY STEPS', 'court'], ['Puppet Green', 'DECOY GREEN', 'garden']],
  kitchen: [['Back Kitchen', 'BOILER ROOM', 'kitchen'], ['Cold Store', 'CRYO STORE', 'ice'], ['Pantry', 'ARMOURY', 'yard'], ['Dish Pit', 'COOLANT PIT', 'kitchen'], ['Loading Bay', 'LOADING BAY', 'yard'], ['Still Room', 'PUMP ROOM', 'ice'], ['Bread Oven Hall', 'KILN HALL', 'kitchen']],
  peak: [['Sundae Summit', 'SUMMIT RELAY', 'ice'], ['Sprinkle Slope', 'SHARD SLOPE', 'ice'], ['Wafer Ridge', 'RIDGE BATTERY', 'plaza'], ['Cherry Top', 'BEACON TOP', 'garden'], ['Cream Hollow', 'CRATER HOLLOW', 'court']],
  bazaar: [['Tea House Square', 'COMMAND SQUARE', 'plaza'], ['Spice Row', 'FUEL ROW', 'bazaar'], ['Carpet Court', 'SCRAP COURT', 'court'], ['Rooftop Garden', 'ROOFTOP NEST', 'garden'], ['Caravan Yard', 'MOTOR POOL', 'yard']],
  parade: [['Grandstand Row', 'REVIEW STAND', 'plaza'], ['Float Yard', 'MARSHALLING YARD', 'yard'], ['Ribbon Mile', 'CONVOY MILE', 'parade'], ['Brass Band Corner', 'SIGNAL CORNER', 'court'], ['Confetti Works', 'MUNITIONS WORKS', 'parade'], ['Lemonade Steps', 'FUEL STEPS', 'garden'], ['Bunting Wharf', 'SIGNAL WHARF', 'dock']],
  banquet: [['The Pass', 'CONTROL DECK', 'banquet'], ['Roast Hall', 'FURNACE HALL', 'kitchen'], ['Wine Cellar', 'COOLANT CELLAR', 'ice'], ['Bakehouse', 'FOUNDRY', 'kitchen'], ['Scullery', 'WASH BAY', 'banquet'], ['Larder', 'MAGAZINE', 'yard'], ['Sugar Loft', 'POWDER LOFT', 'banquet']],
  nightfair: [['Midway', 'STAGING MIDWAY', 'plaza'], ['Helter Skelter', 'WATCH SPIRE', 'fair'], ['Hall of Mirrors', 'DECOY HALL', 'fair'], ['Toffee Apple Row', 'ORDNANCE ROW', 'bazaar'], ['Big Top', 'COMMAND TENT', 'fair'], ['Coconut Shy', 'PROVING RANGE', 'garden']],
  vault: [['The Long Table', 'CHORUS CORE', 'vault'], ['Place Card Hall', 'NODE HALL', 'vault'], ['Frozen Larder', 'CRYO LARDER', 'ice'], ['Candle Walk', 'CONDUIT WALK', 'plaza'], ['Nursery Wing', 'HATCHERY WING', 'vault'], ['Cold Cellar', 'DEEP STORE', 'ice']],
};
