// @ts-check
// What the audio follows in a battle, read once a frame (cheaply: most of it on a 0.25 s timer).
// The audio system itself knows nothing about the game; this is the one place that looks at a battle and tells it:
//   where the listener is (for panned world sounds), how busy the fight is (the director's pacing and surges),
//   whether a boss or a woken mini-boss is up, whether the player is in danger, how close the Chorus's hardware is,
//   and which mission it is (each has its own key and turn of the tune).
import { Theme } from './theme.js';

const LOW_HP = 0.28;

export function followBattle(audio, b, dt, px) {
  if (!audio || !audio.ctx || !b) return;
  const p = b.player;
  if (p && px && px.right) audio.listen(p.x, p.z, px.right.x, px.right.z);
  if ((audio._folT = (audio._folT || 0) - dt) > 0) return;
  audio._folT = 0.25;
  audio.setMotif(Math.max(0, b.tier | 0));
  // pacing: the director's phase, or a surge while a horde is running; missions without a director sit at 'skirmish' unless nothing is near
  let inten = 'skirmish';
  const D = b.director;
  if (b.swarm && b.swarm.horde_) inten = 'surge';
  else if (D && D.phase) inten = D.phase;
  if (inten === 'quiet' && p && b.nearestEnemy && b.nearestEnemy(p.x, p.z, 26)) inten = 'skirmish'; // somebody is here whatever the director says
  if (b.bossInten && b.boss && b.boss.alive !== false) inten = b.bossInten; // a boss fight's phase sets the pace (game/bossstage.js)
  if (b.state !== 'play') inten = b.state === 'intro' || b.state === 'flyin' || b.state === 'won' ? 'quiet' : inten; // won: the tune settles under the closing sequence
  audio.setIntensity(inten);
  // a boss of any kind (the chase targets use the boss slot but are not bosses), or a mini-boss that has left its post
  let boss = false;
  const B = b.boss;
  if (B && B.alive !== false && B.isBoss !== false && !(b.runners || []).includes(B)) boss = true;
  if (!boss && b.tactics && b.tactics.minis) for (const e of b.tactics.minis) if (e.alive && e.mini && e.mini.state !== 'post') { boss = true; break; }
  audio.setBoss(boss);
  audio.setDanger(!!(p && p.alive !== false && p.maxHp > 0 && p.hp / p.maxHp < LOW_HP && b.state === 'play'));
  // the Chorus murmurs near its taps, nodes and couplings (war layer only)
  let mur = 0;
  if (Theme.idx === 1 && p && b.trunks) {
    let best = 1e9;
    for (const t of b.trunks.taps || []) { if (t.ob && t.ob.alive === false) continue; const d = Math.hypot(t.x - p.x, t.z - p.z); if (d < best) best = d; }
    for (const e of b.enemies || []) if (e.alive && (e.isNode || (e.def && e.def.node))) { const d = Math.hypot(e.x - p.x, e.z - p.z); if (d < best) best = d; }
    mur = Math.max(0, 1 - best / 34);
  }
  audio.setMurmur(mur);
}
