// @ts-check
// Layout check over many random seeds, in the running game (dev server). The level itself is fixed per mission; what
// changes from one start to the next is everything a battle puts down with Math.random: buildings, terraces, zip lines,
// goals, machines, side objectives. This builds each mission's battle N times with a seeded Math.random, lets it run
// for a moment, and runs the plan's own check, including the 6-unit route width.
// After the first start it builds battles directly (no timers), so it also runs at full speed in a background tab.
//   load this file in the page (script tag or paste), then:
//   await __layoutSeeds({ seeds: 25 })                                   every mission, both layers
//   await __layoutSeeds({ seeds: 25, missions: ['m2'], layers: ['horror'] })
//   await __layoutSeeds({ missions: ['m2'], layers: ['horror'], from: 17, seeds: 1 })   replay seed 17
// Returns { runs, failed, narrowest, fails: [{ layer, id, seed, faults }] }.
window.__layoutSeeds = async function ({ seeds = 25, from = 1, missions = null, layers = ['cozy', 'horror'], settle = 400, dump = false } = {}) {
  const hp = window.__hp, app = hp.app, real = Math.random;
  const rng = (a) => () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const ids = missions || ['m1', 'm2', 'm3', 'm4', 'm5', 'm6', 'm7', 'm8', 'm9', 'm10'];
  const modPath = '/src/data/missions.js';
  const { MISSION_BY_ID } = await import(/* @vite-ignore */ modPath);
  if (!app.battle) { hp.start(ids[0]); for (let k = 0; k < 600 && !(app.battle && app.state === 'battle'); k++) await new Promise((r) => setTimeout(r, 20)); }
  const Battle = app.battle.constructor;
  /** @type {{ runs: number, failed: number, narrowest: number, fails: any[] }} */
  const out = { runs: 0, failed: 0, narrowest: 99, fails: [] };
  try {
    for (const layer of layers) {
      Math.random = real; hp.theme(/** @type {HP.ThemeName} */ (layer));
      for (const id of ids) { await new Promise((r) => setTimeout(r, 0)); for (let s = from; s < from + seeds; s++) {
        Math.random = rng(s * 7919 + id.length * 131 + id.charCodeAt(1) * 17 + (layer === 'cozy' ? 0 : 5));
        let F;
        try {
          app._endBattle(); app.skipCine = true; app.battle = new Battle(app, MISSION_BY_ID[id]); app.state = 'battle'; app.paused = false;
          for (let k = 0, n = Math.ceil(settle / (1000 / 60)); k < n; k++) app.battle.update(1 / 60, app.input); // the battle only: drawing each step would take most of the time
          F = hp.layout(); out.narrowest = Math.min(out.narrowest, app.battle.world.plan.routeWidth().min);
        } catch (e) { F = ['start failed: ' + (e instanceof Error ? e.stack || e.message : String(e)).split('\n').slice(0, 2).join(' | ')]; }
        out.runs++;
        if (F.length) {
          out.failed++; /** @type {any} */ const rec = { layer, id, seed: s, faults: F.slice(0, 6) }; out.fails.push(rec);
          if (dump && app.battle) { // what stands near each fault, with its plain fields
            const flat = (o) => JSON.stringify(Object.fromEntries(Object.entries(o).filter(([, v]) => typeof v !== 'object' && typeof v !== 'function').map(([k, v]) => [k, typeof v === 'number' ? Math.round(v * 10) / 10 : v])));
            const near = new Set(); for (const f of F) { const m = f.match(/at (-?\d+),(-?\d+)/); if (m) for (const o of app.battle.world.obstacles) if (o.alive && Math.hypot(o.x - +m[1], o.z - +m[2]) < 6) near.add(flat(o)); }
            rec.near = [...near].slice(0, 8);
          }
        }
      } }
    }
  } finally { Math.random = real; try { app.gotoHub('hangar'); } catch (e) { /* leave it */ } }
  return out;
};
