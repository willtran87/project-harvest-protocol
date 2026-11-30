# Harvest Protocol: rules for anyone working in this repository

Read `docs/WORKING.md` first: how to edit, test and work alongside others here (and the pitfalls that broke things).
Unfinished work and the pre-commit checklist are in `docs/OPEN-WORK.md`.

- **Performance:** read `docs/PERFORMANCE.md` before adding or changing anything that appears during a mission. Nothing may
  be built for the first time during play, the set of lights never changes, heavy objects are pooled or pre-built, and no
  frame after loading may exceed 50 ms. Run `npm run test:perf` and report the worst frame.
- **Tests:** `npm test` (fast suite) must pass before work is called done. Browser checks run headless
  (`tests/lib/headless.mjs`), never in a visible browser.
- **Types:** every `.js`/`.mjs` file is checked (`checkJs: true`), and new files start with `// @ts-check`; see
  `docs/TYPES.md` (JSDoc conventions, shared shapes in `src/types/`).
- **File size:** new files have one responsibility and stay under about 30 KB; add new features as focused modules with a
  small hook rather than growing the large files. The split / reformat / TypeScript plan is in `docs/CODEBASE-PLAN.md`.
- **Camera:** no zoom during play.
- **Market layer text:** no combat words; `node tests/naming-audit.mjs` must pass.
- **Platform:** PC only for now; no touch or phone work.
- **Git:** commit or push only when asked.
