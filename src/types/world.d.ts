// The level's solid things and the marks on its floor (src/game/world.js, telegraph.js).
declare namespace HP {
  /** An entry of `world.obstacles`: an axis-aligned box. Made by world.js, structures.js, bridges.js, events.js and
   *  vehkit.js (through `world.addObstacle`). Check `alive` first: dead ones stay in the list. */
  interface Obstacle {
    x: number; z: number;
    /** half sizes along x and z */
    hx: number; hz: number;
    /** height */
    h: number;
    alive: boolean;
    /** Breakable when it has hit points and is not `nobreak`. MANY obstacles have no hp at all (walls, posts, pylons):
     *  `o.hp` is then undefined, so arithmetic on it without a check gives NaN. Vehicles use 1e9 for "never". */
    hp?: number;
    maxHp?: number;
    /** never broken by damage */
    nobreak?: boolean;
    /** stands up to ramming and small blasts */
    sturdy?: boolean;
    /** a vehicle's or float's box: its turned hull is collided with by vehkit.js (Solid); world.js collision skips it */
    obb?: boolean;
    /** not part of the flow fields (a vehicle that is driving): hostiles are steered round it, not routed round it.
     *  vehkit.js clears it and rebuilds the routes when the vehicle parks. */
    nonav?: boolean;
    moving?: boolean;
    /** what it is, for the code that cares: 'pylon', 'steppost', 'tramdoor', 'vehicle', ... (free text) */
    kind?: string;
    /** its visible object, when it has one of its own (many are part of a merged mesh and have none) */
    mesh?: import('three').Object3D;
    xmesh?: any;
    wall?: boolean;
    edge?: boolean;
    gate?: any;
    tramEnd?: boolean;
    explosive?: boolean;
    trigger?: any;
    isDeck?: boolean;
    isRubble?: boolean;
    vehicle?: any;
    top?: number;
    y0?: number;
    colors?: any;
    jam?: any;
    [more: string]: any;
  }

  type TeleShape = 'c' | 'r' | 'k'; // circle, rectangle (lane, wall), cone
  type TeleKind = 'rush' | 'blast' | 'sweep' | 'wall' | 'heal' | 'own' | 'fake';
  /** A live ground mark: what `tele(game).circle/lane/wall/cone(...)` returns and what `battle.tele.live` holds.
   *  Move it by writing x, z, a, r, len, wid while it counts down; `cancel()` removes it. */
  interface TeleHandle {
    k: TeleShape;
    x: number; z: number;
    /** heading in radians (0 for a circle) */
    a: number;
    /** circle and cone radius */
    r?: number;
    /** lane length and width */
    len?: number; wid?: number;
    /** cone half-angle */
    half?: number;
    /** seconds until it lands, and seconds elapsed */
    T: number; t: number;
    kind: TeleKind;
    /** the mark dies with its owner (`owner.alive === false`) */
    owner: { alive?: boolean } | null;
    dead: boolean;
    /** drawn completely filled */
    full?: boolean;
    war: Layer;
    cancel(): void;
  }
  interface Telegraphs {
    live: TeleHandle[];
    circle(x: number, z: number, r: number, T: number, kind?: TeleKind, owner?: object | null): TeleHandle;
    lane(x: number, z: number, a: number, len: number, wid: number, T: number, kind?: TeleKind, owner?: object | null): TeleHandle;
    wall(x: number, z: number, a: number, len: number, wid: number, T: number, owner?: object | null): TeleHandle;
    cone(x: number, z: number, a: number, r: number, half: number, T: number, kind?: TeleKind, owner?: object | null): TeleHandle;
    update(dt: number): void;
    clear(): void;
    dispose(): void;
  }
}
