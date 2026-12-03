// @ts-check
// Hub / Kitchen / Frame Bay performance & responsiveness budget (docs/PERFORMANCE.md):
//   1. Scene-owned PointLight parity between title diorama and hangar (no multi-second D3D11 NUM_POINT_LIGHTS recompile),
//      and 0 new WebGL shader programs after initial Cozy/War Hub warm-up when switching themes, categories, or Orders.
//   2. Fast-path preview swaps (`applyLoadoutFast`) stay under budget (< 2 ms non-visual, < 18 ms handheld weapon).
//   3. Offscreen `#blist` thumbnails do not churn during active pointer movement (deferred until >= 650 ms pointer idle).
//   4. Steady Kitchen pointer browsing stays within the 17 ms median / 50 ms max frame budget in both Cozy and War.
//   npm run build && node tests/perf/hub-budget.browser.mjs
import { open, serve } from '../lib/headless.mjs';

const arg = (k, d) => { const a = process.argv.find((x) => x.startsWith('--' + k + '=')); return a ? a.slice(k.length + 3) : d; };
const MAX_MS = +(process.env.HP_PERF_FRAME_MS || 50);
const MED_MS = +(process.env.HP_PERF_MEDIAN_MS || 17);
const SWAP_MS = +(process.env.HP_PERF_SWAP_MS || 18);
const ALLOW = +(process.env.HP_PERF_ALLOW || 0);
const loose = MAX_MS !== 50 || MED_MS !== 17 || ALLOW !== 0;

const u0 = arg('url', null), site = u0 ? null : await serve(String(arg('dir', 'dist')));
const url = String(u0 || (site ? site.url : '')) + '?save=hubperf' + Date.now();
const { page, errors, close } = await open(url, { width: 1280, height: 720 });
let bad = 0;
const check = (c, okMsg, failMsg) => {
  if (c) console.log('ok    ' + okMsg);
  else { bad++; console.log('FAIL  ' + failMsg); }
};

