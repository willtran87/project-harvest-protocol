// @ts-check
// Prints each weapon's effect signature (muzzle / flight / impact / linger shapes) and fails when a weapon
// has none or two weapons share the same four-part signature.  Run: node tests/weapon-identity.mjs
import { PART_LIST } from '../src/mech/parts.js';
import { SIG, WFX } from '../src/game/weaponfx.js';

const ws = PART_LIST.filter((p) => p.kind === 'weapon');
const seen = new Map(); let bad = 0;
console.log('weapon'.padEnd(12), 'muzzle'.padEnd(8), 'flight'.padEnd(8), 'impact'.padEnd(8), 'linger'.padEnd(9), 'own hooks');
for (const w of ws) {
  const s = SIG[w.id];
  if (!s) { console.log(w.id.padEnd(12), 'NO SIGNATURE'); bad++; continue; }
  const key = s.slice(0, 4).join('/');
  if (seen.has(key)) { console.log(w.id.padEnd(12), 'DUPLICATE of', seen.get(key), key); bad++; } else seen.set(key, w.id);
  console.log(w.id.padEnd(12), s[0].padEnd(8), s[1].padEnd(8), s[2].padEnd(8), s[3].padEnd(9), Object.keys(WFX[w.id] || {}).join(',') || '-');
}
for (const id of Object.keys(SIG)) if (!ws.some((w) => w.id === id)) { console.log('signature for unknown weapon', id); bad++; }
console.log(bad ? bad + ' problems' : ws.length + ' weapons, all with a distinct signature');
if (bad) process.exit(1);
