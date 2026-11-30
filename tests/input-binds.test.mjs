// @ts-check
// Key binding logic: run with `node tests/input-binds.test.mjs`.
import { buildKeyMap, rebindKey, BIND_DEFAULTS, RESERVED_KEYS } from '../src/core/input.js';
import { DEFAULT_BINDS } from '../src/core/save.js';

let n = 0;
const ok = (cond, msg) => { if (!cond) { console.error('FAIL ' + msg); process.exit(1); } n++; console.log('ok  ' + msg); };
const logical = (map, code) => (code in map ? map[code] : code);

ok(JSON.stringify(BIND_DEFAULTS) === JSON.stringify(DEFAULT_BINDS), 'input defaults match the save defaults');
ok(Object.keys(buildKeyMap(DEFAULT_BINDS)).length === 0, 'default binds need no mapping');
ok(Object.keys(buildKeyMap(undefined)).length === 0, 'missing binds behave as defaults');

{ // a plain rebind: the new key acts, the old one does nothing
  const b = rebindKey(DEFAULT_BINDS, 'dash', 'ShiftRight'), m = buildKeyMap(b);
  ok(b.dash === 'ShiftRight' && logical(m, 'ShiftRight') === 'Space', 'rebound key produces the action');
  ok(logical(m, 'Space') === null, 'the old key is released');
  ok(logical(m, 'KeyW') === 'KeyW', 'untouched keys keep their meaning');
}
{ // taking a key another action holds swaps the two
  const b = rebindKey(DEFAULT_BINDS, 'dash', 'KeyF'), m = buildKeyMap(b);
  ok(b.dash === 'KeyF' && b.special === 'Space', 'conflict swaps the two actions');
  ok(logical(m, 'KeyF') === 'Space' && logical(m, 'Space') === 'KeyF', 'both swapped keys work');
  ok(new Set(Object.values(b)).size === Object.keys(b).length, 'no two actions share a key after a swap');
}
{ // a chain of rebinds never leaves an action without a key or two actions on one key
  let b = { ...DEFAULT_BINDS };
  for (const [a, c] of [['up', 'ArrowUp'], ['dash', 'KeyW'], ['vent', 'Space'], ['packL', 'KeyR'], ['up', 'KeyQ'], ['special', 'ArrowUp']]) b = rebindKey(b, a, c);
  const m = buildKeyMap(b), vals = Object.values(b);
  ok(new Set(vals).size === vals.length, 'chained rebinds stay one key per action');
  ok(Object.entries(b).every(([a, c]) => logical(m, c) === DEFAULT_BINDS[a]), 'every action is reachable through its bound key');
  const freed = Object.values(DEFAULT_BINDS).filter((c) => !vals.includes(c));
  ok(freed.every((c) => logical(m, c) === null), 'default keys no longer bound do nothing');
}
{ // binding an action back to its own key, and resetting
  const b = rebindKey(rebindKey(DEFAULT_BINDS, 'vent', 'KeyV'), 'vent', 'KeyR');
  ok(JSON.stringify(b) === JSON.stringify(DEFAULT_BINDS) && Object.keys(buildKeyMap(b)).length === 0, 'rebinding back restores the defaults');
  ok(rebindKey(DEFAULT_BINDS, 'dash', 'Space').dash === 'Space', 'binding a key to the action that already has it is harmless');
}
ok(RESERVED_KEYS.every((c) => rebindKey(DEFAULT_BINDS, 'dash', c) === null), 'reserved keys are refused');
ok(rebindKey(DEFAULT_BINDS, 'nope', 'KeyZ') === null && rebindKey(DEFAULT_BINDS, 'dash', '') === null, 'unknown actions and empty codes are refused');
{ const src = { ...DEFAULT_BINDS }; rebindKey(src, 'dash', 'KeyF'); ok(JSON.stringify(src) === JSON.stringify(DEFAULT_BINDS), 'rebindKey does not mutate its input'); }

{ // interact, the two weapons and pause are actions too
  ok(['interact', 'fireL', 'fireR', 'pause'].every((a) => a in DEFAULT_BINDS), 'interact, both weapons and pause can be bound');
  ok(!RESERVED_KEYS.includes('KeyG') && !RESERVED_KEYS.includes('Escape'), 'the interact and pause keys are no longer reserved');
  const b = rebindKey(DEFAULT_BINDS, 'interact', 'KeyC'), m = buildKeyMap(b);
  ok(logical(m, 'KeyC') === 'KeyG' && logical(m, 'KeyG') === null, 'a rebound interact key reaches the game as its fixed code');
  const w = rebindKey(DEFAULT_BINDS, 'fireL', 'KeyJ'), wm = buildKeyMap(w);
  ok(logical(wm, 'KeyJ') === 'Mouse0' && logical(wm, 'Mouse0') === null && logical(wm, 'Mouse2') === 'Mouse2', 'a weapon can be put on a key; the other mouse button is untouched');
  const s = rebindKey(DEFAULT_BINDS, 'dash', 'Mouse2'), sm = buildKeyMap(s);
  ok(s.fireR === 'Space' && logical(sm, 'Mouse2') === 'Space' && logical(sm, 'Space') === 'Mouse2', 'a mouse button given to another action swaps with the weapon that had it');
  const p = rebindKey(DEFAULT_BINDS, 'pause', 'KeyP');
  ok(logical(buildKeyMap(p), 'KeyP') === 'Escape', 'pause can be moved');
}
{ // the gamepad table
  const { rebindPad, buildPadMap, PAD_DEFAULTS } = await import('../src/core/input.js');
  const m = buildPadMap(null);
  ok(m[2] === 'KeyG' && m[6] === 'Mouse0' && m[7] === 'Mouse2' && m[9] === 'Escape' && m[0] === 'Space', 'pad defaults: X interacts, triggers are the weapons, Start pauses, A dashes');
  const b = rebindPad(null, 'interact', 3), bm = buildPadMap(b);
  ok(b.interact === 3 && b.special === 2 && bm[3] === 'KeyG' && bm[2] === 'KeyF', 'a pad rebind swaps with the action that held the button');
  ok(new Set(Object.values(b)).size === Object.keys(PAD_DEFAULTS).length, 'no two pad actions share a button after a swap');
  ok(rebindPad(null, 'nope', 1) === null && rebindPad(null, 'dash', 99) === null, 'unknown pad actions and buttons are refused');
}

console.log(n + ' key binding checks passed');
