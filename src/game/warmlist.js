// @ts-check
// The warm-up list (docs/PERFORMANCE.md, rule 1): things a mission can show that do not exist in the scene when its set-up
// ends, because their owner makes them at first use. Each entry makes one, behind the loading screen, so core/warm.js can
// compile its shader programs, upload its textures and geometry and draw it once.
//
// A subsystem that builds something on demand either makes one up front in its own constructor (then nothing is needed
// here: everything in the scene is warmed, visible or not), or registers a builder: here, or with warm.add() in its own file.
// Found by tests/perf/no-late-compile.browser.mjs: when it names a material that compiled late, the fix belongs here.
import { warm } from '../core/warm.js';
import { report } from '../core/report.js';
import { ENEMY_DEFS, holoMat } from './enemies.js';
import { tele } from './telegraph.js';

import * as THREE from 'three';

const safe = (tag, fn) => { try { return fn(); } catch (e) { report('warmlist:' + tag, e); return null; } };

// The shadow pass draws every caster with three's own depth material, in a variant picked from the caster: plain, skinned
// or instanced (with or without per-instance colour), and front, back or double sided. Those are separate programs, and a
// variant first needed mid-mission (the first double-sided thing to cast a shadow was a boss cable) compiled there. One tiny
// caster of each kind is drawn here instead, so the shadow pass can never need a new program whatever is added later.
export function buildShadowVariants() {
  const out = [], geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 1, 0, 0, 0, 1, 0], 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute([0, 0, 1, 0, 0, 1, 0, 0, 1], 3));
  geo.setAttribute('skinIndex', new THREE.Uint16BufferAttribute([0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0], 4));
  geo.setAttribute('skinWeight', new THREE.Float32BufferAttribute([1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0], 4));
  const mats = [THREE.FrontSide, THREE.DoubleSide, THREE.BackSide].map((side) => new THREE.MeshBasicMaterial({ side, colorWrite: false, depthWrite: false, toneMapped: false }));
  const add = (m) => { m.castShadow = true; m.frustumCulled = false; m.scale.setScalar(0.002); out.push(m); return m; };
  for (const mat of mats) add(new THREE.Mesh(geo, mat));
  for (const mat of mats.slice(0, 2)) {
    const bone = new THREE.Bone(), sk = add(new THREE.SkinnedMesh(geo, mat)); sk.add(bone); sk.bind(new THREE.Skeleton([bone]));
    add(new THREE.InstancedMesh(geo, mat, 1));
    const ic = add(new THREE.InstancedMesh(geo, mat, 1)); ic.setColorAt(0, new THREE.Color(1, 1, 1));
  }
  return out;
}

warm.add('shadow-variants', (ctx) => (ctx && ctx.battle && ctx.battle._earlySh ? null : buildShadowVariants()), { dispose: true });

// ground marks for incoming strikes: the layer and its first shapes (disc, lane and cone outlines, the line material)
warm.add('telegraphs', (ctx) => { safe('telegraphs', () => tele(ctx.battle).prewarm(ctx.battle.mission && /^(m4|m5|m8|m9|m10)$/.test(ctx.battle.mission.id) ? 27 : 9)); }); // a boss draws many marks at once (bosskit.js): its mission has them all made here

// the landing rings under the cursor for a lobbed weapon (combat.js _makeAim; the shells, their ground discs and hostile tosses use pools made up front)
warm.add('lob-aim', (ctx) => { safe('lob-aim', () => { const p = ctx.battle.proj; if (p && p._makeAim) p._makeAim(); }); });

// the small hostiles drawn as instanced crowds: one instanced body and limb set per kind this mission can bring on
warm.add('swarm', (ctx) => {
  const sw = ctx.battle.swarm; if (!sw || !sw._set) return;
  for (const t of ctx.roster) { const d = ENEMY_DEFS[t]; if (d && d.swarm) safe('swarm:' + t, () => sw._set(d.kind || (typeof d.swarm === 'object' && d.swarm.kind) || t)); }
});

// holo/decoy wireframe (plain + skinned) and modifier shield bubbles (normal + additive) so neither compiles mid-fight
warm.add('holo-and-shields', () => {
  const out = [], geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 1, 0, 0, 0, 1, 0], 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute([0, 0, 1, 0, 0, 1, 0, 0, 1], 3));
  geo.setAttribute('skinIndex', new THREE.Uint16BufferAttribute([0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0], 4));
  geo.setAttribute('skinWeight', new THREE.Float32BufferAttribute([1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0], 4));
  const add = (m) => { m.frustumCulled = false; m.scale.setScalar(0.002); out.push(m); return m; };
  const hm = holoMat(1.4);
  add(new THREE.Mesh(geo, hm));
  const bone = new THREE.Bone(), sk = add(new THREE.SkinnedMesh(geo, hm)); sk.add(bone); sk.bind(new THREE.Skeleton([bone]));
  for (const bl of [THREE.NormalBlending, THREE.AdditiveBlending]) {
    add(new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: 0x2ee6ff, transparent: true, opacity: 0.3, depthWrite: false, toneMapped: false, blending: bl })));
  }
  return out;
}, { dispose: true });
