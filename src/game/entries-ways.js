// @ts-check
// Registers the vehicle, level and story entrances with the entry registry (entries.js). One thin method per id: the
// work is in game.ways (entries-kit.js) and the three files that fill it. Importing this file is all battle.js does.
import { registerEntry } from './entries.js';
import { report } from '../core/report.js';
import { Ways } from './entries-kit.js';
import { registerLevel } from './entries-level.js';
import { registerStory } from './entries-story.js';
import { registerVeh } from './entries-veh.js';
import { WAY_TEXT } from '../data/entryways.js';

// id: { cost (rarity: the chooser divides the score by it), near (may bring a group called to a spot), leadK }
const IDS = {
  door: { near: true }, lift: { cost: 1.1 }, burrow: { cost: 1.1 }, hatch: { cost: 1.1 }, breach: { cost: 1.1 }, climb: {}, pad: { cost: 1.2 }, gate: {}, roof: { cost: 1.1 }, disguise: {},
  cake: {}, fabricator: { cost: 1.1 }, barrel: { cost: 1.1 }, trunk: { cost: 1.1 }, tap: {}, remains: { cost: 1.2 }, flare: { cost: 1.5 }, raise: {},
  carrier: {}, van: {}, boat: {}, float: { cost: 1.3 }, gondola: { cost: 1.2 }, trolley: { cost: 1.1 }, rider: { cost: 1.2 }, peel: { cost: 1.3 }, tram: { near: true }, crawler: {},
};

let first = true;
for (const id in IDS) {
  const meta = IDS[id], T = WAY_TEXT[id];
  const m = {
    id, kinds: ['ground'], near: !!meta.near, cost: meta.cost || 1, leadK: meta.leadK || 1,
    sites: (g, group, near) => (g.ways ? g.ways.sites(id, group, near) : []),
    fits: (P, group, g) => (g.ways ? g.ways.fit(id, P, group) : 0),
    plan: (group, site, ctx) => (ctx.g.ways ? ctx.g.ways.run(id, group, site, ctx) : null),
    tick(seq, dt, ctx) { const W = ctx.g.ways, r = seq.data.run; if (!W || !r) return; r.update(dt); W.pump(dt); },
    busy: (seq) => !!(seq.data.run && !seq.data.run.done),
    end(seq) { const r = seq.data.run; if (r && !r.done) r.finish(true); },
  };
  if (T) m.text = { say: T[0], big: T[1] };
  if (first) { // one of them makes the battle's set: every prop and fixture, behind the loading screen
    first = false;
    m.setup = (game) => { const t0 = performance.now(), W = new Ways(game); W.stats.setupMs = 0; for (const [tag, reg] of /** @type {const} */ ([['level', registerLevel], ['story', registerStory], ['veh', registerVeh]])) { try { reg(W); } catch (e) { report('ways:register:' + tag, e); } } W.setup(); W.stats.setupMs = Math.round(performance.now() - t0); };
    m.dispose = (game) => { if (game.ways) game.ways.dispose(); };
  }
  registerEntry(m);
}
