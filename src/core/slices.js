// @ts-check
// Work spread over frames (docs/PERFORMANCE.md, rules 4, 5 and 9).
//
//   import { slices } from '../core/slices.js';
//   const job = slices.add(function* () { for (const piece of pieces) { build(piece); yield; } }, { priority: 1, label: 'remains:bake', owner: battle });
//   slices.add(() => rebuildNav(), { label: 'nav' });      // a plain function is one step
//   job.cancel();  await job.done;  job.finished
//
// The main loop calls slices.run() once a frame. It runs the waiting jobs, highest priority first (first come first served
// within a priority), until the frame's allowance is used: about 3 ms during play, more behind a loading screen. A generator
// job is stepped until it yields past the allowance, so put a `yield` between pieces of work that each take well under a
// millisecond or two; one step that takes longer than `slices.stepMs` is noted in slices.slow so the tests can name it.
// At least one step runs every frame, so work always finishes even on a frame that is already late.
//
//   options: priority (default 0; higher runs first), label (for reports), owner (anything: slices.clear(owner) drops its
//            jobs, which a battle does when it is torn down), ms (this job's own cap per frame, default the whole allowance).
//   slices.flush(): run everything to the end now. For loading screens and tests, never during play.
import { report } from './report.js';

const now = () => performance.now();
let seq = 0;

/** What slices.add() takes besides the work.
 * @typedef {{ priority?: number, label?: string, owner?: any, ms?: number }} JobOpts */
class Job {
  /** @param {any} work a function, a generator function or an iterator  @param {JobOpts} o */
  constructor(work, o) {
    this.label = o.label || 'job'; this.priority = o.priority || 0; this.owner = o.owner || null; this.ms = o.ms && o.ms > 0 ? o.ms : Infinity;
    this.seq = seq++; this.finished = false; this.cancelled = false; this.steps = 0; this.spent = 0;
    this.it = null; this.fn = null;
    if (work && typeof work.next === 'function') this.it = work;
    else if (typeof work === 'function') this.fn = work;
    else throw new Error('slices.add: expected a function, a generator function or an iterator');
    this.done = new Promise((res) => { this._res = res; });
  }
  cancel() { if (this.finished) return; this.cancelled = true; this._end(); if (this.it && this.it.return) { try { this.it.return(); } catch (e) { /* its own clean-up threw: nothing more to do */ } } }
  _end() { this.finished = true; this._res(!this.cancelled); }
  // one step; returns true when the job is over
  _step() {
    this.steps++;
    if (this.fn) { // first step: call it. A generator function hands back its iterator, anything else was the whole job
      const fn = this.fn; this.fn = null;
      const r = fn();
      if (r && typeof r.next === 'function') { this.it = r; return false; }
      return true;
    }
    return !!this.it.next().done;
  }
}

export const slices = {
  budget: 2.2,      // ms a frame during play
  stepMs: 4,        // a single step longer than this is recorded in `slow` (the 4 ms action budget)
  /** @type {Job[]} */
  jobs: [],
  /** @type {Array<{ label: string, ms: number }>} */
  slow: [],         // { label, ms } for the worst offenders, newest last, at most 40
  stats: { frames: 0, steps: 0, worstFrame: 0, worstStep: 0, worstLabel: '' },

  /** @param {(() => any) | Iterator<any>} work a function, a generator function or an iterator  @param {JobOpts} [opts]  @returns {Job} */
  add(work, opts = {}) {
    const j = new Job(work, opts), L = this.jobs;
    let i = L.length; while (i > 0 && L[i - 1].priority < j.priority) i--;   // kept sorted: highest priority first, then oldest
    L.splice(i, 0, j);
    return j;
  },
  get pending() { return this.jobs.length; },
  has(owner) { for (const j of this.jobs) if (j.owner === owner) return true; return false; },
  clear(owner) { for (const j of this.jobs.slice()) if (owner === undefined || j.owner === owner) j.cancel(); this.jobs = this.jobs.filter((j) => !j.finished); },

  // Run waiting jobs for about `budgetMs`. Returns the number of jobs still waiting.
  run(budgetMs = slices.budget) {
    const L = this.jobs; if (!L.length) return 0;
    const t0 = now(), S = this.stats; let first = true, i = 0;
    S.frames++;
    while (i < L.length) {
      const j = L[i];
      if (j.finished) { L.splice(i, 1); continue; }
      const jt0 = now(); let over = false;
      for (;;) {
        const a = now();
        if (!first && a - t0 >= budgetMs) { over = true; break; }
        first = false;
        let end = false;
        try { end = j._step(); } catch (err) { report('slices:' + j.label, err); end = true; }
        const d = now() - a; j.spent += d; S.steps++;
        if (d > S.worstStep) { S.worstStep = d; S.worstLabel = j.label; }
        if (d > this.stepMs) { this.slow.push({ label: j.label, ms: +d.toFixed(1) }); if (this.slow.length > 40) this.slow.shift(); }
        if (end || j.cancelled) { if (!j.finished) j._end(); break; }
        if (now() - jt0 >= j.ms) break;                       // this job's own share is used: the next job gets a turn
      }
      if (j.finished) { const k = L.indexOf(j); if (k >= 0) L.splice(k, 1); } else i++;
      if (over || now() - t0 >= budgetMs) break;
    }
    const used = now() - t0; if (used > S.worstFrame) S.worstFrame = used;
    return L.length;
  },

  // Everything, now. Jobs added by a job while flushing are run too.
  flush(maxMs = Infinity) {
    const t0 = now();
    while (this.jobs.length && now() - t0 < maxMs) this.run(Infinity);
    return this.jobs.length;
  },
};
