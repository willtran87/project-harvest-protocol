// @ts-check
// Can elites and bosses be stun-locked? For each hostile below, fires the strongest control chain a player can build at it
// for 30 s of game time and reports the share of that time it could not act (stunT > 0), with the rule off (?control=off)
// and on. Targets: elites act >= 70% of the time, guards and bosses >= 85%; ordinary hostiles unchanged.
//   node tests/control-chain.browser.mjs [--dist=<folder>] [--shots=<folder>]   (build first; --shots saves resist-cue captures)
// The chain, each source at its real duration and as often as it can come round:
//   HARPOON Driver rider stun 0.7 s at 1.4 shots/s (through the real shot code, Projectiles._status)
//   CRYO Beam freeze 1.8 s each second of beam      STONE GAZE special 3 s every 14.4 s (18 s, a fifth off for a matched kit)
//   pounce dash 0.5 s every 1.2 s and claw clamp 0.9 s every 2.5 s (light targets: not bosses, as in player.js)
//   damage-stage breaks (stagger 0.32 s) at 4, 11 and 19 s (frames that break: not bosses)
//   a dash knock-back with every pounce (shove share reported from the rule)
import { open, serve } from './lib/headless.mjs';

const arg = (k, d) => { const a = process.argv.find((x) => x.startsWith('--' + k + '=')); return a ? a.slice(k.length + 3) : d; };
const DIST = arg('dist', process.env.HP_DIST || 'dist'), SHOTS = arg('shots', null);
const TARGETS = [
  ['grunt', 'ordinary'], ['heavy', 'ordinary'],
  ['x_grunt', 'elite'], ['x_a_hook', 'elite'], ['x_a_jump', 'elite'], ['x_a_split', 'elite'], ['x_a_miner', 'elite'], ['x_a_conduct', 'elite'],
  ['mini:m4', 'mini'], ['elite', 'boss'], ['warden', 'boss'], ['v_crawler', 'boss'],
];
const site = await serve(DIST);

async function run(off, theme) {
  const { page, errors, close } = await open(site.url + (off ? '?control=off' : ''));
  try {
    await page.evaluate(async (th) => { const hp = window.__hp; hp.theme(th); hp.unlockAll(); await hp.start('m1'); hp.hold(true); }, theme);
    const out = {};
    for (const [type, cls] of TARGETS) {
      out[type] = await page.evaluate(async ({ type, cls }) => {
        const hp = window.__hp, b = hp.app.battle, C = window.__hpControl, pl = b.player, DT = 1 / 60;
        const keep = () => { pl.hp = pl.maxHp; pl.invulnT = 1; };
        // bring it in and wait until it has landed and unfolded
        const before = new Set(b.enemies);
        let e = null;
        if (type.startsWith('mini:')) e = b.tactics.spawnMini(type.slice(5), pl.x + 9, pl.z + 4);
        else b.spawnGroup([[type, 1]], { near: { x: pl.x, z: pl.z, radius: 6 }, plain: true, noMod: true });
        for (let i = 0; i < 900; i++) {
          keep(); hp.step(DT, 1, false);
          if (!e) e = b.enemies.find((q) => !before.has(q) && q.alive && (q.type === type || q.rtype === type || (q.def && q.def.elite && 'x_' + q.type === type)));
          if (e && e.alive && !e.untargetable && e.state !== 'drop' && !(e.stunT > 0) && !e.dropping) break;
        }
        if (!e || !e.alive) return { err: 'did not arrive' };
        if (type === 'v_crawler') b.boss = e;
        const rank = C.rankOf(e);
        let t = 0, stunned = 0, applied = 0, resisted = 0, n = 0;
        const next = { harpoon: 0, cryo: 0.35, gaze: 0, pounce: 0.6, clamp: 1.1 };
        const breaks = [4, 11, 19];
        const light = !e.isBoss && e.def && !e.static;
        const hit = (kind, s) => { const d = C.control(e, kind, s); if (d > 0) applied++; else resisted++; };
        while (t < 30 && e.alive) {
          keep();
          e.hp = Math.max(e.hp, e.maxHp * 0.95); // it is a duration test: keep it standing
          if (t >= next.gaze) { next.gaze += 14.4; if (!e.static) hit('stun', 3); } // the longest source first: the worst case for the rule
          if (t >= next.harpoon) { next.harpoon += 1 / 1.4; if (e.def && !e.static) { const was = e.stunT || 0; b.proj._status({ team: 1, stun: 0.7, dmg: 66 }, e); if ((e.stunT || 0) > was) applied++; else resisted++; } }
          if (t >= next.cryo) { next.cryo += 1; if (e.def && !e.static) hit('freeze', 1.8); }
          if (t >= next.pounce) { next.pounce += 1.2; if (light) hit('stun', 0.5); if (e.knock) e.knock((e.x - pl.x) * 2, (e.z - pl.z) * 2); }
          if (t >= next.clamp) { next.clamp += 2.5; if (light) hit('stun', 0.9); }
          if (breaks.length && t >= breaks[0]) { breaks.shift(); if (!e.isBoss && e.mech) C.control(e, 'stagger', 0.32); }
          if (e.stunT > 0) stunned++;
          n++; t += DT;
          hp.step(DT, 1, false);
        }
        const r = { cls, rank, act: +(1 - stunned / Math.max(1, n)).toFixed(3), applied, resisted };
        if (e.alive) { b.damage(e, 1e9, { x: e.x, z: e.z, y: 1, kind: 'blast' }); if (b.boss === e) b.boss = null; }
        for (let i = 0; i < 60; i++) { keep(); hp.step(DT, 1, false); }
        return r;
      }, { type, cls });
    }
    return { out, errors: [...new Set(errors)] };
  } finally { await close(); }
}

