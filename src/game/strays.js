// @ts-check
// Strays: a hostile that cannot reach the player, cannot be reached, or has been left standing somewhere far off while
// the mission waits on it. None of those may hold a mission open, so each is put back on walkable ground (or, failing
// that, quietly stood down). Checked once a second; costs nothing measurable.
export const STRAYS = {
  every: 1,        // seconds between checks
  cutOff: 8,       // seconds off the ground / inside something / unreachable before it is moved
  idleFar: 40,     // seconds standing still, awake and far away, while few are left, before it is brought in
  farD: 45,        // "far away"
  fewLeft: 4,      // "few are left": only then is an idle straggler fetched
  bring: [26, 34], // how far from the player a fetched straggler is set down
};

const skip = (e) => !e.alive || e.isBoss || (e.def && (e.def.boss || e.def.swarm || e.def.fly || e.def.vehicle || e.def.holo)) || (e.post && e.post.asleep) || e.burrowed || e.untargetable || e.riding;

function insideHard(W, x, z) {
  for (const o of W.obstacles) {
    if (!o.alive || o.gate || o.trigger || o.moving) continue;
    if (!(o.hp === undefined || o.hp >= 1e8 || o.wall)) continue;
    if (Math.abs(o.x - x) < o.hx - 0.15 && Math.abs(o.z - z) < o.hz - 0.15) return true;
  }
  return false;
}

export function tickStrays(g, dt) {
  const S = g._strays || (g._strays = { t: 0, moved: 0, retired: 0 });
  S.t += dt; if (S.t < STRAYS.every) return; const step = S.t; S.t = 0;
  const W = g.world, p = g.player; if (!W || !p || !p.alive || g.state !== 'play') return;
  // the measure is "can be walked to from where the player stands": it means nothing while the player is on a ferry, a zip line,
  // a cable car or anywhere else off the ground, so nothing is judged then
  if (p.riding || p.zip || (p.y || 0) > 0.6 || (W.sdf && W.sdf(p.x, p.z) < 0.6)) { for (const e of g.enemies) if (e._stray) e._stray.cut = 0; return; }
  let awake = 0; for (const e of g.enemies) if (!skip(e)) awake++;
  for (const e of g.enemies) {
    if (skip(e)) continue;
    const st = e._stray || (e._stray = { cut: 0, idle: 0, x: e.x, z: e.z });
    const d = Math.hypot(e.x - p.x, e.z - p.z);
    let cut = false;
    try { cut = (W.sdf && W.sdf(e.x, e.z) < 0.3) || insideHard(W, e.x, e.z) || (W.reachable && !W.reachable(p.x, p.z, e.x, e.z)); } catch (err) { cut = false; }
    st.cut = cut ? st.cut + step : 0;
    if (Math.hypot(e.x - st.x, e.z - st.z) > 1.5 || d < STRAYS.farD) { st.x = e.x; st.z = e.z; st.idle = 0; } else st.idle += step;
    const fetch = st.idle > STRAYS.idleFar && awake <= STRAYS.fewLeft;
    if (st.cut < STRAYS.cutOff && !fetch) continue;
    // somewhere it can stand: near where it is if it was only cut off, towards the player if it is being fetched
    let q = null;
    try {
      if (!fetch && W.plan && W.plan.nearestFree) q = W.plan.nearestFree(e.x, e.z, Math.max(1.2, e.radius || 1), { from: { x: p.x, z: p.z }, maxD: 40 });
      for (let i = 0; i < 24 && !q; i++) { const a = Math.random() * 6.283, r = STRAYS.bring[0] + Math.random() * (STRAYS.bring[1] - STRAYS.bring[0]), x = p.x + Math.cos(a) * r, z = p.z + Math.sin(a) * r; if ((!W.sdf || W.sdf(x, z) > 2) && !insideHard(W, x, z) && (!W.reachable || W.reachable(p.x, p.z, x, z)) && (!W.plan || !W.plan.overlapsObstacle || !W.plan.overlapsObstacle({ x, z, r: 1.4 }, 0.3))) q = { x, z }; }
    } catch (err) { q = null; }
    if (q) {
      e.x = q.x; e.z = q.z; e.vx = 0; e.vz = 0; if (W.heightAt) e.gy = W.heightAt(q.x, q.z) || 0;
      if (e.post) { e.post.returning = false; e.post.asleep = false; }
      st.cut = 0; st.idle = 0; st.x = q.x; st.z = q.z; S.moved++;
      if (g.fx && g.fx.icon) g.fx.icon('warn', q.x, 3.4, q.z);
    } else {
      // nowhere to put it: it stands down without a reward rather than hold the mission open
      try { if (e.die) e.die(true); else e.alive = false; } catch (err) { e.alive = false; } S.retired++;
    }
  }
}
