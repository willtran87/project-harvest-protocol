// Hostiles, damage and spawning (src/game/enemies.js, battle.js, tactics.js, control.js, entries.js).
// The live objects here grow fields at run time from many modules. Each interface lists the fields other modules read or
// write and says who owns them; the `[field: string]: any` at the end keeps unlisted ones legal until their owner is typed.
declare namespace HP {
  // ---------------------------------------------------------------- definitions

  /** An entry of ENEMY_DEFS (enemies.js, plus ARCH_DEFS from archetypes.js and HVEH_DEFS from hvehicles.js merged in, plus
   *  the generated `x_<type>` elite variants). */
  interface EnemyDef {
    name: Pair;
    hp: number;
    speed: number;
    /** REQUIRED: positions, marks and spawn spacing are computed from it. A def without one gives NaN positions. */
    radius: number;
    /** which brain drives it: 'grunt', 'flak', 'rusher', 'sniper', ..., an archetype id ('a_hook'), or 'vehicle' */
    ai: string;
    scrap: number;
    /** frame budget weight (the director counts these) */
    cost: number;
    scale?: number;
    range?: number;
    /** built from parts like the player: a partial loadout. Without it, `model` names a small machine. */
    lo?: PartialLoadout;
    model?: 'drone' | 'roller' | 'turret' | string;
    fly?: boolean;
    holo?: boolean;
    boss?: boolean;
    /** a guard (miniboss.js) */
    mini?: boolean | string;
    swarm?: boolean | { kind?: string; [more: string]: any };
    small?: boolean;
    /** keep a kind's shot effects when its body is swapped */
    fxSpecies?: string | null;
    // generated elite variants
    elite?: boolean;
    /** the plain type an `x_` variant was made from; Enemy.type is this, not the key */
    base?: string;
    // archetypes.js
    arch?: string;
    pal?: any;
    chorus?: boolean;
    // hvehicles.js (hostile vehicles: built and driven there, not by Enemy)
    vehicle?: string;
    turn?: number;
    weight?: number;
    [more: string]: any;
  }

  // ---------------------------------------------------------------- damage

  /** What a hit was. Free text in the code today (57 distinct values); these are the ones logic branches on. */
  type DamageKind = 'bullet' | 'rail' | 'laser' | 'blade' | 'missile' | 'mortar' | 'plasma' | 'flame' | 'blast' | 'shot' | 'burn' | 'thorn' | 'bit' | 'sonar' | 'ram' | 'crush' | (string & {});

  /** The second argument of `battle.damage(target, amount, info)` and of every `takeDamage(amount, info)`.
   *  Every field is optional and receivers must cope with `{}`; several takeDamage implementations take no info at all
   *  (see docs/TYPES.md, inconsistencies). */
  interface DamageInfo {
    /** where it landed (for sparks and for which side of a target was hit) */
    x?: number; y?: number; z?: number;
    /** unit direction the hit was travelling. Present means "a directed hit": knock-back, facing and front/back armour
     *  all test `info.dx !== undefined`. Give both or neither. */
    dx?: number; dz?: number;
    kind?: DamageKind;
    crit?: boolean;
    /** who dealt it. NOT one type today: a live object in most places, a string ('swarm', 'burn', 'suppress') in others. */
    from?: any;
    /** weapon class override read by armour.js / swarm.js, and a heavy-hit flag */
    wc?: string;
    hv?: boolean;
    // boss kit (provisional: bosskit.js is being written)
    /** the boss attack this hit belongs to (its id) */
    atk?: string;
    /** the mark may be parried; player.js then sets `parried` (and `reflect`) on the SAME object for the kit to read */
    parry?: boolean;
    parried?: boolean;
    reflect?: boolean | number;
    reflected?: boolean;
  }

  /** Anything `battle.damage` can be pointed at: hostiles, the player, allies, structures, vehicles, sky targets. */
  interface Damageable {
    alive: boolean;
    x: number; z: number;
    /** 1 = hostile; the player and friends are 0 */
    team?: number;
    untargetable?: boolean;
    /** returns the damage actually dealt (0 = blocked or ignored) */
    takeDamage(d: number, info?: DamageInfo): number;
    [more: string]: any;
  }

  // ---------------------------------------------------------------- spawning

  /** Options of `battle.spawnGroup(list, opts)` / `entries.launch(list, opts)`. Tests always pass `{}`. */
  interface SpawnOpts {
    /** land round this spot (a boss's summons, an escort). `radius` is the caller's own size and is OPTIONAL in callers:
     *  readers must write `(near.radius || 0)`. */
    near?: { x: number; z: number; radius?: number };
    close?: boolean;
    big?: boolean;
    /** seconds before the first one appears (default 0.9) */
    delay?: number;
    /** a helper called in by a boss or courier: comes in during a boss fight, gets only part of the sturdiness bonus */
    soft?: boolean;
    /** sent for by a guard (miniboss.js) */
    called?: any;
    /** share of ground units that go for the convoy instead of the player */
    goalShare?: number;
    // entries.js
    /** force an entry method by id, and its site */
    entry?: string;
    site?: XZ & Record<string, any>;
    lead?: number;
    /** called as each hostile is built */
    on?: (e: Enemy) => void;
    range?: number;
    // carried through to each hostile's own options
    squad?: string | Squad;
    noSquad?: boolean;
    mod?: 'fast' | 'armoured' | 'volatile' | 'shielded' | 'regen' | 'ricochet' | 'cluster';
    noMod?: boolean;
    [more: string]: any;
  }

