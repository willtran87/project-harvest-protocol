// @ts-check
// Hangar shop, part equip/upgrade/preview, outfit presets, pilot selection, extension sockets, and paint actions.
import { report } from '../core/report.js';
import { Theme, tx } from '../core/theme.js';
import { setTiers, tierOf, tierCost } from '../mech/species-data.js';
import { Mech } from '../mech/mech.js';
import { applyLoadoutFast, canLoadoutFast } from '../mech/quick-swap.js';
import { boltOn } from '../mech/stow.js';
import { PARTS, extSlots, SLOTS as ALL_SLOTS } from '../mech/parts.js';
import { MODS, PILOTS, EXTS } from '../mech/mods.js';
import { slices } from '../core/slices.js';

/** @param {any} app @param {number} i */
export function saveBuildSlot(app, i) {
  const s = app.save;
  s.builds = s.builds || [];
  s.builds[i] = { loadout: { ...s.loadout }, paint: { ...s.paint }, pilot: s.pilot, exts: [...s.exts] };
  app.audio.play('buy');
  app.saveNow();
  app.ui.toast(tx(['Outfit ' + (i + 1) + ' kept.', 'BUILD ' + (i + 1) + ' SAVED']));
  app.ui.renderHub();
}

/** @param {any} app */
export function outfitFlourish(app) {
  const m = app.showMech;
  if (!m || !app.hangar) return;
  m.sq = 0.16;
  m.flP = 0.24;
  app.fitT = 0.7;
  app.fitSlot = 'core';
  if (!app.dragging) app.turn += 0.48;
  app.hangar.flourish(1);
  const hy = m.legs.hipY;
  if (app.hangarFx) {
    if (Theme.idx) {
      app.hangarFx.sparks(0, hy + 1.1, 0, 16, m.pal.G, 7.5);
      app.hangarFx.ring(0, 0, 0.5, 3.8, 0.34, m.pal.G, 2.2, 0.32);
      app.hangarFx.ring(0, 0, 0.4, 2.6, 0.28, m.pal.G, 1.5, hy + 1.2);
    } else {
      app.hangarFx._stars(0, hy + 1.2, 0, 11, 1.45);
      app.hangarFx._confetti(0, hy + 1.6, 0, 10, 4.4);
      app.hangarFx.ring(0, 0, 0.5, 3.8, 0.34, 0xffc0dc, 1.8, 0.32);
      app.hangarFx.ring(0, 0, 0.4, 2.5, 0.28, 0xffdfa0, 1.4, hy + 1.2);
    }
  }
  app.audio.play(Theme.idx ? 'tabsAck' : 'chime', { vol: Theme.idx ? 0.52 : 0.32 });
}

/** @param {any} app @param {number} i */
export function loadBuildSlot(app, i) {
  const s = app.save;
  const b = s.builds && s.builds[i];
  if (!b) {
    app.audio.play('error');
    app.ui.toast(tx(['Nothing kept there yet.', 'BUILD ' + (i + 1) + ' EMPTY']));
    return;
  }
  for (const k of ALL_SLOTS) {
    const id = b.loadout[k];
    if (id && PARTS[id] && s.owned.includes(id)) s.loadout[k] = id;
  }
  Object.assign(s.paint, b.paint || {});
  if (PILOTS[b.pilot] && s.owned.includes(b.pilot)) s.pilot = b.pilot;
  s.exts = (b.exts || []).filter((id) => EXTS[id] && s.owned.includes(id)).slice(0, extSlots(s.loadout));
  app.previewKey = '';
  slices.clear('preview');
  app.showMech.setPaint(s.paint);
  app.showMech.setLoadout(s.loadout);
  app.showMech.flash = 0.4;
  if (app._mechs[Theme.name]) app._mechs[Theme.name].key = app._mechKey();
  outfitFlourish(app);
  app.audio.play('equip');
  app.saveNow();
  app.ui.toast(tx(['Outfit ' + (i + 1) + ' on.', 'BUILD ' + (i + 1) + ' LOADED']));
  app.ui.renderHub();
}

