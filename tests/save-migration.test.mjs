// @ts-check
// Save migration checks. Run: node tests/save-migration.test.mjs
import assert from 'node:assert/strict';
import { migrate, freshSave, SAVE_VERSION, DEFAULT_BINDS } from '../src/core/save.js';
import { DEFAULT_LOADOUT, PARTS, SLOTS, extSlots } from '../src/mech/parts.js';
import { DEFAULT_PILOT } from '../src/mech/mods.js';

let n = 0;
const t = (name, f) => { f(); n++; console.log('ok  ' + name); };
const validLoadout = (lo) => { assert.deepEqual(Object.keys(lo).sort(), Object.keys(DEFAULT_LOADOUT).sort()); for (const k of SLOTS) assert.ok(PARTS[lo[k]], k + ' -> ' + lo[k]); assert.equal(lo.back, undefined); };

t('garbage becomes a fresh save', () => { for (const g of [null, undefined, 3, 'x', [], { loadout: 7, owned: 'no', settings: [] }]) { const s = migrate(g); validLoadout(s.loadout); assert.equal(s.v, SAVE_VERSION); assert.equal(s.pilot, DEFAULT_PILOT); } });

t('v1: single back slot moves to the left pack', () => {
  const s = migrate({ scrap: 900, owned: ['b_missile', 'w_cannon'], loadout: { head: 'head_std', core: 'core_std', arms: 'arms_std', legs: 'legs_biped', wl: 'w_cannon', wr: 'w_auto', back: 'b_missile' }, settings: { volume: 0.2 } });
  validLoadout(s.loadout);
  assert.equal(s.loadout.bl, 'b_missile'); assert.equal(s.loadout.br, 'b_none'); assert.equal(s.loadout.wl, 'w_cannon');
  assert.equal(s.scrap, 900); assert.equal(s.settings.volume, 0.2); assert.equal(s.settings.shake, 1);
  assert.equal(s.settings.diff, 1); assert.equal(migrate({ settings: { diff: 2 } }).settings.diff, 2); assert.equal(migrate({ settings: { diff: 'max' } }).settings.diff, 1); // difficulty: standard unless a valid choice was saved
  assert.equal(s.settings.gore, 2); // an old save gets the full war-layer remains; a saved choice is kept, nonsense is not
  assert.equal(migrate({ settings: { gore: 0 } }).settings.gore, 0); assert.equal(migrate({ settings: { gore: 1 } }).settings.gore, 1); assert.equal(migrate({ settings: { gore: 'lots' } }).settings.gore, 2);
  assert.equal(s.settings.arrive, 1); assert.equal(migrate({ settings: { arrive: 0 } }).settings.arrive, 0); assert.equal(migrate({ settings: { arrive: 'x' } }).settings.arrive, 1); // arrival sequences: full unless the player chose short
  assert.deepEqual(s.settings.binds, DEFAULT_BINDS);
});

t('v2: left/right packs kept, new slots filled with defaults', () => {
  const s = migrate({ owned: ['b_missile'], loadout: { head: 'head_std', core: 'core_std', arms: 'arms_std', legs: 'legs_biped', wl: 'w_auto', wr: 'w_auto', bl: 'b_none', br: 'b_missile' } });
  validLoadout(s.loadout);
  assert.equal(s.loadout.br, 'b_missile');
  for (const k of ['sl', 'sr', 'ml', 'mr', 'dash', 'tune', 'perk', 'pattern', 'flair']) assert.equal(s.loadout[k], DEFAULT_LOADOUT[k]);
});

t('unknown and unowned parts fall back to defaults', () => {
  const s = migrate({ owned: ['not_a_part'], loadout: { ...DEFAULT_LOADOUT, head: 'head_gone', wl: 'w_cannon', junk: 'x' } });
  validLoadout(s.loadout);
  assert.equal(s.loadout.head, 'head_std'); assert.equal(s.loadout.wl, 'w_auto'); // w_cannon exists but is not owned
  assert.ok(!s.owned.includes('not_a_part'));
});

t('extensions are trimmed to what the body can hold', () => {
  const ids = ['x_cool', 'x_energy', 'x_magnet', 'x_split', 'x_pierce'];
  const s = migrate({ owned: ids, exts: [...ids, 'x_nope'] });
  assert.ok(s.exts.length <= extSlots(s.loadout)); assert.ok(!s.exts.includes('x_nope'));
});

