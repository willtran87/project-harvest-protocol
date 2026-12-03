// @ts-check
// Fast Node unit tests for fault containment (src/core/report.js) and frame-budgeted slices (src/core/slices.js).
import assert from 'node:assert/strict';
import { FAULTS, report, guard, setNotice, setFaultHook } from '../src/core/report.js';
import { slices } from '../src/core/slices.js';

// 1. report() and guard() circuit-breaker disablement after 5 throws
{
  const tag = 'unit:breaker-test';
  const notices = [];
  const hooks = [];
  const origWarn = console.warn;
  console.warn = () => {};
  try {
    setNotice((text, kind) => notices.push([text, kind]));
    setFaultHook((t, _err, n) => hooks.push([t, n]));
    let calls = 0;
    for (let i = 0; i < 8; i++) {
      const res = guard(tag, () => {
        calls++;
        throw new Error('boom ' + i);
      });
      assert.equal(res, undefined);
    }
    assert.equal(calls, 5, 'guard() should stop invoking fn once 5 throws have occurred');
    assert.equal(FAULTS.count[tag], 5);
    assert.equal(FAULTS.off[tag], true);
    assert.match(FAULTS.first[tag], /boom 0/, 'first stack/message is preserved');
    assert.deepEqual(notices, [[tag, 'off']], 'notice fired once when subsystem tripped off');
    assert.equal(hooks.filter(([t]) => t === tag).length, 5);

    const okVal = guard('unit:healthy', () => 42);
    assert.equal(okVal, 42);
  } finally {
    console.warn = origWarn;
    setNotice(null);
    setFaultHook(null);
    delete FAULTS.count[tag];
    delete FAULTS.first[tag];
    delete FAULTS.off[tag];
  }
}

// 2. slices priority ordering, FIFO within priority, owner clear(), cancel(), and flush()
{
  slices.clear();
  /** @type {string[]} */
  const order = [];
  slices.add(() => { order.push('p0-a'); }, { priority: 0, label: 'p0-a' });
  slices.add(() => { order.push('p2-a'); }, { priority: 2, label: 'p2-a' });
  slices.add(() => { order.push('p1-a'); }, { priority: 1, label: 'p1-a' });
  slices.add(() => { order.push('p2-b'); }, { priority: 2, label: 'p2-b' });
  slices.flush();
  assert.deepEqual(order, ['p2-a', 'p2-b', 'p1-a', 'p0-a'], 'higher priority runs first; ties stay FIFO');

  const ownerA = { name: 'battleA' };
  const ownerB = { name: 'battleB' };
  let cleanedUp = false;
  const jobA = slices.add(function* () {
    try {
      order.push('genA-1');
      yield;
      order.push('genA-2');
    } finally {
      cleanedUp = true;
    }
  }, { owner: ownerA, label: 'genA' });
  const jobB = slices.add(function* () {
    order.push('genB-1');
    yield;
    order.push('genB-2');
  }, { owner: ownerB, label: 'genB' });

  assert.equal(slices.has(ownerA), true);
  assert.equal(slices.pending, 2);
  slices.clear(ownerA);
  assert.equal(jobA.cancelled, true);
  assert.equal(jobA.finished, true);
  assert.equal(cleanedUp, false, 'unstarted generator has no active frame yet');
  assert.equal(slices.has(ownerA), false);
  assert.equal(slices.has(ownerB), true);

  slices.flush();
  assert.equal(jobB.finished, true);
  assert.equal(jobB.cancelled, false);
  assert.equal(await jobA.done, false);
  assert.equal(await jobB.done, true);

  // Mid-flight generator cancellation triggers iterator.return() finally block
  let midCleaned = false;
  const midJob = slices.add(function* () {
    try {
      yield;
      yield;
    } finally {
      midCleaned = true;
    }
  }, { ms: 0.0001, label: 'mid' });
  slices.run(0);
  slices.run(0);
  assert.equal(midJob.finished, false);
  midJob.cancel();
  assert.equal(midCleaned, true, 'cancelling a paused generator runs its finally cleanup');
  slices.clear();
}

console.log('report & slices ok');