  /** Options of `new Enemy(game, type, x, z, opts)`; tactics.onSpawn and archInit read the same object. */
  interface EnemyOpts {
    /** no elite roll */
    plain?: boolean;
    /** a structure (or the convoy) to attack instead of the player */
    goal?: Damageable | null;
    hpMul?: number;
    dmgMul?: number;
    soft?: boolean;
    /** already on the ground: no drop-in */
    noDrop?: boolean;
    squad?: string | Squad;
    noSquad?: boolean;
    mod?: SpawnOpts['mod'];
    noMod?: boolean;
    called?: any;
    leader?: Enemy;
    twin?: any;
    [more: string]: any;
  }

  /** A record waiting in `battle.pending` (spawnGroup pushes them; entries.js holds their clocks). */
  interface PendingSpawn { t: number; type: string; x: number; z: number; opts: EnemyOpts; via?: string; ex?: number; ez?: number; pod?: boolean; entry?: string; [more: string]: any }

  // ---------------------------------------------------------------- the live hostile

  type Role = 'front' | 'ranged' | 'support' | (string & {});
  type ControlKind = 'stun' | 'freeze' | 'down' | 'stagger' | 'flinch' | 'slow' | 'open' | 'hold';
  type ControlRank = 'boss' | 'mini' | 'elite' | null;

  /** A live hostile (class Enemy, src/game/enemies.js). Vehicles, swarm bodies and the special bosses are other classes
   *  that carry the same core fields (see Damageable). */
  interface Enemy extends Damageable {
    game: any;
    def: EnemyDef;
    /** the plain type: for an elite this is `def.base`, not 'x_...' */
    type: string;
    team: 1;
    x: number; z: number; y: number;
    vx: number; vz: number;
    /** knock-back velocity */
    kx: number; kz: number;
    radius: number;
    hp: number; maxHp: number;
    dmgMul: number;
    alive: boolean;
    untargetable: boolean;
    heading: number; aim: number;
    state: 'drop' | 'fight' | (string & {});
    isBoss: boolean;
    name: Pair;
    goal: Damageable | null;
    pal: any;
    /** set when built from parts (def.lo) */
    mech?: any;
    /** set when a small machine (def.model) */
    mat?: any;
    model?: any;
    root: import('three').Object3D;
    /** gun timers */
    cd: number; cd2: number; cd3: number;
    /** seconds of marked wind-up left */
    tellT: number;
    lastHitK?: DamageKind;
    die(silent?: boolean): void;
    knock(vx: number, vz: number): void;
    shoot(ang: number, o?: Record<string, any>): void;
    update(dt: number): void;
    dispose(): void;

    // ---- attached by other modules (owner in brackets). All may be undefined.
    /** [tactics.js onSpawn] undefined for bosses, guards, holos and kinds with no role */
    role?: Role;
    /** [tactics.js _join/_leave] null after leaving */
    squad?: Squad | null;
    isLead?: boolean;
    /** [tactics.js _slots] place in a loose squad; formations.js uses its own slot fields */
    _slot?: { lat: number; back: number } | null;
    /** [entries.js stamp / _none] how it came in: every active hostile has one ('none' is a test failure) */
    entry?: { id: string; t: number; n: number };
    /** [director.js] the garrison or patrol post it belongs to, the type it was listed as, and where it stands guard */
    post?: any;
    rtype?: string;
    px0?: number; pz0?: number;
    /** [modifiers.js] its modifier, if any */
    mod?: any;
    /** [control.js] crowd-control state: seconds left, and the diminishing-returns bookkeeping */
    stunT?: number;
    slowT?: number;
    _cc?: { n: number; last: number; imm: number; cue: number };
    /** [battle.js damage / player marks / status.js] */
    markT?: number;
    burnT?: number; burnDps?: number;
    _st?: { chillT: number; shockT: number; stickyT: number; frozenT: number; lock: number; arcAt: number; fxT: number; slowT: number; saidM?: number };
    /** [hpbars.js reads, takeDamage and armour.js write] */
    shownT?: number;
    /** [bosskit.js attachBoss] the kit's state for a boss on it (provisional) */
    bk?: any;
    /** [miniboss.js] */
    mini?: any;
    /** [drops.js / entries.js] damage multiplier while unfolding from a pod */
    unfoldMul?: number;
  }

  // ---------------------------------------------------------------- squads (battle.tactics)