t('saved builds with the old back slot are repaired', () => {
  const s = /** @type {any} */ (migrate({ builds: [{ loadout: { head: 'head_std', back: 'b_missile' }, exts: ['x_cool', 'zzz'] }, 'bad', null] }));
  validLoadout(s.builds[0].loadout); assert.equal(s.builds[0].loadout.bl, 'b_missile'); assert.deepEqual(s.builds[0].exts, ['x_cool']);
  assert.equal(s.builds[1], null);
});

t('an old war-layer save counts as past the break', () => { assert.equal(migrate({ theme: 'horror' }).broke, true); assert.equal(migrate({ seen: { m5_post: true } }).broke, true); assert.equal(migrate({}).broke, false); });

t('key binds: bad entries dropped, missing ones restored', () => {
  const s = migrate({ settings: { binds: { dash: 'ShiftRight', bogus: 'KeyZ', vent: 5 } } });
  assert.equal(s.settings.binds.dash, 'ShiftRight'); assert.equal(s.settings.binds.vent, 'KeyR'); assert.equal(s.settings.binds.bogus, undefined);
});

t('outfit names and the seen-parts list: kept when valid, cleaned when not', () => {
  const s = /** @type {any} */ (migrate({ builds: [{ loadout: {}, name: '  Sunday best with far too long a name  ' }, { loadout: {}, name: 7 }], seenParts: ['w_auto', 'nope', 'w_auto'] }));
  assert.equal(s.builds[0].name, 'Sunday best with far t'); assert.equal(s.builds[1].name, undefined);
  assert.deepEqual(s.seenParts, ['w_auto']); assert.equal(migrate({ seenParts: 'x' }).seenParts, null);
});

t('mission records keep the side-objective marker', () => {
  const s = migrate({ missions: { m2: { cleared: true, best: 95, side: true }, m3: { cleared: true, best: 120 } } });
  assert.equal(s.missions.m2.side, true); assert.equal(s.missions.m2.best, 95); assert.ok(!s.missions.m3.side);
});

t('level charts and the cleared-difficulty marker: kept when well formed, dropped when not', () => {
  const s = migrate({ survey: { m2: { t: [1, 2, 3, 4], g: [[5, 6, 1], ['x', 2], [7, 8, 0]], o: [[1, 1]], s: [3, 4], sn: ['Find it', 'FIND IT'], mb: [9, 9, 1], sp: ['chase', 7] }, m3: 'junk', nope: { t: [1, 2, 3, 4] }, m4: { t: [1, 2], sn: ['a'] } }, missions: { m2: { cleared: true, best: 9, diff: 2 }, m3: { cleared: true, best: 9, diff: 7 } } });
  assert.deepEqual(s.survey.m2, { t: [1, 2, 3, 4], g: [[5, 6, 1], [7, 8, 0]], o: [[1, 1]], s: [3, 4], mb: [9, 9, 1], sn: ['Find it', 'FIND IT'], sp: ['chase'] });
  assert.equal(s.survey.m3, undefined); assert.equal(s.survey.nope, undefined); assert.equal(s.survey.m4.t, null); assert.equal(s.survey.m4.sn, null);
  assert.equal(s.missions.m2.diff, 2); assert.equal(s.missions.m3.diff, undefined);
  assert.deepEqual(migrate({}).survey, {});
});

t('plain stat names default off and the kitchen walkthrough flags survive', () => {
  const s = migrate({ settings: { volume: 0.2 }, tut: { hangarHint: true, hangarTour: true } });
  assert.equal(s.settings.plain, 0); assert.equal(s.settings.volume, 0.2); assert.equal(s.tut.hangarTour, true); assert.equal(s.tut.hangarHint, true);
  assert.equal(migrate({ settings: { plain: 1 } }).settings.plain, 1);
  // the one-time "past 100% is allowed, but slower" note on the build screen: unset on a new or old save, kept once shown
  assert.equal(migrate({}).tut.overHint, undefined); assert.equal(migrate({ tut: { hangarTour: true } }).tut.overHint, undefined); assert.equal(migrate({ tut: { overHint: true } }).tut.overHint, true);
  assert.equal(migrate({}).recovered, 0); assert.equal(migrate({ recovered: 7.4 }).recovered, 7); assert.equal(migrate({ recovered: 'lots' }).recovered, 0);
});

