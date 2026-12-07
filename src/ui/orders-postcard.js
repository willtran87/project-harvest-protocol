// @ts-check
// The picture of a level on the missions screen: its own landmark and two of its set pieces on a round of its ground,
// shot once with the shared thumbnail renderer (ui/thumbs.js) and kept. Made in slices by the screen's picture queue
// (ui/orders.js pumpIcons), in the hub only, never during play. The level builders load on first need.
import * as THREE from 'three';
import { Theme } from '../core/theme.js';
import { makeRng } from '../core/util.js';
import { ARENAS, arenaTheme } from '../game/arenas.js';
import { Builder } from '../gfx/build.js';
import { objThumbSteps } from './thumbs.js';

/** @type {{ buildCenterpiece: Function, SETPIECES: Record<string, Function>, PLACES: Record<string, any>, PLACE_CENTER: Record<string, Function> } | null} */
let mods = null;
/** @type {Promise<any> | null} */
let modsP = null;
/** The level builders, loading: null once they are in. */
export function ensureCardMods() {
  if (mods) return null;
  if (!modsP) modsP = Promise.all([import('../game/landmarks.js'), import('../game/places.js')]).then(([L, P]) => { mods = { buildCenterpiece: L.buildCenterpiece, SETPIECES: L.SETPIECES, PLACES: P.PLACES, PLACE_CENTER: P.PLACE_CENTER }; return mods; });
  return modsP;
}

/** @type {Map<string, string>} */
const cache = new Map();
const keyOf = (m) => m.id + '|' + (Theme.idx ? 1 : 0);
/** The picture already made for this mission in this layer, or ''. */
export const madeCard = (m) => cache.get(keyOf(m)) || '';
export const hasCard = (m) => cache.has(keyOf(m));

/** Put a made picture into every frame on the page waiting for it. */
export function showCard(id, url) {
  if (!url) return;
  for (const n of document.querySelectorAll(`.opost[data-post="${id}"] .pic`)) n.innerHTML = `<img src="${url}" alt="">`;
}

/**
 * Build the scene and shoot it; a step per piece, so no slice of the queue is long.
 * @param {any} m a mission (data/missions.js)
 * @returns {Generator<any, string, any>}
 */
export function* cardSteps(m) {
  const key = keyOf(m);
  if (!mods) return '';
  const ti = Theme.idx ? 1 : 0, horror = ti === 1, A = ARENAS[m.arena];
  if (!A) { cache.set(key, ''); return ''; }
  const T = arenaTheme(A, ti, m.place), P = { ...T.pal, bgc: T.bg }, G = T.g || [0x888888, 0x777777, 0x555555];
  const scene = new THREE.Group();
  // the ground it stands on: a round of the level's paving with its darker edge and a plaza ring
  const gb = new Builder(P);
  gb.cyl(G[2], 11.6, 11.9, 0.5, 30, 0, -0.3, 0);
  gb.cyl(G[0], 11.2, 11.2, 0.12, 30, 0, 0, 0);
  gb.cyl(G[1], 6.4, 6.4, 0.05, 24, 0, 0.07, 0);
  gb.cyl(G[0], 5.6, 5.6, 0.05, 24, 0, 0.09, 0);
  scene.add(gb.build(undefined, { shadow: false }));
  yield;
  const PL = m.place && mods.PLACES[m.place], fn = PL && PL.center && mods.PLACE_CENTER[PL.center];
  const centre = fn ? fn(P, horror) : mods.buildCenterpiece(m.arena, P, horror);
  if (centre && centre.group) scene.add(centre.group);
  yield;
  const sets = (m.sets || []).filter((n) => mods && mods.SETPIECES[n]).slice(0, 2), rng = makeRng((m.seed || 1) * 1013 + 7);
  const spots = [[-7.6, 3.4, 1], [7.2, -4.4, 3]];
  for (let i = 0; i < sets.length; i++) {
    const b = new Builder(P);
    try { mods.SETPIECES[sets[i]](b, P, rng, horror); } catch { continue; }
    const g = b.build(undefined, { shadow: false });
    g.position.set(spots[i][0], 0.1, spots[i][1]); g.rotation.y = spots[i][2] * Math.PI / 2;
    scene.add(g);
    yield;
  }
  scene.updateMatrixWorld(true);
  const url = yield* objThumbSteps(scene, { size: 256, yaw: 0.78, pitch: 0.52, bg: T.bg, fmt: 'image/webp', q: 0.9 });
  cache.set(key, url || '');
  return url || '';
}
