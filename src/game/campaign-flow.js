// @ts-check
// Post-mission payout ledger, postcard capture, story/vignette routing, reality break, and epilogue transitions.
import { nextTopping } from '../data/toppings.js';
import { ECONOMY, CARDS, grantRewards, scoreCards, firstClear, noteClear, fieldFloor, diffFor, secondOn } from '../data/economy.js';
import { grantTrophyStyle } from './flairfx.js';
import { ECON, DIFFICULTY } from '../core/save.js';
import { STORY } from '../data/story.js';
import { setTheme, Theme, tx } from '../core/theme.js';
import { PARTS } from '../mech/parts.js';
import { MODS } from '../mech/mods.js';
import { fmtTime } from '../core/util.js';

/** @param {any} app @param {any} cine */
export function grabPostcard(app, cine) {
  const want = cine.want, cap = cine.wantCap;
  cine.want = 0;
  try {
    if (want > cine.best && app.px && app.px.captureGrab && app.px.captureGrab()) {
      cine.best = want;
      cine.cap = cap;
      cine._hasGrab = true;
      return;
    }
    const W = app.canvas.width, H = app.canvas.height;
    let sw = W, sh = (W * 9) / 16;
    if (sh > H) {
      sh = H;
      sw = (H * 16) / 9;
    }
    const c = app._grabC || (app._grabC = Object.assign(document.createElement('canvas'), { width: 480, height: 270 }));
    const g = app._grabG || (app._grabG = c.getContext('2d', { willReadFrequently: true }));
    if (!g) return;
    const finish = () => c.toBlob((blob) => {
      if (!blob || want < cine.best) return;
      const old = cine.postcard, pend = [cine.want, cine.wantCap];
      cine.want = want;
      cine.wantCap = cap;
      cine.took(URL.createObjectURL(blob));
      if (pend[0] > cine.best) {
        cine.want = pend[0];
        cine.wantCap = pend[1];
      }
      if (old && old.startsWith('blob:')) URL.revokeObjectURL(old);
    }, 'image/jpeg', 0.84);
    if (typeof createImageBitmap === 'function') {
      createImageBitmap(app.canvas, Math.round((W - sw) / 2), Math.round((H - sh) / 2), Math.max(1, Math.round(sw)), Math.max(1, Math.round(sh))).then((bmp) => {
        g.imageSmoothingEnabled = false;
        g.drawImage(bmp, 0, 0, 480, 270);
        bmp.close();
        finish();
      }, () => {});
    } else {
      g.imageSmoothingEnabled = false;
      g.drawImage(app.canvas, (W - sw) / 2, (H - sh) / 2, sw, sh, 0, 0, 480, 270);
      finish();
    }
  } catch {
    // Postcard capture is optional; ignore canvas security or bitmap failures.
  }
}

/** @param {any} app @param {any} cine */
function finalizePostcard(app, cine) {
  if (!cine || cine.postcard || !cine._hasGrab || !app.px || !app.px.readGrab) return;
  try {
    const got = app.px.readGrab();
    if (!got) return;
    const { raw, w, h } = got;
    const c = app._grabC || (app._grabC = Object.assign(document.createElement('canvas'), { width: w, height: h }));
    const g = app._grabG || (app._grabG = c.getContext('2d', { willReadFrequently: true }));
    if (!g) return;
    const img = app._grabImg || (app._grabImg = g.createImageData(w, h));
    const dst = img.data, row = w * 4;
    for (let y = 0; y < h; y++) {
      dst.set(raw.subarray(y * row, (y + 1) * row), (h - 1 - y) * row);
    }
    g.putImageData(img, 0, 0);
    cine.postcard = c.toDataURL('image/jpeg', 0.84);
  } catch {
    // Postcard readout is optional; ignore canvas security failures.
  }
}

/** @param {any} app */
export function canAutoVignette(app) {
  return !app.skipCine && !app.hold && !(typeof navigator !== 'undefined' && navigator.webdriver);
}

