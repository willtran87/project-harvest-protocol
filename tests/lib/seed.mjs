// @ts-check
// Preload for test scripts: makes Math.random repeatable and prints the seed when a run fails.
//   node --import ./tests/lib/seed.mjs tests/layout.test.mjs          (seed from HP_SEED, else 1)
//   HP_SEED=12345 node --import ./tests/lib/seed.mjs tests/layout.test.mjs
//   HP_SEED=random ...                                                 (pick one; it is printed on failure)
const raw = process.env.HP_SEED;
const seed = raw === 'random' ? (Date.now() % 2147483647) || 1 : raw !== undefined && raw !== '' && Number.isFinite(+raw) ? +raw : 1;
process.env.HP_SEED = String(seed);
process.env.__HP_SEEDED = '1';
let a = seed >>> 0;
Math.random = () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
process.on('exit', (code) => { if (code) console.error(`[seed] this run used HP_SEED=${seed}; set it to reproduce`); });
