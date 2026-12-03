// Parts, loadouts and the stats a loadout adds up to (src/mech/parts.js). Written from PART_LIST as it stands (359 parts).
declare namespace HP {
  /** The 20 slots of a loadout, in SLOTS order. */
  type Slot = 'head' | 'core' | 'arms' | 'legs' | 'wl' | 'wr' | 'bl' | 'br' | 'sl' | 'sr' | 'ml' | 'mr' | 'dash' | 'tune' | 'perk' | 'pattern' | 'hat' | 'flair' | 'tail' | 'mantle';
  /** What kind of part a slot takes (SLOT_KIND). */
  type PartKind = 'head' | 'core' | 'arms' | 'legs' | 'weapon' | 'back' | 'shoulder' | 'wmod' | 'dash' | 'tune' | 'perk' | 'pattern' | 'hat' | 'flair' | 'tail' | 'mantle';
  /** slot -> part id. A saved loadout from v1 had a single `back` slot (src/core/save.js fixLoadout). */
  type Loadout = Record<Slot, string>;
  /** Enemy definitions give only the slots they care about (`def.lo`). */
  type PartialLoadout = Partial<Loadout> & { back?: string };
  interface Paint { A: number; B: number; G: number }

  type DashType = 'boost' | 'jump' | 'ram' | 'hop' | 'strafe' | 'skate' | 'kick' | 'burrow' | 'anchor' | 'roll' | 'glide';
  interface Dash { type: DashType; speed: number; time: number; cost: number; cd: number }
  /** Stat multipliers and additions a part brings (`mod`). Multipliers unless the name ends in Add. */
  interface PartMod { armor?: number; speed?: number; accel?: number; turn?: number; rof?: number; cooling?: number; radar?: number; spread?: number; melee?: number; rangeMul?: number; critAdd?: number; energyAdd?: number; scrapMul?: number; pickup?: number; [stat: string]: number | undefined }

  type DefType = 'plate' | 'shield' | 'evade';
  type ResKey = 'siege' | 'suppress' | 'swarm' | 'burn' | 'shove';
  type LoadState = 'light' | 'balanced' | 'heavy' | 'overloaded' | 'illegal';
  /** Core-to-leg seating receptor class used by sockets.js to shape Cozy dish mounts and seating depth. */
  type LegMount = 'biped' | 'strider' | 'quad' | 'coiled' | 'deck' | 'ring';