/** @param {any} app @param {any} r */
export function endMissionFlow(app, r) {
  if (!app.battle) return;
  const m = app.battle.mission, s = app.save;
  r.stats.scrap = Math.round(r.stats.scrap);
  app.lastMission = m;
  app.state = 'result';
  app.input.captureKeys = false;
  app.audio.stopLoops();
  app.ui.hideHud();
  const lines = [];
  let total = 0;
  if (Theme.idx && r.stats && r.stats.recovered > 0) s.recovered = (s.recovered || 0) + r.stats.recovered;
  if (r.win) {
    const first = firstClear(s, m.id), dPay = diffFor(DIFFICULTY, s).pay;
    r.first = first;
    const base = Math.round(m.reward * ECON.payout * (first ? 1 : ECONOMY.repeat) * dPay);
    if (dPay !== 1) lines.push({ k: secondOn(s) ? tx(ECONOMY.second.name) : tx(['How it was served', 'Difficulty']), v: '×' + dPay.toFixed(2).replace(/0$/, ''), mute: true });
    lines.push({ k: first ? tx(['Order complete', 'Objective complete']) : tx(['Repeat order', 'Repeat sortie']), v: '+' + base });
    total += base;
    if (m.par && r.time <= m.par) {
      const b = Math.round(base * ECON.par);
      lines.push({ k: tx(['Served hot', 'Under par time']) + ` (${fmtTime(r.time)})`, v: '+' + b });
      total += b;
    } else {
      lines.push({ k: tx(['Time', 'Time']), v: fmtTime(r.time), mute: true });
    }
    if (r.hpFrac >= 0.92) {
      const b = Math.round(base * ECONOMY.flawless);
      lines.push({ k: tx(['Not a crumb out of place', 'Flawless sortie']), v: '+' + b });
      total += b;
    } else if (r.hpFrac >= 0.6) {
      const b = Math.round(base * ECONOMY.hull);
      lines.push({ k: tx(['Spotless apron', 'Hull integrity']) + ` (${Math.round(r.hpFrac * 100)}%)`, v: '+' + b });
      total += b;
    }
    {
      const ms = r.stats.mess || 0;
      if (ms <= 6) {
        const b = Math.round(base * 0.08);
        lines.push({ k: tx(['Left the place tidy', 'Minimal collateral']), v: '+' + b });
        total += b;
      } else if (ms >= 40) {
        const b = Math.round(base * Math.min(0.12, 0.04 + ms * 0.0006));
        lines.push({ k: tx(['Cleaning bill', 'Collateral charge']) + ` (${ms})`, v: '-' + b });
        total -= b;
      } else {
        lines.push({ k: tx(['Mess made', 'Collateral']), v: ms, mute: true });
      }
    }
    {
      const sd = r.stats.side;
      if (sd) lines.push({ k: tx(['Extra credit: ', 'Secondary: ']) + sd.name, v: sd.done ? '+' + (r.stats.sideBonus || sd.reward || 0) + tx([' (in tips)', ' (in salvage)']) : tx(['missed', 'FAILED']), mute: true });
      if (r.stats.secret) lines.push({ k: tx(['Found the hidden pantry', 'Sealed cache breached']), v: '\u2605', mute: true });
      if (Number.isFinite(r.stats.tidy)) lines.push({ k: tx(['Stalls still standing', 'Structures intact']), v: Math.round(r.stats.tidy) + '%', mute: true });
    }
    lines.push({ k: tx(['Tips collected', 'Salvage recovered']), v: '+' + r.stats.scrap });
    total += r.stats.scrap;
    {
      const fl = fieldFloor(m, dPay);
      if (r.stats.scrap < fl) {
        const b = fl - r.stats.scrap;
        lines.push({ k: tx(['Swept up afterwards', 'Site sweep']), v: '+' + b });
        total += b;
      }
    }
    {
      const nameOf = (id) => {
        const it = PARTS[id] || MODS[id];
        return it ? tx(it.name) : id;
      };
      let got = [];
      try {
        got = grantRewards(s, m, r);
      } catch {
        got = [];
      }
      for (const g of got) lines.push({ k: tx(['A present: ', 'AWARDED: ']) + nameOf(g.id), v: g.dupe ? '+' + g.coins + tx([' (you had one)', ' (DUPLICATE)']) : '★', gift: g.id });
      let cards = [];
      try {
        cards = scoreCards(s, m, r, ECON.payout);
      } catch {
        cards = [];
      }
      for (const c of cards) lines.push({ k: tx(['Card: ', 'CHALLENGE: ']) + tx(CARDS[c.id].name), v: '+' + c.coins, card: c.id });
      {
        let cardTot = 0;
        for (const mk in s.cards || {}) if (Array.isArray(s.cards[mk])) cardTot += s.cards[mk].length;
        const tr = grantTrophyStyle(s, m, r, cardTot);
        for (const t of tr) lines.push({ k: tx(['Trophy hat: ', 'TROPHY ISSUED: ']) + nameOf(t.id), v: '★', gift: t.id });
      }
      if (first) {
        const tp = nextTopping(s);
        if (tp) {
          s.tops = [...(s.tops || []), tp.id];
          lines.push({ k: tx(['For the road: ', 'ISSUED: ']) + tx(tp.name), v: '★', top: tp.id });
        }
      }
      r.rewards = got;
      r.cards = cards;
      noteClear(s, m.id);
    }
    lines.push({ k: tx(['Sleepers sent home', 'Frames silenced']), v: r.stats.kills, mute: true });
    if (Theme.idx) lines.push({ k: 'Pilots recovered alive', v: r.stats.recovered || 0, mute: true });
    const prev = s.missions[m.id]?.best;
    const bestDiff = /** @type {0 | 1 | 2} */ (Math.max(s.missions[m.id]?.diff ?? -1, [0, 1, 2].includes(s.settings.diff) ? s.settings.diff : 1));
    s.missions[m.id] = { cleared: true, best: prev ? Math.min(prev, r.time) : r.time, side: !!(s.missions[m.id]?.side || r.stats.sideBonus), diff: bestDiff };
  } else {
    const sal = Math.round(r.stats.scrap * ECON.loseKeep);
    lines.push({ k: tx(['Tips kept', 'Salvage retained']), v: '+' + sal });
    total += sal;
    lines.push({ k: tx(['Sleepers sent home', 'Frames silenced']), v: r.stats.kills, mute: true });
    if (Theme.idx) lines.push({ k: 'Pilots recovered alive', v: r.stats.recovered || 0, mute: true });
  }
  s.scrap += total;
  const prevLast = s.last || {};
  s.last = { id: m.id, win: !!r.win, time: Math.round(r.time), hp: +(r.hpFrac || 0).toFixed(2), kills: r.stats.kills, par: !!(r.win && m.par && r.time <= m.par), fails: r.win ? 0 : (prevLast.id === m.id && !prevLast.win ? (prevLast.fails || 1) + 1 : 1), total };
  s.totals = s.totals || { kills: 0, time: 0, sorties: 0, earned: 0 };
  s.totals.kills += r.stats.kills;
  s.totals.time += Math.round(r.time);
  s.totals.sorties++;
  s.totals.earned += total;
  if (app.hold) app.saveNow();
  else app.saveSoon();
  const sub = r.win ? tx(m.name) : tx(r.failText || ['The Cater-Frame needs a lie down.', 'War-frame lost. Pilot recovered.']);
  app.audio.mood = r.win ? 1 : -1;
  app.audio.setMusic(Theme.name + '-debrief');
  const cn = app.battle.cine;
  const why = (() => {
    try {
      const B = app.battle, P = B && B.player;
      if (r.win || !B || !P) return {};
      let near = null, nd = 1e9;
      for (const e of B.enemies) {
        if (!e.alive || !e.def || !e.def.name) continue;
        const d = Math.abs(e.x - P.x) + Math.abs(e.z - P.z);
        if (d < nd) {
          nd = d;
          near = e;
        }
      }
      return {
        cause: near && nd < 40 ? tx(['Closest at the end: ', 'Closest hostile at the end: ']) + tx(near.def.name) : '',
        progress: B.obj && B.obj.text ? B.obj.text + (B.obj.progress != null ? ' (' + Math.round(B.obj.progress * 100) + '%)' : '') : '',
      };
    } catch {
      return {};
    }
  })();
  if (r.win && cn) finalizePostcard(app, cn);
  app.ui.showResult(
    { id: m.id, first: !!(r.win && r.first), rewards: r.rewards || [], cards: r.cards || [], ...why, win: r.win, lines, total, sub, stats: r.stats, bossTip: r.bossTip || null, postcard: r.win && cn ? cn.postcard : null, cap: cn ? cn.cap : null },
    () => afterResultFlow(app, m, r)
  );
}