/** @param {any} app @param {string} slot @param {string} id */
export function pickPartAction(app, slot, id) {
  const s = app.save, p = PARTS[id];
  if (!p) return;
  const pf = /** @type {any} */ (p);
  s.tiers = s.tiers || {};
  setTiers(s.tiers);
  let grew = false;
  // Clicking the part you are already wearing grows it into its next form.
  if (pf.forms && s.owned.includes(id) && s.loadout[slot] === id) {
    const t = tierOf(id);
    if (t >= 3) {
      app.ui.toast(tx(['Fully grown!', 'MAX TIER']));
      return;
    }
    const cost = tierCost(p, t);
    if (s.scrap < cost) {
      app.audio.play('error');
      app.ui.toast(tx(['Growing costs ' + cost + ' coins.', 'UPGRADE COST ' + cost]));
      return;
    }
    s.scrap -= cost;
    s.tiers[id] = t + 1;
    setTiers(s.tiers);
    grew = true;
    app.audio.play('buy');
    app.ui.toast(tx([pf.forms[t + 1] + '!', 'TIER ' + (t + 1) + ' // ' + pf.forms[t + 1]]));
  }
  if (!s.owned.includes(id)) {
    if (s.scrap < p.price) {
      app.audio.play('error');
      app.ui.toast(tx(['Not enough coins!', 'INSUFFICIENT SCRAP']));
      return;
    }
    s.scrap -= p.price;
    s.owned.push(id);
    app.audio.play('buy');
  }
  s.loadout[slot] = id;
  while (s.exts.length > extSlots(s.loadout)) s.exts.pop();
  app.audio.play('equip');
  app.saveNow();
  app.previewKey = '';
  slices.clear('preview');
  if (grew) app.showMech.setLoadout(s.loadout);
  else applyLoadoutFast(app.showMech, s.loadout);
  if (app._mechs[Theme.name]) app._mechs[Theme.name].key = app._mechKey();
  app.showMech.flash = 0.4;
  app.hangar.flourish(1);
  app.audio.play(Theme.idx ? 'tabsAck' : 'chime', { vol: Theme.idx ? 0.55 : 0.3 });
  if (!Theme.idx) app.audio.play('purr', { vol: 0.5 });
  app.fitT = 1.0;
  app.fitSlot = slot;
  try {
    boltOn(app.showMech, slot);
    app.showMech.stwRelax = 0;
  } catch (e) {
    report('hangar:boltOn', e);
  }
  app.equipHold = { slot, t: 0, at: -1 };
  if (['bl', 'br', 'tail', 'mantle', 'flair'].includes(slot)) app.userSpin = false;
  const m = app.showMech, hy = m.legs.hipY;
  m.sq = 0.14;
  if (slot === 'wl' || slot === 'wr') {
    const sd = slot === 'wl' ? 1 : -1;
    m.kick(sd, 1.3);
    m.spin(sd, 44);
  } else if (slot === 'arms') {
    m.kick(1, 0.9);
    m.kick(-1, 0.9);
  } else if (slot === 'head') {
    m.flP = 0.32;
  }
  const fy = slot === 'legs' ? 0.8 : slot === 'head' ? hy + 2.2 : hy + 1.1;
  if (Theme.idx) {
    app.hangarFx.sparks(0, fy, 0, 14, m.pal.G, 7);
    app.hangarFx.ring(0, 0, 0.6, 3.4, 0.3, m.pal.G, 2, 0.36);
  } else {
    app.hangarFx._stars(0, fy, 0, 9, 1.3);
    app.hangarFx._confetti(0, fy + 0.4, 0, 8, 4);
    app.hangarFx.ring(0, 0, 0.6, 3.4, 0.3, 0xffc0dc, 1.6, 0.36);
  }
  app.ui.renderHub();
}

/** @param {any} app @param {string} id */
export function buyMod(app, id) {
  const s = app.save, m = MODS[id];
  if (!m) return false;
  if (s.owned.includes(id)) return true;
  if (s.scrap < m.price) {
    app.audio.play('error');
    app.ui.toast(tx(['Not enough coins!', 'INSUFFICIENT SCRAP']));
    return false;
  }
  s.scrap -= m.price;
  s.owned.push(id);
  app.audio.play('buy');
  return true;
}

/** @param {any} app @param {string} id */
export function pickPilotAction(app, id) {
  if (!buyMod(app, id)) return;
  app.save.pilot = id;
  app.audio.play('equip');
  app.saveNow();
  app.ui.renderHub();
}

/** @param {any} app @param {string} id */
export function toggleExtAction(app, id) {
  const s = app.save;
  if (s.exts.includes(id)) {
    s.exts = s.exts.filter((e) => e !== id);
    app.audio.play('click', { pitch: 0.7 });
  } else {
    if (s.owned.includes(id) && s.exts.length >= extSlots(s.loadout)) {
      app.audio.play('error');
      app.ui.toast(tx(['All your pockets are full. Take one out first, or wear a bigger body.', 'ALL SOCKETS IN USE']));
      return;
    }
    if (!buyMod(app, id)) return;
    if (s.exts.length < extSlots(s.loadout)) {
      s.exts.push(id);
      app.audio.play('equip');
    } else {
      app.ui.toast(tx(['Bought! Take one out to make room.', 'ACQUIRED // NO FREE SOCKET']));
    }
  }
  app.saveNow();
  app.ui.renderHub();
}

/** @param {any} app @param {string | null} slot @param {string | null} [id] */
export function previewPartAction(app, slot, id) {
  const lo = id && slot ? { ...app.save.loadout, [slot]: id } : app.save.loadout;
  const key = JSON.stringify(lo);
  if (key === app.previewKey) return;
  app.previewKey = key;
  slices.clear('preview');
  if (app.hold || canLoadoutFast(app.showMech, lo)) {
    applyLoadoutFast(app.showMech, lo);
    return;
  }
  const paint = { ...app.save.paint };
  slices.add(function* () {
    const m = new Mech(lo, paint, { defer: true });
    yield* m.buildSteps();
    if (app.previewKey !== key || app.state !== 'hub') {
      m.dispose();
      return;
    }
    for (let i = 0; i < 5; i++) {
      m.update(0, { x: 0, z: 0, y: 0, heading: app.turn || 0, aim: app.turn || 0, vx: 0, vz: 0 });
      yield;
      if (app.previewKey !== key || app.state !== 'hub') {
        m.dispose();
        return;
      }
    }
    const old = app.showMech;
    const par = old && old.root ? old.root.parent : (app.hangar ? app.hangar.anchor : null);
    if (par) {
      if (old && old.root) par.remove(old.root);
      par.add(m.root);
    }
    if (old) old.dispose();
    m.deferWires = true;
    app.showMech = m;
    app._mechs[Theme.name] = { m, key: '' };
  }, { label: 'preview', owner: 'preview', priority: 2 });
}

/** @param {any} app @param {string} k @param {number} c */
export function setPaintAction(app, k, c) {
  if ((k !== 'A' && k !== 'B' && k !== 'G') || typeof c !== 'number' || !Number.isInteger(c) || c < 0 || c > 0xffffff) return;
  app.save.paint[k] = c;
  app.saveNow();
  app.showMech.setPaint(app.save.paint);
  if (app._mechs[Theme.name]) app._mechs[Theme.name].key = app._mechKey();
  app.audio.play('equip');
}
