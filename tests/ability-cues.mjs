// @ts-check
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
// slot jobs: every head optic, core reactor, movement verb, weight perk, acting tail and active-defence pack has its own cue too,
// every head has an optic and every core a reactor, and no two heads (or cores) pair the same job with the same signature.
const { FRAME_CUE } = await import('../src/game/cues.js');
const { OPTIC, REACTOR, DASH, WEIGHT_PERK, HEAD_OPTIC, CORE_REACTOR, opticOf, reactorOf, LEG_DASH } = await import('../src/mech/frame-data.js');
const { HEAD_MECH } = await import('../src/mech/head-sigs.js');
const { PART_LIST } = await import('../src/mech/parts.js');
const OLD_DASH = ['boost', 'jump', 'ram', 'roll', 'glide', 'burrow']; // these keep the look they always had (thruster wash, a leap, a tunnel)
const headJobs = [...new Set(Object.values(HEAD_MECH).map((h) => h.k))];
const jobs = [...Object.keys(OPTIC), ...Object.keys(REACTOR), ...Object.keys(DASH).filter((k) => !OLD_DASH.includes(k)), ...Object.values(WEIGHT_PERK).map((w) => w.k), 'cover', 'mirror', ...headJobs];
const TAIL_OLD = ['sweep', 'kick', 'slam', 'veil', 'mend', 'gun']; // these already show a sweep, a blast, a cloud, a glow or a shot of their own
for (const p of PART_LIST) if (p.kind === 'tail' && p.tl && !TAIL_OLD.includes(p.tl) && !jobs.includes(p.tl)) jobs.push(p.tl);
for (const p of PART_LIST) if (p.kind === 'mantle' && p.mt && !jobs.includes('mt_' + p.mt)) jobs.push('mt_' + p.mt);
for (const k of jobs) check('slot job ' + k, FRAME_CUE[k]);
for (const [k, v] of Object.entries({ ...OPTIC, ...REACTOR, ...DASH })) if (!v.n || !v.n[0] || !v.n[1] || !v.d || !v.d[0] || !v.d[1]) { console.log('no text:', k); bad++; }
for (const [id, v] of Object.entries(HEAD_MECH)) if (!v.n || !v.n[0] || !v.n[1] || !v.d || !v.d[0] || !v.d[1]) { console.log('no head sig text:', id); bad++; }
for (const p of PART_LIST) if (p.kind === 'head' && !HEAD_MECH[p.id]) { console.log('head with no signature:', p.id); bad++; }
const pairs = new Map();
for (const p of PART_LIST) {
  if (p.kind !== 'head' && p.kind !== 'core') continue;
  const job = p.kind === 'head' ? opticOf(p.id) : reactorOf(p.id);
  if (!job) { console.log('no slot job:', p.id); bad++; continue; }
  const key = p.kind + '/' + job + '/' + (p.sigKey || '-');
  if (pairs.has(key)) { console.log('same job and signature:', pairs.get(key), 'and', p.id, '(' + key + ')'); bad++; } else pairs.set(key, p.id);
}
for (const id of [...Object.values(HEAD_OPTIC).flat(), ...Object.values(CORE_REACTOR).flat(), ...Object.keys(LEG_DASH)]) if (!PART_LIST.some((p) => p.id === id)) { console.log('job given to a part that does not exist:', id); bad++; }
for (const p of PART_LIST) if ((p.kind === 'legs' || p.kind === 'dash') && p.dash && !DASH[p.dash.type]) { console.log('unknown movement verb:', p.id, p.dash.type); bad++; }
for (const p of PART_LIST) if (p.kind === 'tail' && p.id !== 'tl_none' && !p.tl) { console.log('tail with no mechanic:', p.id); bad++; }
console.log(bad ? bad + ' problems' : Object.keys(SIG_DESC).length + ' abilities, ' + Object.keys(LIMB_SIG).length + ' limb signatures and ' + jobs.length + ' slot jobs: each has a distinct cue and a description');
if (bad) process.exit(1);