try {
  await page.waitForFunction(() => window.__hp && __hp.app, null, { timeout: 30000 });

  // Warm both layers + Orders tab once so both Cozy and War Hub materials are linked.
  const warmInfo = await page.evaluate(async () => {
    const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
    __hp.hold(false);
    const s = __hp.app.save;
    s.scrap = 50000;
    (s.tut || (s.tut = {})).hangarTour = true;
    s.tut.hangarHint = true;

    const countPointLights = (/** @type {any} */ sc) => {
      let n = 0;
      if (sc) sc.traverse((/** @type {any} */ o) => { if (o.isPointLight) n++; });
      return n;
    };
    const titleLights = countPointLights(__hp.app.diorama && __hp.app.diorama.scene);

    __hp.theme('cozy');
    __hp.app.ui.hubState.tab = 'hangar';
    __hp.app.ui.renderHub();
    await sleep(350);
    const cozyHangarLights = countPointLights(__hp.app.hangar && __hp.app.hangar.scene);

    __hp.app.ui.hubState.tab = 'missions';
    __hp.app.ui.renderHub();
    await sleep(250);

    __hp.theme('horror');
    __hp.app.ui.hubState.tab = 'hangar';
    __hp.app.ui.renderHub();
    await sleep(350);
    const warHangarLights = countPointLights(__hp.app.hangar && __hp.app.hangar.scene);

    __hp.app.ui.hubState.tab = 'missions';
    __hp.app.ui.renderHub();
    await sleep(250);

    const basePrograms = __hp.app.px.renderer.info.programs.length;

    // Now cycle Cozy <-> War and Hangar <-> Missions + rail categories and verify 0 late shader compiles.
    for (const skin of /** @type {('cozy' | 'horror')[]} */ (['cozy', 'horror'])) {
      __hp.theme(skin);
      for (const grp of ['frame', 'weapons', 'packs', 'tuning', 'style']) {
        __hp.app.ui.hubState.tab = 'hangar';
        __hp.app.ui.hubState.group = grp;
        __hp.app.ui.renderHub();
        await sleep(60);
      }
      __hp.app.ui.hubState.tab = 'missions';
      __hp.app.ui.renderHub();
      await sleep(60);
    }
    const afterPrograms = __hp.app.px.renderer.info.programs.length;
    return { titleLights, cozyHangarLights, warHangarLights, basePrograms, afterPrograms };
  });

  check(
    warmInfo.cozyHangarLights > 0 && (!warmInfo.titleLights || warmInfo.titleLights === warmInfo.cozyHangarLights) && warmInfo.cozyHangarLights === warmInfo.warHangarLights,
    `NUM_POINT_LIGHTS parity across scenes: title=${warmInfo.titleLights}, cozy=${warmInfo.cozyHangarLights}, war=${warmInfo.warHangarLights}`,
    `NUM_POINT_LIGHTS mismatch across scenes: title=${warmInfo.titleLights}, cozy=${warmInfo.cozyHangarLights}, war=${warmInfo.warHangarLights}`
  );
  check(
    warmInfo.afterPrograms === warmInfo.basePrograms,
    `0 late Hub shader programs across Cozy/War & tab switches (${warmInfo.basePrograms} -> ${warmInfo.afterPrograms})`,
    `${warmInfo.afterPrograms - warmInfo.basePrograms} late Hub shader program(s) compiled (${warmInfo.basePrograms} -> ${warmInfo.afterPrograms})`
  );

  // Check Title dioAlt reality-slip pre-warm (0 late shader compiles) and cold Journal tab open (< 25 ms sync click).
  const titleAndJournal = await page.evaluate(async () => {
    const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
    const app = __hp.app;
    const s = app.save;
    s.broke = true;
    s.finished = true;
    for (let i = 1; i <= 10; i++) {
      s.missions['m' + i] = { cleared: true, best: 90, side: true, diff: 1 };
    }
    app.gotoTitle({ returning: true });
    await sleep(120);
    const progsBeforeSlip = app.px.renderer.info.programs.length;
    app.slip = 0.08;
    app.slipLen = 0.5;
    await sleep(140);
    const progsAfterSlip = app.px.renderer.info.programs.length;

    app.startGame();
    await sleep(520);
    app.ui.hubState.tab = 'journal';
    app.ui.hubState.jsec = 'films';
    const t0 = performance.now();
    app.ui.renderHub();
    const journalFilmsClickMs = +(performance.now() - t0).toFixed(2);
    app.ui.hubState.jsec = 'courses';
    app.ui.hubState.jcur = 'm1';
    const t1 = performance.now();
    app.ui.renderHub();
    const journalCourseClickMs = +(performance.now() - t1).toFixed(2);
    app.save.met = { ...app.save.met, grunt: 1, a_brawl: 1, mb_m1: 1, v_bike: 1, sq_line: 1 };
    app.ui.hubState.jsec = 'bestiary';
    const t2 = performance.now();
    app.ui.renderHub();
    const journalBestiaryClickMs = +(performance.now() - t2).toFixed(2);
    await sleep(260);
    return {
      progsBeforeSlip,
      progsAfterSlip,
      journalFilmsClickMs,
      journalCourseClickMs,
      journalBestiaryClickMs,
    };
  });

  check(
    titleAndJournal.progsAfterSlip === titleAndJournal.progsBeforeSlip,
    `0 late Title reality-slip shader programs (${titleAndJournal.progsBeforeSlip} -> ${titleAndJournal.progsAfterSlip})`,
    `${titleAndJournal.progsAfterSlip - titleAndJournal.progsBeforeSlip} late Title reality-slip shader program(s) (${titleAndJournal.progsBeforeSlip} -> ${titleAndJournal.progsAfterSlip})`
  );
  check(
    titleAndJournal.journalFilmsClickMs <= 25 && titleAndJournal.journalCourseClickMs <= 25 && titleAndJournal.journalBestiaryClickMs <= 25,
    `cold Journal tab open stays instant: films=${titleAndJournal.journalFilmsClickMs} ms, courses=${titleAndJournal.journalCourseClickMs} ms, bestiary=${titleAndJournal.journalBestiaryClickMs} ms (<= 25 ms)`,
    `cold Journal tab open stalled: films=${titleAndJournal.journalFilmsClickMs} ms, courses=${titleAndJournal.journalCourseClickMs} ms, bestiary=${titleAndJournal.journalBestiaryClickMs} ms (budget <= 25 ms)`
  );

  // Check offscreen thumbnail deferral during active pointer input.
  const thumbGuard = await page.evaluate(async () => {
    const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
    __hp.theme('cozy');
    __hp.app.ui.build.thumbs.clear();
    __hp.app.ui.hubState.tab = 'hangar';
    __hp.app.ui.hubState.group = 'frame';
    __hp.app.ui.hubState.slot = 'head';
    __hp.app.ui.build._actAt = performance.now();
    __hp.app.ui.renderHub();
    const bl = document.getElementById('blist');
    if (!bl) return { ok: false, before: 0, after: 0 };
    bl.scrollTop = 0;
    const countOutView = () => {
      const top = bl.scrollTop - 80, bot = bl.scrollTop + bl.clientHeight + 140, off = bl.offsetTop;
      let n = 0;
      for (const img of bl.querySelectorAll('img[data-th]')) {
        const row = /** @type {HTMLElement | null} */ (img.parentElement);
        const y = row ? row.offsetTop - off : 0;
        if (y < top || y > bot) n++;
      }
      return n;
    };
    const before = countOutView();
    for (let i = 0; i < 6; i++) {
      __hp.app.ui.build._actAt = performance.now();
      await sleep(45);
    }
    const after = countOutView();
    return { ok: before > 0 && after === before, before, after };
  });
  check(
    thumbGuard.ok,
    `offscreen #blist thumbnails deferred during active pointer input (${thumbGuard.after}/${thumbGuard.before} untouched)`,
    `offscreen #blist thumbnails churned during active pointer input (before=${thumbGuard.before}, after=${thumbGuard.after})`
  );

  // Per-layer fast-path preview swap timings + steady Kitchen browsing frame budget.
  for (const skin of /** @type {('cozy' | 'horror')[]} */ (['cozy', 'horror'])) {
    const res = await page.evaluate(async (skin) => {
      const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
      __hp.theme(skin);
      __hp.app.ui.hubState.tab = 'hangar';
      __hp.app.ui.hubState.group = 'weapons';
      __hp.app.ui.hubState.slot = 'wl';
      __hp.app.ui.renderHub();

      // Let visible weapon thumbnails finish initial fill before steady-browsing measurement.
      await sleep(450);

      // Measure fast-path non-visual (dash), 3D weapon-mod (ml), and handheld weapon (wl) preview swaps.
      __hp.app.ui.hubState.group = 'tuning';
      __hp.app.ui.hubState.slot = 'dash';
      __hp.app.ui.renderHub();
      const dashIds = (__hp.app.ui.build.list || []).filter((x) => !x.eq).slice(0, 3).map((x) => x.id);
      let nonVisMax = 0;
      for (const id of dashIds) {
        const t0 = performance.now();
        __hp.app.previewPart('dash', id);
        nonVisMax = Math.max(nonVisMax, performance.now() - t0);
      }
      __hp.app.previewPart(null);

      __hp.app.ui.hubState.group = 'weapons';
      __hp.app.ui.hubState.slot = 'ml';
      __hp.app.ui.renderHub();
      const modIds = (__hp.app.ui.build.list || []).filter((x) => !x.eq).slice(0, 3).map((x) => x.id);
      let modMax = 0;
      for (const id of modIds) {
        const t0 = performance.now();
        __hp.app.previewPart('ml', id);
        modMax = Math.max(modMax, performance.now() - t0);
      }
      __hp.app.previewPart(null);

      __hp.app.ui.hubState.slot = 'wl';
      __hp.app.ui.renderHub();
      await sleep(220);
      const weapIds = (__hp.app.ui.build.list || []).filter((x) => !x.eq).slice(0, 4).map((x) => x.id);
      let weapMax = 0;
      for (const id of weapIds) {
        const t0 = performance.now();
        __hp.app.previewPart('wl', id);
        weapMax = Math.max(weapMax, performance.now() - t0);
      }
      __hp.app.previewPart(null);
      await sleep(120);

      // Record rAF frame deltas over ~1.6 s of active Kitchen pointer browsing across weapon & mod rows.
      /** @type {number[]} */
      const dts = [];
      let recording = true, last = performance.now();
      const tick = (now) => {
        if (!recording) return;
        dts.push(now - last);
        last = now;
        requestAnimationFrame(tick);
      };
      requestAnimationFrame((now) => { last = now; requestAnimationFrame(tick); });

      for (let i = 0; i < weapIds.length; i++) {
        __hp.app.ui.build._actAt = performance.now();
        __hp.app.ui.build.hover(weapIds[i]);
        await sleep(190);
      }
      __hp.app.ui.build.hover(null);
      await sleep(180);
      __hp.app.ui.hubState.slot = 'wr';
      __hp.app.ui.renderHub();
      await sleep(220);
      __hp.app.ui.hubState.slot = 'ml';
      __hp.app.ui.renderHub();
      await sleep(220);
      recording = false;

      const sorted = dts.slice().sort((a, b) => a - b);
      const pct = (q) => sorted.length ? sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * q))] : 0;
      return {
        frames: sorted.length,
        median: +pct(0.5).toFixed(1),
        p95: +pct(0.95).toFixed(1),
        worst: +(sorted[sorted.length - 1] || 0).toFixed(1),
        over34: sorted.filter((x) => x > 34).length,
        over50: sorted.filter((x) => x > 50).length,
        nonVisMax: +nonVisMax.toFixed(2),
        modMax: +modMax.toFixed(2),
        weapMax: +weapMax.toFixed(2),
      };
    }, skin);

    check(
      res.nonVisMax <= 3 && res.modMax <= SWAP_MS && res.weapMax <= SWAP_MS,
      `${skin} fast-path previewPart: non-visual max ${res.nonVisMax} ms (<= 3 ms), mod max ${res.modMax} ms, weapon max ${res.weapMax} ms (<= ${SWAP_MS} ms)`,
      `${skin} fast-path previewPart over budget: non-visual ${res.nonVisMax} ms (<= 3 ms), mod ${res.modMax} ms, weapon ${res.weapMax} ms (budget <= ${SWAP_MS} ms)`
    );
    check(
      res.median <= MED_MS && res.over50 <= ALLOW,
      `${skin} steady Kitchen browsing (${res.frames} frames): median ${res.median} ms, p95 ${res.p95} ms, worst ${res.worst} ms, >34ms=${res.over34}, >50ms=${res.over50}`,
      `${skin} steady Kitchen browsing breached budget: median ${res.median} ms (<= ${MED_MS}), worst ${res.worst} ms, >50ms=${res.over50} (<= ${ALLOW})`
    );
  }

  // Combat -> Result -> Continue -> Kitchen door-open reveal must not stutter in either layer.
  for (const [skin, mid] of /** @type {const} */ ([['cozy', 'm1'], ['horror', 'm6']])) {
    const rev = await page.evaluate(async ({ skin, mid }) => {
      const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
      __hp.hold(false);
      __hp.theme(skin);
      const s = __hp.app.save;
      s.seen = { ...(s.seen || {}), m1: true, m1_post: true, m6: true, m6_post: true };
      if (skin === 'horror') s.broke = true;
      __hp.app.ui.hubState.tab = 'hangar';
      __hp.app.ui.renderHub();
      await sleep(300);

      const started = await __hp.start(mid);
      if (!started) return { err: 'failed to start ' + mid, frames: 0, median: 999, p95: 999, worst: 999, over34: 99, over50: 99 };
      await sleep(200);

      /** @type {number[]} */
      const openDts = [];
      let rec = true, wasOpen = false, last = performance.now();
      const onRaf = (now) => {
        if (!rec) return;
        const dw = document.getElementById('door-wipe');
        const isOpen = !!(dw && dw.classList.contains('open')) || (wasOpen && __hp.app.state === 'hub');
        if (isOpen) {
          if (wasOpen) openDts.push(now - last);
          wasOpen = true;
        }
        last = now;
        requestAnimationFrame(onRaf);
      };
      requestAnimationFrame((n) => { last = n; requestAnimationFrame(onRaf); });

      __hp.app.endMission({
        win: true,
        time: 40,
        hpFrac: 0.95,
        stats: { kills: 14, scrap: 200, mess: 2, recovered: skin === 'horror' ? 2 : 0 },
      });
      await sleep(140);
      const cont = /** @type {HTMLElement | null} */ (document.querySelector('[data-a="continue"]'));
      if (cont) cont.click();
      await sleep(1500);
      rec = false;

      const sorted = openDts.slice().sort((a, b) => a - b);
      const pct = (q) => sorted.length ? sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * q))] : 0;
      return {
        err: '',
        frames: sorted.length,
        median: +pct(0.5).toFixed(1),
        p95: +pct(0.95).toFixed(1),
        worst: +(sorted[sorted.length - 1] || 0).toFixed(1),
        over34: sorted.filter((x) => x > 34).length,
        over50: sorted.filter((x) => x > 50).length,
      };
    }, { skin, mid });

    check(
      !rev.err && rev.frames >= 25 && rev.median <= MED_MS && rev.over50 <= ALLOW,
      `${skin} combat -> Kitchen reveal (${rev.frames} frames): median ${rev.median} ms, p95 ${rev.p95} ms, worst ${rev.worst} ms, >34ms=${rev.over34}, >50ms=${rev.over50}`,
      `${skin} combat -> Kitchen reveal stuttered: ${rev.err || `median ${rev.median} ms, worst ${rev.worst} ms, >50ms=${rev.over50} (frames=${rev.frames})`}`
    );
  }

  const realErr = errors.filter((e) => e.startsWith('pageerror'));
  check(!realErr.length, '0 page errors', 'page errors: ' + realErr.slice(0, 3).join(' | '));
} catch (err) {
  bad++;
  console.log('FAIL  hub-budget threw: ' + (err instanceof Error ? err.stack || err.message : String(err)));
}

await close();
if (site) await site.close();
console.log((bad ? `FAILED (${bad} breach(es))` : 'hub budget met') + (loose ? `  [loose budget: frame <= ${MAX_MS} ms (${ALLOW} allowed), median <= ${MED_MS} ms — NOT the docs/PERFORMANCE.md sign-off budget]` : ''));
process.exit(bad ? 1 : 0);
