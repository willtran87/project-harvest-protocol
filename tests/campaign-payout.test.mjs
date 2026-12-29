// @ts-check
// Unit test for campaign mission-clear payout bonuses and repeat-clear rate.
// Intentionally does NOT import src/data/economy-apply.js so campaign-flow.js is verified
// to read canonical ECONOMY values directly rather than relying on legacy ECON defaults in save.js.
import assert from 'node:assert/strict';
import { ECONOMY } from '../src/data/economy.js';
import { ECON, freshSave } from '../src/core/save.js';
import { endMissionFlow } from '../src/game/campaign-flow.js';

/** @param {{ hpFrac: number, repeat?: boolean }} opts */
function runPayout({ hpFrac, repeat = false }) {
  const save = freshSave();
  save.scrap = 0;
  if (repeat) {
    save.missions.m1 = { cleared: true, best: 80, diff: 1 };
  }
  const mission = { id: 'm1', name: ['Test Order', 'TEST SORTIE'], reward: 1000, par: 60 };
  /** @type {any} */
  let shown = null;
  const app = {
    battle: { mission, cine: null, enemies: [], player: null, obj: null },
    save,
    lastMission: null,
    state: 'battle',
    hold: false,
    input: { captureKeys: true },
    audio: { stopLoops() {}, mood: 0, setMusic() {} },
    ui: {
      hideHud() {},
      /** @param {any} payload */
      showResult(payload) { shown = payload; },
    },
    saveNow() {},
    saveSoon() {},
  };
  const result = {
    win: true,
    time: 90, // over par so par bonus does not obscure health bonus checks
    hpFrac,
    stats: { scrap: 500, mess: 15, kills: 5 }, // mess in neutral range (7..39), scrap above fieldFloor
  };
  endMissionFlow(app, result);
  assert.ok(shown, 'showResult should be called');
  return { shown, save };
}

assert.ok(ECONOMY.flawless > ECONOMY.hull, 'canonical flawless bonus should exceed damaged hull bonus');
assert.equal(ECONOMY.repeat, 0.75, 'canonical repeat payout rate should be 75%');

const expectedFirstBase = Math.round(1000 * ECON.payout);
const expectedFlawlessBonus = Math.round(expectedFirstBase * ECONOMY.flawless);
const expectedHullBonus = Math.round(expectedFirstBase * ECONOMY.hull);

const flawless = runPayout({ hpFrac: 0.95 });
const damaged = runPayout({ hpFrac: 0.75 });
const lowHp = runPayout({ hpFrac: 0.40 });

const flawlessLine = flawless.shown.lines.find((/** @type {any} */ l) => l.k === 'Not a crumb out of place' || l.k === 'Flawless sortie');
const hullLine = damaged.shown.lines.find((/** @type {any} */ l) => String(l.k).startsWith('Spotless apron') || String(l.k).startsWith('Hull integrity'));

assert.ok(flawlessLine, 'flawless clear should include flawless bonus line');
assert.equal(flawlessLine.v, '+' + expectedFlawlessBonus);
assert.ok(hullLine, 'damaged 60-91% clear should include hull integrity bonus line');
assert.equal(hullLine.v, '+' + expectedHullBonus);
assert.ok(expectedFlawlessBonus > expectedHullBonus, 'flawless bonus must be greater than damaged hull bonus');
assert.ok(flawless.shown.total > damaged.shown.total, 'flawless clear total must exceed damaged clear total');
assert.equal(flawless.shown.total - lowHp.shown.total, expectedFlawlessBonus);
assert.equal(damaged.shown.total - lowHp.shown.total, expectedHullBonus);

const repeatRun = runPayout({ hpFrac: 0.40, repeat: true });
const expectedRepeatBase = Math.round(1000 * ECON.payout * ECONOMY.repeat);
const repeatLine = repeatRun.shown.lines.find((/** @type {any} */ l) => l.k === 'Repeat order' || l.k === 'Repeat sortie');
assert.ok(repeatLine, 'repeat clear should include repeat payout line');
assert.equal(repeatLine.v, '+' + expectedRepeatBase, 'repeat clear should pay canonical 75% rate, not legacy 60%');
assert.equal(repeatRun.shown.total, expectedRepeatBase + 500);

console.log('campaign payout ok');