// resist cue captures, both layers: an elite next to the player, stunned once, then hit again while immune
async function shots(theme) {
  const { page, close } = await open(site.url);
  try {
    await page.evaluate(async (th) => { const hp = window.__hp; hp.theme(th); hp.unlockAll(); await hp.start('m1'); hp.hold(true); }, theme);
    await page.evaluate(() => {
      const hp = window.__hp, b = hp.app.battle, pl = b.player, C = window.__hpControl;
      const before = new Set(b.enemies); b.spawnGroup([['x_grunt', 1]], { near: { x: pl.x, z: pl.z, radius: 3 }, plain: true, noMod: true });
      let e = null; for (let i = 0; i < 600 && !(e && !e.untargetable && !(e.stunT > 0)); i++) { pl.hp = pl.maxHp; hp.step(1 / 60, 1, false); e = b.enemies.find((q) => !before.has(q) && q.alive); }
      e.x = pl.x + 3.5; e.z = pl.z + 1.5; C.control(e, 'stun', 0.5); e.shownT = 2.4;
      for (let i = 0; i < 40; i++) { pl.hp = pl.maxHp; hp.step(1 / 60, 1, false); }
      C.control(e, 'stun', 2); e.shownT = 2.4;
      hp.step(1 / 60, 18, true);
    });
    await page.screenshot({ path: SHOTS + '/resist-' + theme + '.png' });
  } finally { await close(); }
}

try {
  const res = {};
  for (const off of [true, false]) res[off ? 'off' : 'on'] = await run(off, 'cozy');
  console.log('time able to act over 30 s of the strongest chain (rule off -> on)');
  let bad = 0;
  for (const [type, cls] of TARGETS) {
    const a = res.off.out[type], b = res.on.out[type];
    if (!a || !b || a.err || b.err) { console.log(type.padEnd(12), 'skipped:', (a && a.err) || (b && b.err)); continue; }
    const need = cls === 'elite' ? 0.7 : cls === 'ordinary' ? null : 0.85;
    const ok = need === null ? Math.abs(a.act - b.act) < 0.02 : b.act >= need;
    if (!ok) bad++;
    console.log(type.padEnd(12), cls.padEnd(9), ((a.act * 100).toFixed(0) + '%').padStart(5), '->', ((b.act * 100).toFixed(0) + '%').padStart(5), ` applied ${b.applied}, resisted ${b.resisted}`, ok ? '' : '  FAIL');
  }
  for (const k of ['off', 'on']) if (res[k].errors.length) console.log('page errors (' + k + '): ' + res[k].errors.slice(0, 5).join(' | '));
  if (SHOTS) { await shots('cozy'); await shots('horror'); console.log('captures in ' + SHOTS); }
  process.exitCode = bad ? 1 : 0;
} finally { await site.close(); }
