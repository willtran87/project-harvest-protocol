// Measures how much damage each hostile type deals per second to a stationary starter frame, by stepping a real fight
// without rendering. Paste into the browser console on the dev build (or run through Playwright) and copy the result
// into tests/threat-measured.json; tests/balance-sim.mjs reads it.  Not a playtest: the target never moves or dodges.
window.measureThreat = async function measureThreat(types, seconds = 20, count = 2) {
  const hp = window.__hp, app = hp.app, sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const en = await import('/src/game/enemies.js');
  types = types || Object.keys(en.ENEMY_DEFS).filter((k) => !k.startsWith('x_') && k !== 'holo');
  const out = {};
  for (const type of types) {
    hp.theme('horror'); Object.assign(app.save.loadout, { legs: 'legs_biped', core: 'core_std', head: 'head_std', arms: 'arms_std', wl: 'w_auto', wr: 'w_auto', bl: 'b_none', br: 'b_none' });
    hp.start('m1'); for (let i = 0; i < 40 && !(app.battle && app.battle.player); i++) await sleep(150); // the battle is built a frame or two after the call
    const b = app.battle, p = b.player, def = en.ENEMY_DEFS[type], mine = new Set();
    b.state = 'play'; p.control = false;
    for (let i = 0; i < 90; i++) b.update(1 / 60); // let the intro run out
    for (const e of b.enemies) { e.alive = false; if (e.mech) e.mech.root.visible = false; }
    const d0 = Math.max(6, Math.min(16, (def.range || 10) * 0.6));
    for (let i = 0; i < count; i++) { const a = (i / count) * 6.283 + 0.7, e = new en.Enemy(b, type, p.x + Math.sin(a) * d0, p.z + Math.cos(a) * d0, { plain: true }); b.enemies.push(e); mine.add(e); }
    const px = p.x, pz = p.z, base = b.stats.dmgTaken; let steps = Math.round(seconds * 60), err = null;
    for (let i = 0; i < steps; i++) {
      p.x = px; p.z = pz; p.vx = p.vz = 0; p.hp = p.maxHp; p.barrier = 0; p.alive = true;
      for (const e of mine) if (e.alive) e.hp = e.maxHp; // the hostiles under test never die; anything they launch stays in play
      try { b.update(1 / 60); } catch (e) { err = e.message; break; }
    }
    out[type] = +(((b.stats.dmgTaken - base) / seconds / count)).toFixed(1); if (err) out[type + '_error'] = err.slice(0, 80);
  }
  return out;
};
