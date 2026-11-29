// PROVISIONAL. Boss fights as data (src/data/bosses.js) and the kit that runs them (src/game/bosskit.js) are being written
// while this file is. It records the shape described at the top of data/bosses.js on the day it was read; check it against
// that comment before relying on it, and tighten the `any`s once the boss work has landed.
declare namespace HP {
  type BossTier = 'minor' | 'major' | 'ultimate';

  /** `c`: what an attack knows when choosing and drawing (bosskit.js ctx()). */
  interface BossCtx { g: any; b: any; pl: any; K: any; dist: number; ang: number; ux: number; uz: number; nx: number; nz: number; close: boolean; far: boolean; behind: boolean; cover: boolean; still: boolean; [more: string]: any }
  /** `k`: the kit's drawing and helper API handed to an attack (bosskit.js api()): k.lane / k.circle / k.cone / k.ring, k.spawn, ... */
  type BossKitApi = Record<string, any>;

  interface BossAttack {
    name: Pair;
    /** the answer, shown when it kills you */
    tip: Pair;
    tier: BossTier;
    /** part of the PLAYER'S MAX HULL one hit takes: minor 0.06-0.14, major 0.2-0.35, ultimate 0.4-0.6 (never above BOSSKIT.cap) */
    share: number;
    /** wind-up in seconds: never under minWind(share) */
    wind: number;
    /** the punish window after it */
    recover: number;
    cd?: number;
    when?(c: BossCtx): boolean;
    weight?: number | ((c: BossCtx) => number);
    /** part ids it needs */
    parts?: string[];
    marks?(c: BossCtx, k: BossKitApi): void;
    then?: { id: string; gap?: number; when?(c: BossCtx): boolean; mix?: number; phase?: number };
    feint?: { into: string; at: number; chance: number; mix?: number; phase?: number };
    held?: { mul: number; chance: number; mix?: number; phase?: number };
    channel?: { break: number };
    moves?: Array<{ at: number | 'land'; T: number; h?: number; to(c: BossCtx, U: any, k: BossKitApi): XZ }>;
    parry?: boolean;
    once?: boolean;
    face?: boolean;
    hold?: boolean;
    cue?: [sound: string, pitch: number];
    tick?(c: BossCtx, k: BossKitApi, dt: number): void;
    land?(c: BossCtx, k: BossKitApi): void;
    end?(c: BossCtx, k: BossKitApi): void;
    [more: string]: any;
  }

  interface BossPart { id: string; name: Pair; /** share of hull */ hp: number; arc: [centre: number, half: number]; armour: number; weak: number; say?: Pair; removes?: string[]; onBreak?(c: BossCtx, k: BossKitApi): void }
  interface BossPhase { /** hull share where it begins */ at: number; name: Pair; attacks: string[]; T?: number; enter?(c: BossCtx, k: BossKitApi): void; beat?: Array<[seconds: number, fn: (c: BossCtx, k: BossKitApi) => void]>; open?: string; spd?: number }

  /** An entry of BOSSES. */
  interface BossDef {
    hull: number;
    first: number;
    pin?: string[];
    helpers?: TypeCount[];
    hold?: boolean;
    gapK?: number;
    parts?: BossPart[];
    weak?: Array<{ arc: [number, number]; mul: number; when?(K: any): boolean }>;
    phases: BossPhase[];
    attacks: Record<string, BossAttack>;
    [more: string]: any;
  }

  /** An entry of MINI_BOSSES (src/data/minibosses.js): same shape as BossDef, except hull comes from the base frame + MINI. */
  interface MiniBossDef extends Omit<BossDef, 'hull'> {
    hull?: number;
  }
}