  /** Common to every part. `name` and `desc` are PAIRS, not strings: `tx(part.name)`. */
  interface PartBase {
    id: string;
    kind: PartKind;
    name: Pair;
    desc: Pair;
    price: number;
    /** the animal the part belongs to (species-data.js), and its set tags */
    species?: string;
    traits?: string[];
    weight?: number;
    power?: number;
    armor?: number;
    mod?: PartMod;
    /** stamped by tagDefence(PARTS) in mech/defence-data.js */
    def?: DefType;
    defPts?: number;
    res?: Partial<Record<ResKey, number>>;
  }
  interface HeadPart extends PartBase { kind: 'head'; armor: number; weight: number; power: number; radar: number; crit: number; spread: number; lock: number; forms?: string[]; sig?: string; sigKey?: string }
  interface CorePart extends PartBase { kind: 'core'; armor: number; weight: number; powerOut: number; energy: number; regen: number; cooling: number; heatCap: number; forms?: string[]; sig?: string; sigKey?: string }
  interface ArmsPart extends PartBase { kind: 'arms'; armor: number; weight: number; power: number; rof: number; spread: number; melee: number }
  interface LegsPart extends PartBase { kind: 'legs'; armor: number; weight: number; power: number; load: number; speed: number; accel: number; turn: number; dash: Dash; fly?: number; amphib?: number }
  type WeaponKind = 'bullet' | 'flame' | 'shell' | 'blade' | 'laser' | 'missile' | 'plasma' | 'rail' | 'lob';
  interface WeaponPart extends PartBase {
    kind: 'weapon'; weight: number; power: number;
    wk: WeaponKind; dmg: number; rate: number; heat: number; spread: number; speed: number; range: number; color: number;
    /** a sound cue name (tests/audio-cues.mjs checks it exists) */
    snd: string;
    pellets?: number; kick?: number; aoe?: number; spin?: number; burst?: number; charge?: number; hold?: number; dpsK?: number; leech?: number; heatScale?: number; chill?: number; lunge?: number; step?: number;
    fuse?: boolean; whiff?: number; pin?: number; focus?: boolean; ap?: boolean; arc?: number; deflect?: boolean; wc?: string; single?: boolean; line?: number; dashMul?: number; dashRefund?: number;
    shove?: number; breach?: number; stun?: number; flank?: number; style?: string; laneWid?: number; wideBeam?: number; brittle?: number; dripZone?: boolean; lineCool?: number; execReset?: number;
    recoilBack?: number; muzzleClear?: number; redline?: number; fanDash?: number;
    beamRate?: number; handCrit?: number; modId?: string; modCol?: [number, number]; modVent?: number; modBlast?: number;
    modTwinRail?: boolean; modLineAmp?: boolean; modQuick?: boolean; modRicochet?: boolean; modSpritz?: boolean;
    modCrunch?: boolean; modGlaze?: boolean; modScoville?: boolean; modEcho?: boolean; modMarkN?: number; modKnock?: number;
    pierceLeft?: number;
    combo?: { n: number; win: number; mul: number; arc?: number; range?: number; shove?: number };
    rush?: { len: number; maxLen: number; wid: number; spd?: number };
    slam?: { dist: number; r: number };
    tip?: { from: number; mul: number; stun?: number };
    tracer?: { n: number; mul: number };
    status?: Record<string, number>;
    ramp?: { per: number; max: number; burn?: number };
    seekMark?: { r: number; turn: number };
    over?: { t: number; mul: number; heat: number };
    fork?: { n: number; r: number; k: number };
    vent?: { t: number; dmg: number; aoe: number; burn?: number };
    mag?: { n: number; reload: number; win: number[]; bonus: number; fumble: number };
    pull?: { dist: number; t: number; open: number };
    still?: { t: number; dmg: number; aoe: number };
    lobCharge?: { t: number; mul: number; aoe: number; overHi?: number };
    sunCharge?: { t: number; mul: number; aoe: number };
    salvoLock?: { t: number; min: number; max: number; r: number };
    refract?: { n: number; ang: number; r: number; k: number };
    sweepSear?: { dmg: number; cd: number; burn: number };
    guardPop?: { r: number; dmg: number };
    ricochet?: { n: number; mul: number; r: number };
    stakeArc?: { delay: number; k: number };
    exotic?: string;
    exo?: Record<string, any>;
    /** per-weapon extras; their inner shapes differ by weapon (being edited: see the weapon entries in parts.js) */
    rider?: Record<string, any>;
    fl?: Record<string, any>;
    lob?: Record<string, any>;
  }
  interface BackPart extends PartBase { kind: 'back'; weight: number; power: number; /** which back unit it is ('none', 'missile', 'mortar', 'repair', ...) */ bk: string; dmg?: number; aoe?: number; count?: number; cd?: number; heal?: number; charges?: number; rate?: number; dur?: number; range?: number; amount?: number }
  interface ShoulderPart extends PartBase { kind: 'shoulder'; auto?: string; sh?: string }
  interface WmodPart extends PartBase {
    kind: 'wmod';
    wrole?: 'prep' | 'infuse' | 'finish';
    scol?: [number, number];
    wm?: {
      dmg?: number; rate?: number; heat?: number; range?: number; speed?: number; spread?: number; spreadAdd?: number;
      arc?: number; aoe?: number; aoeAdd?: number; critAdd?: number; knock?: number; vent?: number;
      wide?: boolean; blast?: boolean; pierce?: boolean; quick?: boolean; status?: string;
      ricochet?: boolean; spritz?: boolean; crunch?: boolean; glaze?: boolean; scoville?: boolean; echo?: boolean;
      rider?: Record<string, any>;
    };
  }
  interface DashPart extends PartBase { kind: 'dash'; dash?: Dash }
  interface TunePart extends PartBase { kind: 'tune' }
  interface PerkPart extends PartBase { kind: 'perk' }
  interface PatternPart extends PartBase { kind: 'pattern'; pat?: number }
  /** NOTE: a flair's `fl` is a string id; a weapon's `fl` is an object. Same key, two meanings. */
  interface FlairPart extends PartBase { kind: 'flair'; fl?: string; wear?: string; trophy?: string }
  interface HatPart extends PartBase { kind: 'hat'; wear?: string; trophy?: string }
  interface TailPart extends PartBase { kind: 'tail'; tl?: string; tv?: Record<string, number> }
  interface MantlePart extends PartBase { kind: 'mantle'; mt?: string; mv?: Record<string, any> }

  /** Any entry of PART_LIST / PARTS[id]. Narrow on `kind` before reading a kind's own fields. */
  type Part = HeadPart | CorePart | ArmsPart | LegsPart | WeaponPart | BackPart | ShoulderPart | WmodPart | DashPart | TunePart | PerkPart | PatternPart | FlairPart | HatPart | TailPart | MantlePart;

  /** What computeStats(loadout) returns. `parts` holds the part objects by slot (plus `back`, the pair's first unit). */
  interface Stats {
    armor: number; weight: number; load: number; loadMax: number; power: number; powerOut: number; ratio: number; mob: number;
    wstate: LoadState; overloaded: boolean; overweight: boolean; overpower: boolean; valid: boolean;
    speed: number; accel: number; turn: number; dash: Dash;
    energy: number; regen: number; cooling: number; heatCap: number; radar: number; crit: number; lock: number; spread: number; rof: number; melee: number;
    dpsL: number; dpsR: number; heatUp: number;
    parts: Partial<Record<Slot | 'back', Part>> & { head: HeadPart; core: CorePart; arms: ArmsPart; legs: LegsPart; wl: WeaponPart; wr: WeaponPart; bl: BackPart; br: BackPart; back: BackPart };
    sets: Array<{ t: string; n: number; k: number }>;
    /** signature key -> level */
    sigs: Record<string, number>;
    kit: string | null; optic: string | null; reactor: string | null;
    pairing?: { id: string; n: [string, string]; d: [string, string] } | null;
    outfitDuo?: { id: string; hat: string; flair: string; n: [string, string]; d: [string, string] } | null;
    wperk: 'light' | 'heavy' | null;
    headSig?: { id: string; k: string; v: number; n: [string, string]; d: [string, string] };
    limbs: Array<{ id: string; k: string; [more: string]: any }>;
    def: { pts: Record<DefType, number>; res: Record<string, number>; type: DefType | null };
    plate: number; ward: number; graze: number; slip: number; dashCut: number;
    // The player adds more at run time (toppings, pilot, extensions): scrapMul, pickup, luck, ventMul, backCdMul, ...
    [added: string]: any;
  }
}