  /** class Squad (tactics.js); formations.js adds the template fields. */
  interface Squad {
    id: number;
    members: Enemy[];
    leader: Enemy | null;
    /** the most members it ever had */
    n0: number;
    state: 'advance' | (string & {});
    target: Damageable | null;
    born: number;
    /** [formations.js] template id when it holds a named formation, and whether its leader has just fallen */
    tpl?: string;
    broken?: boolean;
    planned?: boolean;
    teach?: boolean;
    keep?: number;
    [more: string]: any;
  }

  /** A row of `tactics.squads()`. Rows are reused between calls: read, do not keep. */
  interface SquadRow { id: number; tpl: string; name: string; job: string; counter: string; state: string; alive: number; n0: number; leader: Enemy | null; members: Enemy[]; x: number; z: number; asleep: boolean }

  /** The part of `battle.tactics` other systems call (the header of tactics.js is the source). */
  interface TacticsApi {
    form(list: Enemy[], opts?: { leader?: Enemy }): Squad;
    /** an empty squad of this template: pass it as spawn option `squad` */
    plan(tpl: string, opts?: { keep?: number; teach?: boolean }): Squad;
    squads(): SquadRow[];
    readout(): string;
    /** a straight shot against a linked wall */
    wallHit(x: number, z: number, dx: number, dz: number, maxT: number): { t: number; e: Enemy } | null;
    wallLen(x: number, z: number, dx: number, dz: number, max: number): number;
    intake(e: Enemy, d: number, info: DamageInfo): number;
    post(e: Enemy, out: XZ): any;
    behindWall(e: Enemy, out: XZ): any;
    backPoint(e: Enemy, out: XZ): any;
    fallback(e: Enemy): any;
    mayAct(e: Enemy): boolean;
    onGuardBreak(e: Enemy): void;
    onSiege(e: Enemy, x: number, z: number, r: number, T: number): void;
    screenPoint(e: Enemy, out: XZ): any;
    scatter: { x: number; z: number; r: number; until: number };
    scatterAt(x: number, z: number, r?: number, T?: number): void;
    onSpawn(e: Enemy, opts?: EnemyOpts): void;
    onDeath(e: Enemy): void;
    spawnMini(id?: string, x?: number, z?: number): any;
    mods: { roll(e: Enemy, mod?: string): void; damage(e: Enemy, d: number, info: DamageInfo): number; [more: string]: any };
    forms: any;
    [more: string]: any;
  }

  // ---------------------------------------------------------------- entrances (src/game/entries.js registerEntry)

  type UnitKind = 'ground' | 'fly' | 'holo' | 'vehicle';
  /** An entry of ENTRY_TEXT (src/data/entries.js) or a method's own `text`. */
  interface EntryText { say: Pair; big?: Pair; wake?: Pair }
  interface EntryGroup { kind: UnitKind; units: any[]; n: number; weight: number; threat: number; big: boolean; near: any; heavy: number; small: number; elite: number; roles: { front: number; ranged: number; support: number }; opts: SpawnOpts }
  interface EntryPlace { x: number; z: number; dist: number; seen: boolean; sx: number; sy: number; open: number; indoor: boolean; under: boolean; high: number; district: any; site: any }
  interface EntryStep { at: number; run(ctx: EntryCtx): void }
  interface EntryPlan { steps: EntryStep[]; marks?: Array<{ x: number; z: number; r: number }>; lead?: number }
  interface EntryCtx {
    g: any; seq: any; war: boolean; lead: number; units: any[]; stagger: number;
    release(unit: any, x: number, z: number, o?: { how?: 'pod' | 'walk' | 'place'; from?: XZ; via?: 'door' | 'tram' | 'tunnel'; delay?: number; exposed?: number; hurt?: number; stun?: number; on?: (e: Enemy) => void; [more: string]: any }): void;
    deny(unit: any): void;
    fail(why: string): void;
    mark(x: number, z: number, r: number, T: number): any;
    ping(x: number, z: number, big?: boolean): void;
    say(pair: Pair, x?: number, z?: number): void;
    sound(name: string, x?: number, z?: number, o?: any): void;
    spot(x: number, z: number, r0?: number, r1?: number): XZ;
    slots(units: any[], x: number, z: number, facing: number): XZ[];
    target(o: { x: number; z: number; y?: number; radius?: number; hp?: number; onDown?: (t: any) => void }): Damageable;
  }
  /** The object given to registerEntry(). Only `id` and `plan` are required. */
  interface EntryMethod {
    id: string;
    kinds?: UnitKind[];
    near?: boolean;
    staple?: boolean;
    cost?: number;
    leadK?: number;
    /** `big` is the banner for a set-piece arrival. One entry of ENTRY_TEXT (dormant) has no `big`: readers must test it. */
    text?: EntryText;
    sites?(game: any, group: EntryGroup, near: any): Array<XZ & Record<string, any>> | null | undefined;
    fits?(place: EntryPlace, group: EntryGroup, game: any): number;
    plan(group: EntryGroup, site: any, ctx: EntryCtx): EntryPlan | EntryStep[] | null;
    tick?(seq: any, dt: number, ctx: EntryCtx): void;
    busy?(seq: any): boolean;
    end?(seq: any, why: 'done' | 'over' | 'failed', ctx: EntryCtx): void;
  }
}