t('a save from an older telling of the story keeps its progress and hears the story again', () => {
  const old = migrate({ scrap: 4200, owned: [], missions: { m1: { cleared: true }, m10: { cleared: true } }, seen: { intro: true, m1: true, m5_post: true, m10_post: true }, finished: true, theme: 'horror' });
  assert.equal(old.scrap, 4200); assert.equal(old.missions.m10.cleared, true); assert.equal(old.broke, true); // parts, coins, missions and the reached layer stay
  assert.deepEqual(old.seen, {}); assert.equal(old.finished, false); assert.equal(old.story, freshSave().story); // scenes and the ending play again
  const cur = migrate({ story: freshSave().story, seen: { intro: true }, finished: true });
  assert.equal(cur.seen.intro, true); assert.equal(cur.finished, true); // a save already on this telling is left alone
});

t('effects volume: older saves get the default, bad values are clamped', () => {
  assert.equal(migrate({ settings: { volume: 0.3, music: 0.2 } }).settings.fx, 0.7);
  assert.equal(migrate({ settings: { fx: 0.25 } }).settings.fx, 0.25); assert.equal(migrate({ settings: { fx: 9 } }).settings.fx, 1); assert.equal(migrate({ settings: { fx: 'loud' } }).settings.fx, 0.7);
});

t('comfort and controller settings: older saves get defaults, bad values are cleaned', () => {
  const o = migrate({ settings: { volume: 0.3 } }).settings;
  assert.equal(o.cb, 0); assert.equal(o.fringe, 1); assert.equal(o.captions, 0); assert.equal(o.assist, 1); assert.equal(o.rumble, 1); assert.equal(o.padDz, 0.22); assert.deepEqual(o.padBinds, {});
  const b = migrate({ settings: { cb: 'yes', fringe: 0, rumble: 7, padDz: 3, padSens: 'x', padBinds: { dash: 4, vent: 'B', special: 99 } }, met: ['x'], tut: { fire: true } });
  assert.equal(b.settings.cb, 0); assert.equal(b.settings.fringe, 0); assert.equal(b.settings.rumble, 1); assert.equal(b.settings.padDz, 0.5); assert.equal(b.settings.padSens, 1); assert.deepEqual(b.settings.padBinds, { dash: 4 });
  assert.deepEqual(b.met, {}); assert.equal(b.tut.fire, true);
  assert.equal(migrate({ met: { grunt: 1 } }).met.grunt, 1); // the field guide's list survives
  assert.ok('interact' in migrate({}).settings.binds && 'pause' in migrate({}).settings.binds); // the newer actions have keys
});

t('tail and mantle slots: older saves get empty mounts, owned ones are kept, unowned ones are dropped', () => {
  const old = migrate({ v: 5, owned: ['tl_paddle'], loadout: { ...DEFAULT_LOADOUT, tail: undefined, mantle: undefined } });
  validLoadout(old.loadout); assert.equal(old.loadout.tail, 'tl_none'); assert.equal(old.loadout.mantle, 'mt_none');
  const worn = migrate({ v: 5, owned: ['tl_paddle'], loadout: { ...DEFAULT_LOADOUT, tail: 'tl_paddle', mantle: 'mt_goose' } });
  assert.equal(worn.loadout.tail, 'tl_paddle'); assert.equal(worn.loadout.mantle, 'mt_none');
  assert.ok(freshSave().owned.includes('tl_none') && freshSave().owned.includes('mt_none'));
});

t('hat and flair split: older saves wearing a hat in flair move it to hat and keep ownership', () => {
  const old = migrate({ v: 5, owned: ['f_chef', 'f_flag'], loadout: { ...DEFAULT_LOADOUT, hat: undefined, flair: 'f_chef' }, builds: [{ loadout: { ...DEFAULT_LOADOUT, hat: undefined, flair: 'f_straw' } }] });
  validLoadout(old.loadout);
  assert.equal(old.loadout.hat, 'f_chef');
  assert.equal(old.loadout.flair, 'f_none');
  assert.ok(old.owned.includes('f_chef') && old.owned.includes('h_none'));
  const b0 = /** @type {any} */ (old.builds[0]);
  assert.equal(b0.loadout.hat, 'f_straw');
  assert.equal(b0.loadout.flair, 'f_none');
});

t('toppings: older saves get the three starters and no picks; picks are limited to three owned, known ones', () => {
  const old = migrate({ v: 5 }); assert.deepEqual(old.topPick, []); assert.ok(old.tops.includes('tp_egg') && old.tops.includes('dr_brew') && old.tops.includes('sd_cracker'));
  const s = migrate({ v: 5, tops: ['tp_butter', 'nope'], topPick: ['tp_butter', 'tp_butter', 'tp_truffle', 'dr_brew', 'sd_cracker', 'tp_egg'] });
  assert.ok(!s.tops.includes('nope')); assert.deepEqual(s.topPick, ['tp_butter', 'dr_brew', 'sd_cracker']);
});

