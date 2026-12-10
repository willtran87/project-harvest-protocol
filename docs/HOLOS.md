# Holos: the whole path, and what must hold at each step

The Giraffe (mission 5) fills the field with holo projections. A holo's journey from being called to being recycled runs
through six files and several clocks, and every review of a single change used to find another ordering problem. This page is
the map: read it before changing anything a holo passes through, and run `tests/holo-timeline.browser.mjs` after.

## The rules

1. **The ceiling.** Holos alive plus holos on their way in never exceed `holoCeiling(g)` (`src/game/holos.js`):
   `HOLO_CAP` (14), or on the Giraffe mission fewer if the pool holds fewer holo frames for this layer (on other missions,
   where holos are occasional, their frames are made on demand like any kind's). "On their way in" leaves out arrivals a
   held boss fight will not let land (`arriving(g)`; the Giraffe's data says `hold: false`, so on m5 every queued holo counts).
2. **Frames.** The ceiling never exceeds the holo frames the pool holds (`framepool.held('holo')`), and no holo frame is
   built on the spot during play (`frames.stats.late` stays put). On the Giraffe mission the pool builds `HOLO_CAP +
   HOLO_SPARE` (18) holo frames behind the loading screen and keeps them from eviction (`framepool.keep('holo')`).
3. **The frame budget.** Holos weigh a full frame each against the director's hard budget (`director.js`, 18;
   `docs/PERFORMANCE.md`). Nothing may push past it, and an arrival that does is sent back to the director's queue and comes
   in later somewhere else. A ring is therefore sized to the budget when it is cast. Ring records are marked on the ground at
   the cast (`rec.marked`), and the director never pulls a marked record out of the queue, as for a pod already falling: if
   something joins without asking during the flight (a summoned wingmate, a mini-boss waking), a far post stands down
   instead. An ordinary ring also leaves the director's margin (`BUDGET.margin`, 2) free; a set-piece ring may use it, since
   anything that has already landed or is falling in a pod cannot be cleared for it.
4. **Entrances.** Every holo arrives by an entry method (`entries.js`): ring holos are stamped `project` (with the same spawn
   flash an unannounced arrival gets); called groups get one from `entries.launch`.
5. **The set-piece rings.** The Berserk ring (50% hull, 12 holos) and the Meltdown ring (25%, 10) land whole and on their
   telegraphs. Room is made for them at the flash, half a second before the cast, and again at the cast (`makeRoomForRing`).
6. **Recalled is not defeated.** Holos and helpers a set piece takes off the field are marked `recalled` before `die(true)`:
   `Enemy.die` then pays nothing (no `onEnemyDeath`: no heal, combo, orb, coins or postcard), leaves no remains, sets off no
   cook-off and breaks no formation; they flicker out and their frames go back to the pool. A holo dropped while its
   entrance is running draws no projection beam (`project` draws the beam only when `release` finds its record).

## Where holos come from

| Source | Code | Path | Held under the ceiling by |
| --- | --- | --- | --- |
| The Giraffe's calls (every 6.8-12.5 s) | `bosses.js`, Giraffe.update | `spawnGroup` (soft) | `holoRoom` sizes the call; `capHolos` in `spawnGroup` |
| Ambient ring (phase 3+, few holos left) | `bosses.js` -> `spawnHoloRing` | direct to `g.pending` | `spawnHoloRing` sizing |
| Phase-two opener (5 holos) | `data/bosses.js` phase 2 `enter` | `k.spawn` -> `spawnGroup` | `capHolos` |
| Mirage attack, phase 2 | `data/bosses.js` `mirage.marks` | `k.spawn` -> `spawnGroup` | `holoSlots(10)`; `capHolos` |
| Mirage attack, phase 3+ | `data/bosses.js` -> `spawnHoloRing(7)` | direct to `g.pending` | `spawnHoloRing` sizing |
| The old projection state | `bosses.js`, `state === 'holo'` | `spawnGroup` | `capHolos` |
| Berserk ring (12) | `data/bosses.js` phase 3 beats | flash: `makeRoomForRing`; cast: `spawnHoloRing` | room made, then sized |
| Meltdown ring (10) | `data/bosses.js` phase 4 `enter` + beat | as Berserk | room made, then sized |
| m5 surges' `with` lists (4-6) | `data/hordes.js` -> `swarm.js` | `spawnGroup` (not soft) | `capHolos` |
| The director's queue | `director.js` release | `spawnGroup` | `capHolos` |

Everything except the rings goes through `battle.spawnGroup`, which trims holos with `capHolos` before anything else. The rings
write to `g.pending` themselves and size themselves.

## The path, step by step

1. **Called.** A source above asks for holos. `spawnGroup` trims the list to the room under the ceiling; the director then
   holds back whatever does not fit its frame budget (`director.hold`, its queue).
2. **Queued.** The group is planned by `entries.launch` (a staged record in `g.pending`, `t: 1e6`, until its entrance
   releases it), or, for a ring, pushed straight into `g.pending` with its delay, `entry: 'project'` and `on` (the flash).
3. **Budget check every tick.** If the field is over the director's budget, queued records go back to the director's queue
   (`director.js`, "The budget is a hard limit") and are sent in again later through `spawnGroup`. This is why rings are sized
   to the budget at cast: anything over it would be pulled out of the ring and land later as stray holos.
4. **Waiting for a frame.** Each queued arrival asks the pool for a free frame shortly before it lands (`framepool.hold`). If
   none is free it waits (and the pool gives refits of that kind extra time), up to `FRAMES.wait` (12 s); after that its frame
   is built on the spot and counted as late. The pool also builds frames in slices during play when more are queued than it
   holds (`framepool.tick`), up to `FRAMES.perType` (24).
5. **Lands.** `battle.js` takes the record out of `g.pending`, takes a frame (`framepool.take`), and calls `entries.arrived`,
   which stamps the entrance and runs `on`.
6. **Recycled.** A holo that dies, including one a set piece recalls (rule 6), hands its frame back at once
   (`mech.dispose` -> `framepool.give`); the frame is refitted in slices (`'fix'`) and is free again shortly after.
7. **Evicted?** When the pool is full and another kind needs a frame, `_evictIdle` frees idle frames of the kind with the most
   spare. Holo frames are exempt on the Giraffe mission (`keep`), so the ceiling stays backed by frames.

## The set pieces, in order

Berserk (hull crosses 50%; the transition lasts 3.1 s):
- 0 s: phase begins, `spdK` is set from the phase's `spd`, lower or higher (the Giraffe only uses it once `berserk` is set;
  `goBerserk` applies its own 1.35 / 1.45 only when the phase gives no `spd`).
