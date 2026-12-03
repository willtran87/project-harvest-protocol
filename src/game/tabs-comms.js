// @ts-check
// Reactive battle commentary from Tabs / T.A.B.S.: build observations, hull warnings, kill streaks, and boss milestones.
import { Theme } from '../core/theme.js';

/** @param {any} app @param {any} b @param {number} dt */
export function tabsWatch(app, b, dt) {
  if (b.state !== 'play') return;
  const p = b.player;
  const st = (b._tw = b._tw || { t: 0, cool: 5, open: false, low: false, kills: 0, streakT: 0, streak: 0, heat: 0, wasHot: false, clean: 0, lastHp: p.hp, half: false });
  st.t += dt;
  st.cool -= dt;
  const ti = Theme.idx, who = ti ? 'T.A.B.S.' : 'Tabs';
  // Quiet during a boss fight or finale (guide-fix).
  const say = (pair, kind = 'good', gap = 16) => {
    if (st.cool > 0 || (b.bannerQuiet && b.bannerQuiet())) return false;
    st.cool = gap;
    b.banner([who + ': ' + pair[0], who + ' // ' + pair[1]], kind, 2.6, 'fluff');
    return true;
  };
  if (!st.open && st.t > 3.5) {
    st.open = true;
    const S = p.stats, P = S.parts, last = app.save.last;
    const melee = P.wl.wk === 'blade' || P.wr.wk === 'blade';
    if (last && !last.win && last.id === b.mission.id && last.fails >= 2) {
      say([['Third time is the charm! Probably.', 'Fourth time, then. I believe in you. Statistically.'][Math.min(1, last.fails - 2)], 'REPEAT FAILURE LOGGED. ADJUST LOADOUT OR TACTICS.'], 'info', 10);
    } else if (S.kit) {
      say(['A matching set! You look like a menu photo.', 'FULL KIT DETECTED. LINE COHERENCE +5%.'], 'good', 10);
    } else if (S.overloaded) {
      say(['That is more frame than those legs like. It will go, slowly.', 'LOAD AT ' + Math.round((S.weight / S.load) * 100) + '%. OVERLOADED: SPEED, TURN AND DASH CUT.'], 'info', 10);
    } else if (S.weight / S.load > 0.9) {
      say(['That is a LOT of frame. Mind the furniture.', 'LOAD AT ' + Math.round((S.weight / S.load) * 100) + '%. MOBILITY REDUCED.'], 'info', 10);
    } else if (melee) {
      say(['Close-up service today? Bold. Wear the apron.', 'MELEE LOADOUT. CLOSE THE DISTANCE.'], 'info', 10);
    } else if (P.bl.bk === 'none' && P.br.bk === 'none' && app.save.missions.m2?.cleared) {
      say(['Nothing on your back? The pantry has packs, you know.', 'NO BACK UNITS FITTED.'], 'info', 10);
    } else if (S.speed > 11.5) {
      say(['Quick little thing today. Do not outrun your tips.', 'HIGH MOBILITY CONFIGURATION.'], 'info', 10);
    }
  }
  const frac = p.hp / p.maxHp;
  if (p.hp < st.lastHp - 0.5) st.clean = 0;
  else st.clean += dt;
  st.lastHp = p.hp;
  if (!st.low && frac < 0.3 && p.alive) {
    st.low = true;
    say(['Deep breaths! Space to hustle, then find a quiet corner.', 'HULL CRITICAL. DISENGAGE AND RECOVER.'], 'warn', 12);
  }
  if (st.low && frac > 0.7) {
    st.low = false;
    say(['There. Good as reheated.', 'HULL RESTORED. RESUME.'], 'good', 14);
  }
  if (b.stats.kills > st.kills) {
    st.streak += b.stats.kills - st.kills;
    st.kills = b.stats.kills;
    st.streakT = 3.5;
  }
  if (st.streakT > 0) {
    st.streakT -= dt;
    if (st.streakT <= 0) st.streak = 0;
  }
  if (st.streak >= 6) {
    if (say([['Six sent home in one go!', 'That whole table just went home at once!', 'Service like that gets a plaque.'][(Math.random() * 3) | 0], 'MULTIPLE FRAMES DOWN. EFFICIENT.'], 'good', 20)) st.streak = 0;
  }
  if (p.overheated && !st.wasHot) {
    st.heat++;
    if (st.heat === 2) say(['Too spicy again! R cools you off before it boils over.', 'SECOND OVERHEAT. VENT EARLIER.'], 'warn', 18);
  }
  st.wasHot = p.overheated;
  if (st.clean > 40 && st.t > 45) {
    if (say(['Not a mark on you. Are you even trying to look busy?', 'NO DAMAGE TAKEN IN 40 S.'], 'good', 30)) st.clean = 0;
  }
  const boss = b.boss && b.boss.alive ? b.boss : null;
  if (boss && !st.half && boss.hp < boss.maxHp * 0.5) {
    st.half = true;
    st.cool = 0;
    say(b.mission.final ? ['Halfway. It is letting go of them. Keep talking to it.', 'CHORUS AT 50%. PILOTS REGAINING THEIR OWN CONTROLS.'] : ['Halfway there! Keep serving.', 'TARGET AT 50%.'], 'good', 14);
  }
}
