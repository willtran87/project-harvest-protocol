// Fields this game adds to three.js itself (src/core/three-patches.js). Types only: nothing here reaches the bundle.
// This file is a module (it imports), so `declare module 'three'` below adds to three's types instead of replacing them.
import 'three';

declare module 'three' {
  interface Object3D {
    /** set once on the prototype when the lazy-matrix patch is installed */
    _hpLazy?: boolean;
    /** the last position, quaternion and scale a node's local matrix was composed from (10 numbers) */
    _hpM?: Float64Array;
    /** frame stamp: while it equals Object3D._hpFrame the whole subtree's world update is skipped (a resting far frame) */
    _hpHold?: number;
  }
  /** three's own backing fields; the lazy-matrix patch reads them directly (no getter call per node per frame) */
  interface Quaternion { _x: number; _y: number; _z: number; _w: number }
  namespace Object3D {
    /** the current hold stamp (game/swarm.js advances it); undefined before the first battle */
    let _hpFrame: number | undefined;
  }
}
