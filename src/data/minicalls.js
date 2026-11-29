// @ts-check
// A mini-boss's company: who comes in with it when it wakes, and who it keeps sending for while it stands.
// Pure data: src/game/miniboss.js copies each row onto its mini-boss (MINIBOSSES[id].escort / .every / .group / .cap) and
// tests/balance-sim.mjs reads the same rows. The rule the player learns: defeat the leader and the queue stops.
//
//   escort  [[type, count] ...]   lands round it as it unfolds, formed as its squad with it as leader. Once per mission.
//   every   seconds between calls while it is in the fight (Standard; see CALLS.diff)
//   group   [[[type, count] ...] ...]  the groups it sends for, used in turn. Keep one to two or three ordinary frames or a handful of swarm.
//   cap     most called frames alive at once (swarm bodies are held by the director's swarm cap instead)
// A row left null is off: that mini-boss stands alone, as before.
// Everyone called is `soft` (data/tough.js: a fifth of the sturdier-frame increase), never counts toward a mission's objective,
// and always stays inside the director's frame budget (it waits when there is no room, and while a mission wave is arriving).
export const CALLS = {
  first: 3.5,      // seconds after it wakes before the first call (at 5, a player going straight for it often saw one call in the whole fight)
  soft: { escort: false, recruits: false }, // data/tough.js `soft` (a fifth of the sturdier-frame increase). Off: at a fifth, the test bot cleared a recruit in under a second and the calls were no pressure at all
  tell: 1.8,       // seconds it rings / sounds the horn before the group sets out (the cue on the mini-boss itself)
  retry: 1.5,      // when a call has to wait (no room, cap reached, a mission wave arriving) it looks again after this long
  waveGap: 7,      // no call within this many seconds of a mission wave being announced
  dismay: 1.4,     // seconds everyone it called staggers when it falls
  pay: 0.5,        // share of a called hostile's usual coins
  payCap: 0.12,    // most the called can drop in one mission, as a share of the mission's listed reward (then they drop nothing)
  // by difficulty setting (Gentle, Standard, Spicy): the gap between calls is multiplied by `every`, head counts and the cap by `n`
  diff: [{ every: 1.35, n: 0.75 }, { every: 1, n: 1 }, { every: 0.8, n: 1.25 }],
};

export const MINI_CALLS = {
  // the first mission: a bunch at the door, then two or three at a time for as long as The Greeter is ringing
  // (the escort is four frames of the budget on purpose: with five, a post waking nearby left no room and its calls waited out the whole fight)
  m1: { escort: [['grunt', 4], ['swarm', 8]], every: 12, group: [[['grunt', 2]], [['swarm', 5]], [['grunt', 1], ['drone', 2]]], cap: 5 },
  // off for now: these fights were balanced with the mini-boss alone. Turn one on by copying the m1 row and using kinds from that mission's `threats`.
  m2: null, m3: null, m4: null, m5: null, m6: null, m7: null, m8: null, m9: null, m10: null,
};