/** @param {any} app @param {any} m @param {any} r */
export function afterResultFlow(app, m, r) {
  if (r.win && m.breaksReality && app.save.theme === 'cozy' && !app.save.broke) {
    return app.ui.closeOverlayThen(() => {
      app.ui.clearScreen();
      app._realityBreak();
    });
  }
  const post = m.id + '_post';
  if (r.win && !m.final && !m.breaksReality && STORY[post] && !app.save.seen[post]) {
    app.audio.play('doorIn');
    app.ui.doorTransition('return-kitchen', () => {
      app.ui.clearScreen();
      app._endBattle();
      app.state = 'hub';
      app._snapHubCam = true;
      app._hangarView();
      app.audio.setMusic(Theme.name + '-hub');
      if (!Theme.idx) {
        app.px.fx.glitch = Math.max(app.px.fx.glitch, 0.35);
        app.audio.play('glitch', { vol: 0.25 });
      }
      app.ui.dialogue(post, () => {
        app.save.seen[post] = true;
        app.saveNow();
        if (m.id === 'm7' && !app.save.seen.vig_nursery && canAutoVignette(app)) {
          app.save.seen.vig_nursery = true;
          app.saveNow();
          const runNursery = () => app.playVignette('nursery', () => {
            if (app.ui.reelReturn) app.ui.reelReturn(() => app.gotoHub('hangar'));
            else app.gotoHub('hangar');
          });
          if (app.ui.reelTransition) app.ui.reelTransition(tx(['The Nursery', 'SECTOR 07 // NURSERY']), runNursery);
          else runNursery();
          return;
        }
        if (m.id === 'm8' && !app.save.seen.vig_guardian && canAutoVignette(app)) {
          app.save.seen.vig_guardian = true;
          app.saveNow();
          const runGuardian = () => app.playVignette('guardian', () => {
            if (app.ui.reelReturn) app.ui.reelReturn(() => app.gotoHub('hangar'));
            else app.gotoHub('hangar');
          });
          if (app.ui.reelTransition) app.ui.reelTransition(tx(['The Last Seat', 'SECTOR 08 // GUARDIAN']), runGuardian);
          else runGuardian();
          return;
        }
        app.gotoHub('hangar');
      });
    });
    return;
  }
  if (r.win && m.final && !app.save.finished) {
    app.ui.closeOverlayThen(() => {
      app.ui.clearScreen();
      app.save.finished = true;
      app.saveNow();
      app._endBattle();
      app.state = 'hub';
      app._snapHubCam = true;
      app._hangarView();
      app.audio.setMusic(Theme.name + '-hub');
      app.px.fx.glitch = 1;
      app.px.fx.flash = 1; app.px.fx.flashRaw = true;
      app.audio.play('glitch');
      app.audio.play('rumble');
      setTimeout(() => app.audio.play('glitch', { vol: 0.5 }), 500);
      setTimeout(() => {
        app.audio.play('win');
        app.audio.play('chime');
      }, 1300);
      const openEpilogueCard = () => {
        app.state = 'epilogue';
        app.audio.setMusic(Theme.name + '-epilogue');
        app.ui.showEpilogue(app.save, () => {
          app.ui.toast(tx(['Thank you for playing!', 'PROTOCOL COMPLETE // THANK YOU']));
          app.audio.play('doorIn');
          app.ui.doorTransition('return-kitchen', () => {
            app.gotoHub('hangar');
          });
        });
      };
      app.ui.dialogue('m10_post', () => {
        app.save.seen.m10_post = true;
        if (!app.save.seen.vig_epilogue && canAutoVignette(app)) {
          app.save.seen.vig_epilogue = true;
          app.saveNow();
          const runEpi = () => app.playVignette('epilogue', () => {
            const showCard = () => {
              app._hangarView();
              openEpilogueCard();
            };
            if (app.ui.reelReturn) app.ui.reelReturn(showCard);
            else showCard();
          }, { layer: 1, awakening: true });
          if (app.ui.reelTransition) app.ui.reelTransition(tx(['Morning at the Table', 'PROTOCOL // AWAKENING']), runEpi);
          else runEpi();
          return;
        }
        app.saveNow();
        openEpilogueCard();
      });
    });
    return;
  }
  app.audio.play('doorIn');
  app.ui.doorTransition(r.win ? 'return-kitchen' : 'return-orders', () => {
    app.ui.clearScreen();
    app.gotoHub(r.win ? 'hangar' : 'missions');
  });
}

