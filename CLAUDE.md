# Harvest Protocol: rules for anyone working in this repository

- **Performance:** read `docs/PERFORMANCE.md` before adding or changing anything that appears during a mission. Nothing may
  be built for the first time during play, the set of lights never changes, heavy objects are pooled or pre-built, and no
  frame after loading may exceed 50 ms. Run `npm run test:perf` and report the worst frame.
- **Tests:** `npm test` (fast suite) must pass before work is called done. Browser checks run headless
  (`tests/lib/headless.mjs`), never in a visible browser.
- **Camera:** no zoom during play.
- **Market layer text:** no combat words; `node tests/naming-audit.mjs` must pass.
- **Platform:** PC only for now; no touch or phone work.
- **Git:** commit or push only when asked.
