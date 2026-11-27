// Every species ability and limb signature must have its own cue (shape + motion), a description, and nothing may share one.
// Run: node tests/ability-cues.mjs
import { SIG_CUE, LIMB_CUE } from '../src/game/cues.js';
import { LIMB_SIG } from '../src/mech/limb-sigs.js';
import { SIG_DESC } from '../src/mech/species-data.js';
import { SPRITE_KINDS } from '../src/gfx/sprites.js';

let bad = 0; const seen = new Map();
const check = (name, spec) => {
  if (!spec) { console.log('no cue:', name); bad++; return; }
  if (!SPRITE_KINDS.includes(spec[0])) { console.log('unknown shape', spec[0], 'for', name); bad++; }
  const k = spec[0] + '/' + spec[1];
  if (seen.has(k)) { console.log('shared cue', k, ':', seen.get(k), 'and', name); bad++; } else seen.set(k, name);
};
for (const k of Object.keys(SIG_DESC)) check('ability ' + k, SIG_CUE[k]);
for (const [id, v] of Object.entries(LIMB_SIG)) { check('limb ' + v.k + ' (' + id + ')', LIMB_CUE[v.k]); if (!v.d || !v.d[0] || !v.d[1] || !v.n) { console.log('no description:', id); bad++; } }
for (const k of Object.keys(SIG_DESC)) if (!SIG_DESC[k]) { console.log('no description:', k); bad++; }
console.log(bad ? bad + ' problems' : Object.keys(SIG_DESC).length + ' abilities and ' + Object.keys(LIMB_SIG).length + ' limb signatures: each has a distinct cue and a description');
if (bad) process.exit(1);
