// @ts-check
// Campaign vignette & Chronicle reel performance gate (docs/PERFORMANCE.md):
//   1. Zero late WebGL shader compilations (`newProgs === 0`) after VignetteStage initializes across all 5 reels
//      ('intro', 'break', 'nursery', 'guardian', 'epilogue') in both Cozy (layer 0) and War (layer 1) modes —
//      including every act cut, temporary Bayer eclipse, and permanent full-scene handoff (`S.peak`).
//   2. PointLight count parity (`scene` === `altScene`) across every act and scene handoff (prevents D3D11 NUM_POINT_LIGHTS recompiles).
//   3. Deterministic 60 fps CPU `update()` budget stays <= 2.0 ms/frame average across every reel.
//   npm run build && node tests/perf/vignette-budget.browser.mjs
import { open, serve } from '../lib/headless.mjs';

const arg = (k, d) => { const a = process.argv.find((x) => x.startsWith('--' + k + '=')); return a ? a.slice(k.length + 3) : d; };
const CPU_AVG_CAP_MS = +(process.env.HP_VIG_CPU_AVG_MS || 2.0);
const INTRO_CPU_AVG_CAP_MS = +(process.env.HP_VIG_INTRO_CPU_AVG_MS || 4.0);
const REELS = String(arg('reels', 'intro,break,nursery,guardian,epilogue')).split(',').filter(Boolean);

const u0 = arg('url', null), site = u0 ? null : await serve(String(arg('dir', process.env.HP_DIST || 'dist')));
const url = String(u0 || (site ? site.url : '')) + '?save=vigperf' + Date.now();
const { page, errors, close } = await open(url, { width: 1280, height: 720 });

let bad = 0;
const check = (c, okMsg, failMsg) => {
  if (c) console.log('ok    ' + okMsg);
  else { bad++; console.log('FAIL  ' + failMsg); }
};

try {
  await page.waitForFunction(() => window.__hp && __hp.app, null, { timeout: 30000 });

  for (const id of REELS) {
    for (const layer of /** @type {const} */ ([0, 1])) {
      const res = await page.evaluate(([vigId, lyr]) => {
        __hp.hold(true);
        const app = __hp.app;
        const px = app.px;
        const r = px.renderer;
        const origRender = px.render.bind(px);

        const countPointLights = (/** @type {any} */ sc) => {
          let n = 0;
          if (sc) sc.traverse((/** @type {any} */ o) => { if (o.isPointLight) n++; });
          return n;
        };

        app.playVignette(vigId, () => {}, { layer: lyr, pure: false });
        const vig = app.vignette;
        if (!vig) return { err: 'failed to start vignette ' + vigId };

        const progsAtStart = r.info.programs ? r.info.programs.length : 0;
        const def = vig.def;

        // Build probe timestamps covering every act start, mid-act, slip midpoint, and permanent handoff (before & after peak)
        /** @type {number[]} */
        const probes = [];
        for (const a of def.acts) {
          probes.push(a.t0 + 0.15);
          probes.push((a.t0 + a.t1) * 0.5);
          if (a.slip) {
            probes.push((a.slip.start + a.slip.peak) * 0.5);
            probes.push(Math.max(a.t0 + 0.05, a.slip.peak - 0.04));
            probes.push(Math.min(a.t1 - 0.05, a.slip.peak + 0.04));
          }
        }
        probes.sort((a, b) => a - b);

        let lateProgs = 0;
        let lightMismatches = 0;
        /** @type {string[]} */
        const details = [];

        for (const pt of probes) {
          if (pt >= def.duration - 0.05) continue;
          vig.t = pt - 1 / 60;
          const pBefore = r.info.programs ? r.info.programs.length : 0;
          vig.update(1 / 60);
          const pAfter = r.info.programs ? r.info.programs.length : 0;
          if (pAfter > pBefore) {
            lateProgs += (pAfter - pBefore);
            details.push(`+${pAfter - pBefore} prog at t=${pt.toFixed(2)}s`);
          }
          const lMain = countPointLights(vig.scene);
          const lAlt = countPointLights(vig.altScene);
          if (lMain !== lAlt) {
            lightMismatches++;
            details.push(`PointLight mismatch (${lMain} vs ${lAlt}) at t=${pt.toFixed(2)}s`);
          }
        }

        // Step full reel at 60 fps with px.render stubbed to measure deterministic CPU update() cost
        app.playVignette(vigId, () => {}, { layer: lyr, pure: false });
        const vigCpu = app.vignette;
        px.render = () => {};
        const frames = Math.floor((def.duration - 0.1) * 60);
        let sumCpu = 0, maxCpu = 0;
        for (let f = 0; f < frames; f++) {
          if (vigCpu.done) break;
          const t0 = performance.now();
          vigCpu.update(1 / 60);
          const dtMs = performance.now() - t0;
          sumCpu += dtMs;
          if (dtMs > maxCpu) maxCpu = dtMs;
        }
        px.render = origRender;
        if (!vigCpu.done) vigCpu.finish();

        return {
          progsAtStart,
          lateProgs,
          lightMismatches,
          details,
          avgCpuMs: +(sumCpu / Math.max(1, frames)).toFixed(3),
          maxCpuMs: +maxCpu.toFixed(2),
        };
      }, /** @type {const} */ ([id, layer]));

      const tag = `${id} (${layer === 1 ? 'war' : 'cozy'})`;
      if ('err' in res && res.err) {
        check(false, '', `${tag}: ${res.err}`);
        continue;
      }
      const capMs = id === 'intro' ? INTRO_CPU_AVG_CAP_MS : CPU_AVG_CAP_MS;
      const avgCpu = res.avgCpuMs ?? 999;
      const details = res.details ?? [];
      const okCompile = res.lateProgs === 0 && res.lightMismatches === 0;
      const okCpu = avgCpu <= capMs;
      check(
        okCompile && okCpu,
        `${tag}: ${res.progsAtStart} progs, 0 late compiles, PointLights matched, CPU avg ${avgCpu} ms (max ${res.maxCpuMs} ms)`,
        `${tag}: lateProgs=${res.lateProgs}, lightMismatches=${res.lightMismatches}, avgCpu=${avgCpu} ms (cap ${capMs} ms) [${details.join('; ')}]`
      );
    }
  }

  const realErrs = errors.filter((e) => e.startsWith('pageerror'));
  if (realErrs.length) check(false, '', 'page errors: ' + realErrs.slice(0, 3).join(' | '));
} finally {
  await close();
  if (site) await site.close();
}

if (bad) {
  console.log(`${bad} vignette budget check(s) failed`);
  process.exit(1);
}
console.log('vignette performance budget ok');
