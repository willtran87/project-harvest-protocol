// @ts-check
// Real-mouse Kitchen / Frame Bay interaction regression test (with live rAF rendering enabled, __hp.hold(false)):
//   1. Moving rightward from a hovered part row across the center gap into #bdetail must not drop or hijack #bdetail's target part.
//   2. Clicking a row's inline .pact pill (including its ::before hit-slop) buys/equips on the first click.
//   3. Clicking an already-selected affordable row anywhere on the row buys/equips on a single click.
//   4. Moving off a hovered row to click slot tabs, rail categories, #sheet / #bdetail controls, or the top 2px edge of
//      #bgo .btn (which translates 2px down on :active) registers 100% of clicks on the first attempt.
//   npm run build && node tests/ui/hangar-clicks.browser.mjs
import { open, serve } from '../lib/headless.mjs';

const arg = (k, d) => { const a = process.argv.find((x) => x.startsWith('--' + k + '=')); return a ? a.slice(k.length + 3) : d; };
const u0 = arg('url', null), site = u0 ? null : await serve(arg('dir', 'dist'));
const url = (u0 || (site ? site.url : '')) + '?save=hclicks' + Date.now();
const { page, errors, close } = await open(url);
let failed = 0, checks = 0;
const ok = (c, m) => { checks++; if (!c) { failed++; console.log('FAIL  ' + m); } };
const wait = (ms) => page.waitForTimeout(ms);

async function realClick(x, y, holdMs = 18) {
  await page.mouse.move(x, y);
  await page.mouse.down();
  if (holdMs > 0) await wait(holdMs);
  await page.mouse.up();
}

async function boxOf(sel) {
  const loc = page.locator(sel).first();
  return await loc.boundingBox();
}