- 0.35 s: `goBerserk` (flash, colours, speed) and `makeRoomForRing(12)`: every older holo is recycled, holos on their way in
  (pending, and in the director's queue) are dropped, the director clears its budget (`makeRoom`), and if the Giraffe's
  helpers still fill too much of it, the helpers furthest from the player are recalled (`recallHelpers`).
- 0.85 s: `spawnHoloRing(12, forceRing)`: room is made again (the director may have let queued arrivals back in since the
  flash), then the ring is cast, sized under the ceiling and the budget. Holos land from 0.95 s after the cast, 0.045 s apart.

Meltdown (hull crosses 25%; 2.8 s): `goBerserk(true)` and `makeRoomForRing(10)` at the phase's start, the ring
`spawnHoloRing(10, forceRing)` at 0.5 s, and only then the escort: called before the ring, the ring's room-making would send
the escort back to the director's queue after the Giraffe had announced it.

During a transition the Giraffe makes no calls of its own (`!K.trans`).

## The test

`tests/holo-timeline.browser.mjs` starts m5 at the boss on a held clock and steps the fight through all four phases, checking
rules 1-4 after every step, rule 5 at each ring (a ring holo counts only when `entries.arrived` says it landed) and rule 6
throughout (no reward for a recalled unit, no beam without its holo). It deliberately fills the field with holos before each ring, sends a
fresh call in just before the Berserk flash, sends a surge-style (not called) group with holos, and asks the pool to evict
frames for another kind. On a failure it prints a log of every ring and room-making call with the field and budget at that
moment. The fast suite runs it in one layer, the nightly set in both.

## Known gaps

- The Giraffe itself arrives with no entrance stamp (`entries.stats.none` is 1 on m5): its drop is its own staged sequence
  (`drops.js`), not an entry method. The test leaves the boss out of the entrance rule.
- The pool can grow past 18 holo frames during a long fight (step 4). That is built in slices, as for every other kind, and
  is not counted as late.
