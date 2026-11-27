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
  const b = rebindKey(DEFAULT_BINDS, 'dash', 'ShiftLeft'), m = buildKeyMap(b);
  ok(b.dash === 'ShiftLeft' && logical(m, 'ShiftLeft') === 'Space', 'rebound key produces the action');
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

console.log(n + ' key binding checks passed');
