// Mission data (src/data/missions.js). The comment at the top of that file is the prose version of this.
declare namespace HP {
  type ObjectiveType = 'exterminate' | 'deliver' | 'hold' | 'hunt' | 'giraffe' | 'chase' | 'escort' | 'rush' | 'overmind';

  /** `obj.director`: reinforcements while the objective runs (read by src/game/director.js). Five of the ten missions
   *  have one; the others are paced by their waves, boss or rushes. */
  interface DirectorBlock {
    /** who may be sent: `[type, weight, fromProgress?]` */
    pool: TypeWeight[];
    /** seconds between groups: at the start, at the end */
    every: [number, number];
    /** frames in a group: at the start, at the end */
    size: [number, number];
    /** full frames awake at once at the reference level area (scaled by area, never above 16) */
    cap: number;
    /** cheap swarm bodies on top of `cap` */
    swarmCap: number;
    /** rests and fights in seconds `[min, max]`, or 'steady' for no rests */
    pace: { quiet: [number, number]; skirmish: [number, number] } | 'steady';
  }

  interface Objective {
    type: ObjectiveType;
    /** exterminate: each wave is a list of [type, count] */
    waves?: TypeCount[][];
    /** exterminate/hunt: gaps[k] = seconds of quiet after round k is cleared before round k+1 (default 1.6) */
    gaps?: number[];
    /** no mend orbs (kills, lulls, cleared posts) until the boss is on the field: the player arrives with what the lead-in left it */
    leanMend?: boolean;
    /** hunt: carry[k] = round k+1 arrives once round k is down to this many hostiles (0: when it is cleared) */
    carry?: number[];
    /** rush: each rush comes out of a district nearer than this to the player when there is one */
    reach?: number;
    /** rush: the mop-up cannot finish before this many seconds (a timed set-piece, e.g. m9's crawler, is still to come) */
    minT?: number;
    count?: number;
    ambush?: TypeCount[];
    director?: DirectorBlock;
    points?: number;
    need?: number;
    /** hunt and the like: the boss's type, and its scaling */
    boss?: string;
    bossOpts?: { dmgMul?: number; hpMul?: number };
    escorts?: TypeCount[];
    hp?: number;
    speed?: number;
    calls?: TypeCount[];
    goalShare?: number;
    rest?: number;
    rushes?: Array<{ time: number; burst: TypeCount[] }>;
  }

  interface Mission {
    /** 'm1' .. 'm10': saves, rewards and tests key on it */
    id: string;
    arena: string;
    /** time of day at the start and the end, 0..1 */
    tod0: number; tod1: number;
    seed: number;
    reward: number;
    /** par time in seconds */
    par: number;
    layout: string;
    shape: string;
    travel?: boolean;
    sets?: string[];
    name: Pair;
    brief: Pair;
    goal: Pair;
    /** types shown on the mission card */
    threats: string[];
    roster?: { lean: string[]; slots: TypeWeight[] };
    /** squads already there on arrival: a list of squads, each a list of [type, count] */
    garrison?: TypeCount[][];
    patrol?: TypeCount[][];
    /** how many garrisons also get their district's own threat (default 2) */
    locals?: number;
    intro?: { type: string; say: Pair };
    newcomers?: Array<{ type: string; wait: number; say: Pair }>;
    obj: Objective;
    /** the layer breaks when this mission's boss falls */
    breaksReality?: boolean;
    place?: string;
    /** palette overrides, one object per layer */
    pal?: [market: Record<string, number | undefined>, war: Record<string, number | undefined>];
    bg?: number[];
    final?: boolean;
  }

  type SquadRole = 'wall' | 'front' | 'siege' | 'ranged' | 'overwatch' | 'guard' | 'support' | 'flank' | 'screen';
  interface SquadSlot { role: SquadRole; kinds: string[]; n: [number, number]; lead: number; ward?: SquadRole }
  /** An entry of SQUADS (src/data/squads.js). */
  interface SquadTemplate {
    name: Pair;
    first: string;
    weight: number;
    shape?: string;
    job: Pair;
    counter: Pair;
    hint: Pair;
    slots: SquadSlot[];
    range: number;
    near: number;
    speed: number;
    min: number;
    gap?: number;
    terrain: { corridor: number; open: number; high: number; interior: number };
    [more: string]: any;
  }
}
