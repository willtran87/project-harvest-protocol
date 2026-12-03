// The save file (src/core/save.js: freshSave() is the shape, migrate() the history).
// Versions:  v1 single `back` slot, no tiers/builds/exts.   v2 left and right back slots.   v3 shoulder, weapon-mod, dash,
// tuning, knack, coat and flair slots.   v4 version stamp, key binds, onboarding flags, `broke`.   v5 (current) settings
// gore/diff/arrive/fx/plain and the comfort and controller block; seenParts; outfit names; per-mission `side` and `diff`;
// `survey`; `story`; `recovered`; `met`.
// migrate() never trusts `v`: every step also repairs a damaged save of the current version. Bump SAVE_VERSION and extend
// this file on every change of shape.
declare namespace HP {
  /** One mission's record. `side` and `diff` are only present once earned. */
  interface MissionRecord { cleared: boolean; best: number; side?: boolean; /** hardest difficulty cleared on */ diff?: 0 | 1 | 2 }

  /** What a visit charted for the mission list's map (ui/orders.js). Only pictures: dropped, never repaired. */
  interface Survey { t: number[] | null; g: number[][]; o: number[][]; s: number[] | null; mb: number[] | null; sn: string[] | null; sp: string[] }

  interface Settings {
    volume: number; music: number; fx: number;
    rows: 540 | 720 | 810 | 900 | number;
    shake: number; fxq: number; calmFlash: number; calmWarp: number; speed: number; text: number; calm: number;
    /** war-layer remains: 2 full, 1 reduced, 0 off */
    gore: number;
    /** arrival sequences: 1 full, 0 short */
    arrive: number;
    /** 0 gentle, 1 standard, 2 spicy (DIFFICULTY) */
    diff: number;
    plain: number;
    /** action -> key code ('KeyW', 'Mouse0', ...): BIND_ACTIONS */
    binds: Record<string, string>;
    // comfort switches, 0 or 1
    cb: number; fringe: number; captions: number; toggleDash: number; toggleFire: number; autoFire: number; assist: number; bigMap: number; padInvert: number; padSwap: number;
    rumble: number; padDz: number; padSens: number;
    /** action -> pad button index 0..15 */
    padBinds: Record<string, number>;
    /** pre-mission ready gate: 1 show button, 0 go straight in, undefined = auto (!app._autoDeploy) */
    deployKey?: 0 | 1;
  }

  /** A stored outfit (the hangar's four build slots; a slot may be empty). */
  interface Build { loadout: Loadout; paint: Paint; pilot: string; exts: string[]; name?: string }

  interface Save {
    /** SAVE_VERSION when written */
    v: number;
    scrap: number;
    /** part, pilot and extension ids */
    owned: string[];
    pilot: string;
    exts: string[];
    loadout: Loadout;
    paint: Paint;
    missions: Record<string, MissionRecord>;
    survey: Record<string, Survey>;
    theme: ThemeName;
    /** story scenes already shown */
    seen: Record<string, any>;
    /** STORY_VERSION the `seen` and `finished` flags belong to */
    story: number;
    tut: Record<string, any>;
    met: Record<string, any>;
    /** part id -> upgrade tier */
    tiers: Record<string, number>;
    builds: Array<Build | null>;
    /** null until the shelf has been visited once */
    seenParts: string[] | null;
    /** how the last mission went, for Tabs to remark on */
    last: Record<string, any> | null;
    recovered: number;
    totals?: { kills: number; time: number; sorties: number; earned: number };
    tops: string[];
    topPick: string[];
    /** mission id -> reward slots already given ('clear', 'side', 'mini', 'par', 'spicy') */
    claims: Record<string, string[]>;
    cards: Record<string, string[]>;
    second: { on: boolean; cleared: Record<string, true> };
    broke: boolean;
    started: boolean;
    finished: boolean;
    settings: Settings;
  }

  /** One line of slotInfo(): null for an empty slot. */
  type SlotInfo = { cleared: number; scrap: number; owned: number; finished: boolean } | { broken: boolean } | null;
}
