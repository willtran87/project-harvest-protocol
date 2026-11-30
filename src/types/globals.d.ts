// Globals the code really uses. Types only: nothing in src/types reaches the bundle (docs/TYPES.md).
// These files have no top-level import or export on purpose, so everything in `namespace HP` is visible from any checked
// .js file as `HP.Something` without an import line.

/** The build stamp vite.config.js defines: shown on the title and pause screens. Absent under node (tests). */
declare const __BUILD__: { version: string; commit: string; date: string };

declare namespace HP {
  /** Every piece of player-facing text exists twice: `[market, war]` (the cosy layer first). Read one with `tx(pair)`
   *  (src/core/theme.js), never by using the pair as a string. */
  type Pair = [market: string, war: string];
  /** 0 = market (cozy), 1 = war (horror): `Theme.idx`. */
  type Layer = 0 | 1;
  type ThemeName = 'cozy' | 'horror';
  /** A list of `[type, count]` as missions, the director and spawnGroup write it. Some lists carry a third number
   *  (`[type, weight, fromProgress]` in `roster.slots` and `director.pool`). */
  type TypeCount = [type: string, count: number];
  type TypeWeight = [type: string, weight: number, fromProgress?: number];
  interface XZ { x: number; z: number }

  /** src/core/report.js FAULTS (window.__hpFaults on a debug build). */
  interface Faults { count: Record<string, number>; first: Record<string, string>; off: Record<string, boolean>; total: number; fatal: any }

  /** `window.__hp` (src/main.js, debug builds and localhost only): what the headless tests drive the game with. */
  interface TestHooks {
    /** Stop (or restart) the frame loop. */
    hold(on?: boolean): void;
    /** Advance exactly n fixed steps; draw = false skips rendering (or draws only the final step when n > 1). */
    step(dt?: number, n?: number, draw?: boolean): void;
    /** The level's own layout check: a list of faults, empty when clean. */
    layout(): string[];
    topDown(size?: number): string | null;
    /** The App (src/main.js): `.battle`, `.input`, `.save`, `.ui`, `.state`, ... Not typed yet. */
    app: any;
    grant(n?: number): void;
    unlockAll(): void;
    /** Resolves true once the mission is running. `opts.cine` keeps the fly-in; `opts.warm` forces or skips the warm-up. */
    start(id: string, opts?: { cine?: boolean; warm?: boolean }): Promise<boolean>;
    readonly ready: boolean;
    whenReady(): Promise<boolean>;
    slices: any;
    warm: any;
    theme(n: ThemeName): void;
    win(): void;
    squads(show?: boolean): string;
    advance(ms: number): void;
  }
}

/** The same hooks as a bare name: the headless tests' `page.evaluate(() => __hp.start('m1'))` callbacks run in the page. */
declare var __hp: HP.TestHooks;
declare var __by: any;
declare var __sq: any;

interface Window {
  __hp: HP.TestHooks;
  __hpFaults: HP.Faults;
  __by?: any;
  __sq?: any;
  __probe?: any;
  __layoutSeeds?: any;
  measureThreat?: any;
  /** set by installHandlers() so the window listeners are added once (the one debug global that is not behind DEBUG) */
  __hpFaultsOn?: boolean;
  // Knob tables and helpers a module hands to tests on a debug build. Each is owned by the file named.
  __hpArmour: any;   // src/game/armour.js
  __hpControl: any;  // src/game/control.js
  __hpFrames: any;   // src/game/framepool.js
  __hpSep: any;      // src/game/overlaybias.js (sepStats)
  __hpRoles: any;    // src/game/roles.js
  __hpView: any;     // src/game/view.js
  __hpLod: any;      // src/mech/bake.js
  __hpBake: any;
  __hpPlanDbg: any;
  __hpReplan: any;
  __hpSkin: any;
  __hpUnskin: any;
  __hpTick: any;
  __hpWires: any;    // src/mech/wires.js
  render_game_to_text?: () => string;
  /** the dev model gallery (src/dev/gallery.js, gallery.html only) and its batch result */
  gallery?: any;
  galleryDone?: any;
  /** Safari's older name (src/core/audio.js) */
  webkitAudioContext?: typeof AudioContext;
}
