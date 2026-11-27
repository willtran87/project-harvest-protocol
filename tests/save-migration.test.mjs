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
  const s = migrate({ builds: [{ loadout: { head: 'head_std', back: 'b_missile' }, exts: ['x_cool', 'zzz'] }, 'bad', null] });
  validLoadout(s.builds[0].loadout); assert.equal(s.builds[0].loadout.bl, 'b_missile'); assert.deepEqual(s.builds[0].exts, ['x_cool']);
  assert.equal(s.builds[1], null);
});

t('an old war-layer save counts as past the break', () => { assert.equal(migrate({ theme: 'horror' }).broke, true); assert.equal(migrate({ seen: { m5_post: true } }).broke, true); assert.equal(migrate({}).broke, false); });

t('key binds: bad entries dropped, missing ones restored', () => {
  const s = migrate({ settings: { binds: { dash: 'ShiftRight', bogus: 'KeyZ', vent: 5 } } });
  assert.equal(s.settings.binds.dash, 'ShiftRight'); assert.equal(s.settings.binds.vent, 'KeyR'); assert.equal(s.settings.binds.bogus, undefined);
});

t('a current save round-trips unchanged', () => { const f = freshSave(); assert.deepEqual(migrate(JSON.parse(JSON.stringify(f))), f); });

console.log(n + ' save migration checks passed');