/** @param {any} app */
export function realityBreakFlow(app) {
  app.state = 'reveal';
  app.px.fx.glitch = 1;
  app.glitchHold = 5.0;
  app.audio.play('glitch');
  setTimeout(() => app.audio.play('glitch'), 700);
  setTimeout(() => app.audio.play('glitch', { vol: 0.5 }), 3400);
  const enterBrokenHub = () => {
    app.save.theme = 'horror';
    app.save.broke = true;
    setTheme('horror');
    app.saveNow();
    app._endBattle();
    app.state = 'hub';
    app._hangarView();
    app.px.fx.glitch = 0.9;
    app.px.fx.flash = 0.8; app.px.fx.flashRaw = true;
    app.audio.setMusic('horror-hub');
    app.ui.dialogue('m5_post', () => {
      app.save.seen.m5_post = true;
      app.saveNow();
      app.gotoHub('hangar');
    });
  };
  app.ui.reveal(() => {
    if (!app.save.seen.vig_break && canAutoVignette(app)) {
      app.save.seen.vig_break = true;
      app.save.theme = 'horror';
      app.save.broke = true;
      setTheme('horror');
      app.saveNow();
      app._endBattle();
      app.playVignette('break', () => {
        if (app.ui.reelReturn) app.ui.reelReturn(() => enterBrokenHub());
        else enterBrokenHub();
      }, { layer: 0 });
      return;
    }
    enterBrokenHub();
  });
}