try {
  const LITE = !!process.env.HP_SOFTWARE_GL && !process.argv.includes('--all');
  await page.waitForFunction(() => window.__hp && __hp.app, null, { timeout: 30000 });
  if (LITE) {
    // Under CPU SwiftShader a single 3D hangar frame stalls the main thread for ~600 ms and starves 175 ms hover-corridor timers;
    // keep __hp.hold(false) so live rAF + BuildScreen timers run at 60 Hz without CPU WebGL rasterization stalls.
    await page.evaluate(() => { __hp.app.px.render = () => {}; });
  }

  for (const skin of /** @type {('cozy' | 'horror')[]} */ (LITE ? ['cozy'] : ['cozy', 'horror'])) {
    await page.evaluate((skin) => {
      __hp.hold(false);
      __hp.theme(skin);
      const s = __hp.app.save;
      s.scrap = 50000;
      (s.tut || (s.tut = {})).hangarTour = true;
      s.tut.hangarHint = true;
      __hp.app.ui.hubState.tab = 'hangar';
      __hp.app.ui.hubState.group = 'weapons';
      __hp.app.ui.hubState.slot = 'wl';
      __hp.app.ui.renderHub();
    }, skin);
    await wait(LITE ? 900 : 260);
    await page.mouse.move(8, 8);
    await wait(LITE ? 200 : 80);

    // Pick three distinct unequipped visible rows near the top of #blist so lower rows sit between row[0] and #bdetail.
    const cand = await page.evaluate(() => {
      const bl = document.getElementById('blist');
      if (!bl) return [];
      const blRect = bl.getBoundingClientRect();
      const rows = [...bl.querySelectorAll('.prow[data-b="row"]')];
      const out = [];
      for (const r of rows) {
        const el = /** @type {HTMLElement} */ (r);
        const rc = el.getBoundingClientRect();
        if (rc.top < blRect.top + 4 || rc.bottom > blRect.bottom - 52) continue;
        if (el.classList.contains('eq')) continue;
        const id = el.dataset.v || '';
        if (id) out.push({ id, x: rc.left + rc.width * 0.38, y: rc.top + rc.height * 0.5 });
      }
      return out.slice(0, 3);
    });
    ok(cand.length >= 3, `${skin}: expected >= 3 visible unequipped weapon rows near top of #blist (got ${cand.length})`);
    if (cand.length < 3) continue;

    // 1. Rightward #bdetail corridor: hover cand[0], sweep across the frame gap onto #bdetail [data-b="take"], click once.
    await page.mouse.move(cand[0].x, cand[0].y);
    if (LITE) {
      await page.waitForFunction((want) => {
        const b = /** @type {HTMLElement | null} */ (document.querySelector('#bdetail [data-b="take"]'));
        return !!(b && b.dataset.v === want);
      }, cand[0].id, { timeout: 2500 }).catch(() => {});
    } else {
      await wait(95);
    }
    const detBefore = await page.evaluate(() => {
      const b = /** @type {HTMLElement | null} */ (document.querySelector('#bdetail [data-b="take"]'));
      return b ? b.dataset.v : null;
    });
    ok(detBefore === cand[0].id, `${skin}: hovering ${cand[0].id} should show it in #bdetail (got ${detBefore})`);

    const detBox = await boxOf('#bdetail [data-b="take"]');
    ok(!!detBox, `${skin}: #bdetail [data-b="take"] should be visible`);
    if (detBox) {
      const tx = detBox.x + detBox.width * 0.5, ty = detBox.y + detBox.height * 0.5;
      const steps = 6;
      for (let i = 1; i <= steps; i++) {
        const u = i / steps;
        await page.mouse.move(cand[0].x + (tx - cand[0].x) * u, cand[0].y + (ty - cand[0].y) * u);
        await wait(12);
      }
      const detAtBtn = await page.evaluate(() => {
        const b = /** @type {HTMLElement | null} */ (document.querySelector('#bdetail [data-b="take"]'));
        return b ? b.dataset.v : null;
      });
      ok(detAtBtn === cand[0].id, `${skin}: downward corridor into #bdetail was hijacked (${cand[0].id} -> ${detAtBtn})`);
      await page.mouse.down();
      await wait(18);
      await page.mouse.up();
      await wait(60);
      const eq1 = await page.evaluate(() => __hp.app.save.loadout.wl);
      ok(eq1 === cand[0].id, `${skin}: clicking #bdetail [data-b="take"] after corridor move should equip ${cand[0].id} (got ${eq1})`);
    }

    // 2. Inline .pact pill click (including 3px above the pill top border to verify ::before hit-slop).
    await page.mouse.move(cand[1].x, cand[1].y);
    await wait(95);
    const pactBox = await boxOf(`.prow[data-v="${cand[1].id}"] .pact[data-b="take"]`);
    ok(!!pactBox, `${skin}: hovered row ${cand[1].id} should display .pact pill`);
    if (pactBox) {
      await realClick(pactBox.x + pactBox.width * 0.5, pactBox.y - 2.5);
      await wait(60);
      const eq2 = await page.evaluate(() => __hp.app.save.loadout.wl);
      ok(eq2 === cand[1].id, `${skin}: clicking .pact upper hit-slop should equip ${cand[1].id} on first try (got ${eq2})`);
    }

    // 3. Single-click buy/equip on an already-selected affordable row (clicking the row body, not .pact).
    const row3 = await page.evaluate((id) => {
      const hs = __hp.app.ui.build.hs();
      hs.b.sel = id; hs.b.hov = null; hs.b.selLock = 0;
      __hp.app.ui.renderHub();
      const el = /** @type {HTMLElement | null} */ (document.querySelector(`.prow[data-v="${id}"]`));
      if (!el) return null;
      const rc = el.getBoundingClientRect();
      return { x: rc.left + 48, y: rc.top + rc.height * 0.5 };
    }, cand[2].id);
    ok(!!row3, `${skin}: row ${cand[2].id} should stay visible`);
    if (row3) {
      await realClick(row3.x, row3.y);
      await wait(60);
      const eq3 = await page.evaluate(() => __hp.app.save.loadout.wl);
      ok(eq3 === cand[2].id, `${skin}: single click on already-selected affordable row ${cand[2].id} should equip immediately (got ${eq3})`);
    }

    // 4. Unhover-from-row straight to slot tab, rail category, #sheet/#bdetail control, and top 2px edge of #bgo .btn.
    await page.mouse.move(cand[0].x, cand[0].y);
    await wait(95);
    const wrBox = await boxOf('.bslots .slot[data-v="wr"]');
    ok(!!wrBox, `${skin}: right-weapon slot tab should exist`);
    if (wrBox) {
      await realClick(wrBox.x + wrBox.width * 0.5, wrBox.y + wrBox.height * 0.5);
      await wait(60);
      const slotNow = await page.evaluate(() => __hp.app.ui.hubState.slot);
      ok(slotNow === 'wr', `${skin}: moving from hovered row to slot[wr] dropped click (slot=${slotNow})`);
    }

    const wrRow = await boxOf('#blist .prow:not(.eq)');
    if (wrRow) { await page.mouse.move(wrRow.x + wrRow.width * 0.4, wrRow.y + wrRow.height * 0.5); await wait(95); }
    const frameBox = await boxOf('.brail .rb[data-v="frame"]');
    ok(!!frameBox, `${skin}: frame rail button should exist`);
    if (frameBox) {
      await realClick(frameBox.x + frameBox.width * 0.5, frameBox.y + frameBox.height * 0.5);
      await wait(60);
      const grpNow = await page.evaluate(() => __hp.app.ui.hubState.group);
      ok(grpNow === 'frame', `${skin}: moving from hovered row to rail[frame] dropped click (group=${grpNow})`);
    }

    const frRow = await boxOf('#blist .prow:not(.eq)');
    if (frRow) { await page.mouse.move(frRow.x + frRow.width * 0.4, frRow.y + frRow.height * 0.5); await wait(95); }
    if (skin === 'cozy') {
      const wasPlain = await page.evaluate(() => !!__hp.app.save.settings.plain);
      const plBox = await boxOf('#sheet [data-b="plain"]');
      ok(!!plBox, `${skin}: #sheet [data-b="plain"] should exist`);
      if (plBox) {
        await realClick(plBox.x + plBox.width * 0.5, plBox.y + plBox.height * 0.5);
        await wait(60);
        const nowPlain = await page.evaluate(() => !!__hp.app.save.settings.plain);
        ok(nowPlain === !wasPlain, `${skin}: moving from hovered row to #sheet [data-b="plain"] dropped click`);
      }
    } else {
      const pinBox = await boxOf('#bdetail [data-b="pin"]');
      ok(!!pinBox, `${skin}: #bdetail [data-b="pin"] should exist`);
      if (pinBox) {
        await realClick(pinBox.x + pinBox.width * 0.5, pinBox.y + pinBox.height * 0.5);
        await wait(60);
        const pinned = await page.evaluate(() => !!__hp.app.ui.build.hs().b.pin);
        ok(pinned, `${skin}: moving from hovered row to #bdetail [data-b="pin"] dropped click`);
      }
    }

    // Weapon-mod fast-swap regression: equipping & clearing `ml` via pickPart must attach/remove 3D `wmodMount` immediately.
    const wmodCheck = await page.evaluate(() => {
      const app = __hp.app;
      app.save.loadout.ml = 'm_none';
      app.save.loadout.mr = 'm_none';
      app.showMech.setLoadout(app.save.loadout);
      const countMounts = () => {
        let n = 0;
        app.showMech.root.traverse((/** @type {any} */ o) => { if (o.name === 'wmodMount') n++; });
        return n;
      };
      const before = countMounts();
      app.pickPart('ml', 'm_chili');
      const withOne = countMounts();
      app.pickPart('mr', 'm_frost');
      const withTwo = countMounts();
      app.pickPart('ml', 'm_none');
      const afterClear = countMounts();
      return { before, withOne, withTwo, afterClear };
    });
    ok(wmodCheck.before === 0 && wmodCheck.withOne === 1 && wmodCheck.withTwo === 2 && wmodCheck.afterClear === 1, `${skin}: quick-swap weapon mod 3D wmodMount mismatch (${JSON.stringify(wmodCheck)})`);
    await page.evaluate(async () => {
      __hp.app.ui.hubState.tab = 'hangar';
      __hp.app.ui.hubState.group = 'frame';
      __hp.app.ui.hubState.slot = 'core';
      __hp.app.save.cleared = ['m1', 'm2', 'm3', 'm4', 'm5', 'm6'];
      __hp.app.save.tiers = {};
      __hp.app.ui.build.hs().b.sx = false;
      __hp.app.ui.build._growHov = '';
      __hp.app.ui.renderHub();
      const b = __hp.app.ui.build;
      if (!document.querySelector('#bdetail [data-b="grow"]')) {
        const cand = (b.list || []).find((x) => x.p && x.p.forms);
        if (cand) {
          if (!__hp.app.save.owned.includes(cand.id)) __hp.app.save.owned.push(cand.id);
          __hp.app.pickPart('core', cand.id);
        }
      }
      if (document.fonts && document.fonts.ready) await document.fonts.ready;
      await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
      b.sheet();
    });

    // 5. "Grow into" / "Upgrade to" ([data-b="grow"]) hover stability + first-try upgrade click:
    //    Hovering across the button and its coin glyph must not shift #sheet, #bdetail, or [data-b="grow"], or hide #btabs.
    const growBefore = await page.evaluate(() => {
      const g = document.querySelector('#bdetail [data-b="grow"]');
      const sh = document.getElementById('sheet');
      const det = document.getElementById('bdetail');
      const tb = document.getElementById('btabs');
      return {
        g: g ? g.getBoundingClientRect().toJSON() : null,
        shH: sh ? sh.getBoundingClientRect().height : 0,
        detTop: det ? det.getBoundingClientRect().top : 0,
        detH: det ? det.getBoundingClientRect().height : 0,
        tbHid: tb ? tb.classList.contains('hidden') : false,
      };
    });
    ok(!!growBefore.g, `${skin}: #bdetail [data-b="grow"] should exist on starter core`);
    if (growBefore.g) {
      const gx = growBefore.g.x, gy = growBefore.g.y, gw = growBefore.g.width, gh = growBefore.g.height;
      await page.mouse.move(gx + gw * 0.3, gy + gh * 0.35);
      await wait(35);
      await page.mouse.move(gx + gw * 0.78, gy + gh * 0.55);
      await wait(35);
      const growDuring = await page.evaluate(() => {
        const g = document.querySelector('#bdetail [data-b="grow"]');
        const sh = document.getElementById('sheet');
        const det = document.getElementById('bdetail');
        const tb = document.getElementById('btabs');
        return {
          hov: __hp.app.ui.build._growHov,
          scmp: !!document.querySelector('#sheet .scmp'),
          g: g ? g.getBoundingClientRect().toJSON() : null,
          shH: sh ? sh.getBoundingClientRect().height : 0,
          detTop: det ? det.getBoundingClientRect().top : 0,
          detH: det ? det.getBoundingClientRect().height : 0,
          tbHid: tb ? tb.classList.contains('hidden') : false,
        };
      });
      ok(!!growDuring.hov && growDuring.scmp, `${skin}: hovering [data-b="grow"] should activate tier preview on #sheet`);
      ok(growDuring.g && Math.abs(growDuring.g.top - growBefore.g.top) < 0.5 && Math.abs(growDuring.shH - growBefore.shH) < 0.5 && Math.abs(growDuring.detH - growBefore.detH) < 0.5,
        `${skin}: hovering [data-b="grow"] shifted layout (dTop=${growDuring.g ? (growDuring.g.top - growBefore.g.top).toFixed(2) : 'null'}, dShH=${(growDuring.shH - growBefore.shH).toFixed(2)})`);
      ok(growDuring.tbHid === growBefore.tbHid, `${skin}: hovering [data-b="grow"] should not flash #btabs`);
      await page.mouse.down();
      await wait(18);
      await page.mouse.up();
      await wait(60);
      const grownTier = await page.evaluate(() => (__hp.app.save.tiers || {})[__hp.app.save.loadout.core] || 0);
      ok(grownTier === 1, `${skin}: clicking [data-b="grow"] should upgrade core from tier 0 to tier 1 (got ${grownTier})`);
    }

    // Top 2px edge of #bgo .btn[data-b="go"] (verifies .btn:active::before prevents translateY(2px) from slipping under the cursor).
    const goBox = await boxOf('#bgo .btn[data-b="go"]');
    ok(!!goBox, `${skin}: #bgo .btn[data-b="go"] should exist`);
    if (goBox) {
      await realClick(goBox.x + goBox.width * 0.5, goBox.y + 1.5, 28);
      await wait(80);
      const tabNow = await page.evaluate(() => __hp.app.ui.hubState.tab);
      ok(tabNow === 'missions', `${skin}: top-edge click on #bgo .btn[data-b="go"] slipped on :active shift (tab=${tabNow})`);
    }

    console.log(`ok    ${skin}: corridor, .pact hit-slop, single-click buy, unhover-to-button, and .btn top-edge clicks all landed first try`);
  }

  const real = errors.filter((e) => e.startsWith('pageerror'));
  ok(!real.length, 'page errors: ' + real.slice(0, 3).join(' | '));
} catch (err) {
  failed++;
  console.log('FAIL  the test itself threw: ' + (err instanceof Error ? err.stack || err.message : String(err)));
}

await close();
if (site) await site.close();
if (failed) { console.log(`${failed} hangar-clicks check(s) failed`); process.exit(1); }
console.log(`hangar-clicks ok (${checks} checks)`);