t('a current save round-trips unchanged', () => { const f = freshSave(); assert.deepEqual(migrate(JSON.parse(JSON.stringify(f))), f); });

// ---- storage: slots, backups, export and import (a small stand-in for localStorage) ----
{
  const S = await import('../src/core/save.js');
  const mem = new Map(); let refuse = false;
  /** @type {any} */ (globalThis).localStorage = { getItem: (k) => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => { if (refuse) throw new Error('quota'); mem.set(k, String(v)); }, removeItem: (k) => { mem.delete(k); } };
  const KEY = 'harvest-protocol-save-v1';

  t('mission records: unknown ids and junk fields are dropped, good ones kept', () => {
    const s = migrate({ missions: { m1: { cleared: 1, best: 42.5, side: 1, diff: 2, junk: 'x' }, m99: { cleared: true }, m3: 'nope', m10: { cleared: false, best: 'fast', diff: 7 } } });
    assert.deepEqual(s.missions, { m1: { cleared: true, best: 42.5, side: true, diff: 2 }, m10: { cleared: false, best: 0 } });
  });

  t('a corrupt save is kept under a backup key and reported, not silently replaced', () => {
    mem.clear(); S.SAVE_STATUS.corrupt = false; mem.set(KEY, '{"scrap": 900, "owned": [');
    const s = S.loadSave(0);
    assert.equal(s.scrap, freshSave().scrap); assert.equal(S.SAVE_STATUS.corrupt, true); assert.equal(mem.get(KEY + '-corrupt'), '{"scrap": 900, "owned": [');
  });

  t('a save from a newer build is backed up before this build rewrites it', () => {
    mem.clear(); S.SAVE_STATUS.newer = false; const raw = JSON.stringify({ v: 99, scrap: 4321, futureField: [1, 2, 3] }); mem.set(KEY, raw);
    const s = S.loadSave(0);
    assert.equal(s.scrap, 4321); assert.equal(s.v, SAVE_VERSION); assert.equal(S.SAVE_STATUS.newer, true); assert.equal(mem.get(KEY + '-newer'), raw);
  });

  t('a refused write is reported, and a later good write succeeds', () => {
    mem.clear(); S.SAVE_STATUS.writeFailed = false; refuse = true;
    assert.equal(S.writeSave(freshSave(), 0), false); assert.equal(S.SAVE_STATUS.writeFailed, true);
    refuse = false; assert.equal(S.writeSave(freshSave(), 0), true);
  });

  t('three slots are independent; wipe clears one slot and the loose keys beside it', () => {
    mem.clear();
    const a = freshSave(); a.scrap = 111; const b = freshSave(); b.scrap = 222;
    S.writeSave(a, 0); S.writeSave(b, 2); mem.set('hp.ui.mission', 'm4');
    assert.equal(S.loadSave(0).scrap, 111); assert.equal(S.loadSave(1).scrap, freshSave().scrap); assert.equal(S.loadSave(2).scrap, 222);
    const info = /** @type {any} */ (S.slotInfo()); assert.equal(info[0].scrap, 111); assert.equal(info[1], null); assert.equal(info[2].scrap, 222);
    S.setSlot(2); assert.equal(S.currentSlot(), 2); assert.equal(S.loadSave().scrap, 222); S.setSlot(0);
    S.wipeSave(0); assert.equal(mem.has(KEY), false); assert.equal(mem.has('hp.ui.mission'), false); assert.equal(S.loadSave(2).scrap, 222);
  });

  t('export and import round-trip; UTF-8 outfit names and deployKey survive; junk is refused with a message', () => {
    const f = freshSave(); f.scrap = 777; f.missions.m2 = { cleared: true, best: 61 };
    f.builds[0] = { loadout: { ...DEFAULT_LOADOUT }, paint: { ...f.paint }, pilot: DEFAULT_PILOT, exts: [], name: 'Crème Brûlée ★' };
    f.settings.deployKey = 0;
    const line = S.exportSave(f); assert.ok(line.startsWith('HP1:'));
    const round = S.importSave(line);
    assert.deepEqual(round, migrate(JSON.parse(JSON.stringify(f))));
    assert.equal(round.builds[0]?.name, 'Crème Brûlée ★');
    assert.equal(round.settings.deployKey, 0);
    assert.equal(migrate({ settings: { deployKey: 'nope' } }).settings.deployKey, undefined);
    assert.equal(migrate({ settings: { deployKey: 1 } }).settings.deployKey, 1);
    assert.equal(S.importSave(JSON.stringify(f)).scrap, 777); // plain JSON is accepted too
    for (const bad of ['', 'hello', 'HP1:not-base64!!', '[1,2,3]', '{"x":1}']) assert.throws(() => S.importSave(bad), /save|import/i);
  });

  t('rewards claimed, challenge cards and second service survive, and junk in them is dropped', () => {
    const f = freshSave(); assert.deepEqual(f.claims, {}); assert.deepEqual(f.cards, {}); assert.deepEqual(f.second, { on: false, cleared: {} });
    const old = migrate({ v: 4, scrap: 4321, owned: ['w_auto'] }); assert.deepEqual(old.claims, {}); assert.equal(old.second.on, false); assert.equal(old.scrap, 4321); // an older save keeps its coins and gains empty lists
    const m = migrate({ missions: { m10: { cleared: true, best: 200 } }, claims: { m1: ['clear', 'clear', 7, 'par'], m99: ['clear'], m2: 'x' }, cards: { m3: ['par'], zz: ['par'] }, second: { on: true, cleared: { m1: true, m2: 'yes', q: true } } });
    assert.deepEqual(m.claims, { m1: ['clear', 'par'], m2: [] }); assert.deepEqual(m.cards, { m3: ['par'] }); assert.deepEqual(m.second, { on: true, cleared: { m1: true } });
    assert.equal(migrate({ second: { on: true } }).second.on, false); // second service cannot be on before mission 10 is cleared
  });

  t('the version is stamped and has been bumped for this shape', () => { assert.ok(SAVE_VERSION >= 5); assert.equal(migrate({ v: 2 }).v, SAVE_VERSION); });

  t('HP-H1 & HP-H2: crafted HP1 import XSS payloads in settings and paint are strictly sanitized', () => {
    const xss = '"><img src=x onerror=alert(1)>';
    const crafted = {
      v: SAVE_VERSION,
      scrap: 500,
      owned: ['w_auto'],
      settings: {
        volume: xss,
        music: '1" onmouseover="alert(1)',
        shake: xss,
        fx: '0.5" autofocus onfocus="alert(1)',
        speed: xss,
        text: xss,
        fxq: xss,
        calm: xss,
        calmFlash: xss,
        calmWarp: xss,
        plain: xss,
        injectedKey: xss,
      },
      paint: { A: 'red" onmouseover="alert(1)', B: '#123456;background:url(x)', G: '#00ff88', extra: xss },
      builds: [{ loadout: { ...DEFAULT_LOADOUT }, paint: { A: xss, B: -1, G: 0x1000000 } }],
    };
    const encoded = 'HP1:' + Buffer.from(JSON.stringify(crafted), 'utf8').toString('base64');
    const s = S.importSave(encoded);
    assert.equal(s.settings.volume, 0.7);
    assert.equal(s.settings.music, 0.6);
    assert.equal(s.settings.shake, 1);
    assert.equal(s.settings.fx, 0.7);
    assert.equal(s.settings.speed, 1);
    assert.equal(s.settings.text, 1);
    assert.equal(s.settings.fxq, 2);
    assert.equal(s.settings.calm, 0);
    assert.equal(s.settings.calmFlash, 0);
    assert.equal(s.settings.calmWarp, 0);
    assert.equal(s.settings.plain, 0);
    assert.equal(/** @type {any} */ (s.settings).injectedKey, undefined);
    // Clamped finite values work cleanly
    const clamped = migrate({ settings: { volume: -5, music: 9, shake: 99 } });
    assert.equal(clamped.settings.volume, 0);
    assert.equal(clamped.settings.music, 1);
    assert.equal(clamped.settings.shake, 1.5);
    // Paint accepts strict #RRGGBB hex strings (converted to 24-bit int) and valid 24-bit ints, rejecting everything else
    assert.equal(s.paint.A, freshSave().paint.A);
    assert.equal(s.paint.B, freshSave().paint.B);
    assert.equal(s.paint.G, 0x00ff88);
    assert.equal(/** @type {any} */ (s.paint).extra, undefined);
    assert.deepEqual(s.builds[0]?.paint, freshSave().paint);
  });
}

console.log(n + ' save migration checks passed');
