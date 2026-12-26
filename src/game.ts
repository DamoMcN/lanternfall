// Core simulation for Lanternfall
import { UNITS, BLDGS, MULT, TIER_COST, SUPER_CHARGE, ABILITY_CD, Faction, Domain, UnitDef, BldgDef, Cost, AttackDef, BLDG_UPGS, UNIT_HP_MULT, levelCost, LEVEL_TIME, LEVEL_TIER, RESEARCH, researchCost, RES_NAMES } from './data';
import { Rules, defaultRules, catOf } from './behaviour';
import { N, T_WATER, T_ROCK, T_SHALLOW, T_SAND, T_MARSH, T_BRIDGE, generateMap, RNG } from './map';
import { findPath, lastCut as pathCut } from './path';
import { Dark } from './dark';
import { Watchers } from './watcher';
import { Surface } from './surface';

export interface Order { type: 'idle' | 'move' | 'amove' | 'attack' | 'gather' | 'build' | 'return' | 'hold' | 'patrol' | 'follow' | 'explore' | 'burn'; x?: number; y?: number; target?: number; tile?: number; x2?: number; y2?: number; box?: number[]; t?: number; wp?: number[]; wi?: number; lap?: number; skip?: number[] }
/** Worker automation (Workers tab): crew jobs, plus per-worker pins. t/o/m = timber/oil/metal, rep = repair buildings. */
export type CrewKey = 't' | 'o' | 'm' | 'rep';
export type Job = CrewKey | 'least' | 'free';
export interface Crew { t: number; o: number; m: number; rep: number; rest: 'forest' | 'least' }
export const CREW_KEYS: CrewKey[] = ['t', 'o', 'm', 'rep'];
const SPEND = 'Spending (build, train, research)', REWARD = 'Rewards and events';
export interface Ent {
  id: number; kind: 'unit' | 'bldg' | 'res' | 'obj'; owner: number; key: string;
  x: number; y: number; hp: number; maxHp: number; dead?: boolean;
  // unit
  u?: UnitDef; order?: Order; queue?: Order[]; path?: { x: number; y: number }[]; pathT?: number; pathWait?: number; cd?: number; tgt?: number;
  carry?: number; carryType?: 't' | 'o' | 'm'; gatherT?: number; lastGather?: { kind: 'tree' | 'seep' | 'ore'; id: number; tile: number };
  burnT?: number; fbCd?: number; xp?: number; rank?: number; facing?: number; moving?: boolean; stuckT?: number; partial?: boolean; lastPos?: [number, number]; atkAnim?: number; hitFlash?: number;
  home?: { x: number; y: number }; leash?: boolean; blind?: number; z?: number; acquireT?: number; focus?: number; regenT?: number; slowT?: number; summoned?: boolean;
  // formations / bearers
  fmode?: 'hold' | 'engage'; nFollow?: number; fSpeed?: number; fslot?: number; fGoal?: [number, number]; shieldCd?: number; anchor?: { x: number; y: number }; spdMult?: number; fleeT?: number; haltT?: number;
  glow?: boolean; squad?: number; squadSpd?: number; contactT?: number; name?: string; officer?: boolean; morale?: number; nerve?: number; routT?: number; rallyCd?: number; routKind?: string; lmode?: 'open' | 'hooded' | 'out'; revealT?: number; hid?: boolean; san?: number; traits?: string[]; brokeT?: number; brokeKind?: string; brokeOrder?: Order; brokeQueue?: Order[]; down?: boolean; downT?: number; carriedBy?: number; carrying?: number; healT?: number; inInfirmary?: number; mstate?: string; mtgt?: number; mcd?: number; flankedT?: number; flankMorale?: number; working?: boolean; workAcc?: number; folkT?: number; noRoom?: boolean; job?: Job; crew?: CrewKey; crewT?: number;
  px?: number; py?: number; flipS?: number; // last sim position (for smooth drawing) and the drawn left-right facing
  snatchT?: number; // being dragged into the dark by a snatcher // squad: id of the light (or dark) bearer this unit marches with
  // building
  b?: BldgDef; tx?: number; ty?: number; size?: number; built?: boolean; progress?: number; prevTrees?: number[]; prod?: { key: string; t: number; total: number; cost?: Cost }[]; rally?: { x: number; y: number };
  charge?: number; builders?: number; level?: number; upgs?: string[];
  /** enemy building as you last saw it (set in computeVis while its tile is in view): unseen land draws this, not the live state */
  seen?: { built: boolean; progress: number; level: number; upgs: string[]; hp: number; maxHp: number };
  // resource / objective
  amount?: number; objKind?: string; capture?: number; capOwner?: number; guards?: number[]; data?: any;
}
/** Owner id of the dark threats (swarm, Taken, wild guards). Real players are every other id >= 0: 0 (you), 1, 3, 4. */
export const DARK = 2;
/** seconds a player has to finish a new HQ after losing their last one */
export const HQ_GRACE = 120;
/** seconds the resource hover averages income and spending over */
export const FLOW_WINDOW = 20;
export const isP = (o: number) => o >= 0 && o !== DARK;
export interface Player {
  team: number;
  id: number; faction: Faction; res: { t: number; o: number; m: number }; supply: number; cap: number; tier: number; ai: boolean;
  heroId: number; heroCd: number; heroDeadT: number; food: number; foodRate: number; mood: number; raidT: number; dmgBonus: number; gatherMult: number; alive: boolean; hqN: number; hqPeak: number; hqGrace: number;
  research: { atk: number; arm: number; spd: number }; rules: Rules;
  stats: { gathered: number; kills: number; lost: number; built: number; trained: number; army: number[]; eco: number[] };
}
export interface Proj { x: number; y: number; z: number; sx: number; sy: number; tx: number; ty: number; tgt: number; speed: number; t: number; dur: number; atk: AttackDef; owner: number; kind: string; mult: number; src: number }
export interface Fx { kind: string; x: number; y: number; t: number; life: number; r?: number; c?: string; vx?: number; vy?: number; vz?: number; z?: number; text?: string; owner?: number; fr?: number; sc?: number; flip?: number; a2?: boolean }
export interface Zone { kind: 'flare' | 'swallow' | 'vortex' | 'lance' | 'lightning' | 'meteor' | 'shield'; x: number; y: number; r: number; t: number; life: number; owner: number; delay?: number; tick?: number; src?: number }
export interface Mutators { goldRush?: boolean; meteors?: boolean; endlessNight?: boolean; glassCannons?: boolean; wildfire?: boolean; chaosWeather?: boolean; turbo?: boolean; sandbox?: boolean }

export const PROMOTE_RANK = 3, DOWN_CHANCE = 0.7, DOWN_TIME = 90, HEAL_TIME = 20;
export const OFFICER_LIGHT = 4; // officers always carry a torch of at least this radius
export const REGROW_TIME = 360; // seconds before a felled tree grows back
export const FOLK_RESPAWN = 90, FOLK_FIRST = 6; // seconds before a townsperson replaces one who died / first arrives after a building opens
export interface Folk { id: number; owner: number; bldg: number; kind: string; x: number; y: number; tx: number; ty: number; wait: number; face: number; state: 'walk' | 'work' | 'flee' | 'enter' | 'in'; phase: number; go?: number; stuck?: number }
export const BURN_TIME = 14, BURN_RATE = 0.025; // building fire: seconds it burns, and fraction of max HP lost per second (before resistance)
export const MELEE_CAP = 4, FLANK_SIDE = 1.25, FLANK_BACK = 1.5;

export class Game {
  rng: RNG; time = 0; nextId = 1; dark!: Dark; watchers!: Watchers; saints = true;
  terrain: Uint8Array; trees: Float32Array; treeMax: Float32Array; deco: Uint8Array; heightMap: Float32Array; burnt: Uint8Array; surf: Surface; cliffMask: Uint8Array; regrow = new Map<number, number>(); folk: Folk[] = []; folkId = 1;
  burnB = new Set<number>(); fire = new Float32Array(N * N); burning = new Set<number>();
  firebreak = new Float32Array(N * N); fbTiles = new Set<number>();
  occ = new Int32Array(N * N); // building id occupying tile
  soft = new Uint8Array(N * N); // 1 = building tile that units can still walk over (the empty corners of a big footprint; occ still blocks building here)
  /** Light from the human player's own sources only: explored-but-unseen land shows this, never enemy light. */
  lightMine = new Float32Array(N * N);
  /** How lit each tile was the last time you saw it (any owner's light): drawn as a faint memory on land you can't see now. */
  memLight = new Float32Array(N * N);
  lightL = new Float32Array(N * N); darkG = new Float32Array(N * N); eff = new Float32Array(N * N);
  vis = new Uint8Array(N * N); explored = new Uint8Array(N * N);
  ents = new Map<number, Ent>(); list: Ent[] = []; projs: Proj[] = []; fx: Fx[] = []; zones: Zone[] = [];
  // snatchers: neutral red-eyed things that lurk at the edge of light and drag careless units into the dark
  snatches: { id: number; ex: number; ey: number; t: number; phase: 'watch' | 'drag' | 'gone'; sx: number; sy: number; tx: number; ty: number }[] = [];
  snatchCd: number[] = [150, 150, 0, 150, 150];
  /** Owner ids that are playing this match (0 first, then the AIs: 1, 3, 4). */
  pids: number[] = [0, 1];
  players: Player[] = []; human = 0; starts: { x: number; y: number }[];
  buckets: Ent[][] = []; BN = 16; lightTimer = 0; visTimer = 0; slowTimer = 0; statTimer = 0;
  event: { name: string; kind: string; t: number; life: number } | null = null; nextEventT = 420; eventIdx = 0; eventOrder: string[];
  lightMult = 1; leviathanSpawned = false; winner = -1; meteorT = 40; lightningT = 0;
  mut: Mutators; difficulty: string;
  onEvent: (type: string, data?: any) => void = () => { };
  shake = 0; pathBudget = 0; visVersion = 0;
  /** enemy buildings destroyed out of your sight: still drawn as last seen until you look at the spot again */
  ghosts: Ent[] = [];
  layout = 'strait';
  constructor(opts: { seed: number; faction: Faction; difficulty: string; mutators: Mutators; layout?: string; ais?: number; teams?: boolean }) {
    this.rng = new RNG(opts.seed ^ 0x9e3779b9);
    this.mut = opts.mutators; this.difficulty = opts.difficulty;
    const nAI = Math.max(1, Math.min(3, opts.ais || 1)); const m = generateMap(opts.seed, opts.layout, nAI + 1); this.layout = m.layout;
    this.terrain = m.terrain; this.trees = m.trees; this.treeMax = new Float32Array(m.trees); this.deco = m.deco; this.heightMap = m.height; this.starts = m.starts.length > 2 ? [m.starts[0], m.starts[1], m.starts[0], m.starts[2], m.starts[3]] : m.starts; this.surf = new Surface(m.grade, m.terrain, m.cliffMask); this.cliffMask = m.cliffMask;
    // starts is indexed by owner id (slot 2 is the dark: a copy of base 0 so distance checks ignore it)
    this.burnt = new Uint8Array(N * N);
    this.BN = Math.ceil(N / 8); for (let i = 0; i < this.BN * this.BN; i++) this.buckets.push([]); // 8x8-tile buckets covering the whole map
    // test build: the Last Watch against the Candle Saints (stand-in: a recoloured Watch); the Taken are now AI-only
    const pf: Faction = 'L', af: Faction = 'L';
    const mkP = (id: number, faction: Faction, ai: boolean): Player => ({ id, team: id, faction, res: { t: 400, o: 200, m: 0 }, supply: 0, cap: 0, tier: 1, ai, heroId: 0, food: 150, foodRate: 0, mood: 80, raidT: 0, heroCd: 0, heroDeadT: 0, dmgBonus: 0,
      gatherMult: 1, alive: true, hqN: 0, hqPeak: 0, hqGrace: -1, research: { atk: 0, arm: 0, spd: 0 }, rules: defaultRules(), stats: { gathered: 0, kills: 0, lost: 0, built: 0, trained: 0, army: [], eco: [] } });
    // slots: 0 you, 1 first AI, 2 the dark (never a team), 3 and 4 further AIs. Unused slots stay dead and out of `pids`.
    this.players = [mkP(0, pf, false), mkP(1, af, true), mkP(DARK, 'L', false), mkP(3, af, true), mkP(4, af, true)];
    this.pids = [0, 1, 3, 4].slice(0, nAI + 1);
    for (let i = 0; i < 5; i++) if (i !== 0 && !this.pids.includes(i)) this.players[i].alive = false;
    this.players[DARK].team = 99;
    // Teams: with 3 AIs it is you + the AI at slot 3 against the other two. Otherwise everyone is on their own.
    if (opts.teams && nAI === 3) { this.players[3].team = 0; this.players[4].team = 1; }
    const diffMult = { easy: 0.75, normal: 1.0, hard: 1.35 }[opts.difficulty] || 1;
    for (const q of this.pids) { if (q) this.players[q].gatherMult = diffMult; if (this.mut.goldRush) this.players[q].gatherMult *= 2; }
    // starting bases
    for (const p of this.pids) {
      const s = this.starts[p], f = this.players[p].faction;
      const hq = this.placeBuilding(p, f === 'L' ? 'beacon' : 'heart', s.x - 2, s.y - 2, true);
      void hq;
      const wk = f === 'L' ? 'wickling' : 'grub';
      for (let k = 0; k < 5; k++) this.spawnUnit(p, wk, s.x + 3 + (k % 3), s.y + 3 + Math.floor(k / 3));
      const sc = f === 'L' ? 'lampguard' : 'shade';
      this.spawnUnit(p, sc, s.x - 3, s.y + 3);
      this.spawnUnit(p, sc, s.x - 3, s.y + 4);
    }
    for (const o of m.objs) {
      if (o.kind === 'seep' || o.kind === 'ore') { const e = this.addEnt({ kind: 'res', owner: -1, key: o.kind, x: o.x + 0.5, y: o.y + 0.5, hp: 1, maxHp: 1, amount: o.data.amount }); this.occ[Math.floor(o.y) * N + Math.floor(o.x)] = e.id; }
      else {
        const e = this.addEnt({ kind: 'obj', owner: -1, key: o.kind, objKind: o.kind, x: o.x + 0.5, y: o.y + 0.5, hp: 1, maxHp: 1, capture: 0, capOwner: -1, data: o.data || {} });
        if (o.kind === 'cache') {
          e.guards = [];
          for (let g = 0; g < (o.data?.guards || 3); g++) {
            const a = (g / (o.data?.guards || 3)) * Math.PI * 2;
            const gu = this.spawnUnit(2, 'hollow', o.x + 0.5 + Math.cos(a) * 1.6, o.y + 0.5 + Math.sin(a) * 1.6);
            gu.home = { x: gu.x, y: gu.y }; gu.leash = true; e.guards.push(gu.id);
          }
        }
        if (o.kind === 'lighthouse' || o.kind === 'shrine') this.occ[Math.floor(o.y) * N + Math.floor(o.x)] = e.id;
      }
    }
    this.eventOrder = ['fog', 'storm', 'eclipse', 'aurora', 'starfall', 'storm', 'eclipse', 'fog', 'aurora', 'starfall'];
    this.dark = new Dark(this); this.watchers = new Watchers(this);
    if (this.mut.chaosWeather) this.nextEventT = 90;
    this.recalcSupply();
    this.computeLight();
    this.computeVis();
  }

  // ------------------------------------------------------------ entity helpers
  addEnt(p: Partial<Ent>): Ent {
    const e = { id: this.nextId++, ...p } as Ent;
    this.ents.set(e.id, e); this.list.push(e); return e;
  }
  get(id: number | undefined) { if (!id) return undefined; const e = this.ents.get(id); return e && !e.dead ? e : undefined; }
  spawnUnit(owner: number, key: string, x: number, y: number): Ent {
    const u = UNITS[key];
    const e = this.addEnt({ kind: 'unit', owner, key, u, x, y, hp: u.hp, maxHp: u.hp, order: { type: 'idle' }, queue: [], cd: 0, xp: 0, rank: 0, facing: 0, z: u.domain === 'air' ? 1 : 0, acquireT: Math.random() * 0.5 });
    if (owner === this.human && !u.hero) e.name = this.makeName();
    if (isP(owner) && !u.hero && !u.medic) e.san = 80;
    if (isP(owner) && !u.worker) { e.morale = 70; e.nerve = 0.75 + ((e.id * 2654435761) % 1000) / 2000; } // nerve 0.75-1.25: how hard bad news hits this person
    if (u.hero && isP(owner)) this.players[owner].heroId = e.id;
    if (isP(owner)) this.players[owner].supply += u.supply;
    return e;
  }
  placeBuilding(owner: number, key: string, tx: number, ty: number, complete: boolean): Ent {
    const b = BLDGS[key];
    const e = this.addEnt({ kind: 'bldg', owner, key, b, tx, ty, size: b.size, x: tx + b.size / 2, y: ty + b.size / 2, hp: complete ? b.hp : b.hp * 0.1, maxHp: b.hp,
      built: complete, progress: complete ? 1 : 0, prod: [], cd: 0, charge: 0, builders: 0, level: 1, upgs: [] });
    const cut = b.size >= 5 ? 2 : b.size >= 3 ? 1 : 0; // corner tiles within `cut` (Manhattan) of a footprint corner are empty in the art
    if (!complete) e.prevTrees = []; // remembered so cancelling the site gives the trees back
    for (let y = ty; y < ty + b.size; y++) for (let x = tx; x < tx + b.size; x++) {
      if (e.prevTrees) e.prevTrees.push(this.trees[y * N + x]);
      this.occ[y * N + x] = e.id; this.trees[y * N + x] = 0;
      const dx = Math.min(x - tx, tx + b.size - 1 - x), dy = Math.min(y - ty, ty + b.size - 1 - y);
      this.soft[y * N + x] = dx + dy < cut ? 1 : 0;
    }
    if (complete) this.recalcSupply();
    return e;
  }
  /** An HQ's level always equals its player's tier: each level gained is +25% HP, also for a rebuilt HQ. */
  syncHqLevel(b: Ent) { if (b.b!.role !== 'hq') return; const t = this.players[b.owner].tier; while ((b.level || 1) < t) { b.level = (b.level || 1) + 1; b.maxHp *= 1.25; b.hp *= 1.25; } }
  recalcSupply() {
    for (const p of this.players) p.cap = 0;
    for (const e of this.list) if (!e.dead && e.kind === 'bldg' && e.built && e.b!.supply && isP(e.owner)) this.players[e.owner].cap += e.b!.supply! + (this.hasUpg(e, 'hearth') ? 3 : 0) + (this.hasUpg(e, 'housing') ? this.tune.housing : 0);
    for (const p of this.players) p.cap = Math.min(200, p.cap);
  }
  /** Damage ledger between players (for AI grudges and opportunism). `hurt[victim][attacker]` fades with a 90 s half-ish life; `fightT[a][b]` is when a and b last hit each other. */
  private hurt: { v: number; t: number }[][] = Array.from({ length: 5 }, () => Array.from({ length: 5 }, () => ({ v: 0, t: 0 })));
  fightT: number[][] = Array.from({ length: 5 }, () => Array(5).fill(-999));
  hurtBy(victim: number, attacker: number) { const h = this.hurt[victim][attacker]; return h.v * Math.exp(-(this.time - h.t) / 90); }
  noteHit(victim: number, attacker: number, amt: number) { const h = this.hurt[victim][attacker]; h.v = this.hurtBy(victim, attacker) + amt; h.t = this.time; this.fightT[victim][attacker] = this.fightT[attacker][victim] = this.time; }
  isEnemy(a: number, b: number) { return a !== b && a >= 0 && b >= 0 && this.players[a].team !== this.players[b].team; }
  /** Same side but not the same player. */
  isAlly(a: number, b: number) { return a !== b && isP(a) && isP(b) && this.players[a].team === this.players[b].team; }
  tileOf(x: number, y: number) { return Math.floor(y) * N + Math.floor(x); }
  inMap(x: number, y: number) { return x >= 0 && y >= 0 && x < N && y < N; }
  hasUpg(e: Ent, k: string) { return !!e.upgs && e.upgs.includes(k); }
  /** Test mode: endless resources, everything you train, build, upgrade or research finishes at once, the map is revealed. */
  reveal = true;
  sandboxTick() {
    const p = this.players[this.human]; p.res.t = Math.max(p.res.t, 50000); p.res.o = Math.max(p.res.o, 50000); p.res.m = Math.max(p.res.m, 50000);
    for (const e of this.list) {
      if (e.dead || e.kind !== 'bldg' || e.owner !== this.human) continue;
      if (!e.built) { e.progress = 1; e.built = true; e.hp = e.maxHp; this.recalcSupply(); this.onEvent('built', { key: e.key, x: e.x, y: e.y }); }
      if (e.prod?.length) e.prod[0].t = e.prod[0].total;
    }
    if (this.reveal) { this.vis.fill(1); this.explored.fill(1); }
  }
  bRadMult(e: Ent) { return (1 + 0.15 * ((e.level || 1) - 1)) * (this.hasUpg(e, 'greatlamp') ? 1.4 : 1); }
  rule(e: Ent, key: string): string { if (!isP(e.owner) || !e.u) return ''; return this.players[e.owner].rules[catOf(e.u)][key] || ''; }
  bearerRule(owner: number, key: string) { return isP(owner) ? this.players[owner].rules.bearers[key] : ''; }
  safeR(leader: Ent) { return Math.max(1.2, (leader.u!.light || leader.u!.dark || 3) * 0.6); }
  // a tile where this owner's units take no environmental damage (strong = comfortably inside)
  isSafeTile(owner: number, i: number, strong = false) {
    const f = this.players[owner].faction;
    if (f === 'L') return this.eff[i] >= (strong ? 0.5 : 0.25);
    return this.eff[i] <= (strong ? 0.3 : 0.5);
  }
  nearestSafe(owner: number, x: number, y: number, strong = true, maxR = 24): { x: number; y: number } | null {
    const cx = Math.floor(x), cy = Math.floor(y);
    for (let r = 1; r <= maxR; r++) {
      let best: { x: number; y: number } | null = null, bd = 1e9;
      for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
        if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
        const tx = cx + dx, ty = cy + dy; if (!this.inMap(tx, ty)) continue; const i = ty * N + tx;
        if (!this.passGround(i) || !this.isSafeTile(owner, i, strong)) continue;
        const d = dx * dx + dy * dy; if (d < bd) { bd = d; best = { x: tx + 0.5, y: ty + 0.5 }; }
      }
      if (best) return best;
    }
    return null;
  }

  passGround = (i: number) => { const t = this.terrain[i]; return t !== T_WATER && t !== T_ROCK && this.trees[i] <= 0 && (this.occ[i] === 0 || this.soft[i] === 1); };
  passSea = (i: number) => { const t = this.terrain[i]; return (t === T_WATER || t === T_SHALLOW || t === T_BRIDGE) && this.occ[i] === 0; };
  passAir = (_i: number) => true;
  /** Ground that ignores trees: woodland units (the Lantern Scout) slip through forests. */
  passWoods = (i: number) => { const t = this.terrain[i]; return t !== T_WATER && t !== T_ROCK && (this.occ[i] === 0 || this.soft[i] === 1); };
  unitPass(u: UnitDef) { return u.woods ? this.passWoods : this.passFor(u.domain); }
  /** Connected areas of ground or water (tiles a unit can walk between), rebuilt at most once a second as trees fall and buildings rise. */
  regionCache: Record<string, { t: number; lab: Int32Array }> = {};
  regions(d: Domain, woods = false): Int32Array {
    const key = woods ? 'woods' : d;
    const c = this.regionCache[key]; if (c && this.time - c.t < 1) return c.lab;
    const pass = woods ? this.passWoods : this.passFor(d), lab = new Int32Array(N * N).fill(-1), q = new Int32Array(N * N);
    let id = 0;
    for (let s = 0; s < N * N; s++) {
      if (lab[s] >= 0 || !pass(s)) continue;
      let h = 0, t = 0; q[t++] = s; lab[s] = id;
      while (h < t) {
        const i = q[h++], x = i % N, y = (i / N) | 0;
        for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
          if (!dx && !dy) continue; const nx = x + dx, ny = y + dy; if (nx < 0 || ny < 0 || nx >= N || ny >= N) continue;
          const j = ny * N + nx; if (lab[j] >= 0 || !pass(j)) continue;
          if (dx && dy && (!pass(y * N + nx) || !pass(ny * N + x))) continue; // same corner rule as the pathfinder
          lab[j] = id; q[t++] = j;
        }
      }
      id++;
    }
    this.regionCache[key] = { t: this.time, lab };
    return lab;
  }
  /** The nearest point to (x, y) that a unit can actually walk or sail to; the point itself when it is reachable. */
  reachablePoint(e: Ent, x: number, y: number): { x: number; y: number; moved: boolean } {
    const d = e.u?.domain; if (!d || d === 'air') return { x, y, moved: false };
    const lab = this.regions(d, !!e.u?.woods), r = this.inMap(e.x, e.y) ? lab[this.tileOf(e.x, e.y)] : -1;
    if (r < 0) return { x, y, moved: false }; // standing somewhere odd (on a fresh foundation): let the pathfinder sort it out
    if (this.inMap(x, y) && lab[this.tileOf(x, y)] === r) return { x, y, moved: false };
    const gx = Math.floor(x), gy = Math.floor(y);
    for (let rad = 1; rad <= 40; rad++) {
      let best = -1, bd = 1e9;
      for (let dy = -rad; dy <= rad; dy++) for (let dx = -rad; dx <= rad; dx++) {
        if (Math.max(Math.abs(dx), Math.abs(dy)) !== rad) continue;
        const tx = gx + dx, ty = gy + dy; if (tx < 0 || ty < 0 || tx >= N || ty >= N) continue;
        const j = ty * N + tx; if (lab[j] !== r) continue;
        const dd = (tx + 0.5 - x) ** 2 + (ty + 0.5 - y) ** 2; if (dd < bd) { bd = dd; best = j; }
      }
      if (best >= 0) return { x: best % N + 0.5, y: ((best / N) | 0) + 0.5, moved: true };
    }
    return { x: e.x, y: e.y, moved: true };
  }
  passFor(d: Domain) { return d === 'ground' ? this.passGround : d === 'sea' ? this.passSea : this.passAir; }

  // ------------------------------------------------------------ queries
  rebuildBuckets() {
    for (const b of this.buckets) b.length = 0;
    for (const e of this.list) { if (e.dead || (e.kind !== 'unit' && e.kind !== 'bldg')) continue; const M = this.BN - 1, bx = Math.min(M, Math.max(0, (e.x / 8) | 0)), by = Math.min(M, Math.max(0, (e.y / 8) | 0)); this.buckets[by * this.BN + bx].push(e); }
  }
  near(x: number, y: number, r: number, fn: (e: Ent) => void) {
    const M = this.BN - 1, x0 = Math.min(M, Math.max(0, ((x - r) / 8) | 0)), x1 = Math.min(M, ((x + r) / 8) | 0), y0 = Math.min(M, Math.max(0, ((y - r) / 8) | 0)), y1 = Math.min(M, ((y + r) / 8) | 0);
    for (let by = y0; by <= y1; by++) for (let bx = x0; bx <= x1; bx++) for (const e of this.buckets[by * this.BN + bx]) if (!e.dead) fn(e);
  }
  distTo(a: Ent, b: Ent) {
    if (b.kind === 'bldg') { const cx = Math.max(b.tx!, Math.min(b.tx! + b.size!, a.x)), cy = Math.max(b.ty!, Math.min(b.ty! + b.size!, a.y)); return Math.hypot(a.x - cx, a.y - cy); }
    return Math.hypot(a.x - b.x, a.y - b.y) - (b.u ? b.u.size : 0);
  }
  domainOf(e: Ent): Domain { return e.kind === 'bldg' ? 'ground' : e.u!.domain; }
  canTarget(atk: AttackDef, t: Ent) { return !(t as any).untouchable && atk.targets.includes(this.domainOf(t)); } // the Watcher can't be hurt, so nothing wastes shots on it

  // ------------------------------------------------------------ snatchers
  /** How exposed a unit is to the things waiting at the edge of the light (0 = safe). */
  snatchExposure(e: Ent): number {
    const u = e.u!; if (!isP(e.owner) || u.domain !== 'ground' || u.supply >= 3 || e.snatchT! > 0) return 0;
    const i = this.tileOf(e.x, e.y), f = this.players[e.owner].faction;
    if (f === 'L') { const l = this.eff[i]; return l >= 0.42 ? 0 : l >= 0.12 ? 1 : 0.6; } // twilight band at the edge of the light is worst
    if (this.eff[i] >= 0.45) return 0; // the snatchers fear light too
    const d = this.darkG[i]; return d >= 0.42 ? 0 : d >= 0.12 ? 1 : 0.6;
  }
  snatchSafe(e: Ent) { return this.snatchExposure(e) === 0; }
  updateSnatch(dt: number) {
    for (const p of this.pids) if (this.snatchCd[p] > 0) this.snatchCd[p] -= dt;
    // roll once a second per player: pick an exposed unit, weighted by exposure
    if (Math.floor(this.time) !== Math.floor(this.time - dt)) for (const p of this.pids) {
      if (this.snatchCd[p] > 0) continue;
      const cands: Ent[] = []; let tot = 0;
      for (const e of this.list) { if (e.dead || e.kind !== 'unit' || e.owner !== p) continue; const x = this.snatchExposure(e); if (x > 0) { cands.push(e); tot += x; } }
      if (!cands.length || Math.random() > (this.dark ? 0.35 : Math.min(0.35, tot * 0.0045))) continue;
      // only units with a snatcher lurking close by can be taken
      const near = this.dark ? cands.filter(c => this.dark.stalkerNear(c)) : cands; if (!near.length) continue;
      const e = near[(Math.random() * near.length) | 0];
      const st = this.dark ? this.dark.stalkerNear(e) : null; if (st) st.busy = 20;
      // the eyes open in the darkest tile nearby
      let bx = e.x, by = e.y, best = 9;
      for (let a = 0; a < 12; a++) { const ang = a / 12 * Math.PI * 2, x = e.x + Math.cos(ang) * 2.2, y = e.y + Math.sin(ang) * 2.2; if (x < 1 || y < 1 || x >= N - 1 || y >= N - 1) continue; const j = this.tileOf(x, y); if (!this.passGround(j)) continue; const v = this.eff[j] + this.darkG[j]; if (v < best) { best = v; bx = x; by = y; } }
      if (best > 0.5) continue;
      this.snatches.push({ id: e.id, ex: bx, ey: by, t: 0, phase: 'watch', sx: e.x, sy: e.y, tx: e.x + (bx - e.x) * 2, ty: e.y + (by - e.y) * 2 });
      this.snatchCd[p] = 40 + Math.random() * 25;
      this.onEvent('snatchwarn', { owner: p, x: e.x, y: e.y, key: e.key });
    }
    for (const s of this.snatches) {
      s.t += dt; const e = this.get(s.id);
      if (!e || e.dead) { s.phase = 'gone'; continue; }
      if (s.phase === 'watch') {
        if (this.snatchSafe(e) && this.snatchExposure(e) === 0) { s.phase = 'gone'; continue; } // ran back into the light in time
        if (s.t >= 1.8) {
          s.phase = 'drag'; s.t = 0; s.sx = e.x; s.sy = e.y; e.snatchT = 1.1; e.path = []; e.order = { type: 'idle' }; e.queue = [];
          // drag target: past the eyes, deeper into the dark, on passable ground
          const pass = this.passGround; let tx = s.ex + (s.ex - e.x) * 0.8, ty = s.ey + (s.ey - e.y) * 0.8;
          if (tx < 1 || ty < 1 || tx >= N - 1 || ty >= N - 1 || !pass(this.tileOf(tx, ty))) { tx = s.ex; ty = s.ey; }
          s.tx = tx; s.ty = ty;
          this.onEvent('sfx', { name: 'roar', x: e.x, y: e.y });
        }
      } else if (s.phase === 'drag') {
        const k = Math.min(1, s.t / 1.1); e.x = s.sx + (s.tx - s.sx) * k; e.y = s.sy + (s.ty - s.sy) * k; e.snatchT = 1.1 - s.t;
        if (k >= 1) {
          e.snatchT = 0; s.phase = 'gone';
          if (e.u!.worker) { this.sanityShock(e.x, e.y, e.owner, 5); this.kill(e, -1); this.onEvent('snatched', { owner: e.owner, x: e.x, y: e.y, key: e.key, died: true }); }
          else {
            // veterans and higher-tier units fight free with less harm
            const frac = e.u!.hero ? 0.12 : Math.max(0.12, 0.5 - (e.rank || 0) * 0.1 - (e.u!.tier - 1) * 0.08);
            this.damage(e, e.maxHp * frac, 'dark', -1, 0, true);
            this.sanityShock(e.x, e.y, e.owner, 5); // watching a friend get dragged off
            this.onEvent('snatched', { owner: e.owner, x: e.x, y: e.y, key: e.key, died: e.dead });
          }
        }
      }
    }
    if (this.snatches.length && this.snatches.every(s => s.phase === 'gone')) this.snatches.length = 0;
  }

  // ------------------------------------------------------------ territory
  territoryOk(owner: number, x: number, y: number, key: string) {
    const f = this.players[owner].faction; const i = this.tileOf(x, y);
    if (key === 'beacon' || key === 'heart') {
      // expansions: anywhere not in enemy territory
      return f === 'L' ? this.darkG[i] < 0.35 : this.eff[i] < 0.45;
    }
    if (f === 'L') return this.eff[i] >= 0.45 && this.lightOwner(i, owner);
    return this.darkG[i] >= 0.45 && this.eff[i] < 0.45;
  }
  lightOwner(_i: number, _owner: number) { return true; }
  canPlace(owner: number, key: string, tx: number, ty: number): { ok: boolean; why?: string } {
    const b = BLDGS[key]; const p = this.players[owner];
    if (b.tier > p.tier) return { ok: false, why: 'Requires tier ' + b.tier };
    let water = 0;
    for (let y = ty; y < ty + b.size; y++) for (let x = tx; x < tx + b.size; x++) {
      if (x < 1 || y < 1 || x >= N - 1 || y >= N - 1) return { ok: false, why: 'Out of bounds' };
      const i = y * N + x; const t = this.terrain[i];
      if (t === T_WATER || t === T_SHALLOW || t === T_ROCK || t === T_BRIDGE) return { ok: false, why: 'Blocked terrain' };
      if (this.trees[i] > 0 || this.occ[i]) return { ok: false, why: 'Blocked' };
      if (!this.explored[i] && owner === this.human) return { ok: false, why: 'Unexplored' };
    }
    if (!b.shore && key !== 'lamppost' && key !== 'watchtower' && this.surf.range(tx, ty, b.size, b.size) > 0.4) return { ok: false, why: 'Ground too steep' };
    if (b.shore) {
      for (let y = ty - 1; y <= ty + b.size; y++) for (let x = tx - 1; x <= tx + b.size; x++) {
        if (x >= tx && x < tx + b.size && y >= ty && y < ty + b.size) continue;
        if (!this.inMap(x, y)) continue; const t = this.terrain[y * N + x]; if (t === T_WATER || t === T_SHALLOW) water++;
      }
      if (water < 2) return { ok: false, why: 'Must touch water' };
    }
    if (b.gather && !this.gatherNear(b.gather, tx + b.size / 2, ty + b.size / 2, b.reach || 6, true)) return { ok: false, why: b.gather === 't' ? 'Needs a wood nearby' : b.gather === 'o' ? 'Needs an oil seep nearby' : 'Needs an ore vein nearby' };
    if (!this.territoryOk(owner, tx + b.size / 2, ty + b.size / 2, key)) return { ok: false, why: this.players[owner].faction === 'L' ? 'Must be built in your light' : 'Must be built in your darkness' };
    // units in the way (ground units of others) are pushed later; allow
    return { ok: true };
  }
  /** Error text naming the resources a player lacks for a cost. */
  lacking(p: Player, c: Cost) { const n = RES_NAMES[p.faction]; const l: string[] = []; if (p.res.t < c.t) l.push(n[0]); if (p.res.o < c.o) l.push(n[1]); if (p.res.m < (c.m || 0)) l.push('Metal'); return l.length ? 'Not enough ' + l.join(' and ') : 'Not enough resources'; }
  afford(p: Player, c: Cost) { return p.res.t >= c.t && p.res.o >= c.o && p.res.m >= (c.m || 0); }
  pay(p: Player, c: Cost) { this.noteFlow(p.id, 't', SPEND, -c.t); this.noteFlow(p.id, 'o', SPEND, -c.o); this.noteFlow(p.id, 'm', SPEND, -(c.m || 0)); p.res.t -= c.t; p.res.o -= c.o; p.res.m -= c.m || 0; }
  refund(p: Player, c: Cost, f = 1) { this.noteFlow(p.id, 't', SPEND, c.t * f); this.noteFlow(p.id, 'o', SPEND, c.o * f); this.noteFlow(p.id, 'm', SPEND, (c.m || 0) * f); p.res.t += c.t * f; p.res.o += c.o * f; p.res.m += (c.m || 0) * f; }

  // ------------------------------------------------------------ commands
  /** A unit that carries light (Lamplighters) or darkness (Choir) and can lead a squad. Workers never lead. */
  isBearer(e: Ent) { return e.kind === 'unit' && !e.u!.worker && (!!e.officer || (e.u!.light || 0) >= 3 || (e.u!.dark || 0) >= 3); }
  /** Player move orders: units ordered together with a bearer join its squad and march at the squad's slowest speed,
   *  staying inside the bearer's light. Several squads can be ordered at once and each keeps its own bearer. */
  cmdMoveSquads(ids: number[], x: number, y: number, amove = false, queued = false) {
    const units = ids.map(i => this.get(i)).filter(e => e && e.kind === 'unit' && !e.u!.worker) as Ent[];
    const lead0 = units.filter(u => this.isBearer(u));
    const bearers = lead0.some(b => !b.officer) ? lead0.filter(b => !b.officer) : lead0; // officers only lead when no bearer is selected
    if (!bearers.length) { for (const u of units) u.squad = undefined; this.cmdMove(ids, x, y, amove, queued); return; }
    // leaders: bearers already leading someone in this selection, plus fresh ground bearers;
    // a flying bearer (kitelight, moth) only leads when nothing else can, otherwise it escorts a squad
    const ids0 = new Set(units.map(u => u.id));
    const leading = (b: Ent) => units.some(u => u !== b && u.squad === b.id);
    let leaders = bearers.filter(b => leading(b) || (b.u!.domain !== 'air' && !(b.squad && b.squad !== b.id && ids0.has(b.squad))));
    if (!leaders.length) leaders = [bearers[0]];
    const bset = new Set(leaders.map(b => b.id));
    for (const b of leaders) b.squad = b.id;
    for (const u of units) {
      if (bset.has(u.id)) continue;
      if (u.squad && bset.has(u.squad)) continue; // already marching with a selected bearer
      let best = leaders[0], bd = Infinity; // otherwise join the nearest selected leader
      for (const b of leaders) { const d = Math.hypot(b.x - u.x, b.y - u.y); if (d < bd) { bd = d; best = b; } }
      u.squad = best.id;
    }
    // squads keep their own shape around their bearer; squads spread out around the destination
    const groups = leaders.map(b => ({ b, m: units.filter(u => u.squad === b.id) }));
    const goffs = formation(groups.length);
    groups.forEach((gr, gi) => {
      const spd = Math.min(...gr.m.map(u => u.u!.speed));
      const gx = x + goffs[gi][0] * 4, gy = y + goffs[gi][1] * 4;
      const rest = gr.m.filter(u => u !== gr.b), offs = formation(rest.length + 1);
      gr.b.squadSpd = spd; this.setOrder(gr.b, { type: amove ? 'amove' : 'move', x: gx, y: gy }, queued);
      rest.forEach((u, k) => { u.squadSpd = spd; this.setOrder(u, { type: amove ? 'amove' : 'move', x: gx + offs[k + 1][0], y: gy + offs[k + 1][1] }, queued); });
    });
    // anything else in the selection (the odd worker etc.) moves normally
    const others = ids.filter(i => { const e = this.get(i); return e && e.kind === 'unit' && e.u!.worker; });
    if (others.length) this.cmdMove(others, x, y, amove, queued);
  }
  /** Speed limit for a unit marching in a squad: the slowest member's pace, slower still if it gets ahead of the light. */
  squadPace(e: Ent): number {
    if (e.squad === e.id) return Math.min(e.u!.speed, e.squadSpd || e.u!.speed);
    if (!e.squad) return e.u!.speed;
    const b = this.get(e.squad);
    if (!b || b.dead) { e.squad = undefined; return e.u!.speed; }
    const bo = b.order?.type, eo = e.order?.type;
    if ((bo !== 'move' && bo !== 'amove') || (eo !== 'move' && eo !== 'amove')) return e.u!.speed; // squad not marching: free movement
    const lr = Math.max(2.5, (b.u!.light || b.u!.dark || 3) * 0.7);
    const d = Math.hypot(e.x - b.x, e.y - b.y);
    const ahead = Math.hypot(e.order!.x! - e.x, e.order!.y! - e.y) < Math.hypot(b.order!.x! - b.x, b.order!.y! - b.y) - 0.5;
    if (d > lr && ahead) return 0.15 * (e.squadSpd || e.u!.speed); // wait for the light to catch up
    if (d > lr) return e.u!.speed; // fallen behind: hurry back in at full speed
    return Math.min(e.u!.speed, e.squadSpd || e.u!.speed);
  }
  cmdMove(ids: number[], x: number, y: number, amove = false, queued = false) {
    const units = ids.map(i => this.get(i)).filter(e => e && e.kind === 'unit') as Ent[];
    const offs = formation(units.length);
    // keep rough group shape: sort units by angle
    units.forEach((u, k) => {
      const o: Order = { type: amove ? 'amove' : 'move', x: x + offs[k][0], y: y + offs[k][1] };
      this.setOrder(u, o, queued);
    });
  }
  cmdAttack(ids: number[], target: number, queued = false) {
    const t0 = this.get(target);
    for (const id of ids) {
      const u = this.get(id); if (!u || u.kind !== 'unit') continue;
      // squad members stay in the squad and focus the target instead of leaving it
      if (!queued && u.order!.type === 'follow') { if (u.u!.attack && t0 && this.canTarget(u.u!.attack, t0)) { u.focus = target; u.tgt = target; } continue; }
      if (!u.u!.attack) { if (t0) this.setOrder(u, { type: 'move', x: t0.x, y: t0.y }, queued); continue; }
      this.setOrder(u, { type: 'attack', target, x: t0?.x, y: t0?.y }, queued);
      // ordering a bearer to attack sends its whole squad after the target
      if (!queued && (u.u!.bearer || u.officer) && t0) for (const f of this.followersOf(u.id)) if (f.u!.attack && this.canTarget(f.u!.attack, t0)) { f.focus = target; f.tgt = target; }
    }
  }
  cmdGather(ids: number[], target: number, tile: number, queued = false) {
    for (const id of ids) { const u = this.get(id); if (!u || !u.u!.worker) continue; this.setOrder(u, { type: 'gather', target, tile }, queued); }
  }
  cmdStop(ids: number[]) { for (const id of ids) { const u = this.get(id); if (u && u.kind === 'unit' && !(u.brokeT! > 0)) { u.order = { type: 'idle' }; u.queue = []; u.path = undefined; u.tgt = undefined; } } }
  cmdHold(ids: number[]) { for (const id of ids) { const u = this.get(id); if (u && u.kind === 'unit' && !(u.brokeT! > 0)) { u.order = { type: 'hold' }; u.queue = []; u.path = undefined; } } }
  cmdPatrol(ids: number[], x: number, y: number, queued = false) {
    for (const id of ids) { const u = this.get(id); if (!u || u.kind !== 'unit') continue; const from = (queued && this.queueEnd(u)) || { x: u.x, y: u.y }; this.setOrder(u, { type: 'patrol', x, y, x2: from.x, y2: from.y }, queued); }
  }
  /** Where an order sends its unit, for drawing the Shift-queue line (null for orders with no place). */
  orderPoint(o: Order): { x: number; y: number } | null {
    if (o.type === 'move' || o.type === 'amove' || o.type === 'patrol') return { x: o.x!, y: o.y! };
    if (o.type === 'gather' && !o.target && o.tile) return { x: o.tile % N + 0.5, y: ((o.tile / N) | 0) + 0.5 };
    if (o.type === 'attack' || o.type === 'build' || o.type === 'gather' || o.type === 'follow') { const t = this.get(o.target); return t && !t.dead ? { x: t.x, y: t.y } : null; }
    return null;
  }
  /** The last place a unit's current orders take it: a new Shift-queued order starts from here. */
  queueEnd(u: Ent) { for (const o of [...u.queue!].reverse()) { const p = this.orderPoint(o); if (p) return p; } return u.order ? this.orderPoint(u.order) : null; }
  /** Scout on its own inside a border box [x0, y0, x1, y1] (world tiles): heads for the nearest unexplored ground, then wanders. */
  cmdExplore(ids: number[], box: number[]) {
    const b = [Math.max(0, Math.min(box[0], box[2])), Math.max(0, Math.min(box[1], box[3])), Math.min(N, Math.max(box[0], box[2])), Math.min(N, Math.max(box[1], box[3]))];
    for (const id of ids) { const u = this.get(id); if (u && u.kind === 'unit' && !u.u!.worker) this.setOrder(u, { type: 'explore', box: b, t: 0 }); }
  }
  /** Sweep route for exploring a box: parallel lanes about 1.6 sight apart along its long side, walked back and forth
   *  (a lawnmower pattern), starting from the corner nearest the scout. Flat [x0, y0, x1, y1, ...]. */
  exploreRoute(e: Ent, b: number[]): number[] {
    const s = Math.max(3, e.u!.sight * 1.6), w = b[2] - b[0], h = b[3] - b[1], horiz = w >= h;
    const across = horiz ? h : w, along = horiz ? w : h, a0 = horiz ? b[0] : b[1], c0 = horiz ? b[1] : b[0];
    const lanes = Math.max(1, Math.ceil(across / s)), steps = Math.max(1, Math.ceil(along / s));
    const laneC = (l: number) => c0 + (lanes === 1 ? across / 2 : Math.min(across - 0.5, Math.max(0.5, (l + 0.5) * across / lanes)));
    const stepA = (k: number) => a0 + (steps === 1 ? along / 2 : Math.min(along - 0.5, Math.max(0.5, (k + 0.5) * along / steps)));
    const pass = this.unitPass(e.u!);
    let best: number[] = [], bd = 1e9;
    for (const flipL of [false, true]) for (const flipA of [false, true]) {
      const pts: number[] = [];
      for (let li = 0; li < lanes; li++) {
        const l = flipL ? lanes - 1 - li : li; const fwd = (li % 2 === 0) !== flipA;
        for (let ki = 0; ki < steps; ki++) { const k = fwd ? ki : steps - 1 - ki; const A = stepA(k), C = laneC(l); pts.push(horiz ? A : C, horiz ? C : A); }
      }
      const d = Math.hypot(pts[0] - e.x, pts[1] - e.y); if (d < bd) { bd = d; best = pts; }
    }
    // nudge points that land on water or cliffs onto nearby walkable ground; drop the ones with none close
    const out: number[] = [];
    for (let i = 0; i < best.length; i += 2) {
      let x = best[i], y = best[i + 1], ok = this.inMap(x, y) && pass(this.tileOf(x, y));
      for (let r = 1; r <= 3 && !ok; r++) for (let k = 0; k < 8 && !ok; k++) { const nx = x + Math.cos(k * Math.PI / 4) * r, ny = y + Math.sin(k * Math.PI / 4) * r; if (nx > b[0] && nx < b[2] && ny > b[1] && ny < b[3] && this.inMap(nx, ny) && pass(this.tileOf(nx, ny))) { x = nx; y = ny; ok = true; } }
      if (ok) out.push(x, y);
    }
    return out;
  }
  /** True when every walkable tile within r of (x, y) has been explored by the human player. */
  areaSeen(e: Ent, x: number, y: number, r: number) {
    const pass = this.unitPass(e.u!);
    for (let ty = Math.floor(y - r); ty <= y + r; ty++) for (let tx = Math.floor(x - r); tx <= x + r; tx++) {
      if (tx < 0 || ty < 0 || tx >= N || ty >= N || (tx + 0.5 - x) ** 2 + (ty + 0.5 - y) ** 2 > r * r) continue;
      const i = ty * N + tx; if (!this.explored[i] && pass(i)) return false;
    }
    return true;
  }
  /** Next place to explore: the next sweep point not yet seen; then any unexplored corner the sweep missed;
   *  once the whole box is known the scout keeps walking the sweep as a patrol. */
  exploreGoal(e: Ent, o: Order): number[] | null {
    const b = o.box!, mine = e.owner === this.human, r = e.u!.sight * 0.7;
    if (!o.wp) { o.wp = this.exploreRoute(e, b); o.wi = 0; }
    if (!o.wp.length) return null;
    while (o.wi! * 2 < o.wp.length) {
      const x = o.wp[o.wi! * 2], y = o.wp[o.wi! * 2 + 1]; o.wi!++;
      if (mine && !o.lap && this.areaSeen(e, x, y, r)) continue;
      return [x, y];
    }
    if (mine && !o.lap) { // leftovers the lanes missed (behind cliffs, inside bays): nearest unexplored walkable tile
      const pass = this.unitPass(e.u!); o.skip ||= []; let best = -1, bd = 1e9;
      for (let ty = Math.floor(b[1]); ty < b[3]; ty++) for (let tx = Math.floor(b[0]); tx < b[2]; tx++) {
        const i = ty * N + tx; if (this.explored[i] || !pass(i) || o.skip.includes(i)) continue;
        const d = (tx + 0.5 - e.x) ** 2 + (ty + 0.5 - e.y) ** 2; if (d < bd) { bd = d; best = i; }
      }
      if (best >= 0) { o.skip.push(best); return [best % N + 0.5, Math.floor(best / N) + 0.5]; }
    }
    o.lap = (o.lap || 0) + 1; o.wp = this.exploreRoute(e, b); o.wi = 0; // all seen: patrol the sweep
    if (!o.wp.length) return null;
    o.wi = 1; return [o.wp[0], o.wp[1]];
  }
  cmdFollow(ids: number[], leaderId: number, queued = false): number {
    const L = this.get(leaderId); if (!L || L.kind !== 'unit' || !(L.u!.bearer || L.officer)) return 0;
    if (L.order!.type === 'follow') this.setOrder(L, { type: 'idle' }); // a leader never follows
    if (!L.fmode) L.fmode = (this.bearerRule(L.owner, 'fmode') as any) || 'hold';
    let n = 0;
    for (const id of ids) {
      const u = this.get(id); if (!u || u.kind !== 'unit' || u.id === L.id || u.owner !== L.owner || u.u!.solo) continue;
      if ((u.u!.bearer || u.officer) && (u.nFollow || 0) > 0) continue; // leaders stay leaders
      if ((u.u!.domain === 'sea') !== (L.u!.domain === 'sea')) continue;
      this.setOrder(u, { type: 'follow', target: L.id }, queued); n++;
    }
    this.formationTick();
    return n;
  }
  cmdRelease(leaderId: number) { for (const e of this.list) if (!e.dead && e.kind === 'unit' && e.order!.type === 'follow' && e.order!.target === leaderId) this.setOrder(e, { type: 'idle' }); this.formationTick(); }
  setFormationMode(leaderIds: number[], mode: 'hold' | 'engage') { for (const id of leaderIds) { const L = this.get(id); if (L && (L.u?.bearer || L.officer)) L.fmode = mode; } }
  followersOf(leaderId: number) { return this.list.filter(e => !e.dead && e.kind === 'unit' && e.order!.type === 'follow' && e.order!.target === leaderId); }
  cmdBuild(ids: number[], key: string, tx: number, ty: number, queued = false): boolean {
    const workers = ids.map(i => this.get(i)).filter(e => e && e.u?.worker) as Ent[];
    if (!workers.length) return false;
    const owner = workers[0].owner; const p = this.players[owner]; const b = BLDGS[key];
    const chk = this.canPlace(owner, key, tx, ty);
    if (!chk.ok) { if (owner === this.human) this.onEvent('error', chk.why); return false; }
    if (!this.afford(p, b.cost)) { if (owner === this.human) this.onEvent('error', this.lacking(p, b.cost)); return false; }
    this.pay(p, b.cost);
    const e = this.placeBuilding(owner, key, tx, ty, false);
    // push units out of footprint
    for (const u of this.list) if (!u.dead && u.kind === 'unit' && u.u!.domain === 'ground' && u.x >= tx - 0.3 && u.x <= tx + b.size + 0.3 && u.y >= ty - 0.3 && u.y <= ty + b.size + 0.3) this.ejectUnit(u);
    for (const w of workers) this.setOrder(w, { type: 'build', target: e.id }, queued);
    if (owner === this.human) this.onEvent('sfx', { name: 'place', x: e.x, y: e.y });
    return true;
  }
  cmdRepair(ids: number[], target: number, queued = false) { for (const id of ids) { const u = this.get(id); if (u && u.u?.worker) this.setOrder(u, { type: 'build', target }, queued); } }
  autoOrder = false;
  /** A medic's own errands use this; any other order (the player's) cancels the errand and drops the patient. */
  private dropPatient(m: Ent) { const c = m.carrying ? this.get(m.carrying) : undefined; if (c) c.carriedBy = undefined; m.carrying = undefined; m.mstate = undefined; m.mtgt = undefined; }
  private mOrder(e: Ent, o: Order) { this.autoOrder = true; this.setOrder(e, o); this.autoOrder = false; }
  private sysOrder = false;
  setOrder(u: Ent, o: Order, queued = false) {
    if (u.brokeT! > 0 && !this.sysOrder) return; // a person in a breakdown takes no orders
    if (u.u?.medic && !this.autoOrder && u.kind === 'unit') this.dropPatient(u);
    // a place the unit can't get to (across water, inside a forest or cliff ring): go to the closest spot it can reach instead
    if ((o.type === 'move' || o.type === 'amove' || o.type === 'patrol') && u.kind === 'unit') { const p = this.reachablePoint(u, o.x!, o.y!); if (p.moved) { o.x = p.x; o.y = p.y; } }
    // Shift-queue: add after the current orders. Following a bearer never ends, so a queued order replaces it.
    if (queued && u.order!.type !== 'idle' && u.order!.type !== 'hold' && u.order!.type !== 'follow') { u.queue!.push(o); return; }
    u.order = o; u.queue = []; u.path = undefined; u.tgt = undefined; u.focus = undefined; u.stuckT = 0; u.anchor = undefined; u.fGoal = undefined;
    if (o.type === 'patrol' && o.x2 === undefined) { o.x2 = u.x; o.y2 = u.y; }
  }
  train(bid: number, key: string): boolean {
    const b = this.get(bid); if (!b || !b.built) return false;
    const p = this.players[b.owner];
    if (b.prod!.length >= 6) return false;
    if (key === 'lvl' || key.startsWith('upg:') || key.startsWith('res:')) return this.queueImprove(b, key);
    if (key === 'tier2' || key === 'tier3') {
      const need = key === 'tier2' ? 1 : 2;
      if (p.tier !== need || b.prod!.some(q => q.key.startsWith('tier'))) { if (b.owner === this.human) this.onEvent('error', p.tier > need ? 'Already advanced' : 'Requires previous tier'); return false; }
      const c = TIER_COST[key]; if (!this.afford(p, c)) { if (b.owner === this.human) this.onEvent('error', 'Not enough resources'); return false; }
      this.pay(p, c); b.prod!.push({ key, t: 0, total: c.time }); return true;
    }
    const u = UNITS[key];
    if (u.tier > p.tier) { if (b.owner === this.human) this.onEvent('error', 'Requires tier ' + u.tier); return false; }
    if (u.hero) {
      if (this.get(p.heroId) || b.prod!.some(q => UNITS[q.key]?.hero)) { if (b.owner === this.human) this.onEvent('error', 'Hero already in play'); return false; }
      if (p.heroDeadT > 0) { if (b.owner === this.human) this.onEvent('error', 'Hero revives in ' + Math.ceil(p.heroDeadT) + 's'); return false; }
    }
    if (!this.afford(p, u.cost)) { if (b.owner === this.human) this.onEvent('error', this.lacking(p, u.cost)); return false; }
    const pending = this.list.reduce((s, e) => s + (!e.dead && e.kind === 'bldg' && e.owner === b.owner ? e.prod!.reduce((a, q) => a + (UNITS[q.key]?.supply || 0), 0) : 0), 0);
    if (!(this.mut.sandbox && b.owner === this.human) && p.supply + pending + u.supply > p.cap) { if (b.owner === this.human) this.onEvent('error', p.faction === 'L' ? 'Build more Cottages' : 'Grow more Brood Pods'); return false; }
    this.pay(p, u.cost); b.prod!.push({ key, t: 0, total: u.time }); return true;
  }
  // building levels, building upgrades and army research all go through the production queue
  improveInfo(b: Ent, key: string): { cost: Cost; time: number; tier: number; name: string; ok: boolean; why?: string } | null {
    const p = this.players[b.owner]; const f = p.faction;
    if (key === 'lvl') {
      if (b.b!.role === 'hq') return null; // the HQ's level IS the tier: raised with the Advance button
      const lvl = (b.level || 1) + 1 + b.prod!.filter(q => q.key === 'lvl').length;
      if (lvl > 3) return { cost: { t: 0, o: 0 }, time: 0, tier: 0, name: 'Max level', ok: false, why: 'Already level III' };
      const tier = LEVEL_TIER[lvl];
      return { cost: levelCost(b.key, lvl), time: LEVEL_TIME[lvl], tier, name: 'Level ' + (lvl === 2 ? 'II' : 'III'), ok: p.tier >= tier && !b.prod!.some(q => q.key === 'lvl'), why: p.tier < tier ? 'Requires tier ' + tier : 'Already upgrading' };
    }
    if (key.startsWith('upg:')) {
      const k = key.slice(4); const d = (BLDG_UPGS[b.key] || []).find(x => x.key === k); if (!d) return null;
      const done = this.hasUpg(b, k), queued = b.prod!.some(q => q.key === key);
      const needReq = !!d.req && !this.hasUpg(b, d.req);
      // HQ module sockets: one top module, two side modules (counting ones still being built)
      let full = false; if (d.slot) { const defs = BLDG_UPGS[b.key] || []; const used = defs.filter(x => x.slot === d.slot && (this.hasUpg(b, x.key) || b.prod!.some(q => q.key === 'upg:' + x.key))).length; full = used >= (d.slot === 'top' ? 1 : 2); }
      return { cost: d.cost, time: d.time, tier: d.tier, name: d.name, ok: !done && !queued && !full && p.tier >= d.tier && !needReq, why: done ? 'Already done' : queued ? 'In progress' : full ? (d.slot === 'top' ? 'Top socket is taken' : 'Both side sockets are taken') : needReq ? 'Needs Veteran Lines first' : 'Requires tier ' + d.tier };
    }
    if (key.startsWith('res:')) {
      const k = key.slice(4) as 'atk' | 'arm' | 'spd'; const d = RESEARCH.find(r => r.key === k)!;
      const queued = this.list.some(o => !o.dead && o.kind === 'bldg' && o.owner === b.owner && o.prod!.some(q => q.key === key));
      const lvl = p.research[k] + 1; if (lvl > d.max) return { cost: { t: 0, o: 0 }, time: 0, tier: 0, name: d.names[f][d.max - 1], ok: false, why: 'Fully researched' };
      const c = researchCost(lvl);
      return { cost: c, time: c.time, tier: lvl, name: d.names[f][lvl - 1], ok: !queued && p.tier >= lvl, why: queued ? 'Already researching' : 'Requires tier ' + lvl };
    }
    return null;
  }
  queueImprove(b: Ent, key: string): boolean {
    const info = this.improveInfo(b, key); const p = this.players[b.owner];
    if (!info) return false;
    if (!info.ok) { if (b.owner === this.human) this.onEvent('error', info.why); return false; }
    if (!this.afford(p, info.cost)) { if (b.owner === this.human) this.onEvent('error', 'Not enough resources'); return false; }
    this.pay(p, info.cost); b.prod!.push({ key, t: 0, total: info.time, cost: info.cost } as any); return true;
  }
  itemCost(q: { key: string; cost?: Cost }): Cost {
    if ((q as any).cost) return (q as any).cost;
    if (q.key.startsWith('tier')) return TIER_COST[q.key];
    return UNITS[q.key]?.cost || { t: 0, o: 0 };
  }
  finishImprove(b: Ent, key: string) {
    const p = this.players[b.owner];
    if (key === 'lvl') { b.level = Math.min(3, (b.level || 1) + 1); const k = 1.25; b.maxHp *= k; b.hp *= k; }
    else if (key.startsWith('upg:')) { const k = key.slice(4); b.upgs = [...(b.upgs || []), k]; if (k === 'greatlamp') { b.maxHp *= 1.5; b.hp *= 1.5; } if (k === 'hearth' || k === 'housing') this.recalcSupply(); this.refreshMods(); }
    else if (key.startsWith('res:')) { const k = key.slice(4) as 'atk' | 'arm' | 'spd'; p.research[k]++; }
    this.lightTimer = 0;
    this.fx.push({ kind: 'nova', x: b.x, y: b.y, t: 0, life: 0.9, r: b.size! + 1, c: p.faction === 'L' ? '#ffe9a0' : '#e9eef5' });
    this.onEvent('improved', { owner: b.owner, bkey: b.key, key, x: b.x, y: b.y });
  }
  cancelTrain(bid: number, idx: number) {
    const b = this.get(bid); if (!b || !b.prod![idx]) return;
    const q = b.prod!.splice(idx, 1)[0]; const p = this.players[b.owner];
    this.refund(p, this.itemCost(q));
  }
  /** Reorder a production queue: the item at `from` moves to `to`. Partial progress stays with the item. */
  moveTrain(bid: number, from: number, to: number) {
    const b = this.get(bid); if (!b || !b.prod![from]) return;
    to = Math.max(0, Math.min(b.prod!.length - 1, to)); if (to === from) return;
    const [it] = b.prod!.splice(from, 1); b.prod!.splice(to, 0, it);
  }
  cancelBuilding(bid: number) {
    const b = this.get(bid); if (!b || b.built) return;
    this.refund(this.players[b.owner], b.b!.cost, 0.75); this.kill(b, -1, true);
  }
  setRally(bid: number, x: number, y: number) { const b = this.get(bid); if (b) b.rally = { x, y }; }
  useAbility(heroId: number, x: number, y: number): boolean {
    const h = this.get(heroId); if (!h || !h.u!.ability) return false; const p = this.players[h.owner];
    if (p.heroCd > 0) return false;
    if (Math.hypot(x - h.x, y - h.y) > 9) { const a = Math.atan2(y - h.y, x - h.x); x = h.x + Math.cos(a) * 9; y = h.y + Math.sin(a) * 9; }
    p.heroCd = ABILITY_CD;
    if (h.u!.ability === 'flare') {
      this.zones.push({ kind: 'flare', x, y, r: 7, t: 0, life: 25, owner: h.owner });
      // the flare burns only things of the dark (the swarm, the Taken, dark sides); other light factions are just lit up
      this.near(x, y, 7, e => { const dark = e.owner === 2 || (isP(e.owner) && this.players[e.owner].faction === 'G'); if (dark && this.isEnemy(e.owner, h.owner) && Math.hypot(e.x - x, e.y - y) < 7) { this.damage(e, 140, 'magic', h.owner, h.id); if (e.kind === 'unit') e.blind = 6; } });
      this.fx.push({ kind: 'nova', x, y, t: 0, life: 1.2, r: 7, c: '#ffe9a8' });
      this.shake = Math.max(this.shake, 6);
      this.onEvent('sfx', { name: 'flare', x, y });
    } else {
      this.zones.push({ kind: 'swallow', x, y, r: 7, t: 0, life: 22, owner: h.owner, tick: 0 });
      this.fx.push({ kind: 'implode', x, y, t: 0, life: 1.5, r: 7, c: '#5a2a9a' });
      this.onEvent('sfx', { name: 'swallow', x, y });
    }
    this.onEvent('ability', { owner: h.owner, kind: h.u!.ability });
    return true;
  }
  fbSpec(e: Ent | undefined) { if (!e || e.kind !== 'unit') return null; if (e.u!.hero) return { len: 8, reach: 9, cd: 50 }; if (e.u!.domain === 'air') return { len: e.u!.tier === 3 ? 22 : 16, reach: 7, cd: 20 }; return null; }
  fbLine(x0: number, y0: number, x1: number, y1: number, len: number) {
    let ax = Math.floor(x0), ay = Math.floor(y0), bx = Math.floor(x1), by = Math.floor(y1);
    // clamp length (in tiles along the 4-connected path)
    const tot = Math.abs(bx - ax) + Math.abs(by - ay);
    if (tot > len) { const k = len / tot; bx = Math.round(ax + (bx - ax) * k); by = Math.round(ay + (by - ay) * k); }
    const out: number[] = [ay * N + ax]; let x = ax, y = ay; const nx = Math.abs(bx - ax), ny = Math.abs(by - ay), sx = Math.sign(bx - ax), sy = Math.sign(by - ay);
    // 4-connected line: step in x or y, never diagonally, so fire can't slip through corners
    for (let ix = 0, iy = 0; ix < nx || iy < ny;) { if ((0.5 + ix) / nx < (0.5 + iy) / ny) { x += sx; ix++; } else { y += sy; iy++; } if (this.inMap(x, y)) out.push(y * N + x); }
    return out;
  }
  /** B: order every selected Pitchthrower to burn a spot (a flask lands there; trees, timber buildings and packs catch). */
  cmdBurn(ids: number[], x: number, y: number, queued = false) {
    let n = 0;
    for (const id of ids) { const e = this.get(id); if (!e || e.dead || e.kind !== 'unit' || e.owner !== this.human || e.u!.attack?.proj !== 'flask') continue; this.setOrder(e, { type: 'burn', x, y }, queued); n++; }
    return n > 0;
  }
  throwFlask(e: Ent, x: number, y: number, atk: AttackDef) {
    e.cd = atk.cd; e.atkAnim = 0.25; e.revealT = 4;
    const dist = Math.hypot(x - e.x, y - e.y);
    this.projs.push({ x: e.x, y: e.y, z: (e.z || 0) + 0.6, sx: e.x, sy: e.y, tx: x, ty: y, tgt: -1, speed: 6, t: 0, dur: Math.max(0.1, dist / 6), atk, owner: e.owner, kind: 'flask', mult: 1 + (e.rank || 0) * 0.12, src: e.id });
    this.onEvent('sfx', { name: 'shot_flask', x: e.x, y: e.y });
  }
  cmdFirebreak(uid: number, x0: number, y0: number, x1: number, y1: number): boolean {
    const e = this.get(uid); const sp = this.fbSpec(e); if (!e || !sp) return false;
    if ((e.fbCd || 0) > 0) { if (e.owner === this.human) this.onEvent('error', 'Firebreak recharging (' + Math.ceil(e.fbCd!) + 's)'); return false; }
    const mx = (x0 + x1) / 2, my = (y0 + y1) / 2;
    if (Math.hypot(mx - e.x, my - e.y) > sp.reach) { if (e.owner === this.human) this.onEvent('error', 'Too far away: draw it closer to the unit'); return false; }
    const tiles = this.fbLine(x0, y0, x1, y1, sp.len);
    for (const i of tiles) {
      this.firebreak[i] = 180; this.fbTiles.add(i);
      if (this.fire[i] > 0) { this.fire[i] = 0; this.burning.delete(i); }
      this.fx.push({ kind: 'spark', x: (i % N) + 0.5, y: ((i / N) | 0) + 0.5, t: 0, life: 0.6, c: '#9fe8ff' });
    }
    e.fbCd = sp.cd;
    this.onEvent('sfx', { name: 'firebreak', x: mx, y: my });
    return true;
  }
  fireSuper(bid: number, x: number, y: number): boolean {
    const b = this.get(bid); if (!b || !b.built || !b.b!.super || b.charge! < SUPER_CHARGE) return false;
    b.charge = 0;
    if (b.b!.super === 'lance') this.zones.push({ kind: 'lance', x, y, r: 5, t: 0, life: 9, owner: b.owner, delay: 3, tick: 0 });
    else this.zones.push({ kind: 'vortex', x, y, r: 6.5, t: 0, life: 11, owner: b.owner, delay: 2, tick: 0 });
    this.onEvent('super', { owner: b.owner, kind: b.b!.super, x, y });
    return true;
  }

  // ------------------------------------------------------------ main update
  update(dt: number) {
    if (this.winner >= 0) { this.updateFx(dt); return; }
    this.time += dt; this.pathBudget = 14;
    this.contactPrev = this.contactCur; this.contactCur = new Map();
    this.rebuildBuckets();
    this.lightTimer -= dt; if (this.lightTimer <= 0) { this.lightTimer = 0.3; this.computeLight(); }
    this.visTimer -= dt; if (this.visTimer <= 0) { this.visTimer = 0.2; this.computeVis(); }
    this.slowTimer -= dt; if (this.slowTimer <= 0) { this.slowTimer = 0.5; this.slowTick(0.5); }
    for (const p of this.players) { if (p.heroCd > 0) p.heroCd -= dt; if (p.heroDeadT > 0) p.heroDeadT -= dt; }
    for (let k = 0; k < this.list.length; k++) {
      const e = this.list[k]; if (e.dead) continue;
      if (e.kind === 'unit') this.updateUnit(e, dt);
      else if (e.kind === 'bldg') this.updateBldg(e, dt);
    }
    this.updateProjs(dt);
    this.updateZones(dt);
    this.updateFire(dt);
    this.folkTick(dt);
    this.updateSnatch(dt);
    this.dark.update(dt);
    this.watchers.update(dt);
    this.updateEvents(dt);
    this.updateFx(dt);
    if (this.mut.sandbox) this.sandboxTick();
    this.clampRes();
    this.separate(dt);
    // compact list occasionally
    if (this.list.length > 50 && Math.random() < 0.02) { this.list = this.list.filter(e => !e.dead); }
    this.statTimer -= dt;
    if (this.statTimer <= 0) {
      this.statTimer = 10;
      for (const p of this.pids.map(i => this.players[i])) {
        let army = 0, eco = 0;
        for (const e of this.list) if (!e.dead && e.owner === p.id && e.kind === 'unit') { if (e.u!.worker) eco++; else army += e.u!.cost.t + e.u!.cost.o; }
        p.stats.army.push(army); p.stats.eco.push(eco);
      }
    }
  }

  // light & darkness ------------------------------------------------
  /** how much of its light a building still gives: 1 normally, less while a Smotherer's darkness snuffs it (an HQ never below 0.5) */
  litK(e: Ent) { return 1 - Math.min((e as any).snuff || 0, e.b!.role === 'hq' ? 0.5 : 1); }
  computeLight() {
    this.visVersion++;
    const L = this.lightL, D = this.darkG, M = this.lightMine; L.fill(0); D.fill(0); M.fill(0); const hum = this.human;
    const evL = this.event?.kind === 'eclipse' ? 0.78 : this.event?.kind === 'aurora' ? 1.35 : 1;
    const nightL = this.mut.endlessNight ? 0.75 : 1;
    const evD = this.event?.kind === 'eclipse' ? 1.3 : this.event?.kind === 'aurora' ? 0.8 : 1;
    const stamp = (arr: Float32Array, x: number, y: number, r: number, str = 1) => {
      if (r <= 0) return;
      const x0 = Math.max(0, Math.floor(x - r)), x1 = Math.min(N - 1, Math.ceil(x + r)), y0 = Math.max(0, Math.floor(y - r)), y1 = Math.min(N - 1, Math.ceil(y + r));
      const fade = Math.max(1.2, r * 0.35);
      for (let ty = y0; ty <= y1; ty++) for (let tx = x0; tx <= x1; tx++) {
        const d = Math.hypot(tx + 0.5 - x, ty + 0.5 - y); if (d > r) continue;
        const v = Math.min(1, (r - d) / fade) * str; const i = ty * N + tx; if (v > arr[i]) arr[i] = arr[i] + (v - arr[i]) * 1;
      }
    };
    for (const e of this.list) {
      if (e.dead) continue;
      if (e.kind === 'bldg') {
        const f = this.players[e.owner].faction; const done = e.built ? 1 : 0.5;
        if (e.b!.light) { const r = e.b!.light * this.bRadMult(e) * evL * nightL * done * this.litK(e) * (1 + 0.05 * this.surf.height(e.x, e.y)); stamp(L, e.x, e.y, r); if (e.owner === hum) stamp(M, e.x, e.y, r); }
        if (e.b!.dark) stamp(D, e.x, e.y, e.b!.dark * this.bRadMult(e) * evD * done);
        void f;
      } else if (e.kind === 'unit') {
        if (this.hasLantern(e)) { const lm = this.lanternK(e); if (lm > 0) { const r = this.lightOf(e) * lm * evL * nightL * (1 + 0.05 * this.surf.height(e.x, e.y)); stamp(L, e.x, e.y, r, 0.9); if (e.owner === hum) stamp(M, e.x, e.y, r, 0.9); } }
        if (e.u!.dark && (e.u!.dark >= 3)) stamp(D, e.x, e.y, e.u!.dark * evD, 0.9);
      } else if (e.kind === 'obj' && (e.objKind === 'lighthouse') && e.capOwner! >= 0) {
        const f = this.players[e.capOwner!].faction;
        if (f === 'L') { stamp(L, e.x, e.y, 12 * evL * nightL); if (e.capOwner === hum) stamp(M, e.x, e.y, 12 * evL * nightL); } else stamp(D, e.x, e.y, 12 * evD);
      }
    }
    for (const sm of this.dark.smoth) stamp(D, sm.x, sm.y, sm.r, 1);
    for (const z of this.zones) {
      if (z.kind === 'flare' || z.kind === 'lance' || z.kind === 'meteor' || z.kind === 'lightning') { const zr = z.kind === 'flare' ? 9 : z.kind === 'lance' ? 8 : 4; stamp(L, z.x, z.y, zr, 1); if (z.owner === hum) stamp(M, z.x, z.y, zr, 1); }
      if (z.kind === 'swallow' || z.kind === 'vortex') stamp(D, z.x, z.y, z.r + 2, 1);
    }
    for (const i of this.burning) stamp(L, (i % N) + 0.5, ((i / N) | 0) + 0.5, 3.2, 0.85);
    for (let i = 0; i < N * N; i++) this.eff[i] = Math.max(0, Math.min(1, L[i] - D[i] * 0.85));
  }
  computeVis() {
    this.visVersion++;
    const vis = this.vis; vis.fill(0);
    const h = this.human;
    const reveal = (x: number, y: number, r: number) => {
      const x0 = Math.max(0, Math.floor(x - r)), x1 = Math.min(N - 1, Math.ceil(x + r)), y0 = Math.max(0, Math.floor(y - r)), y1 = Math.min(N - 1, Math.ceil(y + r));
      const r2 = r * r;
      for (let ty = y0; ty <= y1; ty++) for (let tx = x0; tx <= x1; tx++) { const dx = tx + 0.5 - x, dy = ty + 0.5 - y; if (dx * dx + dy * dy <= r2) { const i = ty * N + tx; vis[i] = 1; this.explored[i] = 1; } }
    };
    const fogMult = this.event?.kind === 'fog' ? 0.6 : 1;
    for (const e of this.list) {
      if (e.dead || (e.owner !== h && !this.isAlly(h, e.owner))) continue; // allies share their sight with you (Teams)
      const fac = this.players[e.owner].faction;
      if (e.kind === 'unit') {
        let s = e.u!.sight * fogMult; if (e.u!.domain === 'ground') s += 0.5 * this.surf.height(e.x, e.y); // see further from a hilltop
        if (fac === 'L' && e.u!.domain !== 'air' && this.eff[this.tileOf(e.x, e.y)] < 0.25 && !this.lightOf(e)) s = Math.max(3, s * 0.6);
        reveal(e.x, e.y, s);
      } else if (e.kind === 'bldg') reveal(e.x, e.y, (e.built ? e.b!.sight + (this.hasUpg(e, 'scope') ? 3 : 0) + (this.hasUpg(e, 'extended') ? this.tune.extSight : 0) : 3) * fogMult + e.size! / 2 + 0.5 * this.surf.height(e.x, e.y));
    }
    for (const e of this.list) if (!e.dead && e.kind === 'obj' && e.capOwner === h && e.objKind === 'lighthouse') reveal(e.x, e.y, 12);
    for (let i = 0; i < vis.length; i++) if (vis[i]) this.memLight[i] = this.eff[i];
    // enemies standing in the dark are only seen from close by
    const extHalls = this.list.filter(b => !b.dead && b.kind === 'bldg' && b.owner === h && b.built && this.hasUpg(b, 'extended')); // halls with the Extended Tower, looked up once
    for (const t of this.list) {
      if (t.dead || t.kind !== 'unit' || t.owner === h || this.isAlly(h, t.owner) || !isP(t.owner)) { if (t.hid) t.hid = false; continue; }
      let hid = this.inDarkHidden(t);
      if (hid) this.near(t.x, t.y, 5, o => { if (hid && o.kind === 'unit' && (o.owner === h || this.isAlly(h, o.owner)) && !o.dead && Math.hypot(o.x - t.x, o.y - t.y) <= this.spotRange(o)) hid = false; });
      t.hid = hid;
      // enemy lanterns glow through the dark: felt within senseBase of anything of yours, or senseExt of a hall with the Extended Tower
      t.glow = false;
      if (isP(t.owner) && this.hasLantern(t) && this.lanternK(t) > 0 && !vis[this.tileOf(t.x, t.y)]) {
        let g = false; this.near(t.x, t.y, this.tune.senseBase, o => { if (!g && o.owner === h && !o.dead && (o.kind === 'unit' || o.kind === 'bldg') && Math.hypot(o.x - t.x, o.y - t.y) <= this.tune.senseBase) g = true; });
        if (!g) for (const b of extHalls) if (Math.hypot(b.x - t.x, b.y - t.y) <= this.tune.senseExt) { g = true; break; }
        t.glow = g;
      }
    }
    // lit enemy buildings follow the same rule: their halo shows in unseen land only within senseBase of your stuff, or senseExt of an Extended Tower
    for (const t of this.list) {
      if (t.dead || t.kind !== 'bldg' || t.owner === h || this.isAlly(h, t.owner) || !isP(t.owner)) continue;
      t.glow = false;
      if (!t.built || !t.b!.light || vis[this.tileOf(t.x, t.y)]) continue;
      let g = false; this.near(t.x, t.y, this.tune.senseBase, o => { if (!g && o.owner === h && !o.dead && (o.kind === 'unit' || o.kind === 'bldg') && Math.hypot(o.x - t.x, o.y - t.y) <= this.tune.senseBase) g = true; });
      if (!g) for (const b of extHalls) if (Math.hypot(b.x - t.x, b.y - t.y) <= this.tune.senseExt) { g = true; break; }
      t.glow = g;
    }
    // HQ beacons are seen from afar (Damon, 26 Dec): an enemy HQ within beaconSense of any of your units or buildings shows up as a glowing spot and is remembered as last seen (a small patch round it counts as explored so the minimap and outliner list it)
    const mine = this.list.filter(o => !o.dead && o.owner === h && (o.kind === 'unit' || o.kind === 'bldg'));
    for (const t of this.list) {
      if (t.dead || t.kind !== 'bldg' || !t.built || t.b!.role !== 'hq' || !this.fogged(t) || vis[this.tileOf(t.x, t.y)]) continue;
      const R = this.tune.beaconSense; if (!mine.some(o => Math.abs(o.x - t.x) <= R && Math.abs(o.y - t.y) <= R && Math.hypot(o.x - t.x, o.y - t.y) <= R)) continue;
      t.glow = true;
      if (!t.seen) t.seen = { built: true, progress: t.progress || 0, level: t.level || 1, upgs: (t.upgs || []).slice(), hp: t.hp, maxHp: t.maxHp };
      const r = t.size! / 2 + 2; for (let ty = Math.floor(t.y - r); ty <= Math.ceil(t.y + r); ty++) for (let tx = Math.floor(t.x - r); tx <= Math.ceil(t.x + r); tx++) if (tx >= 0 && ty >= 0 && tx < N && ty < N) this.explored[ty * N + tx] = 1;
    }
    // remember how every enemy building looked the last time you saw it; ghosts of ones destroyed unseen go once you look at the spot
    for (const t of this.list) {
      if (t.dead || t.kind !== 'bldg' || !this.fogged(t) || !vis[this.tileOf(t.x, t.y)]) continue;
      const sn = t.seen; if (sn && sn.built === !!t.built && sn.level === (t.level || 1) && sn.hp === t.hp && sn.upgs.length === (t.upgs?.length || 0) && Math.abs(sn.progress - (t.progress || 0)) < 1e-9) continue;
      t.seen = { built: !!t.built, progress: t.progress || 0, level: t.level || 1, upgs: (t.upgs || []).slice(), hp: t.hp, maxHp: t.maxHp };
    }
    if (this.ghosts.length) this.ghosts = this.ghosts.filter(gh => !vis[this.tileOf(gh.x, gh.y)]);
    for (const z of this.zones) if (z.owner === h) reveal(z.x, z.y, z.r + 2);
  }
  /** an enemy (not allied) player's building: out of your sight it shows only as you last saw it */
  fogged(e: Ent) { return isP(e.owner) && e.owner !== this.human && !this.isAlly(this.human, e.owner); }
  visibleTo(owner: number, e: Ent) { if (owner !== this.human) return true; if (e.owner === owner) return true; const i = this.tileOf(e.x, e.y); return this.vis[i] === 1; }

  // slow tick: darkness damage, regen, objectives -----------------------
  slowTick(dt: number) {
    this.formationTick();
    this.ruleTick(dt);
    this.refreshMods();
    this.moraleTick(dt); this.sanityTick(dt); this.crewTick(); this.flowTick(dt);
    this.gatherTick(dt); this.regrowTick(); this.folkSpawnTick();
    for (const u of this.list) if (u.revealT! > 0) u.revealT! -= dt;
    for (const i of this.fbTiles) { this.firebreak[i] -= dt; if (this.firebreak[i] <= 0) { this.firebreak[i] = 0; this.fbTiles.delete(i); } }
    const glass = this.mut.glassCannons ? 2 : 1; void glass;
    for (const e of this.list) {
      if (e.dead) continue;
      if (e.kind === 'unit' && isP(e.owner) && !e.down) { // the fallen are on a bleed-out timer instead of taking darkness damage
        const f = this.players[e.owner].faction; const i = this.tileOf(e.x, e.y);
        const air = e.u!.domain === 'air';
        if (f === 'L') {
          if (this.eff[i] < 0.2 && !e.u!.hero && !air) { this.damage(e, 0.6 * UNIT_HP_MULT * dt * (this.event?.kind === 'eclipse' ? 1.5 : 1), 'dark', -1, 0, true); }
          else if (this.eff[i] > 0.6 && e.hp < e.maxHp) e.hp = Math.min(e.maxHp, e.hp + (1.0 + (this.nearWard(e) ? this.tune.wardHp : 0)) * UNIT_HP_MULT * dt);
        } else {
          if (this.eff[i] > 0.55 && !e.u!.hero) this.damage(e, 2.4 * UNIT_HP_MULT * dt * (this.event?.kind === 'aurora' ? 1.8 : 1), 'light', -1, 0, true);
          else if (this.darkG[i] > 0.3 || this.eff[i] < 0.12) { if (e.hp < e.maxHp) e.hp = Math.min(e.maxHp, e.hp + 1.0 * UNIT_HP_MULT * dt); }
        }
        if (e.blind! > 0) e.blind! -= dt;
        // hero regen
        if (e.u!.hero && e.hp < e.maxHp) e.hp = Math.min(e.maxHp, e.hp + 2 * UNIT_HP_MULT * dt);
      } else if (e.kind === 'unit' && e.owner === 2 && e.leash) {
        if (e.hp < e.maxHp && e.order!.type === 'idle') e.hp = Math.min(e.maxHp, e.hp + 5 * dt);
      }
      if (e.kind === 'obj') this.updateObjective(e, dt);
      if (e.kind === 'bldg' && e.built && isP(e.owner)) {
        // buildings in enemy territory decay slowly ("wrong light")
        const f = this.players[e.owner].faction; const i = this.tileOf(e.x, e.y);
        if (f === 'G' && this.eff[i] > 0.75 && this.darkG[i] < 0.2) this.damage(e, 3 * dt, 'light', -1, 0, true);
      }
    }
    // lighthouse income
    for (const e of this.list) if (!e.dead && e.kind === 'obj' && e.objKind === 'lighthouse' && isP(e.capOwner!)) { this.players[e.capOwner!].res.o += 1.5 * dt; this.noteFlow(e.capOwner!, 'o', 'Lighthouses', 1.5 * dt); }
    // shrine bonus
    for (const p of this.players) p.dmgBonus = 0;
    for (const e of this.list) if (!e.dead && e.kind === 'obj' && e.objKind === 'shrine' && isP(e.capOwner!)) this.players[e.capOwner!].dmgBonus += 0.15;
    // defeat check: a player is out when they have no finished HQ. After the last one falls they get HQ_GRACE seconds to finish a new one
    for (const id of this.pids) this.players[id].hqN = 0;
    for (const e of this.list) if (!e.dead && e.kind === 'bldg' && e.built && e.b!.role === 'hq' && isP(e.owner)) this.players[e.owner].hqN++;
    for (const id of this.pids) {
      const p = this.players[id];
      if (!p.alive) continue;
      if (p.hqN > p.hqPeak) p.hqPeak = p.hqN;
      if (p.hqN > 0) { if (p.hqGrace >= 0) { p.hqGrace = -1; this.onEvent('hqrestored', { owner: p.id }); } continue; }
      if (p.hqGrace < 0) { p.hqGrace = HQ_GRACE; this.onEvent('hqlost', { owner: p.id, secs: HQ_GRACE }); }
      else if ((p.hqGrace -= dt) <= 0) { p.alive = false; p.hqGrace = -1; this.onEvent('eliminated', { owner: p.id }); }
    }
    // the match ends when you are out, or when only one side is left standing (winner = you if your side won, else an owner id from the winning side)
    if (this.winner < 0) {
      const alive = this.pids.filter(i => this.players[i].alive);
      const sides = new Set(alive.map(i => this.players[i].team));
      if (!this.players[this.human].alive) { this.winner = alive.length ? alive[0] : 1; this.onEvent('gameover', { winner: this.winner }); }
      else if (sides.size <= 1) { this.winner = this.human; this.onEvent('gameover', { winner: this.winner }); }
    }
  }
  /** Enemy owners to mark on the minimap: nearly beaten = rebuilding after losing every HQ, or down to their last HQ after losing one. */
  nearlyBeaten(viewer: number): number[] {
    // (no "last side standing" rule: in 1v1 and Teams the enemy side is always the last one, which marked their base from the first minute)
    const foes = this.pids.filter(i => this.players[i].alive && this.isEnemy(viewer, i));
    return foes.filter(i => { const p = this.players[i]; return p.hqGrace >= 0 || (p.hqN === 1 && p.hqPeak > 1); });
  }
  // formations: count followers, give each a stable slot, cap leader speed to the slowest follower
  formationTick() {
    const groups = new Map<number, Ent[]>();
    for (const e of this.list) if (!e.dead && e.kind === 'unit' && e.order!.type === 'follow') { const k = e.order!.target!; let g = groups.get(k); if (!g) groups.set(k, g = []); g.push(e); }
    for (const e of this.list) if (!e.dead && e.kind === 'unit' && (e.u!.bearer || e.officer)) { e.nFollow = 0; e.fSpeed = undefined; }
    for (const [lid, fs] of groups) {
      const L = this.get(lid); if (!L) continue;
      fs.sort((a, b) => a.id - b.id); fs.forEach((f, k) => f.fslot = k);
      L.nFollow = fs.length;
      const ground = fs.filter(f => f.u!.domain === L.u!.domain);
      L.fSpeed = ground.length ? Math.min(...ground.map(f => this.baseSpeed(f))) : undefined;
    }
  }
  // behaviour rules the player sets in the Behaviour tab (the AI uses the defaults plus its own tweaks)
  ruleTick(dt: number) {
    const repairing = new Map<number, number>();
    for (const w of this.list) if (!w.dead && w.kind === 'unit' && w.order!.type === 'build') repairing.set(w.order!.target!, (repairing.get(w.order!.target!) || 0) + 1);
    for (const e of this.list) {
      if (e.dead || !isP(e.owner)) continue;
      if (e.kind === 'bldg') {
        if (e.built && this.hasUpg(e, 'drydock')) this.near(e.x, e.y, 7, s => { if (s.kind === 'unit' && s.owner === e.owner && s.u!.domain === 'sea' && s.hp < s.maxHp && Math.hypot(s.x - e.x, s.y - e.y) < 6) s.hp = Math.min(s.maxHp, s.hp + 5 * dt); });
        continue;
      }
      if (e.kind !== 'unit') continue;
      const u = e.u!; const o = e.order!;
      if (e.fleeT! > 0) e.fleeT! -= dt;
      if (e.shieldCd! > 0) e.shieldCd! -= dt;
      // bearer auto-shield
      if (u.ability === 'shield' && !(e.shieldCd! > 0) && this.bearerRule(e.owner, 'autoShield') === 'danger') {
        let foes = 0, mine = 0;
        this.near(e.x, e.y, 6, t => { if (t.kind === 'unit' && Math.hypot(t.x - e.x, t.y - e.y) < 6) { if (this.isEnemy(e.owner, t.owner) && t.u!.attack) foes++; else if (t.owner === e.owner) mine++; } });
        if (foes >= 3 && (foes >= mine * 0.6 || e.hp < e.maxHp * 0.5)) this.castShield(e);
      }
      const free = o.type === 'idle' || o.type === 'amove' || o.type === 'patrol' || o.type === 'follow';
      // badly hurt: fall back
      if (!u.worker && free && e.hp < e.maxHp * 0.25 && this.rule(e, 'lowhp') === 'retreat' && !e.leash) {
        const home = this.nearestOwnBldg(e); if (home && this.distTo(e, home) > 5) { this.setOrder(e, { type: 'move', x: home.x + (Math.random() - 0.5) * 2, y: home.y + home.size! / 2 + 1 }); continue; }
      }
      // standing in harmful ground while idle
      if ((o.type === 'idle') && u.domain !== 'air' && !u.hero && !(e.fleeT! > 0) && this.rule(e, 'unsafe') === 'seek' && !this.isSafeTile(e.owner, this.tileOf(e.x, e.y)) && !e.tgt) {
        e.fleeT = 3;
        const s = this.nearestSafe(e.owner, e.x, e.y, true, 18) || this.homeLight(e); if (s) { this.setOrder(e, { type: 'move', x: s.x, y: s.y }); continue; }
      }
      // workers: repair damaged buildings nearby
      if (u.worker && (o.type === 'idle' || (o.type === 'gather' && !e.carry)) && this.rule(e, 'repair') === 'near' && Math.random() < 0.5) {
        let best: Ent | undefined, bd = 9;
        this.near(e.x, e.y, 9, b => { if (b.kind === 'bldg' && b.owner === e.owner && b.built && b.hp < b.maxHp * 0.85) { const d = this.distTo(e, b); if (d < bd && (repairing.get(b.id) || 0) < 2) { bd = d; best = b; } } });
        if (best) { const prev = o.type === 'gather' ? { ...o } : null; this.setOrder(e, { type: 'build', target: (best as Ent).id }); if (prev) e.queue = [prev]; repairing.set((best as Ent).id, (repairing.get((best as Ent).id) || 0) + 1); }
      }
    }
  }
  nearestOwnBldg(e: Ent, pred?: (b: Ent) => boolean) {
    let best: Ent | undefined, bd = 1e9;
    for (const b of this.list) if (!b.dead && b.kind === 'bldg' && b.owner === e.owner && b.built && b.b!.role !== 'light' && (!pred || pred(b))) { const d = Math.hypot(b.x - e.x, b.y - e.y); if (d < bd) { bd = d; best = b; } }
    return best;
  }
  // far from any light: head for the nearest of our own buildings (all of them shed light or dark)
  homeLight(e: Ent): { x: number; y: number } | null {
    let best: Ent | undefined, bd = 1e9;
    for (const b of this.list) if (!b.dead && b.kind === 'bldg' && b.owner === e.owner && b.built) { const d = Math.hypot(b.x - e.x, b.y - e.y); if (d < bd) { bd = d; best = b; } }
    return best ? { x: best.x + best.size! / 2 + 1, y: best.y + best.size! / 2 + 1 } : null;
  }
  castShield(e: Ent): boolean {
    if (!e.u || e.u.ability !== 'shield' || (e.shieldCd || 0) > 0) return false;
    e.shieldCd = 40;
    this.zones.push({ kind: 'shield', x: e.x, y: e.y, r: 3.6, t: 0, life: 6, owner: e.owner, src: e.id });
    this.fx.push({ kind: 'nova', x: e.x, y: e.y, t: 0, life: 0.6, r: 3.6, c: this.players[e.owner].faction === 'L' ? '#fff0b0' : '#e9eef5' });
    this.onEvent('sfx', { name: 'flare', x: e.x, y: e.y });
    return true;
  }
  shieldAt(owner: number, x: number, y: number) {
    for (const z of this.zones) if (z.kind === 'shield' && z.owner === owner && Math.hypot(z.x - x, z.y - y) < z.r) return true;
    return false;
  }
  updateObjective(o: Ent, dt: number) {
    const k = o.objKind!;
    if (k === 'lighthouse' || k === 'shrine') {
      const counts = [0, 0, 0, 0, 0];
      this.near(o.x, o.y, 4, e => { if (e.kind === 'unit' && isP(e.owner) && !e.u!.worker && e.u!.domain !== 'air' && Math.hypot(e.x - o.x, e.y - o.y) < 4) counts[e.owner]++; });
      // only one side may have soldiers here: the pusher is the biggest owner of that side. capture > 0 is player 0, < 0 any other owner
      let pusher = -1; const sidesHere = new Set<number>(); for (const q of this.pids) if (counts[q] > 0) sidesHere.add(this.players[q].team);
      if (sidesHere.size === 1) pusher = this.pids.reduce((b, q) => counts[q] > counts[b] ? q : b, this.pids.find(q => counts[q] > 0)!);
      if (pusher >= 0 && o.capOwner !== pusher) {
        // two different owners share the sign (everyone but player 0 counts down), so a point held by someone else is neutralised first
        if (o.capOwner! >= 0 && o.capOwner !== pusher && (o.capOwner === 0) === (pusher === 0)) { const prev = o.capOwner!; o.capOwner = -1; o.capture = 0; this.onEvent('objlost', { obj: o, owner: prev }); }
        const dir = pusher === 0 ? 1 : -1; const rate = dt / 10 * Math.min(3, 1 + counts[pusher] * 0.25);
        o.capture = Math.max(-1, Math.min(1, o.capture! + dir * rate));
        if (o.capOwner! >= 0 && Math.sign(o.capture!) !== (o.capOwner === 0 ? 1 : -1)) { const prev = o.capOwner!; o.capOwner = -1; this.onEvent('objlost', { obj: o, owner: prev }); }
        if (Math.abs(o.capture!) >= 1) { o.capOwner = pusher; this.onEvent('objcap', { obj: o, owner: pusher }); }
      }
    } else if (k === 'cache') {
      const alive = o.guards!.some(g => this.get(g));
      if (alive) return;
      let taker = -1;
      this.near(o.x, o.y, 2, e => { if (e.kind === 'unit' && isP(e.owner) && e.u!.domain === 'ground' && Math.hypot(e.x - o.x, e.y - o.y) < 1.8) taker = e.owner; });
      if (taker >= 0) {
        const p = this.players[taker]; const roll = this.rng.next();
        let msg = '';
        if (roll < 0.45) { p.res.t += 300; p.res.o += 250; this.noteFlow(p.id, 't', REWARD, 300); this.noteFlow(p.id, 'o', REWARD, 250); msg = 'Relic cache: +300 / +250 resources'; }
        else if (roll < 0.8) {
          const key = p.faction === 'L' ? (p.tier >= 2 ? 'brazier' : 'lampguard') : (p.tier >= 2 ? 'brute' : 'shade');
          for (let n = 0; n < 2; n++) { const u = this.spawnUnit(taker, key, o.x + n * 0.6, o.y + 0.5); u.rank = 3; u.maxHp *= 1.36; u.hp = u.maxHp; u.summoned = true; this.players[taker].supply -= u.u!.supply; }
          msg = 'Relic cache: two veteran champions join you!';
        } else { p.gatherMult *= 1.15; msg = 'Relic cache: Ancient tools! +15% gather rate'; }
        this.fx.push({ kind: 'nova', x: o.x, y: o.y, t: 0, life: 1, r: 3, c: '#ffe066' });
        this.onEvent('relic', { owner: taker, msg, x: o.x, y: o.y });
        o.dead = true; this.ents.delete(o.id);
      }
    } else if (k === 'wreck') {
      let taker = -1;
      this.near(o.x, o.y, 2.5, e => { if (e.kind === 'unit' && isP(e.owner) && e.u!.domain === 'sea' && Math.hypot(e.x - o.x, e.y - o.y) < 2.2) taker = e.owner; });
      if (taker >= 0) {
        this.players[taker].res.o += 350; this.players[taker].res.t += 150; this.noteFlow(taker, 'o', REWARD, 350); this.noteFlow(taker, 't', REWARD, 150);
        this.onEvent('relic', { owner: taker, msg: 'Sunken treasure salvaged: +150 / +350', x: o.x, y: o.y });
        this.fx.push({ kind: 'nova', x: o.x, y: o.y, t: 0, life: 1, r: 2.5, c: '#66e0ff' });
        o.dead = true; this.ents.delete(o.id);
      }
    }
  }

  // units ------------------------------------------------------------
  updateUnit(e: Ent, dt: number) {
    if (e.snatchT! > 0) { e.moving = false; return; } // held by a snatcher
    if (e.down) { e.moving = false; if (this.downedTick(e, dt)) return; }
    const u = e.u!; const o = e.order!;
    if (u.medic) this.medicTick(e, dt);
    if (e.cd! > 0) e.cd! -= dt * (e.blind! > 0 ? 0.5 : 1);
    if (e.fbCd! > 0) e.fbCd! -= dt;
    if (e.atkAnim! > 0) e.atkAnim! -= dt;
    if (e.hitFlash! > 0) e.hitFlash! -= dt;
    e.moving = false;
    if (e.key === 'leviathan') return this.updateLeviathan(e, dt);
    // auto-acquire
    e.acquireT! -= dt;
    const leading = (u.bearer || e.officer) && (e.nFollow || 0) > 0;
    if (leading && (o.type === 'amove' || o.type === 'patrol')) {
      let foe = false; const r = this.safeR(e) + 4;
      this.near(e.x, e.y, r, t => { if (!foe && this.isEnemy(e.owner, t.owner) && isP(t.owner) && (t.kind === 'unit' ? !!t.u!.attack && t.u!.domain === u.domain : !!t.b!.attack) && this.visibleToOwner(e.owner, t) && Math.hypot(t.x - e.x, t.y - e.y) < r) foe = true; });
      e.tgt = undefined;
      // pause while the followers fight, but never stall for long (enemies may be out of reach)
      if (foe && (e.haltT || 0) < 10) {
        e.haltT = (e.haltT || 0) + dt; e.path = undefined;
        if (u.attack && e.cd! <= 0) { const t = this.findTarget(e, u.attack.range + 0.3, c => this.lineOfFire(e, c, u.attack!)); if (t) { e.facing = Math.atan2(t.y - e.y, t.x - e.x); this.attack(e, t, u.attack); } }
        return;
      }
      if (!foe) e.haltT = Math.max(0, (e.haltT || 0) - dt * 2); else if ((e.haltT || 0) < 16) e.haltT = (e.haltT || 0) + dt; else e.haltT = 0;
    }
    const canAuto = u.attack && !(leading && (o.type === 'amove' || o.type === 'patrol')) && (o.type === 'idle' || o.type === 'amove' || o.type === 'hold' || o.type === 'patrol' || o.type === 'follow');
    const chase = o.type === 'idle' && isP(e.owner) ? this.rule(e, 'chase') : 'normal';
    if (o.type === 'idle' && !e.anchor && !e.moving) e.anchor = { x: e.x, y: e.y };
    if (canAuto && e.acquireT! <= 0) {
      e.acquireT = 0.4 + Math.random() * 0.2;
      const cur = this.get(e.tgt);
      if (!cur || this.distTo(e, cur) > u.sight + 1) {
        let range = o.type === 'hold' || chase === 'hold' ? u.attack!.range + 0.5 : (e.leash ? 4.5 : chase === 'far' ? u.sight + 4 : chase === 'short' ? Math.min(u.sight, u.attack!.range + 3) : u.sight);
        if (o.type === 'follow') { const L = this.get(o.target); if (L) range = L.fmode === 'engage' ? u.sight : Math.max(u.attack!.range + 0.5, Math.min(u.sight, this.safeR(L) - Math.hypot(e.x - L.x, e.y - L.y) + u.attack!.range + 0.5)); }
        e.tgt = this.findTarget(e, range)?.id;
      }
    }
    // workers flee/fight back? keep simple: they ignore
    switch (o.type) {
      case 'idle': case 'hold': case 'amove': case 'patrol': {
        const t = this.get(e.tgt);
        const noChase = o.type === 'hold' || (o.type === 'idle' && chase === 'hold');
        if (t && u.attack && o.type === 'idle' && chase === 'short' && e.anchor && Math.hypot(e.x - e.anchor.x, e.y - e.anchor.y) > 6) { e.tgt = undefined; this.moveTo(e, e.anchor.x, e.anchor.y, dt); break; }
        if (t && u.attack && (!noChase || this.distTo(e, t) <= u.attack.range + 0.3)) { this.engage(e, t, dt, !noChase); break; }
        e.tgt = undefined;
        if (o.type === 'idle' && chase === 'short' && e.anchor && Math.hypot(e.x - e.anchor.x, e.y - e.anchor.y) > 1) { this.moveTo(e, e.anchor.x, e.anchor.y, dt); break; }
        if (e.leash && e.home && Math.hypot(e.x - e.home.x, e.y - e.home.y) > 1) { this.moveTo(e, e.home.x, e.home.y, dt); break; }
        if (o.type === 'amove' || o.type === 'patrol') {
          if (this.moveTo(e, o.x!, o.y!, dt)) {
            if (o.type === 'patrol') { const tx = o.x!, ty = o.y!; o.x = o.x2; o.y = o.y2; o.x2 = tx; o.y2 = ty; e.path = undefined; }
            else this.nextOrder(e);
          }
        }
        break;
      }
      case 'move': if (this.moveTo(e, o.x!, o.y!, dt)) this.nextOrder(e); break;
      case 'explore': {
        o.t = (o.t || 0) - dt;
        if (o.x === undefined) {
          const gl = this.exploreGoal(e, o); if (!gl) { this.nextOrder(e); break; }
          o.x = gl[0]; o.y = gl[1]; e.path = undefined; o.t = Math.hypot(o.x - e.x, o.y - e.y) / Math.max(0.5, u.speed) * 2 + 6; // give up on a spot it can't reach
        }
        // move on once the spot is reached, its surroundings are already seen, or it is taking far too long
        const there = this.moveTo(e, o.x!, o.y!, dt);
        if (there || o.t! <= 0 || (e.owner === this.human && !o.lap && this.areaSeen(e, o.x!, o.y!, u.sight * 0.7))) { o.x = undefined; o.y = undefined; }
        break;
      }
      case 'follow': this.doFollow(e, dt); break;
      case 'attack': {
        const t = this.get(o.target);
        if (!t || t.dead || (t.owner !== -1 && !this.visibleToOwner(e.owner, t))) {
          // target gone: keep fighting. With nothing queued, attack-move to where it was last seen and pick the next enemy nearby
          if (!e.queue!.length && u.attack && o.x !== undefined) {
            const lx = o.x, ly = o.y!; this.nextOrder(e); this.setOrder(e, { type: 'amove', x: lx, y: ly });
            e.tgt = this.findTarget(e, u.sight + 2)?.id; e.acquireT = 0.4;
          } else this.nextOrder(e);
          break;
        }
        o.x = t.x; o.y = t.y;
        this.engage(e, t, dt, true); break;
      }
      case 'burn': { // Pitchthrowers: walk into range of a spot and throw one flask at it (hotkey B)
        const at = u.attack; if (!at || at.proj !== 'flask') { this.nextOrder(e); break; }
        const d = Math.hypot(o.x! - e.x, o.y! - e.y);
        if (d > at.range - 0.3) { this.moveTo(e, o.x!, o.y!, dt); break; }
        if (d < (at.minRange || 0)) { this.nextOrder(e); break; }
        if ((e.cd || 0) <= 0) { this.throwFlask(e, o.x!, o.y!, at); this.nextOrder(e); }
        break;
      }
      case 'gather': this.doGather(e, dt); break;
      case 'return': this.doReturn(e, dt); break;
      case 'build': this.doBuild(e, dt); break;
    }
    if (e.leash && e.home && Math.hypot(e.x - e.home.x, e.y - e.home.y) > 9) { e.tgt = undefined; e.order = { type: 'move', x: e.home.x, y: e.home.y }; e.path = undefined; }
    e.z = u.domain === 'air' ? 1 : 0;
  }
  // follower logic: stay in your slot inside the bearer's light; fight according to the formation's mode
  doFollow(e: Ent, dt: number) {
    const u = e.u!; const L = this.get(e.order!.target);
    if (!L) { this.leaderLost(e); return; }
    const safe = this.safeR(L); const mode = L.fmode || 'hold';
    const dL = Math.hypot(e.x - L.x, e.y - L.y);
    if (e.focus) {
      const f = this.get(e.focus);
      if (f && !f.dead && u.attack && (f.owner === -1 || this.visibleToOwner(e.owner, f))) { e.tgt = f.id; this.engage(e, f, dt, true); if (e.tgt) return; }
      e.focus = undefined; e.tgt = undefined; e.acquireT = 0;
    }
    const t = this.get(e.tgt);
    if (t && u.attack) {
      const tl = Math.hypot(t.x - L.x, t.y - L.y);
      if (mode === 'hold') {
        if (this.distTo(e, t) <= u.attack.range + 0.3 && dL <= safe + 0.5) { this.engage(e, t, dt, false); return; }
        if (tl <= safe + u.attack.range && dL < safe - 0.3) { this.engage(e, t, dt, true); return; }
      } else if (tl < safe + 7 && dL < safe + 7) { this.engage(e, t, dt, true); return; }
      e.tgt = undefined;
    }
    const [ox, oy] = slotOffset(e.fslot || 0, safe);
    const sx = L.x + ox, sy = L.y + oy;
    if (Math.hypot(e.x - sx, e.y - sy) > 0.35) this.followMove(e, sx, sy, dt);
    else { e.path = undefined; if (L.moving) e.facing = L.facing; }
  }
  followMove(e: Ent, x: number, y: number, dt: number) {
    const d = Math.hypot(x - e.x, y - e.y);
    const pass = this.unitPass(e.u!);
    if (d < 3 || e.u!.domain === 'air') {
      const sp = this.unitSpeed(e, dt) * (d > 1.2 ? 1.15 : 1);
      const k = Math.min(1, sp / d); const nx = e.x + (x - e.x) * k, ny = e.y + (y - e.y) * k;
      if (this.inMap(nx, ny) && (e.u!.domain === 'air' || pass(this.tileOf(nx, ny)))) { e.x = nx; e.y = ny; e.moving = true; e.facing = Math.atan2(y - e.y, x - e.x); e.path = undefined; return; }
    }
    if (e.path && e.fGoal && Math.hypot(e.fGoal[0] - x, e.fGoal[1] - y) > 1.5) e.path = undefined;
    // keep an empty (failed) path so moveTo's re-route delay applies; clearing it made followers with an unreachable slot re-route every tick
    if (!e.fGoal || !e.path || !e.path.length) e.fGoal = [x, y];
    this.moveTo(e, e.fGoal![0], e.fGoal![1], dt);
  }
  leaderLost(e: Ent) {
    const r = this.bearerRule(e.owner, 'leaderDies');
    if (r === 'join') {
      let best: Ent | undefined, bd = 15;
      this.near(e.x, e.y, 15, b => { if (b.kind === 'unit' && b.owner === e.owner && (b.u!.bearer || b.officer) && b.order!.type !== 'follow') { const d = Math.hypot(b.x - e.x, b.y - e.y); if (d < bd) { bd = d; best = b; } } });
      if (best) { this.setOrder(e, { type: 'follow', target: (best as Ent).id }); return; }
      this.setOrder(e, { type: 'hold' }); return;
    }
    if (r === 'hold') { this.setOrder(e, { type: 'hold' }); return; }
    const s = this.nearestSafe(e.owner, e.x, e.y, true, 30);
    const s2 = s || this.homeLight(e);
    if (s2) this.setOrder(e, { type: 'move', x: s2.x + (Math.random() - 0.5), y: s2.y + (Math.random() - 0.5) }); else this.setOrder(e, { type: 'idle' });
  }
  visibleToOwner(owner: number, t: Ent) { return owner !== this.human || t.kind === 'bldg' || (this.vis[this.tileOf(t.x, t.y)] === 1 && !t.hid); }
  nextOrder(e: Ent) { e.path = undefined; e.tgt = undefined; e.order = e.queue!.shift() || { type: 'idle' }; }
  findTarget(e: Ent, range: number, accept?: (t: Ent) => boolean): Ent | undefined {
    let best: Ent | undefined, bd = 1e9; const atk = e.u?.attack || e.b?.attack; if (!atk) return;
    this.near(e.x, e.y, range + 2, t => {
      if (!this.isEnemy(e.owner, t.owner) || t.dead) return;
      if (t.owner === 2 && isP(e.owner) && !(t as any).swarm && !(e.order?.type === 'amove' || e.tgt)) { if (t.order?.type === 'idle') return; }
      if (e.owner === 2 && t.kind === 'bldg' && !(e as any).raider) return;
      if (!this.canTarget(atk, t)) return;
      if (accept && !accept(t)) return;
      if (t.carriedBy || t.inInfirmary) return;
      if (atk.range < 2 && e.u && t.kind === 'unit' && t.u!.domain !== e.u.domain && e.u.domain !== 'air') return;
      if (e.owner === this.human && !this.visibleToOwner(e.owner, t)) return;
      if (isP(e.owner) && e.owner !== this.human && t.kind === 'unit' && !this.spots(e, t)) return;
      let d = this.distTo(e, t); if (d > range) return;
      if (t.kind === 'bldg') d += 6; // prefer units
      if (t.u?.worker) d += 1.5;
      if (t.u && !t.u.attack) d += 2;
      if (t.down) d += 12; // finishing off the fallen comes last
      if (d < bd) { bd = d; best = t; }
    });
    return best;
  }
  engage(e: Ent, t: Ent, dt: number, chase: boolean) {
    const atk = e.u!.attack!; if (!atk) { this.nextOrder(e); return; }
    if (!this.canTarget(atk, t)) { this.nextOrder(e); return; }
    if (t.kind === 'unit' && t.down) { // a downed target counts as no target while someone upright is in reach
      const alt = this.findTarget(e, atk.range + 4, c => !c.down);
      if (alt) { e.tgt = alt.id; if (e.order!.type === 'attack' && e.order!.target === t.id) e.order!.target = alt.id; return; }
    }
    const d = this.distTo(e, t);
    if (atk.range < 2 && t.kind === 'unit' && t.u!.domain !== e.u!.domain && e.u!.domain !== 'air' && d > atk.range + 0.5) { if (e.order!.type === 'attack') this.nextOrder(e); else e.tgt = undefined; return; }
    const melee = atk.range < 2 && t.kind === 'unit';
    const inRange = d <= atk.range + 0.15 && !(atk.minRange && d < atk.minRange);
    if (inRange && melee) this.contactCur.set(t.id, (this.contactCur.get(t.id) || 0) + 1);
    // melee cap: only MELEE_CAP attackers fit around one target; the rest wait their turn or pick someone else
    if (melee && !inRange && Math.max(this.contactPrev.get(t.id) || 0, this.contactCur.get(t.id) || 0) >= MELEE_CAP && d < atk.range + 3) {
      const alt = this.findTarget(e, atk.range + 4, c => (this.contactPrev.get(c.id) || 0) < MELEE_CAP);
      if (alt && alt.id !== t.id) { e.tgt = alt.id; if (e.order!.type === 'attack') { e.order!.target = alt.id; } return; }
      e.path = undefined; e.facing = Math.atan2(t.y - e.y, t.x - e.x); return;
    }
    if (inRange && e.cd! <= 0 && !this.lineOfFire(e, t, atk)) { // blocked shot: step closer for a clear line, or pick a target we can see
      if (chase) { if (!e.path) e.lastPos = [t.x, t.y]; this.moveTo(e, t.x, t.y, dt); }
      else { const alt = this.findTarget(e, atk.range + 0.3, c => this.lineOfFire(e, c, atk)); e.tgt = alt ? alt.id : undefined; }
      return;
    }
    if (inRange) {
      e.path = undefined; e.facing = Math.atan2(t.y - e.y, t.x - e.x);
      if (e.cd! <= 0) this.attack(e, t, atk);
    } else if (chase) {
      if (atk.minRange && d < atk.minRange) { const a = Math.atan2(e.y - t.y, e.x - t.x); this.moveTo(e, e.x + Math.cos(a) * 2, e.y + Math.sin(a) * 2, dt); return; }
      // repath if target moved
      if (e.path && e.lastPos && Math.hypot(e.lastPos[0] - t.x, e.lastPos[1] - t.y) > 1.5) e.path = undefined;
      if (!e.path) e.lastPos = [t.x, t.y];
      if (t.kind === 'bldg') this.moveTo(e, t.x, t.y, dt, t); else this.moveTo(e, t.x, t.y, dt);
    }
  }
  nameN = 0;
  /** People have names; the player can rename them. Derived from a counter (not the game RNG) so seeds stay reproducible. */
  makeName(): string { const F = ['Ada', 'Brin', 'Cael', 'Dara', 'Edda', 'Finn', 'Gwen', 'Hob', 'Ines', 'Jory', 'Kit', 'Lenna', 'Mott', 'Nell', 'Orin', 'Pell', 'Quill', 'Rue', 'Sable', 'Tam', 'Una', 'Vesh', 'Wren', 'Yarrow', 'Zed', 'Ash', 'Bram', 'Coll', 'Dunn', 'Elsa'];
    const L = ['Wick', 'Marsh', 'Thorn', 'Tallow', 'Reed', 'Flint', 'Ember', 'Cobb', 'Hale', 'Moss', 'Pike', 'Rook', 'Sloe', 'Vane', 'Wells', 'Ash', 'Crane', 'Dunmore', 'Fenn', 'Gorse'];
    const n = this.nameN++; return F[(n * 7 + ((n * 2654435761) >>> 7)) % F.length] + ' ' + L[(n * 3 + ((n * 40503) >>> 3)) % L.length]; }
  renameUnit(id: number, name: string) { const e = this.get(id); if (e && e.kind === 'unit' && e.owner === this.human && !e.u!.hero) e.name = name.trim().slice(0, 24) || e.name; }
  canPromote(e: Ent) { return e.kind === 'unit' && !e.officer && (e.rank || 0) >= PROMOTE_RANK && !e.u!.worker && !e.u!.hero && !e.u!.solo && !e.u!.bearer && !!e.u!.attack && e.u!.domain === 'ground'; }
  /** Promotion to officer: the player's choice, only open to people who earned rank 3. Officers can lead a squad on their own or beside a bearer. */
  promote(id: number): boolean {
    const e = this.get(id); if (!e || e.owner !== this.human || !this.canPromote(e)) return false;
    e.officer = true; const d = e.maxHp * 0.2; e.maxHp += d; e.hp += d;
    this.fx.push({ kind: 'rankup', x: e.x, y: e.y, t: 0, life: 1.5, z: e.z }); this.onEvent('sfx', { name: 'rankup', x: e.x, y: e.y }); return true;
  }
  /** An officer leading a squad makes its followers hit a little harder. */
  officerBuff(e: Ent): number { if (e.order?.type !== 'follow') return 0; const L = this.get(e.order.target); return L && L.officer ? 0.1 : 0; }
  // ------------------------------------------------------------ morale (per squad)
  /** The squad's morale lives on its leader; units outside a squad carry their own. */
  moraleOf(e: Ent): number { const L = e.squad && e.squad !== e.id ? this.get(e.squad) : undefined; return (L && L.morale !== undefined ? L.morale : e.morale) ?? 100; }
  private moraleSet(e: Ent, v: number) { const L = e.squad && e.squad !== e.id ? this.get(e.squad) : undefined; const t = L && L.morale !== undefined ? L : e; t.morale = Math.max(0, Math.min(100, v)); }
  private moraleAdd(e: Ent, d: number) { this.moraleSet(e, this.moraleOf(e) + d); }
  /** Squad members: the leader and everyone whose squad is the leader, or a lone unit. */
  squadOf(e: Ent): Ent[] { const id = e.squad || e.id; if (!e.squad) return [e]; return this.list.filter(m => !m.dead && m.kind === 'unit' && (m.squad === id || m.id === id)); }
  moraleTick(dt: number) {
    for (const e of this.list) {
      if (e.dead || e.kind !== 'unit' || !isP(e.owner) || e.morale === undefined) continue;
      if (e.rallyCd! > 0) e.rallyCd! -= dt;
      if (e.routT! > 0) { // running: keep heading for safety, no fighting, then calm down
        e.routT! -= dt; e.tgt = undefined;
        if (e.routT! <= 0) { e.routT = 0; if (e.routKind === 'desert') { this.fx.push({ kind: 'text', x: e.x, y: e.y, t: 0, life: 1.2, text: 'Gone', c: '#c9b8ff', z: 1 }); this.kill(e, -1, true); continue; } e.routKind = undefined; e.morale = 35; this.moraleSet(e, Math.max(35, this.moraleOf(e))); this.setOrder(e, { type: 'idle' }); } else if (e.order!.type !== 'move' && e.routKind !== 'desert') this.rout(e, false);
        continue;
      }
      const n = e.nerve || 1;
      let d = 0;
      if (e.flankMorale) { d -= e.flankMorale * 4 * n; e.flankMorale = 0; }
      let foes = 0, friends = 0, fsum = 0;
      this.near(e.x, e.y, 8, t => { if (t.kind !== 'unit' || t.dead || !t.u!.attack || Math.hypot(t.x - e.x, t.y - e.y) > 8) return; if (this.isEnemy(e.owner, t.owner)) { foes++; fsum += this.surf.height(t.x, t.y); } else if (t.owner === e.owner) friends++; });
      if (foes > friends * 1.5 + 1) d -= 1.5 * n * dt; // outnumbered
      if (foes) { const adv = this.surf.height(e.x, e.y) - fsum / foes; if (adv > 0.5) d += 0.5 * Math.min(adv, 2) * dt; else if (adv < -0.5) d -= 0.35 * Math.min(-adv, 2) * dt; } // holding the high ground steadies people
      if (this.eff[this.tileOf(e.x, e.y)] < 0.2 && this.players[e.owner].faction === 'L') d -= 0.8 * n * dt; // out in the dark
      if (e.hp < e.maxHp * 0.3) d -= 0.8 * n * dt;
      if (foes === 0) { d += 2 * dt; const L = e.squad ? this.get(e.squad) : undefined; if (e.officer || (L && L.officer)) d += 1 * dt; } // calm: slow recovery, officers steady it
      if (d) this.moraleAdd(e, d);
    }
    // break checks per squad (once per leader)
    const done = new Set<number>();
    for (const e of this.list) {
      if (e.dead || e.kind !== 'unit' || !isP(e.owner) || e.morale === undefined || e.routT! > 0) continue;
      const key = e.squad || e.id; if (done.has(key)) continue; done.add(key);
      const m = this.moraleOf(e);
      if (m <= 20) { for (const u of this.squadOf(e)) if (u.morale !== undefined && !(u.routT! > 0)) this.breakUnit(u, true); }
      else if (m < 40 && e.hp < e.maxHp * 0.3 && e.id % 3 === 0 && !e.officer) this.breakUnit(e, false); // a single frightened soldier bolts
    }
  }
  /** Who runs where varies: some desert for good, some run with the squad to the nearest light, some go back to base. Officers hold their nerve longer. */
  breakUnit(e: Ent, squadBreak: boolean) {
    if (e.officer && squadBreak && this.moraleOf(e) > 10) return; // an officer holds his ground until morale is nearly gone
    const r = ((e.id * 2654435761) >>> 0) % 100 / 100 + (e.rank || 0) * -0.08 + (this.officerNear(e) ? -0.2 : 0);
    e.routKind = r > 0.85 ? 'desert' : r > 0.45 ? 'camp' : 'base';
    e.routT = e.routKind === 'desert' ? 6 : 8;
    e.squad = e.squad === e.id ? e.id : (e.routKind === 'camp' ? e.squad : undefined);
    this.rout(e, true);
    this.fx.push({ kind: 'text', x: e.x, y: e.y, t: 0, life: 1.2, text: e.routKind === 'desert' ? 'Deserts!' : 'Routed!', c: '#c9b8ff', z: 1 });
    if (e.owner === this.human) this.onEvent('routed', { x: e.x, y: e.y });
  }
  officerNear(e: Ent): boolean { let f = false; this.near(e.x, e.y, 6, t => { if (t.kind === 'unit' && t.officer && t.owner === e.owner && !t.dead) f = true; }); return f; }
  private rout(e: Ent, first: boolean) {
    const kind = e.routKind || 'base'; const h = this.homeLight(e);
    if (kind === 'desert') { const a = Math.atan2(e.y - (h?.y ?? e.y), e.x - (h?.x ?? e.x)) + (((e.id * 7) % 10) - 5) * 0.1; this.setOrder(e, { type: 'move', x: Math.max(1, Math.min(N - 2, e.x + Math.cos(a) * 14)), y: Math.max(1, Math.min(N - 2, e.y + Math.sin(a) * 14)) }); if (first) e.fleeT = 0; return; }
    // 'camp' runners head for the nearest building of ours, 'base' runners all the way back to the headquarters
    let dest = h; if (kind === 'base') { let hq: Ent | undefined, bd = 1e9; for (const b of this.list) if (!b.dead && b.kind === 'bldg' && b.owner === e.owner && b.built && b.b!.role === 'hq') { const d = Math.hypot(b.x - e.x, b.y - e.y); if (d < bd) { bd = d; hq = b; } } if (hq) dest = { x: hq.x + hq.size! / 2 + 1, y: hq.y + hq.size! / 2 + 1 }; }
    if (dest) this.setOrder(e, { type: 'move', x: dest.x + (Math.random() - 0.5), y: dest.y + (Math.random() - 0.5) }); else this.setOrder(e, { type: 'idle' });
  }
  /** Officer Rally: steadies the squad and calls back runners. 45s cooldown. */
  cmdRally(ids: number[]): number {
    let n = 0;
    for (const id of ids) { const o = this.get(id); if (!o || !o.officer || o.owner !== this.human || (o.rallyCd || 0) > 0) continue;
      o.rallyCd = 45; n++;
      this.near(o.x, o.y, 12, m => { if (m.kind === 'unit' && m.owner === o.owner && m.morale !== undefined) { if (m.routT! > 0) { m.routT = 0; m.routKind = undefined; this.setOrder(m, { type: 'idle' }); } m.morale = Math.max(m.morale, 70); } });
      for (const m of this.squadOf(o)) m.morale = Math.max(m.morale ?? 0, 70);
      this.fx.push({ kind: 'nova', x: o.x, y: o.y, t: 0, life: 1, r: 5, c: '#ffd27a' }); this.fx.push({ kind: 'text', x: o.x, y: o.y, t: 0, life: 1, text: 'Rally!', c: '#ffd27a', z: 1 }); }
    return n;
  }
  // ------------------------------------------------------------ lantern modes and stealth
  /** Open = full light, Hooded = a small light, Out = none (hidden in the dark, but the dark hurts). Only lantern carriers have modes. */
  lanternK(e: Ent): number { return e.lmode === 'out' ? 0 : e.lmode === 'hooded' ? 0.4 : 1; }
  /** Light radius a unit carries. Officers always carry a torch (OFFICER_LIGHT at least), even when their unit type has no lamp. */
  lightOf(e: Ent): number { const l = e.u!.light || 0; return e.officer && isP(e.owner) && this.players[e.owner].faction === 'L' ? Math.max(l, OFFICER_LIGHT) : l; }
  hasLantern(e: Ent) { return e.kind === 'unit' && !e.u!.worker && isP(e.owner) && this.players[e.owner].faction === 'L' && (!!e.officer || (!!e.u!.light && (e.u!.light >= 4 || !!e.u!.hero))); }
  setLantern(ids: number[], mode: 'open' | 'hooded' | 'out') { let n = 0; for (const id of ids) { const e = this.get(id); if (e && e.owner === this.human && this.hasLantern(e)) { e.lmode = mode; n++; } } if (n) { this.lightTimer = 0; } return n; }
  /** Stealth: in any light you can be seen by anyone whose sight reaches. In the dark you are only spotted within 3 tiles (scouts 4.5), or for a few seconds after you attack. */
  spotRange(e: Ent) { return e.key === 'scout' ? 4.5 : 3; }
  inDarkHidden(t: Ent): boolean { return t.kind === 'unit' && isP(t.owner) && this.players[t.owner].faction === 'L' && t.u!.domain !== 'air' && this.eff[this.tileOf(t.x, t.y)] < 0.25 && !(t.revealT! > 0); }
  /** Can observer e pick out t (unit of another side) at all? */
  spots(e: Ent, t: Ent): boolean { if (!this.inDarkHidden(t)) return true; return Math.hypot(e.x - t.x, e.y - t.y) <= this.spotRange(e); }
  // ------------------------------------------------------------ wounded, medics, infirmary
  hasInfirmary(owner: number) { return this.list.some(b => !b.dead && b.kind === 'bldg' && b.owner === owner && b.built && b.b!.role === 'infirmary'); }
  /** Usually a soldier at 0 HP goes down instead of dying: 70% when an Infirmary stands. Siege, fire, darkness and light kill outright. Light faction only for now. */
  goesDown(t: Ent, type: string, raw: boolean): boolean {
    if (t.kind !== 'unit' || t.down || !isP(t.owner) || t.u!.hero || t.u!.worker || t.summoned || t.u!.domain !== 'ground' || t.u!.medic) return false;
    if (this.players[t.owner].faction !== 'L' || raw || type === 'siege' || type === 'fire' || !this.hasInfirmary(t.owner)) return false;
    return this.rng.next() < DOWN_CHANCE;
  }
  goDown(t: Ent) {
    t.hp = 1; t.down = true; t.downT = DOWN_TIME; t.order = { type: 'idle' }; t.queue = []; t.path = undefined; t.tgt = undefined; t.focus = undefined;
    for (const f of this.list) if (!f.dead && f.kind === 'unit' && f.order!.type === 'follow' && f.order!.target === t.id) this.leaderLost(f);
    t.squad = undefined;
    this.fx.push({ kind: 'text', x: t.x, y: t.y, t: 0, life: 1.2, text: 'Down', c: '#ff8a8a', z: 1 });
    if (t.owner === this.human) this.onEvent('down', { x: t.x, y: t.y });
  }
  private nearestInfirmary(e: Ent): Ent | undefined { let best: Ent | undefined, bd = 1e9; for (const b of this.list) if (!b.dead && b.kind === 'bldg' && b.owner === e.owner && b.built && b.b!.role === 'infirmary') { const d = Math.hypot(b.x - e.x, b.y - e.y); if (d < bd) { bd = d; best = b; } } return best; }
  /** Downed units bleed out; medics fetch them by themselves when idle, carry them to the nearest Infirmary, and they heal inside. */
  downedTick(e: Ent, dt: number): boolean {
    if (e.inInfirmary) { // being treated
      e.healT = (e.healT || 0) - dt; e.hp = Math.min(e.maxHp, e.hp + e.maxHp * 0.7 * dt / HEAL_TIME);
      const inf = this.get(e.inInfirmary); if (!inf) { e.inInfirmary = undefined; e.down = false; e.carriedBy = undefined; e.hp = Math.max(e.hp, e.maxHp * 0.3); e.morale = 30; e.x += 1.8; e.y += 1.8; e.px = e.x; e.py = e.y; e.order = { type: 'idle' }; return false; } // the building fell: out you come, beside the ruins
      e.x = inf.x; e.y = inf.y;
      if (e.healT <= 0) { e.inInfirmary = undefined; e.down = false; e.carriedBy = undefined; e.hp = Math.max(e.hp, e.maxHp * 0.75); e.morale = 40; e.x = inf.x + inf.size! / 2 + 1; e.y = inf.y + inf.size! / 2 + 1; e.order = { type: 'idle' }; e.px = e.x; e.py = e.y; return false; }
      return true;
    }
    if (e.carriedBy) { const m = this.get(e.carriedBy); if (!m) { e.carriedBy = undefined; } else { e.x = m.x; e.y = m.y; return true; } }
    e.downT = (e.downT || 0) - dt; if (e.downT <= 0) { this.kill(e, -1, false, 0); } // bled out
    return true;
  }
  medicTick(e: Ent, dt: number) {
    e.mcd = (e.mcd || 0) - dt;
    const car = e.carrying ? this.get(e.carrying) : undefined;
    if (e.carrying && (!car || !car.down)) { e.carrying = undefined; e.mstate = undefined; }
    if (e.carrying && car) { // heading for the Infirmary
      const inf = this.nearestInfirmary(e);
      if (!inf) { car.carriedBy = undefined; e.carrying = undefined; e.mstate = undefined; return; }
      if (this.distPoint(inf, e.x, e.y) <= 1.5) { car.inInfirmary = inf.id; car.healT = HEAL_TIME; car.carriedBy = undefined; e.carrying = undefined; e.mstate = undefined; this.mOrder(e, { type: 'idle' }); }
      else if (e.order!.type !== 'move' || e.mcd! <= 0) { e.mcd = 1; this.mOrder(e, { type: 'move', x: inf.x - inf.size! / 2 - 0.8, y: inf.y }); }
      return;
    }
    if (e.order!.type !== 'idle' && e.mstate !== 'fetch') return; // the player is giving orders
    if (e.mstate === 'fetch') {
      const w = this.get(e.mtgt);
      if (!w || !w.down || w.carriedBy || w.inInfirmary) { e.mstate = undefined; e.mtgt = undefined; return; }
      if (Math.hypot(w.x - e.x, w.y - e.y) < 1.2) { w.carriedBy = e.id; e.carrying = w.id; e.mstate = undefined; e.mtgt = undefined; this.mOrder(e, { type: 'idle' }); return; }
      if (e.mcd! <= 0) { e.mcd = 1; this.mOrder(e, { type: 'move', x: w.x, y: w.y }); }
      return;
    }
    if (e.mcd! > 0 || !this.nearestInfirmary(e)) return; e.mcd = 0.5;
    let best: Ent | undefined, bd = 40;
    this.near(e.x, e.y, 40, w => { if (w.kind === 'unit' && !w.dead && w.down && w.owner === e.owner && !w.carriedBy && !w.inInfirmary) { const taken = this.list.some(m => !m.dead && m !== e && m.mstate === 'fetch' && m.mtgt === w.id); const d = Math.hypot(w.x - e.x, w.y - e.y); if (!taken && d < bd) { bd = d; best = w; } } });
    if (best) { e.mstate = 'fetch'; e.mtgt = (best as Ent).id; e.mcd = 0; }
  }
  // ------------------------------------------------------------ barracks upgrade lines (metal)
  /** True if the owner has a built barracks that has researched the line (2 = Veteran Lines, 3 = Master Lines). */
  hasLine(owner: number, line: 2 | 3) { return this.list.some(b => !b.dead && b.kind === 'bldg' && b.owner === owner && b.built && this.hasUpg(b, line === 2 ? 'line2' : 'line3')); }
  canUpgradeUnit(e: Ent): { ok: boolean; why?: string; to?: string; cost?: Cost } {
    if (e.kind !== 'unit' || e.down || !e.u!.upTo) return { ok: false };
    if (!this.hasLine(e.owner, e.u!.upLine!)) return { ok: false, why: 'Needs ' + (e.u!.upLine === 2 ? 'Veteran Lines' : 'Master Lines') + ' at a barracks' };
    const p = this.players[e.owner]; const to = UNITS[e.u!.upTo!];
    if (to.tier > p.tier) return { ok: false, why: 'Requires tier ' + to.tier };
    return { ok: true, to: to.key, cost: e.u!.upCost };
  }
  /** Turns people into their next named form. They keep name, rank, morale and their share of health. Costs metal, charged per unit. */
  upgradeUnits(ids: number[]): number {
    let n = 0;
    for (const id of ids) {
      const e = this.get(id); if (!e || e.owner !== this.human && !this.players[e.owner]?.ai) continue; const info = this.canUpgradeUnit(e);
      if (!info.ok || !info.cost) continue; const p = this.players[e.owner];
      if (!this.afford(p, info.cost)) { if (e.owner === this.human) this.onEvent('error', 'Not enough resources'); break; }
      this.pay(p, info.cost);
      const old = e.u!, nu = UNITS[info.to!]; const ratio = e.hp / e.maxHp;
      e.maxHp = nu.hp * (e.maxHp / old.hp); e.hp = Math.min(e.maxHp, Math.max(1, ratio * e.maxHp + e.maxHp * 0.1));
      e.key = nu.key; e.u = nu; p.supply += nu.supply - old.supply; e.acquireT = 0;
      this.fx.push({ kind: 'rankup', x: e.x, y: e.y, t: 0, life: 1.5, z: e.z }); this.fx.push({ kind: 'text', x: e.x, y: e.y, t: 0, life: 1.2, text: nu.name, c: '#ffd27a', z: 1 });
      n++;
    }
    if (n) this.onEvent('sfx', { name: 'rankup', x: 0, y: 0 });
    return n;
  }
  // ------------------------------------------------------------ sanity, food and comfort
  /** Sanity numbers in one place so they can be tuned (and tested) without hunting through the code. */
  tune = { dark: 0.15, ally: 0.06, edge: 0.04, scaleDiv: 100, lostA: 0.04, lostB: 0.15, turnA: 0.015, turnB: 0.05, reset: 50, commons: 1.0, annex: 1.6, commonsR: 10, annexR: 13,
    // HQ modules
    extSight: 5, beaconSense: 50, senseBase: 16, senseExt: 32, housing: 5, foodMod: 0.25, wardR: 10, wardHp: 1.0, wardSan: 0.6, wardSanBelow: 60, armoury: 1.15, storeBase: 1000, storeAdd: 1000, storeMod: 500 };
  /** The most timber, oil and metal each player can hold: a base amount plus Storehouses and the HQ Storage Module. */
  storeCap = [1000, 1000, 1000, 1000, 1000];
  /** resource flow ledger for the human (resource hover): key 'res|label' -> amount since the last slow tick and a smoothed per-second rate (about 20 s) */
  flow = new Map<string, { res: 't' | 'o' | 'm'; label: string; acc: number; rate: number }>();
  noteFlow(owner: number, res: 't' | 'o' | 'm', label: string, amt: number) {
    if (owner !== this.human || !amt) return;
    const k = res + '|' + label; let f = this.flow.get(k); if (!f) { f = { res, label, acc: 0, rate: 0 }; this.flow.set(k, f); } f.acc += amt;
  }
  private flowTick(dt: number) { for (const [k, f] of this.flow) { f.rate += (f.acc / dt - f.rate) * (dt / FLOW_WINDOW); f.acc = 0; if (Math.abs(f.rate) < 0.005) this.flow.delete(k); } }
  /** food income and upkeep, exact (same numbers as the foodRate line in slowTick) */
  foodBreakdown(owner: number): { farms: number; farmN: number; workers: number; workerN: number; soldiers: number; soldierN: number; folk: number; folkN: number } {
    let workerN = 0, folkN = 0; for (const e of this.list) if (!e.dead && e.kind === 'unit' && e.owner === owner && e.u!.worker) workerN++;
    for (const f of this.folk) if (f.owner === owner) folkN++;
    const soldierN = Math.max(0, this.players[owner].supply - workerN);
    return { farmN: this.farmN[owner], farms: this.farmN[owner] * 0.45, workerN, workers: -workerN * 0.03, soldierN, soldiers: -soldierN * 0.03, folkN, folk: -folkN * 0.03 };
  }
  /** per-owner worker crews: wanted headcount per job and what the rest do when idle (only the human sets these) */
  crews: Crew[] = [0, 1, 2, 3, 4].map(() => ({ t: 0, o: 0, m: 0, rep: 0, rest: 'forest' as const }));
  /** Which HQ modules each player has finished (refreshed every slow tick and when an upgrade completes). */
  hqMods: Set<string>[] = [0, 1, 2, 3, 4].map(() => new Set<string>()); // indexed by owner id (AIs can be 1, 3 and 4)
  refreshMods() {
    this.hqMods = [0, 1, 2, 3, 4].map(() => new Set<string>()); const extra = [0, 0, 0, 0, 0];
    for (const b of this.list) {
      if (b.dead || b.kind !== 'bldg' || !b.built || !isP(b.owner)) continue;
      if (b.b!.role === 'hq') for (const k of b.upgs || []) { this.hqMods[b.owner].add(k); if (k === 'storage') extra[b.owner] += this.tune.storeMod; }
      else if (b.b!.role === 'storage') extra[b.owner] += this.tune.storeAdd;
    }
    this.storeCap = extra.map(x => this.tune.storeBase + x);
  }
  /** Anything over the storage limit is lost (gathering, kill rewards, refunds). Sandbox has no limit. */
  private clampRes() { for (const p of this.players) { if (!isP(p.id) || (this.mut.sandbox && p.id === this.human)) continue; const r = p.res, c = this.storeCap[p.id] ?? this.tune.storeBase; for (const k of ['t', 'o', 'm'] as const) if (r[k] > c) { this.noteFlow(p.id, k, 'Wasted: storage full', c - r[k]); r[k] = c; } } }
  hqMod(owner: number, k: string) { return isP(owner) && !!this.hqMods[owner]?.has(k); }
  hasTrait(e: Ent, t: string) { return !!e.traits && e.traits.includes(t); }
  /** Inside the Infirmary Module's reach: within wardR of a built hall that has it. */
  nearWard(e: Ent): boolean { if (!this.hqMod(e.owner, 'ward')) return false; for (const b of this.comfortB) if (b.owner === e.owner && b.b!.role === 'hq' && this.hasUpg(b, 'ward') && Math.hypot(b.x - e.x, b.y - e.y) <= this.tune.wardR) return true; return false; }
  /** Where a person stands: comfort buildings (tavern, chapel, hall, infirmary) restore sanity, but only to people near them. */
  comfortB: Ent[] = []; farmN = [0, 0, 0, 0, 0];
  comfortAt(e: Ent): number {
    let c = 0;
    for (const b of this.comfortB) {
      if (b.owner !== e.owner || b.dead) continue;
      const r = b.b!.role === 'hq' ? (this.hasUpg(b, 'annex') ? [this.tune.annexR, this.tune.annex] : [this.tune.commonsR, this.tune.commons]) : b.key === 'tavern' ? [9, 1.5] : b.key === 'chapel' ? [7, 1.0] : b.key === 'hearthhall' ? [12, 2.2] : [6, 0.8];
      if (Math.hypot(b.x - e.x, b.y - e.y) <= r[0]) c += r[1];
    }
    c = Math.min(c, 3.2); // the usual comfort cap; only the Infirmary Module goes above it
    if (e.san !== undefined && e.san < this.tune.wardSanBelow && this.nearWard(e)) c += this.tune.wardSan;
    return c;
  }
  /** Runs every 0.5s. Everyone has sanity; the base drains it (crowding, hunger, dark, deaths) in proportion to its size, comfort buildings near a person restore it. */
  sanityTick(dt: number) {
    // safety net for the AI only: a team with no workers and no timber would never recover, and a match could never end
    for (const p of this.players) {
      if (!p.ai || !p.alive) continue;
      const hq = this.list.find(b => !b.dead && b.kind === 'bldg' && b.owner === p.id && b.built && b.b!.role === 'hq');
      if (hq && p.res.t < 50 && !hq.prod!.length && !this.list.some(e => !e.dead && e.kind === 'unit' && e.owner === p.id && e.u!.worker)) { this.noteFlow(p.id, 't', REWARD, 50 - p.res.t); p.res.t = 50; }
    }
    this.comfortB.length = 0; this.farmN.fill(0);
    for (const b of this.list) {
      if (b.dead || b.kind !== 'bldg' || !b.built || !isP(b.owner)) continue;
      if (b.b!.role === 'hq' && this.hasUpg(b, 'food')) this.farmN[b.owner] += this.tune.foodMod / 0.45; // Food Module; the HQ still counts as a comfort building below
      if (b.key === 'farm') this.farmN[b.owner]++;
      else if (b.b!.role === 'hq' || b.key === 'tavern' || b.key === 'chapel' || b.key === 'hearthhall' || b.key === 'infirmary') this.comfortB.push(b);
    }
    for (const p of this.players) {
      if (p.faction !== 'L') continue;
      if (p.raidT > 0) p.raidT = Math.max(0, p.raidT - dt);
      let folkN = 0; for (const f of this.folk) if (f.owner === p.id) folkN++;
      p.foodRate = this.farmN[p.id] * 0.45 - (p.supply + folkN) * 0.03; // workers, soldiers and townsfolk all eat
      p.food = Math.max(0, p.food + p.foodRate * dt);
    }
    const sums = [0, 0, 0, 0, 0], cnts = [0, 0, 0, 0, 0];
    const taken: Ent[] = this.list.filter(t => !t.dead && t.owner === 2 && t.key.startsWith('tk'));
    for (const e of this.list) {
      if (e.dead || e.kind !== 'unit' || !isP(e.owner) || e.san === undefined || e.down || e.inInfirmary || e.carriedBy) continue;
      const p = this.players[e.owner]; if (p.faction !== 'L') continue;
      if (e.brokeT! > 0) {
        e.brokeT! -= dt; this.sysOrder = true;
        if (e.brokeT! <= 0) { e.brokeT = 0; e.brokeKind = undefined; const bo = e.brokeOrder; const bq = e.brokeQueue; e.brokeOrder = undefined; e.brokeQueue = undefined; this.setOrder(e, bo || { type: 'idle' }); if (bq) e.queue = bq; }
        else if (e.brokeKind === 'wander' && e.order!.type === 'idle') this.setOrder(e, { type: 'move', x: e.x + (Math.random() - 0.5) * 8, y: e.y + (Math.random() - 0.5) * 8 });
        this.sysOrder = false; continue;
      }
      const scale = 1 + p.supply / this.tune.scaleDiv; // the drain grows with the size of the base
      let d = 0; const ti = this.tileOf(e.x, e.y); const dark = this.eff[ti] < 0.2;
      if (p.cap > 0 && p.supply / p.cap > 0.92) d -= 0.03 * scale;               // crowding
      if (p.food <= 0 && p.supply > 0) d -= 0.35;                                   // hunger
      if (dark) { let ally = false; this.near(e.x, e.y, 4, o => { if (o !== e && o.kind === 'unit' && o.owner === e.owner && !o.dead) ally = true; }); d -= (ally ? this.tune.ally : this.tune.dark) * (this.hasTrait(e, 'fearsDark') ? 2 : 1) * (e.lmode === 'out' ? 1.5 : 1); }
      else if (this.eff[ti] < 0.45 && e.u!.worker) d -= this.tune.edge;                       // working at the edge of the light
      if (p.res.o < 25) d -= 0.2;                                                    // lamps guttering: the oil has run low
      if (p.raidT > 0 && this.nearestOwnBldg(e) && this.distTo(e, this.nearestOwnBldg(e)!) < 10) d -= 0.3; // the base is under attack
      if (this.event?.kind === 'eclipse') d -= 0.12;                                // the Blood Moon
      for (const t of taken) if (Math.hypot(t.x - e.x, t.y - e.y) < 8) { d -= 0.8; break; } // near the Taken
      const cf = this.comfortAt(e); d += cf;
      if (this.hasTrait(e, 'jumpy')) d *= d < 0 ? 1.2 : 1;
      if (d) e.san = Math.max(0, Math.min(100, e.san + d * dt * (d < 0 ? scale : 1)));
      sums[e.owner] += e.san; cnts[e.owner]++;
      if (e.san <= 0) this.breakdown(e);
    }
    for (const i of this.pids) if (cnts[i]) this.players[i].mood = sums[i] / cnts[i];
  }
  /** Zero sanity: a breakdown (freeze, wander or flee to light), usually with a lasting scar; rarely lost to the dark. No healthy person snaps: this only fires at zero. */
  breakdown(e: Ent) {
    const had = (e.traits || []).length; const r = this.rng.next();
    const lost = r < (had >= 2 ? this.tune.lostB : this.tune.lostA) && !e.u!.hero;
    if (lost) {
      this.fx.push({ kind: 'text', x: e.x, y: e.y, t: 0, life: 1.6, text: 'Lost to the dark', c: '#c9b8ff', z: 1 });
      if (r < (had >= 2 ? this.tune.turnB : this.tune.turnA)) { const t = this.spawnUnit(2, 'tkhusk', e.x, e.y); t.order = { type: 'amove', x: e.x, y: e.y }; this.onEvent('turned', { owner: e.owner, x: e.x, y: e.y }); }
      if (e.owner === this.human) this.onEvent('lostdark', { x: e.x, y: e.y });
      this.kill(e, -1, true); return;
    }
    const kinds = ['freeze', 'wander', 'flee']; const k = kinds[this.rng.int(0, 2)];
    e.brokeKind = k; e.brokeT = 12; e.san = this.tune.reset;
    e.brokeOrder = { ...e.order! }; e.brokeQueue = [...(e.queue || [])]; this.sysOrder = true;
    if (k === 'flee') { const h = this.homeLight(e); if (h) this.setOrder(e, { type: 'move', x: h.x, y: h.y }); else this.setOrder(e, { type: 'idle' }); } else this.setOrder(e, { type: 'idle' });
    this.sysOrder = false; e.tgt = undefined; e.queue = [];
    if (this.rng.next() < 0.6) { const pool = ['fearsDark', 'jumpy']; const tr = pool[this.rng.int(0, 1)]; e.traits = [...(e.traits || []).filter(t => t !== tr), tr]; if (tr === 'jumpy' && e.nerve) e.nerve *= 1.25; }
    this.fx.push({ kind: 'text', x: e.x, y: e.y, t: 0, life: 1.4, text: k === 'freeze' ? 'Frozen' : k === 'wander' ? 'Wandering' : 'Breakdown', c: '#c9b8ff', z: 1 });
    if (e.owner === this.human) this.onEvent('breakdown', { x: e.x, y: e.y, key: e.key });
  }
  /** Bad news near a person: deaths, snatches. */
  sanityShock(x: number, y: number, owner: number, amt: number, r = 8) { this.near(x, y, r, m => { if (m.kind === 'unit' && !m.dead && m.owner === owner && m.san !== undefined && Math.hypot(m.x - x, m.y - y) < r) m.san = Math.max(0, m.san - amt * (m.nerve || 1)); }); }
  contactPrev = new Map<number, number>(); contactCur = new Map<number, number>();
  /** Direct-fire shots (arrows, bolts, spit) are blocked by cliffs, buildings and thick forest; shells, bombs, flames and air arc over. Own troops never block. */
  lineOfFire(e: Ent, t: Ent, atk: AttackDef): boolean {
    if (!atk.proj || atk.range < 2.5 || e.u?.domain === 'air' || t.u?.domain === 'air') return true;
    if (atk.proj === 'shell' || atk.proj === 'skull' || atk.proj === 'bomb' || atk.proj === 'flame' || atk.proj === 'flask') return true;
    const x0 = e.x, y0 = e.y, x1 = t.x, y1 = t.y; const n = Math.ceil(Math.hypot(x1 - x0, y1 - y0) * 2);
    const ex = this.tileOf(x0, y0), tx = this.tileOf(x1, y1);
    const hE = this.surf.height(x0, y0) + 0.6, hT = this.surf.height(x1, y1) + 0.6; // eye heights, in levels
    let thick = 0, last = -1;
    for (let k = 1; k < n; k++) {
      const x = x0 + (x1 - x0) * k / n, y = y0 + (y1 - y0) * k / n; const i = this.tileOf(x, y);
      if (i === last) continue; last = i; // samples every half tile, so count each tile once
      if (i === ex || i === tx) continue;
      if (this.terrain[i] === T_ROCK) return false;
      if (this.surf.height(x, y) > hE + (hT - hE) * k / n + 0.18) return false; // a ridge between shooter and target
      const o = this.occ[i]; if (o) { const b = this.ents.get(o); if (b && b.kind === 'bldg' && b !== t) return false; }
      if (this.trees[i] > 0) { if (++thick >= 2) return false; } else thick = 0; // one tree tile is thin cover, two in a row is a wall
    }
    return true;
  }
  /** 1 = from the front, FLANK_SIDE = from the side, FLANK_BACK = from behind. Units turn instantly, so facing is just their last heading. */
  flankMult(e: Ent, t: Ent): number {
    if (t.kind !== 'unit' || !t.u!.attack || t.facing === undefined) return 1;
    const a = Math.atan2(e.y - t.y, e.x - t.x); let d = Math.abs(a - t.facing); if (d > Math.PI) d = 2 * Math.PI - d;
    return d < 1.05 ? 1 : d < 2.1 ? FLANK_SIDE : FLANK_BACK;
  }
  attack(e: Ent, t: Ent, atk: AttackDef) {
    let mult = 1 + (e.rank || 0) * 0.12 + this.players[e.owner]?.dmgBonus || 0;
    if (e.officer) mult += 0.1; mult += this.officerBuff(e);
    if (e.morale !== undefined && this.moraleOf(e) < 25) mult -= 0.2; // shaken
    if (isP(e.owner) && this.players[e.owner].faction === 'G') { const i = this.tileOf(e.x, e.y); if (this.darkG[i] > 0.3 || this.eff[i] < 0.12) mult += 0.15; if (this.event?.kind === 'eclipse') mult += 0.25; }
    if (isP(e.owner) && this.players[e.owner].faction === 'L') { if (this.eff[this.tileOf(e.x, e.y)] > 0.5) mult += 0.2; if (this.event?.kind === 'aurora') mult += 0.2; }
    if (isP(e.owner)) mult += 0.1 * this.players[e.owner].research.atk;
    if (this.mut.glassCannons) mult *= 2;
    mult *= this.elevMult(e, t, atk);
    const fm = this.flankMult(e, t); if (fm > 1) { mult *= fm; t.flankedT = 6; t.flankMorale = (t.flankMorale || 0) + (fm >= FLANK_BACK ? 2 : 1); if (t.owner === this.human || e.owner === this.human) this.fx.push({ kind: 'text', x: t.x, y: t.y, t: 0, life: 0.7, text: fm >= FLANK_BACK ? 'Backstab' : 'Flanked', c: '#ffb347', z: 1 }); }
    e.cd = atk.cd; e.atkAnim = 0.25; e.revealT = 4; // attacking gives you away for a few seconds
    if (atk.proj) {
      const dist = Math.hypot(t.x - e.x, t.y - e.y);
      const speed = atk.proj === 'shell' || atk.proj === 'skull' ? 7 : atk.proj === 'bomb' ? 4 : atk.proj === 'flask' ? 6 : atk.proj === 'flame' ? 9 : 14;
      this.projs.push({ x: e.x, y: e.y, z: (e.z || 0) + 0.6, sx: e.x, sy: e.y, tx: t.x, ty: t.y, tgt: t.id, speed, t: 0, dur: Math.max(0.1, dist / speed), atk, owner: e.owner, kind: atk.proj, mult, src: e.id });
      this.onEvent('sfx', { name: 'shot_' + atk.proj, x: e.x, y: e.y });
    } else {
      if (atk.splash) this.splash(t.x, t.y, atk, e.owner, mult, e.id); else this.damage(t, atk.dmg * mult, atk.type, e.owner, e.id);
      this.onEvent('sfx', { name: atk.type === 'siege' ? 'smash' : 'hit', x: e.x, y: e.y });
      this.fx.push({ kind: 'spark', x: t.x, y: t.y, t: 0, life: 0.3, c: isP(e.owner) && this.players[e.owner].faction === 'L' ? '#ffd27a' : '#e9eef5' });
    }
  }
  /** High ground: shooting down hits 10% harder per level, shooting up 5% softer. Melee feels half of it. Air units ignore hills. */
  elevMult(e: Ent, t: Ent, atk: AttackDef): number {
    if (e.u?.domain === 'air' || t.u?.domain === 'air') return 1;
    const d = this.surf.height(e.x, e.y) - this.surf.height(t.x, t.y);
    if (Math.abs(d) < 0.15) return 1;
    return Math.max(0.7, Math.min(1.35, 1 + (d > 0 ? d * 0.10 : d * 0.05) * (atk.range < 2 ? 0.5 : 1)));
  }
  /** How much higher e stands than the ground at (x, y), in levels. */
  heightOver(e: Ent, x: number, y: number) { return this.surf.height(e.x, e.y) - this.surf.height(x, y); }
  splash(x: number, y: number, atk: AttackDef, owner: number, mult: number, src: number) {
    const r = atk.splash || 0.5;
    this.near(x, y, r + 2, t => {
      if (!this.isEnemy(owner, t.owner)) return;
      if (!this.canTarget(atk, t)) return;
      const d = t.kind === 'bldg' ? this.distPoint(t, x, y) : Math.hypot(t.x - x, t.y - y);
      if (d > r) return;
      this.damage(t, atk.dmg * mult * (d < r * 0.4 ? 1 : 0.6), atk.type, owner, src);
    });
    if (atk.ignite && this.rng.next() < atk.ignite) {
      this.igniteNear(x, y, atk.proj === 'flask' ? 1.7 : 1.5);
      if (atk.proj === 'flask') this.near(x, y, r + 3, t => { if (t.kind === 'bldg' && t.built && !t.dead && this.distPoint(t, x, y) <= r) this.lightBldg(t); }); // pitch sticks to timber
    }
    this.fx.push({ kind: 'boom', x, y, t: 0, life: 0.6, r });
  }
  distPoint(b: Ent, x: number, y: number) { const cx = Math.max(b.tx!, Math.min(b.tx! + b.size!, x)), cy = Math.max(b.ty!, Math.min(b.ty! + b.size!, y)); return Math.hypot(x - cx, y - cy); }
  damage(t: Ent, amt: number, type: string, srcOwner: number, srcId: number, raw = false) {
    if (t.dead || t.kind === 'res' || t.kind === 'obj' || (t as any).untouchable) return;
    if (t.carriedBy || t.inInfirmary) return; // safe on a medic's back or inside the Infirmary
    let armor = t.kind === 'bldg' ? 'building' : t.u!.armor;
    let dmg = raw ? amt : amt * ((MULT as any)[type]?.[armor] ?? 1);
    if (!raw && t.kind === 'bldg' && !t.built) dmg *= 1.5;
    if (!raw && t.kind === 'unit' && isP(t.owner)) {
      dmg *= 1 - 0.08 * this.players[t.owner].research.arm;
      if (this.shieldAt(t.owner, t.x, t.y)) dmg *= 0.2;
    }
    t.hp -= dmg; t.hitFlash = 0.12;
    if (!raw && srcOwner >= 0 && t.kind === 'unit') {
      // retaliate if idle
      const src = this.get(srcId);
      if (src && t.u!.attack && (t.order!.type === 'idle' || (t.order!.type === 'gather' && false)) && !t.tgt && this.canTarget(t.u!.attack, src)) t.tgt = src.id;
      if (t.owner === 2 && t.leash && src) { // pull the camp
        for (const g of this.list) if (!g.dead && g.owner === 2 && g.leash && Math.hypot(g.x - t.x, g.y - t.y) < 5 && !g.tgt) g.tgt = src.id;
      }
      if (isP(t.owner) && t.u!.worker && src && t.order!.type !== 'attack' && !(t.fleeT! > 0)) {
        const r = this.rule(t, 'attacked'); const prev = t.order!.type === 'gather' || t.order!.type === 'build' || t.order!.type === 'return' ? { ...t.order! } : null;
        if (r === 'flee') {
          const home = this.nearestOwnBldg(t, b => !!b.b!.dropoff || b.b!.role === 'hq');
          if (home) { t.fleeT = 6; this.setOrder(t, { type: 'move', x: home.x + (t.x > home.x ? 1 : -1) * (home.size! / 2 + 0.8), y: home.y + (t.y > home.y ? 1 : -1) * (home.size! / 2 + 0.8) }); if (prev) t.queue = [prev]; }
        } else if (r === 'fight' && t.u!.attack && this.canTarget(t.u!.attack, src)) { t.fleeT = 4; this.setOrder(t, { type: 'attack', target: src.id }); if (prev) t.queue = [prev]; }
      }
    }
    if (isP(t.owner) && srcOwner >= 0 && srcOwner !== t.owner && (t.kind === 'bldg' || t.u?.worker)) this.players[t.owner].raidT = 8;
    if (isP(t.owner) && isP(srcOwner) && this.isEnemy(srcOwner, t.owner)) this.noteHit(t.owner, srcOwner, dmg); // damage after armour
    if (t.owner === this.human && srcOwner >= 0 && srcOwner !== this.human) this.onEvent('attacked', { x: t.x, y: t.y, bldg: t.kind === 'bldg', worker: t.u?.worker });
    if (t.hp <= 0 && this.goesDown(t, type, raw)) { this.goDown(t); return; }
    if (t.hp <= 0) this.kill(t, srcOwner, false, srcId);
  }
  kill(t: Ent, killerOwner: number, silent = false, srcId = 0) {
    if (t.dead) return;
    const unseenB = t.kind === 'bldg' && this.fogged(t) && !this.vis[this.tileOf(t.x, t.y)]; // an enemy building falling out of your sight: no collapse, boom, shake or sound to give it away
    if (unseenB && t.seen) this.ghosts.push({ ...t, hitFlash: 0, working: false });
    t.dead = true; t.hp = 0; this.ents.delete(t.id);
    if (t.kind === 'unit') {
      if (isP(t.owner) && !t.summoned) this.players[t.owner].supply -= t.u!.supply;
      if (isP(t.owner)) this.players[t.owner].stats.lost++;
      if (isP(t.owner) && !silent) this.sanityShock(t.x, t.y, t.owner, t.officer ? 6 : 2.5);
      if (isP(t.owner) && !t.u!.worker && !silent) { const w = t.officer ? 8 : 3; this.near(t.x, t.y, 8, m => { if (m.kind === 'unit' && !m.dead && m.owner === t.owner && m.morale !== undefined && Math.hypot(m.x - t.x, m.y - t.y) < 8) this.moraleAdd(m, -w * (m.nerve || 1)); }); } // seeing a friend fall
      if (t.u!.hero && isP(t.owner)) { this.players[t.owner].heroDeadT = 60; this.onEvent('herodied', { owner: t.owner }); }
      if ((t.u!.bearer || t.officer) && (t.nFollow || 0) > 0) this.onEvent('bearerdown', { owner: t.owner, x: t.x, y: t.y, n: t.nFollow, rule: this.bearerRule(t.owner, 'leaderDies') });
      if (t.owner === 2 && (t.key === 'angler' || t.key === 'hollow' || t.key === 'maulerb' || t.key === 'maulerc' || t.key === 'crawlerc' || t.key === 'smotherer' || t.key === 'colossus') && (t as any).ds && (t as any).ds.fr >= 0) { const ds = (t as any).ds; this.fx.push({ kind: 'ink', x: t.x, y: t.y, t: 0, life: 3.2, fr: ds.fr, sc: ds.sc, flip: ds.flip, z: t.z, a2: !!ds.a2 }); } // dark things melt into ink
      else this.fx.push({ kind: 'death', x: t.x, y: t.y, t: 0, life: 1.2, owner: t.owner, z: t.z, c: isP(t.owner) ? this.players[t.owner].faction : 'N' });
      if (t.u!.domain === 'sea') this.fx.push({ kind: 'splash', x: t.x, y: t.y, t: 0, life: 1, r: t.u!.size * 2 });
      if (t.u!.domain === 'air') this.fx.push({ kind: 'fall', x: t.x, y: t.y, t: 0, life: 1, r: t.u!.size, c: isP(t.owner) ? this.players[t.owner].faction : 'N' });
      // swallow zone: dead Lamplighters become shades
      if (isP(t.owner) && this.players[t.owner].faction === 'L' && !t.u!.hero) {
        for (const z of this.zones) if (z.kind === 'swallow' && Math.hypot(z.x - t.x, z.y - t.y) < z.r && t.u!.domain === 'ground') {
          const s = this.spawnUnit(z.owner, 'shade', t.x, t.y); s.summoned = true; this.players[z.owner].supply -= s.u!.supply; s.order = { type: 'amove', x: t.x, y: t.y };
          this.fx.push({ kind: 'implode', x: t.x, y: t.y, t: 0, life: 0.6, r: 1, c: '#5a2a9a' }); break;
        }
      }
      if (t.key === 'leviathan' && isP(killerOwner)) {
        const p = this.players[killerOwner]; p.res.o += 1000; p.res.t += 600; p.dmgBonus += 0; this.noteFlow(killerOwner, 'o', REWARD, 1000); this.noteFlow(killerOwner, 't', REWARD, 600);
        this.onEvent('leviathan_slain', { owner: killerOwner });
        this.fx.push({ kind: 'nova', x: t.x, y: t.y, t: 0, life: 2, r: 8, c: '#66e0ff' }); this.shake = 12;
      }
      this.onEvent('sfx', { name: t.u!.domain === 'air' ? 'fall' : t.u!.armor === 'heavy' || t.u!.domain === 'sea' ? 'boom' : 'die', x: t.x, y: t.y });
    } else if (t.kind === 'bldg') {
      let pk = 0;
      for (let y = t.ty!; y < t.ty! + t.size!; y++) for (let x = t.tx!; x < t.tx! + t.size!; x++) {
        this.occ[y * N + x] = 0; this.soft[y * N + x] = 0;
        if (silent) { if (t.prevTrees) this.trees[y * N + x] = t.prevTrees[pk++]; continue; } // cancelled site: ground goes back to normal, no ruins
        this.burnt[y * N + x] = 2; this.onEvent('treefell', y * N + x);
      }
      if (!silent && !unseenB) {
        this.fx.push({ kind: 'collapse', x: t.x, y: t.y, t: 0, life: 2, r: t.size!, c: this.players[t.owner].faction });
        for (let k = 0; k < 6; k++) this.fx.push({ kind: 'boom', x: t.x + (Math.random() - 0.5) * t.size!, y: t.y + (Math.random() - 0.5) * t.size!, t: -k * 0.15, life: 0.7, r: 1.2 });
        this.shake = Math.max(this.shake, t.size! * 2);
        this.onEvent('sfx', { name: 'collapse', x: t.x, y: t.y });
        if (t.owner === this.human) this.onEvent('bldglost', { key: t.key });
      }
      this.recalcSupply();
      // refund queue
      for (const q of t.prod || []) this.refund(this.players[t.owner], this.itemCost(q), 0.5);
    }
    // veterancy
    const killer = this.get(srcId);
    if (killer && killer.kind === 'unit' && killerOwner >= 0) {
      const val = t.kind === 'unit' ? (t.u!.cost.t + t.u!.cost.o) / 60 + (t.u!.hero ? 6 : 0) + (t.key === 'hollow' ? 2 : 0) : 3;
      killer.xp = (killer.xp || 0) + val;
      const ranks = [0, 2, 6, 14];
      let r = 0; for (let k = 1; k < 4; k++) if (killer.xp >= ranks[k]) r = k;
      if (r > (killer.rank || 0)) {
        const gain = 1 + 0.12 * (r - (killer.rank || 0)); killer.maxHp *= gain; killer.hp = killer.maxHp; killer.rank = r;
        this.fx.push({ kind: 'rankup', x: killer.x, y: killer.y, t: 0, life: 1.5, z: killer.z });
        if (killer.owner === this.human) this.onEvent('sfx', { name: 'rankup', x: killer.x, y: killer.y });
      }
    }
    if (isP(killerOwner) && t.owner !== killerOwner) this.players[killerOwner].stats.kills++;
  }

  moveTo(e: Ent, x: number, y: number, dt: number, bldg?: Ent): boolean {
    const u = e.u!;
    if (!bldg && Math.hypot(e.x - x, e.y - y) < 0.35) return true;
    if (bldg && this.distTo(e, bldg) < 0.6) return true;
    const pass = this.unitPass(u);
    if (!e.path || e.path.length === 0) {
      if (e.pathT && this.time - e.pathT < 0.25 && e.path) return false;
      // route budget per tick is shared in list order, so a unit that has waited half a second goes anyway (newest units used to starve)
      if (u.domain !== 'air') { if (this.pathBudget <= 0) { e.pathWait ??= this.time; if (this.time - e.pathWait < 0.5) return false; } this.pathBudget--; e.pathWait = undefined; }
      e.pathT = this.time;
      if (u.domain === 'air') e.path = [{ x, y }];
      else {
        const tx = Math.floor(x), ty = Math.floor(y);
        let p;
        if (bldg) p = findPath(Math.floor(e.x), Math.floor(e.y), bldg.tx!, bldg.ty!, bldg.tx! + bldg.size! - 1, bldg.ty! + bldg.size! - 1, 1, pass);
        else {
          const goalOk = this.inMap(tx, ty) && pass(ty * N + tx);
          p = findPath(Math.floor(e.x), Math.floor(e.y), tx, ty, tx, ty, goalOk ? 0 : 1, pass);
          if (p && p.length && goalOk) p[p.length - 1] = { x, y };
        }
        e.path = p || [];
        e.partial = false; if (e.path.length) { const lp = e.path[e.path.length - 1]; const gd = bldg ? this.distPoint(bldg, lp.x, lp.y) : Math.hypot(lp.x - x, lp.y - y); if (gd > 2.5) { e.pathT = this.time + 1.2; e.partial = !bldg && !pathCut; } }
        if (!e.path.length) { if (!bldg && Math.hypot(e.x - x, e.y - y) < 1.5) return true; e.stuckT = (e.stuckT || 0) + 1; if (e.stuckT! > 3) { e.stuckT = 0; return true; } return false; }
      }
    }
    const wp = e.path[0];
    const dx = wp.x - e.x, dy = wp.y - e.y, d = Math.hypot(dx, dy);
    const sp = this.unitSpeed(e, dt);
    // a waypoint on the way (not the last one) counts as passed once within ~half a tile: several people sharing one corner
    // waypoint used to shove each other round its exact centre forever
    if (d > sp && e.path.length > 1 && d < 0.45 && u.domain !== 'air') { e.path.shift(); return false; }
    // close enough to the last waypoint counts too, so a crowd round one spot doesn't keep everyone shuffling
    if (d <= sp || (d < 0.3 && u.domain !== 'air')) { if (d <= sp) { e.x = wp.x; e.y = wp.y; } e.path.shift(); if (!e.path.length) { if (bldg) return this.distTo(e, bldg) < 1.2; if (e.partial) { e.partial = false; return true; } return Math.hypot(e.x - x, e.y - y) < 0.6; } }
    else {
      const nx = e.x + dx / d * sp, ny = e.y + dy / d * sp;
      // a unit already standing on blocked ground may walk off it; a blocked step waits for the usual re-route delay instead of re-routing every tick
      if (u.domain === 'air' || pass(this.tileOf(nx, ny)) || !pass(this.tileOf(e.x, e.y))) { e.x = nx; e.y = ny; }
      else { e.path = []; e.pathT = this.time; }
      e.facing = Math.atan2(dy, dx);
    }
    e.moving = true;
    // stuck detection
    if (!e.lastPos || this.time - (e.stuckT || 0) > 1.5) { /* noop */ }
    return false;
  }
  baseSpeed(e: Ent) { const u = e.u!; let s = u.speed * (e.spdMult || 1); if (u.domain === 'ground' && isP(e.owner)) s *= 1 + 0.1 * this.players[e.owner].research.spd; return s; }
  unitSpeed(e: Ent, dt: number) {
    const u = e.u!; let sp = e.squad ? Math.min(this.baseSpeed(e), this.squadPace(e) * this.baseSpeed(e) / u.speed) : this.baseSpeed(e);
    if ((e.nFollow || 0) > 0 && e.fSpeed) sp = Math.min(sp, e.fSpeed * 0.95); // a formation moves at its slowest member's pace
    sp *= dt;
    if (u.domain === 'ground') { const t = this.terrain[this.tileOf(e.x, e.y)]; if (t === T_MARSH || t === T_SHALLOW) sp *= 0.7; else if (t === T_SAND) sp *= 0.9; if (u.woods && this.trees[this.tileOf(e.x, e.y)] > 0) sp *= 0.5; }
    if (u.domain === 'ground' && e.facing !== undefined) { // hills: slower uphill, a touch faster downhill
      const sl = this.surf.slope(e.x, e.y, Math.cos(e.facing), Math.sin(e.facing));
      sp *= sl > 0 ? 1 - Math.min(0.6, sl) * 0.6 : 1 + Math.min(0.6, -sl) * 0.15;
    }
    if (e.slowT! > 0) { sp *= 0.5; e.slowT! -= dt; }
    return sp;
  }
  ejectUnit(u: Ent) {
    const pass = this.unitPass(u.u!);
    for (let r = 1; r < 8; r++) for (let a = 0; a < 16; a++) {
      const x = u.x + Math.cos(a / 16 * Math.PI * 2) * r, y = u.y + Math.sin(a / 16 * Math.PI * 2) * r;
      if (this.inMap(x, y) && pass(this.tileOf(x, y))) { u.x = Math.floor(x) + 0.5; u.y = Math.floor(y) + 0.5; u.path = undefined; return; }
    }
  }
  separate(dt: number) {
    for (const b of this.buckets) {
      for (let i = 0; i < b.length; i++) {
        const a = b[i]; if (a.kind !== 'unit' || a.dead) continue;
        for (let j = i + 1; j < b.length; j++) {
          const c = b[j]; if (c.kind !== 'unit' || c.dead) continue;
          if ((a.u!.domain === 'air') !== (c.u!.domain === 'air')) continue;
          const dx = c.x - a.x, dy = c.y - a.y; const rr = a.u!.size + c.u!.size; const d2 = dx * dx + dy * dy;
          if (d2 > rr * rr || d2 < 1e-6) { if (d2 < 1e-6) { c.x += 0.01 * (Math.random() - 0.5); c.y += 0.01; } continue; }
          const d = Math.sqrt(d2); const push = (rr - d) * 0.5 * Math.min(1, dt * 8);
          const am = a.moving && !c.moving ? 0.8 : !a.moving && c.moving ? 0.2 : 0.5; // am = c's share of the push: someone standing still steps aside for someone walking (it was the other way round, so idle people acted like walls)
          const px = dx / d * push, py = dy / d * push;
          this.nudge(a, -px * (1 - am) * 2, -py * (1 - am) * 2);
          this.nudge(c, px * am * 2, py * am * 2);
          // two people walking into each other (roughly head-on) each step to their own side, so they slide past instead of
          // shoving back and forth forever in a narrow lane (e.g. between a lamp post and a wall)
          if (a.moving && c.moving && Math.cos((a.facing || 0) - (c.facing || 0)) < 0.3) {
            const side = Math.max(push, 0.02) * 1.6, sx = -dy / d * side, sy = dx / d * side;
            this.nudge(a, sx, sy); this.nudge(c, -sx, -sy);
          }
        }
      }
    }
  }
  nudge(e: Ent, dx: number, dy: number) {
    if (e.key === 'leviathan') return;
    const nx = e.x + dx, ny = e.y + dy;
    if (!this.inMap(nx, ny)) return;
    const pass = this.unitPass(e.u!);
    if (pass(this.tileOf(nx, ny))) { e.x = nx; e.y = ny; }
  }

  // economy -----------------------------------------------------------
  doGather(e: Ent, dt: number) {
    const o = e.order!;
    if ((e.carry || 0) >= 10) { this.setOrderKeepGather(e); return; }
    let tx: number, ty: number, isTree = false, seep: Ent | undefined;
    if (o.target) { seep = this.get(o.target); if (!seep || seep.amount! <= 0) { const n = this.findNearestRes(e, seep?.key || 'seep', e.x, e.y); if (!n) { e.order = { type: 'idle' }; return; } o.target = n.id; seep = n; } tx = Math.floor(seep.x); ty = Math.floor(seep.y); }
    else {
      if (this.trees[o.tile!] <= 0 || this.fire[o.tile!] > 0) {
        const nt = this.findNearestTree(o.tile! % N, (o.tile! / N) | 0, 10, undefined, e.owner);
        if (nt < 0) { e.order = { type: 'idle' }; return; }
        o.tile = nt; e.path = undefined;
      }
      tx = o.tile! % N; ty = (o.tile! / N) | 0; isTree = true;
    }
    const wx = Math.floor(e.x), wy = Math.floor(e.y);
    const adj = Math.max(Math.abs(wx - tx), Math.abs(wy - ty)) <= 1 && Math.max(Math.abs(e.x - (tx + 0.5)), Math.abs(e.y - (ty + 0.5))) < 1.7;
    if (!adj) {
      if (!e.path || !e.path.length) {
        if (e.pathT && this.time - e.pathT < 0.3) return;
        if (this.pathBudget <= 0) { e.pathWait ??= this.time; if (this.time - e.pathWait < 0.5) return; } this.pathBudget--; e.pathWait = undefined;
        e.pathT = this.time;
        const p = findPath(wx, wy, tx, ty, tx, ty, 1, this.passGround);
        const last = p && p.length ? p[p.length - 1] : null;
        const reaches = last && Math.max(Math.abs(Math.floor(last.x) - tx), Math.abs(Math.floor(last.y) - ty)) <= 1;
        if (!reaches) {
          // unreachable: pick something else
          e.path = undefined;
          if (isTree) { const nt = this.findNearestTree(tx, ty, 8, o.tile, e.owner); if (nt < 0 || nt === o.tile) { e.order = { type: 'idle' }; } else o.tile = nt; }
          else e.order = { type: 'idle' };
          e.stuckT = (e.stuckT || 0) + 1; if (e.stuckT > 6) { e.stuckT = 0; e.order = { type: 'idle' }; }
          return;
        }
        e.path = p!;
      }
      const lp = e.path[e.path.length - 1];
      this.moveTo(e, lp.x, lp.y, dt);
      return;
    }
    e.path = undefined; e.facing = Math.atan2(ty + 0.5 - e.y, tx + 0.5 - e.x);
    e.gatherT = (e.gatherT || 0) + dt; e.atkAnim = 0.1;
    const rate = isTree ? 0.5 : 0.42;
    if (e.gatherT >= rate) {
      e.gatherT = 0;
      const ty2: 't' | 'o' | 'm' = isTree ? 't' : seep!.key === 'ore' ? 'm' : 'o';
      if (e.carryType !== ty2) { e.carry = 0; e.carryType = ty2; }
      const take = 1;
      if (isTree) { this.trees[o.tile!] -= take; if (this.trees[o.tile!] <= 0) { this.trees[o.tile!] = 0; this.burnt[o.tile!] = 1; this.regrow.set(o.tile!, this.time + REGROW_TIME); this.onEvent('treefell', o.tile); } }
      else { seep!.amount! -= take; if (seep!.amount! <= 0) { this.occ[this.tileOf(seep!.x, seep!.y)] = 0; seep!.dead = true; this.ents.delete(seep!.id); } }
      e.carry = (e.carry || 0) + take;
      if (Math.random() < 0.3) this.onEvent('sfx', { name: isTree ? 'chop' : seep!.key === 'ore' ? 'hit' : 'slurp', x: e.x, y: e.y });
      e.lastGather = { kind: isTree ? 'tree' : (seep!.key === 'ore' ? 'ore' : 'seep'), id: o.target || 0, tile: o.tile || 0 };
    }
  }
  /** Is there some of this resource within `reach` tiles of (x, y)? `placing` asks for a real stand of trees (8 tiles); working needs just one. */
  gatherNear(kind: 't' | 'o' | 'm', x: number, y: number, reach: number, placing = false): boolean {
    if (kind === 't') { let n = 0; const need = placing ? 8 : 1; const r = Math.ceil(reach);
      for (let ty = Math.max(0, Math.floor(y) - r); ty <= Math.min(N - 1, Math.floor(y) + r); ty++) for (let tx = Math.max(0, Math.floor(x) - r); tx <= Math.min(N - 1, Math.floor(x) + r); tx++) { const i = ty * N + tx; if (this.trees[i] > 0 && this.fire[i] <= 0 && Math.hypot(tx + 0.5 - x, ty + 0.5 - y) <= reach && ++n >= need) return true; }
      return false; }
    const key = kind === 'm' ? 'ore' : 'seep';
    for (const r of this.list) if (!r.dead && r.kind === 'res' && r.key === key && (r.amount || 0) > 0 && Math.hypot(r.x - x, r.y - y) <= reach) return true;
    return false;
  }
  /** Gathering buildings (Lumber Camp, Oil Rendery, Mine) work by themselves: their crews take the resource from within reach. */
  gatherTick(dt: number) {
    for (const e of this.list) {
      if (e.dead || e.kind !== 'bldg' || !e.built || !e.b!.gather) continue;
      const b = e.b!, kind = b.gather!, reach = b.reach || 6;
      let src: Ent | undefined; let tile = -1, bd = 1e9;
      if (kind === 't') {
        const r = Math.ceil(reach);
        for (let ty = Math.max(0, Math.floor(e.y) - r); ty <= Math.min(N - 1, Math.floor(e.y) + r); ty++) for (let tx = Math.max(0, Math.floor(e.x) - r); tx <= Math.min(N - 1, Math.floor(e.x) + r); tx++) {
          const i = ty * N + tx; if (this.trees[i] <= 0 || this.fire[i] > 0) continue; const d = Math.hypot(tx + 0.5 - e.x, ty + 0.5 - e.y); if (d <= reach && d < bd) { bd = d; tile = i; }
        }
      } else {
        for (const r of this.list) if (!r.dead && r.kind === 'res' && r.key === (kind === 'm' ? 'ore' : 'seep') && (r.amount || 0) > 0) { const d = Math.hypot(r.x - e.x, r.y - e.y); if (d <= reach && d < bd) { bd = d; src = r; } }
      }
      let crew = 0; for (const f of this.folk) if (f.bldg === e.id) crew++;
      e.working = (tile >= 0 || !!src) && crew > 0; // no crew, no output: the camp waits for replacements from the HQ
      if (!e.working) continue;
      e.workAcc = (e.workAcc || 0) + (b.rate || 0.5) * (crew / Math.max(1, b.folk || 1)) * dt * this.players[e.owner].gatherMult;
      const whole = Math.floor(e.workAcc); if (whole < 1) continue; e.workAcc -= whole;
      const p = this.players[e.owner];
      if (kind === 't') { this.trees[tile] -= whole; if (this.trees[tile] <= 0) { this.trees[tile] = 0; this.burnt[tile] = 1; this.regrow.set(tile, this.time + REGROW_TIME); this.onEvent('treefell', tile); } p.res.t += whole; }
      else { src!.amount! -= whole; if (src!.amount! <= 0) { this.occ[this.tileOf(src!.x, src!.y)] = 0; src!.dead = true; this.ents.delete(src!.id); } if (kind === 'm') p.res.m += whole; else p.res.o += whole; }
      this.noteFlow(e.owner, kind, b.name + ' crews', whole); p.stats.gathered += whole;
    }
  }
  /** Townsfolk: uncontrolled people who make a town look lived in. Work and comfort buildings keep a few; they die to raiders and are replaced slowly from the HQ if there is housing and food. */
  folkKind(key: string) { return ({ lumbercamp: 'jack', rendery: 'tar', mine: 'miner', tavern: 'patron', chapel: 'priest', hearthhall: 'patron', infirmary: 'nurse', farm: 'farmer', cistern: 'porter' } as Record<string, string>)[key] || 'patron'; }
  folkSpawnTick() {
    for (const e of this.list) {
      if (e.dead || e.kind !== 'bldg' || !e.built || !e.b!.folk || !isP(e.owner)) continue;
      const p = this.players[e.owner]; if (e.folkT === undefined) e.folkT = this.time + FOLK_FIRST;
      if (this.time < e.folkT) continue;
      let have = 0; for (const f of this.folk) if (f.bldg === e.id) have++;
      if (have >= e.b!.folk!) continue;
      e.noRoom = p.supply >= p.cap; // housing full: nobody new walks in (running out of food does not stop them)
      if (e.noRoom) { e.folkT = this.time + 10; continue; }
      const hq = this.list.find(h => !h.dead && h.kind === 'bldg' && h.owner === e.owner && h.b!.role === 'hq' && h.built); if (!hq) continue;
      const a = Math.random() * 6.28;
      const nf: Folk = ({ id: this.folkId++, owner: e.owner, bldg: e.id, kind: this.folkKind(e.key), x: hq.x + Math.cos(a) * (hq.size! / 2 + 0.6), y: hq.y + Math.sin(a) * (hq.size! / 2 + 0.6), tx: e.x, ty: e.y, wait: 0, face: 0, state: 'walk', phase: Math.random() * 10 }); this.folkPick(nf, e); this.folk.push(nf);
      e.folkT = this.time + FOLK_FIRST; e.noRoom = false;
    }
  }
  folkTick(dt: number) {
    if (!this.folk.length) return;
    for (let k = this.folk.length - 1; k >= 0; k--) {
      const f = this.folk[k]; const b = this.get(f.bldg);
      if (!b || b.dead || b.kind !== 'bldg') { this.folk.splice(k, 1); continue; }
      if (f.state === 'in') { // inside a comfort building: safe, out of sight, then steps back out of the door
        f.wait -= dt; if (f.wait <= 0) { let o = f.go ? this.get(f.go) : b; if (!o || o.dead || o.kind !== 'bldg') o = b; f.go = undefined; f.state = 'walk'; f.x = o.x + (Math.random() - 0.5); f.y = o.y + o.size! / 2 + 0.7; this.folkPick(f, b); }
        continue;
      }
      // danger: raiders close by kill them or send them running for the HQ
      let danger = 0, dx = 0, dy = 0;
      this.near(f.x, f.y, 7, m => { if (m.kind === 'unit' && !m.dead && m.owner !== f.owner && !m.down && m.u!.attack) { const d = Math.hypot(m.x - f.x, m.y - f.y); if (d < 7) { danger = Math.max(danger, 7 - d); dx += m.x - f.x; dy += m.y - f.y; if (d < 1.4 && Math.random() < dt * 1.5) danger = 99; } } });
      if (danger >= 99) { this.folk.splice(k, 1); b.folkT = Math.max(b.folkT || 0, this.time + FOLK_RESPAWN); this.sanityShock(f.x, f.y, f.owner, 1.5, 6); this.onEvent('sfx', { name: 'hit', x: f.x, y: f.y }); continue; }
      // only look up the HQ when running or arriving there (a full building scan, too costly for every townsperson every frame)
      const hq = danger > 0 || f.state === 'flee' ? this.nearestOwnBldg(f as any, h => h.b!.role === 'hq') : undefined;
      if (danger > 0 && hq) { f.state = 'flee'; f.tx = hq.x; f.ty = hq.y; f.wait = 0; }
      else if (f.state === 'flee') { f.state = 'walk'; f.wait = 0; this.folkPick(f, b); }
      if (f.state === 'enter' && f.go) { const o = this.get(f.go); if (!o || o.dead) { f.state = 'walk'; this.folkPick(f, b, true); } } // errand target gone mid-walk
      let sp = f.state === 'flee' ? 3.2 : 1.1;
      if (f.wait > 0) { f.wait -= dt; if (f.wait <= 0) { f.state = 'walk'; this.folkPick(f, b); } continue; }
      const ddx = f.tx - f.x, ddy = f.ty - f.y, d = Math.hypot(ddx, ddy);
      if (d < 0.35) { if (f.state === 'enter') { f.state = 'in'; f.wait = 6 + Math.random() * 10; continue; } if (f.state === 'flee') { if (hq && Math.hypot(hq.x - f.x, hq.y - f.y) < hq.size! / 2 + 1.5) { f.state = 'walk'; f.wait = 3; } continue; } f.state = 'work'; f.wait = 2 + Math.random() * 4; continue; }
      sp *= Math.min(1, d + 0.3); f.face = Math.atan2(ddy, ddx);
      const nx = f.x + ddx / d * sp * dt, ny = f.y + ddy / d * sp * dt;
      const free = (x: number, y: number) => { const i = this.tileOf(x, y); return this.terrain[i] !== T_WATER && this.terrain[i] !== T_ROCK && this.terrain[i] !== T_SHALLOW && this.trees[i] <= 0 && (!this.occ[i] || f.state === 'flee' || (f.state === 'enter' && this.occ[i] === (f.go || f.bldg))); };
      const slideX = Math.abs(nx - f.x) > 0.002 && free(nx, f.y), slideY = !slideX && Math.abs(ny - f.y) > 0.002 && free(f.x, ny); // a slide only counts if it gets somewhere
      if (free(nx, ny)) { f.x = nx; f.y = ny; f.stuck = 0; } else if (slideX) f.x = nx; else if (slideY) f.y = ny; else { // blocked: a plain stroll this time, not another trip; after a few blocked tries in a row, step back out of their own door
        f.stuck = (f.stuck || 0) + 1; if (f.stuck > 3) { f.stuck = 0; f.x = b.x + (Math.random() - 0.5); f.y = b.y + b.size! / 2 + 0.7; }
        f.wait = 0.3; f.state = 'walk'; this.folkPick(f, b, true); }
    }
  }
  /** Own built comfort buildings, infirmaries and HQs within 16 tiles of a building: errand targets, cached per building for 10 s (keeps folkPick cheap). */
  folkVisits(b: Ent): number[] {
    const c = (b as any)._visit as { t: number; ids: number[] } | undefined; if (c && this.time < c.t) return c.ids;
    const ids: number[] = [];
    for (const o of this.list) if (!o.dead && o.kind === 'bldg' && o.built && o.owner === b.owner && o !== b && /^(hq|comfort\d?|infirmary)$/.test(o.b!.role || '') && Math.hypot(o.x - b.x, o.y - b.y) <= 16) ids.push(o.id);
    (b as any)._visit = { t: this.time + 10, ids }; return ids;
  }
  /** Where a townsperson goes next: a lumberjack to a tree, a miner to the ore, a barkeep around the door. */
  folkPick(f: Folk, b: Ent, noTrip = false) {
    const s = b.size!; const a = Math.random() * 6.28; const r = s / 2 + 0.7 + Math.random() * 1.6;
    let tx = b.x + Math.cos(a) * r, ty = b.y + Math.sin(a) * r;
    const gk = b.b!.gather;
    if (gk && Math.random() < 0.65) {
      if (gk === 't') { const reach = Math.min(b.b!.reach || 6, 6); for (let n = 0; n < 12; n++) { const x = Math.floor(b.x + (Math.random() * 2 - 1) * reach), y = Math.floor(b.y + (Math.random() * 2 - 1) * reach); if (this.inMap(x, y) && this.trees[y * N + x] > 0) { tx = x + 0.5 + (b.x < x ? -0.9 : 0.9); ty = y + 0.5; break; } } }
      else { let best: Ent | undefined, bd = 1e9; for (const r2 of this.list) if (!r2.dead && r2.kind === 'res' && r2.key === (gk === 'm' ? 'ore' : 'seep') && (r2.amount || 0) > 0) { const d = Math.hypot(r2.x - b.x, r2.y - b.y); if (d <= (b.b!.reach || 6) && d < bd) { bd = d; best = r2; } } if (best) { tx = best.x + (Math.random() - 0.5) * 2; ty = best.y + 1.2; } }
    }
    f.tx = tx; f.ty = ty; f.go = undefined;
    // errands: now and then walk to a comfort building or the HQ nearby and step inside for a while
    if (!noTrip && b.b!.role !== 'hq' && Math.random() < 0.3) { const v = this.folkVisits(b); if (v.length) { const o = this.get(v[(Math.random() * v.length) | 0]); if (o && !o.dead) { f.go = o.id; f.state = 'enter'; f.tx = o.x; f.ty = o.y; return; } } }
    if (!noTrip && b.b!.folk && (b.b!.role === 'comfort' || b.b!.role === 'comfort2' || b.b!.role === 'comfort3' || b.b!.role === 'infirmary') && Math.random() < 0.45) { f.state = 'enter'; f.tx = b.x; f.ty = b.y; } // step through the door
  }
  /** Felled trees slowly grow back where nothing stands. */
  regrowTick() {
    if (!this.regrow.size) return;
    for (const [i, t] of this.regrow) {
      if (this.time < t) continue;
      if (this.occ[i] || this.fire[i] > 0 || this.terrain[i] === T_WATER || this.terrain[i] === T_SHALLOW) { this.regrow.delete(i); continue; }
      const x = (i % N) + 0.5, y = ((i / N) | 0) + 0.5; let busy = false;
      this.near(x, y, 2.5, u => { if (u.kind === 'unit' && !u.dead && u.u!.domain === 'ground') busy = true; });
      // never seal a walkable tile off: if a neighbouring open tile would be left with no other open side, wait
      if (!busy) for (const o of [-1, 1, -N, N]) { const j = i + o; if (j < 0 || j >= N * N || !this.passGround(j)) continue; let exits = 0; for (const q of [-1, 1, -N, N]) { const k = j + q; if (k !== i && k >= 0 && k < N * N && this.passGround(k)) exits++; } if (exits === 0) { busy = true; break; } }
      if (busy) { this.regrow.set(i, this.time + 20); continue; }
      this.regrow.delete(i); this.trees[i] = this.treeMax[i] > 0 ? this.treeMax[i] * 0.5 : 40; this.burnt[i] = 0; this.onEvent('treefell', i);
    }
  }
  setOrderKeepGather(e: Ent) { const g = e.order!; e.order = { type: 'return' }; e.queue = [g]; e.path = undefined; }
  doReturn(e: Ent, dt: number) {
    if (!e.carry) { this.nextOrder(e); return; }
    let drop: Ent | undefined, bd = 1e9;
    for (const b of this.list) if (!b.dead && b.kind === 'bldg' && b.owner === e.owner && b.built && b.b!.dropoff && (!b.b!.gather || b.b!.gather === e.carryType)) { const d = this.distTo(e, b); if (d < bd) { bd = d; drop = b; } }
    if (!drop) { e.order = { type: 'idle' }; return; }
    if (this.distTo(e, drop) < 1.0) {
      const p = this.players[e.owner]; const amt = e.carry! * p.gatherMult * (e.carryType === 'o' && this.hasUpg(drop, 'refinery') ? 1.2 : 1);
      if (e.carryType === 't') p.res.t += amt; else if (e.carryType === 'm') p.res.m += amt; else p.res.o += amt;
      this.noteFlow(e.owner, e.carryType || 'o', 'Workers gathering', amt); p.stats.gathered += amt; e.carry = 0; e.path = undefined;
      this.nextOrder(e);
      if (e.order!.type === 'idle' && e.lastGather) e.order = e.lastGather.kind === 'tree' ? { type: 'gather', tile: e.lastGather.tile } : { type: 'gather', target: e.lastGather.id };
      return;
    }
    this.moveTo(e, drop.x, drop.y, dt, drop);
  }
  doBuild(e: Ent, dt: number) {
    const b = this.get(e.order!.target);
    if (!b || b.kind !== 'bldg' || b.owner !== e.owner) { this.nextOrder(e); return; }
    if (b.built && b.hp >= b.maxHp) { this.nextOrder(e); if (e.order!.type === 'idle' && this.rule(e, 'idle') !== 'wait') this.autoGather(e); return; }
    if (this.distTo(e, b) > 1.1) { this.moveTo(e, b.x, b.y, dt, b); return; }
    e.path = undefined; e.facing = Math.atan2(b.y - e.y, b.x - e.x); e.atkAnim = 0.1;
    b.builders = (b.builders || 0) + 1;
    const share = 1 / Math.sqrt(Math.max(1, b.builders));
    if (!b.built) {
      const inc = dt / b.b!.time * share * (this.players[e.owner].ai ? (this.difficulty === 'hard' ? 1.2 : 1) : 1);
      b.progress! += inc; b.hp = Math.min(b.maxHp, b.hp + b.maxHp * 0.9 * inc);
      if (Math.random() < dt * 2) this.onEvent('sfx', { name: 'hammer', x: b.x, y: b.y });
      if (b.progress! >= 1) {
        b.progress = 1; b.built = true; this.syncHqLevel(b); this.recalcSupply(); this.players[b.owner].stats.built++;
        this.fx.push({ kind: 'nova', x: b.x, y: b.y, t: 0, life: 0.8, r: b.size!, c: this.players[b.owner].faction === 'L' ? '#ffd27a' : '#c8ccd4' });
        if (b.owner === this.human) this.onEvent('built', { key: b.key, x: b.x, y: b.y });
        if (b.b!.super && b.owner !== this.human) this.onEvent('enemysuper', { key: b.key });
        this.nextOrder(e); if (e.order!.type === 'idle' && this.rule(e, 'idle') !== 'wait') this.autoGather(e);
      }
    } else {
      // repair: costs a trickle
      const p = this.players[e.owner];
      if (p.res.t > 1) { b.hp = Math.min(b.maxHp, b.hp + b.maxHp * dt / b.b!.time * 0.5 * share); p.res.t -= dt * 0.5; this.noteFlow(e.owner, 't', 'Repairs', -dt * 0.5); }
    }
  }
  /** Workers tab automation, every 0.5 s: fills each job crew to its wanted size from the free pool, releases extras, and
   *  gives idle crew / pinned workers an order for their job. Does nothing while every crew is 0 and nobody is pinned. */
  crewTick() {
    const o = this.human, cr = this.crews[o]; if (!cr) return;
    const ws = this.list.filter(e => !e.dead && e.kind === 'unit' && e.owner === o && e.u!.worker && !e.down && !e.carriedBy && !e.inInfirmary && !e.brokeKind);
    const eff = (e: Ent) => this.crewOf(e);
    for (const e of ws) if (e.crew && e.job) e.crew = undefined;
    for (const k of CREW_KEYS) {
      const members = ws.filter(e => eff(e) === k), want = cr[k];
      if (members.length > want) { let extra = members.length - want; for (const e of members) { if (extra <= 0) break; if (!e.job) { e.crew = undefined; extra--; } } }
      else if (members.length < want) {
        const pool = ws.filter(e => !e.job && !e.crew && (e.order!.type === 'idle' || (e.order!.type === 'gather' && !e.carry)));
        pool.sort((a, b) => (a.order!.type === 'idle' ? 0 : 1) - (b.order!.type === 'idle' ? 0 : 1));
        for (const e of pool.slice(0, Math.min(2, want - members.length))) { e.crew = k; e.crewT = 0; }
      }
    }
    for (const e of ws) {
      if (e.order!.type !== 'idle' || (e.crewT || 0) > this.time) continue;
      const k = eff(e), least = !k && (e.job === 'least' || (!e.job && cr.rest === 'least'));
      if (k) { if (!this.crewOrder(e, k)) e.crewT = this.time + 3; }
      else if (least && !this.stockOrder(e)) e.crewT = this.time + 3;
    }
  }
  /** the crew job a worker is on: its pin if that is a crew job, nothing if pinned to least/free, else the crew it was drafted into */
  crewOf(e: Ent): CrewKey | undefined { return e.job === 't' || e.job === 'o' || e.job === 'm' || e.job === 'rep' ? e.job : e.job ? undefined : e.crew; }
  /** the gatherable resource (t/o/m) the player holds least of */
  leastStocked(owner: number): CrewKey {
    const r = this.players[owner].res, ks: CrewKey[] = this.players[owner].faction === 'L' ? ['t', 'o', 'm'] : ['t', 'o'];
    return ks.reduce((a, b) => (r[b] < r[a] ? b : a));
  }
  /** 'Least stockpiled': try the resources from least to most held, so a worker isn't left idle when the scarcest one (often metal) has no source in reach */
  stockOrder(e: Ent): boolean {
    const r = this.players[e.owner].res, ks: CrewKey[] = this.players[e.owner].faction === 'L' ? ['t', 'o', 'm'] : ['t', 'o'];
    return ks.sort((a, b) => r[a] - r[b]).some(k => this.crewOrder(e, k));
  }
  /** give one worker an order for a crew job; false when there is nothing to do (no tree, seep, ore or damaged building) */
  crewOrder(e: Ent, k: CrewKey): boolean {
    const x = Math.floor(e.x), y = Math.floor(e.y);
    if (k === 't') { const t = this.findNearestTree(x, y, 24, undefined, e.owner); if (t < 0) return false; this.setOrder(e, { type: 'gather', tile: t }); return true; }
    if (k === 'o' || k === 'm') { const r = this.findNearestRes(e, k === 'o' ? 'seep' : 'ore', e.x, e.y); if (!r || r.amount! <= 0) return false; this.setOrder(e, { type: 'gather', target: r.id }); return true; }
    let best: Ent | undefined, bd = 1e9;
    for (const b of this.list) if (!b.dead && b.kind === 'bldg' && b.owner === e.owner && b.built && b.hp < b.maxHp * 0.95) { const d = this.distTo(e, b); if (d < bd) { bd = d; best = b; } }
    if (!best) return false; this.setOrder(e, { type: 'build', target: best.id }); return true;
  }
  /** Workers tab: set the wanted crew size for one job (human only) */
  setCrew(k: CrewKey, n: number) { this.crews[this.human][k] = Math.max(0, Math.min(40, Math.round(n))); }
  /** Workers tab: pin one worker to a job (undefined = back to the crews) */
  setJob(id: number, j: Job | undefined) { const e = this.get(id); if (e && e.kind === 'unit' && e.owner === this.human && e.u!.worker) { e.job = j; e.crew = undefined; e.crewT = 0; const k = this.crewOf(e) || (j === 'least' ? this.leastStocked(e.owner) : undefined); if (k && !e.carry && (e.order!.type === 'idle' || e.order!.type === 'gather')) this.crewOrder(e, k); } }
  autoGather(e: Ent) {
    const t = this.findNearestTree(Math.floor(e.x), Math.floor(e.y), 10, undefined, e.owner);
    if (t >= 0) e.order = { type: 'gather', tile: t };
  }
  findNearestTree(cx: number, cy: number, r: number, exclude?: number, owner = -1): number {
    let best = -1, bd = 1e9; const fac = isP(owner) ? this.players[owner].faction : '';
    for (let y = Math.max(0, cy - r); y <= Math.min(N - 1, cy + r); y++) for (let x = Math.max(0, cx - r); x <= Math.min(N - 1, cx + r); x++) {
      const i = y * N + x; if (this.trees[i] <= 0 || i === exclude || this.fire[i] > 0) continue;
      // must have an accessible neighbour
      let acc = false; for (const [ox, oy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const j = (y + oy) * N + x + ox; if (this.inMap(x + ox, y + oy) && this.passGround(j)) { acc = true; break; } }
      if (!acc) continue;
      let d = Math.hypot(x - cx, y - cy);
      if (fac === 'L' && this.eff[i] < 0.25) d += 12; else if (fac === 'G' && this.eff[i] > 0.55) d += 12;
      if (d < bd) { bd = d; best = i; }
    }
    return best;
  }
  findNearestRes(e: Ent, key: string, x: number, y: number): Ent | undefined {
    let best: Ent | undefined, bd = 1e9;
    for (const r of this.list) if (!r.dead && r.kind === 'res' && r.key === key) { const d = Math.hypot(r.x - x, r.y - y); if (d < bd) { bd = d; best = r; } }
    void e; return bd < 30 ? best : undefined;
  }

  // buildings ---------------------------------------------------------
  updateBldg(b: Ent, dt: number) {
    b.builders = 0;
    if (b.hitFlash! > 0) b.hitFlash! -= dt;
    if (!b.built) return;
    if (b.cd! > 0) b.cd! -= dt;
    const atk = b.b!.attack;
    if (atk) {
      const rng = atk.range + (this.hasUpg(b, 'scope') ? 2 : 0) + 0.5 * ((b.level || 1) - 1);
      let t = this.get(b.tgt);
      if (!t || this.distTo(b, t) > rng + b.size! / 2) { b.acquireT = (b.acquireT || 0) - dt; if (b.acquireT! <= 0) { b.acquireT = 0.5; t = this.findTarget({ ...b, x: b.x, y: b.y } as Ent, rng + b.size! / 2); b.tgt = t?.id; } }
      if (t && b.cd! <= 0 && Math.hypot(t.x - b.x, t.y - b.y) <= rng + b.size! / 2) {
        b.cd = atk.cd * (this.hasUpg(b, 'ballistae') ? 0.5 : 1);
        const bm = (1 + 0.2 * ((b.level || 1) - 1)) * (this.hasUpg(b, 'lens') ? 1.4 : 1);
        const dist = Math.hypot(t.x - b.x, t.y - b.y);
        this.projs.push({ x: b.x, y: b.y, z: 2, sx: b.x, sy: b.y, tx: t.x, ty: t.y, tgt: t.id, speed: 14, t: 0, dur: dist / 14, atk, owner: b.owner, kind: atk.proj || 'arrow', mult: (1 + this.players[b.owner].dmgBonus) * bm, src: b.id });
      }
    }
    if (b.b!.super) { b.charge = Math.min(SUPER_CHARGE, (b.charge || 0) + dt * (this.hasUpg(b, 'capacitor') ? 1.3 : 1)); if (b.charge >= SUPER_CHARGE && !(b as any)._readyAnn) { (b as any)._readyAnn = true; this.onEvent('superready', { owner: b.owner, key: b.key }); } if (b.charge < SUPER_CHARGE) (b as any)._readyAnn = false; }
    const q = b.prod!;
    if (q.length) {
      const item = q[0]; const p = this.players[b.owner];
      const speed = p.ai ? (this.difficulty === 'hard' ? 1.25 : this.difficulty === 'easy' ? 0.8 : 1) : 1;
      item.t += dt * speed * (1 + 0.2 * ((b.level || 1) - 1)) * (this.hasUpg(b, 'bellows') ? 1.35 : 1) * (b.key === 'barracks' && UNITS[item.key] && this.hqMod(b.owner, 'armoury') ? this.tune.armoury : 1);
      if (item.t >= item.total) {
        if (item.key === 'lvl' || item.key.startsWith('upg:') || item.key.startsWith('res:')) { q.shift(); this.finishImprove(b, item.key); }
        else if (item.key.startsWith('tier')) {
          p.tier = item.key === 'tier2' ? 2 : 3; q.shift();
          this.syncHqLevel(b); // HQ level = tier
          this.onEvent('tier', { owner: b.owner, tier: p.tier });
          this.fx.push({ kind: 'nova', x: b.x, y: b.y, t: 0, life: 1.5, r: 8, c: p.faction === 'L' ? '#ffd27a' : '#c8ccd4' });
        } else {
          const u = UNITS[item.key];
          const pos = this.spawnPos(b, u.domain);
          if (!pos) return;
          q.shift();
          const e = this.spawnUnit(b.owner, item.key, pos.x, pos.y);
          // spawnUnit adds supply; the queue already reserved, fine
          p.stats.trained++;
          if (this.hasUpg(b, 'drill') && !u.worker) { e.rank = 1; e.xp = 2; e.maxHp *= 1.12; e.hp = e.maxHp; }
          if (this.hasUpg(b, 'winches') && u.domain === 'air') e.spdMult = 1.2;
          if (b.rally) {
            if (u.worker) {
              const ti = this.tileOf(b.rally.x, b.rally.y);
              const res = this.list.find(r => !r.dead && r.kind === 'res' && Math.hypot(r.x - b.rally!.x, r.y - b.rally!.y) < 1);
              if (res) e.order = { type: 'gather', target: res.id };
              else if (this.trees[ti] > 0) e.order = { type: 'gather', tile: ti };
              else e.order = { type: 'move', x: b.rally.x, y: b.rally.y };
            } else e.order = { type: 'amove', x: b.rally.x + (Math.random() - 0.5) * 2, y: b.rally.y + (Math.random() - 0.5) * 2 };
          } else if (u.worker && this.rule(e, 'idle') !== 'wait') this.autoGather(e);
          if (b.owner === this.human) this.onEvent('trained', { key: item.key });
          if (u.hero) this.onEvent('heroready', { owner: b.owner, key: item.key });
        }
      }
    }
  }
  spawnPos(b: Ent, dom: Domain) {
    const pass = this.passFor(dom);
    for (let r = 0; r < 8; r++) {
      const x0 = b.tx! - 1 - r, y0 = b.ty! - 1 - r, s = b.size! + 1 + r * 2;
      const cand: [number, number][] = [];
      for (let k = 0; k <= s; k++) { cand.push([x0 + k, y0 + s]); cand.push([x0 + s, y0 + k]); cand.push([x0 + k, y0]); cand.push([x0, y0 + k]); }
      for (const [x, y] of cand) if (this.inMap(x, y) && pass(y * N + x)) return { x: x + 0.5, y: y + 0.5 };
    }
    return null;
  }

  // projectiles -------------------------------------------------------
  /** Trapper harpoon: drags the target up to `dist` tiles towards the thrower over 0.4 s, stopping on passable ground and 1.2 tiles short. */
  pulls: { id: number; src: number; sx: number; sy: number; tx: number; ty: number; t: number }[] = [];
  startPull(t: Ent, srcId: number, dist: number) {
    const s = this.get(srcId); if (!s || s.dead || (t as any).untouchable || t.u?.domain === 'air' || t.u?.domain === 'sea') return;
    if (t.u?.hero || (t.u?.size ?? 0) >= 0.7) return; // heroes and huge things (Colossi, the Tall One, Brass Colossus) can't be dragged
    const dx = s.x - t.x, dy = s.y - t.y, d = Math.hypot(dx, dy); if (d < 1.6) return;
    let go = Math.min(dist, d - 1.2), tx = t.x, ty = t.y;
    for (let k = 1; k <= 8; k++) { const f = go * k / 8, nx = t.x + dx / d * f, ny = t.y + dy / d * f; if (!this.passGround(this.tileOf(nx, ny))) break; tx = nx; ty = ny; }
    if (Math.hypot(tx - t.x, ty - t.y) < 0.3) return;
    t.path = []; t.order = { type: 'idle' } as any; t.queue = [];
    this.pulls.push({ id: t.id, src: srcId, sx: t.x, sy: t.y, tx, ty, t: 0 });
  }
  updatePulls(dt: number) {
    for (let i = this.pulls.length - 1; i >= 0; i--) {
      const p = this.pulls[i]; p.t += dt; const t = this.get(p.id);
      if (!t || t.dead) { this.pulls.splice(i, 1); continue; }
      const k = Math.min(1, p.t / 0.4); t.x = p.sx + (p.tx - p.sx) * k; t.y = p.sy + (p.ty - p.sy) * k;
      if (k >= 1) this.pulls.splice(i, 1);
    }
  }
  updateProjs(dt: number) {
    this.updatePulls(dt);
    for (let i = this.projs.length - 1; i >= 0; i--) {
      const p = this.projs[i]; p.t += dt;
      const t = this.get(p.tgt);
      const homing = !(p.kind === 'shell' || p.kind === 'skull' || p.kind === 'bomb' || p.kind === 'flask');
      if (t && homing) { p.tx = t.x; p.ty = t.y; }
      const k = Math.min(1, p.t / p.dur);
      p.x = p.sx + (p.tx - p.sx) * k; p.y = p.sy + (p.ty - p.sy) * k;
      const arc = p.kind === 'shell' || p.kind === 'skull' ? 3 : p.kind === 'flask' ? 2 : p.kind === 'arrow' ? 0.8 : 0;
      const tz = t ? (t.z || 0) : 0;
      p.z = (1 - k) * (p.z) + k * tz; p.z = (p.kind === 'bomb' ? 1 - k : 0.6 * (1 - k) + tz * k) + Math.sin(k * Math.PI) * arc;
      if (k >= 1) {
        this.projs.splice(i, 1);
        if (p.atk.splash) this.splash(p.tx, p.ty, p.atk, p.owner, p.mult, p.src);
        else if (t) { this.damage(t, p.atk.dmg * p.mult, p.atk.type, p.owner, p.src); if (p.atk.ignite && this.rng.next() < p.atk.ignite) this.igniteNear(t.x, t.y, 0.9); if (p.atk.pull && t.kind === 'unit' && !t.dead) this.startPull(t, p.src, p.atk.pull); this.fx.push({ kind: 'spark', x: t.x, y: t.y, t: 0, life: 0.25, c: p.kind === 'spit' || p.kind === 'voidbolt' ? '#7dffb0' : '#ffd27a', z: t.z }); }
        if (p.kind === 'firebolt' && this.rng.next() < 0.05) this.igniteNear(p.tx, p.ty, 0.8);
      }
    }
  }

  // zones (abilities, superweapons, weather) ------------------------------
  updateZones(dt: number) {
    for (let i = this.zones.length - 1; i >= 0; i--) {
      const z = this.zones[i]; z.t += dt;
      if (z.kind === 'shield') { const s = this.get(z.src); if (!s) z.t = z.life; else { z.x = s.x; z.y = s.y; } }
      else if (z.kind === 'swallow') {
        z.tick! -= dt;
        if (z.tick! <= 0) { z.tick = 0.5; this.near(z.x, z.y, z.r, e => { if (this.isEnemy(e.owner, z.owner) && Math.hypot(e.x - z.x, e.y - z.y) < z.r && e.kind === 'unit') this.damage(e, 9, 'magic', z.owner, 0, true); }); }
      } else if (z.kind === 'lance' && z.t > z.delay!) {
        z.tick! -= dt;
        if (z.tick! <= 0 && z.t < z.delay! + 4) {
          z.tick = 0.5; this.shake = Math.max(this.shake, 14);
          this.near(z.x, z.y, z.r + 2, e => { if (e.owner !== z.owner && e.owner !== -1) { const d = e.kind === 'bldg' ? this.distPoint(e, z.x, z.y) : Math.hypot(e.x - z.x, e.y - z.y); if (d < z.r) this.damage(e, 160, 'siege', z.owner, 0, false); } });
          for (let k = 0; k < 4; k++) this.igniteNear(z.x + (Math.random() - 0.5) * z.r * 2, z.y + (Math.random() - 0.5) * z.r * 2, 1);
          this.fx.push({ kind: 'boom', x: z.x + (Math.random() - 0.5) * 3, y: z.y + (Math.random() - 0.5) * 3, t: 0, life: 0.8, r: 2.5 });
          this.onEvent('sfx', { name: 'lance', x: z.x, y: z.y });
        }
      } else if (z.kind === 'vortex' && z.t > z.delay!) {
        z.tick! -= dt;
        this.near(z.x, z.y, z.r + 3, e => {
          if (e.kind !== 'unit' || e.owner === z.owner || e.key === 'leviathan') return;
          const d = Math.hypot(e.x - z.x, e.y - z.y); if (d > z.r + 2 || d < 0.2) return;
          const pull = 2.2 * dt; this.nudge(e, (z.x - e.x) / d * pull, (z.y - e.y) / d * pull); e.slowT = 0.5;
        });
        if (z.tick! <= 0) {
          z.tick = 0.5;
          this.near(z.x, z.y, z.r, e => { if (e.owner !== z.owner && e.owner !== -1) { const d = e.kind === 'bldg' ? this.distPoint(e, z.x, z.y) : Math.hypot(e.x - z.x, e.y - z.y); if (d < z.r) this.damage(e, e.kind === 'bldg' ? 45 : 40, 'magic', z.owner, 0, false); } });
        }
        if (z.t >= z.life - dt && !(z as any).boomed) {
          (z as any).boomed = true; this.shake = 16;
          this.near(z.x, z.y, 4, e => { if (e.owner !== z.owner && e.owner !== -1) this.damage(e, 300, 'magic', z.owner, 0); });
          this.fx.push({ kind: 'nova', x: z.x, y: z.y, t: 0, life: 1.2, r: 6, c: '#b070ff' });
          this.onEvent('sfx', { name: 'vortexboom', x: z.x, y: z.y });
        }
      } else if (z.kind === 'lightning' && !(z as any).hit) {
        (z as any).hit = true; this.shake = Math.max(this.shake, 4);
        this.near(z.x, z.y, 2.5, e => { if (e.owner !== -1 && Math.hypot(e.x - z.x, e.y - z.y) < 1.8) this.damage(e, 90, 'magic', -1, 0); });
        if (this.rng.next() < 0.7) this.igniteNear(z.x, z.y, 1);
        this.onEvent('sfx', { name: 'thunder', x: z.x, y: z.y });
      } else if (z.kind === 'meteor' && z.t > z.delay! && !(z as any).hit) {
        (z as any).hit = true; this.shake = Math.max(this.shake, 8);
        this.near(z.x, z.y, 3.5, e => { if (e.owner !== -1 && Math.hypot(e.x - z.x, e.y - z.y) < 2.5) this.damage(e, 200, 'siege', -1, 0); });
        this.igniteNear(z.x, z.y, 2);
        this.fx.push({ kind: 'boom', x: z.x, y: z.y, t: 0, life: 1, r: 3 });
        this.onEvent('sfx', { name: 'boom', x: z.x, y: z.y });
        const ti = this.tileOf(z.x, z.y);
        if (this.terrain[ti] !== T_WATER && this.terrain[ti] !== T_ROCK && !this.occ[ti]) {
          const e = this.addEnt({ kind: 'res', owner: -1, key: 'seep', x: Math.floor(z.x) + 0.5, y: Math.floor(z.y) + 0.5, hp: 1, maxHp: 1, amount: 500, data: { star: true } });
          this.occ[ti] = e.id; this.trees[ti] = 0;
        }
      }
      if (z.t >= z.life) this.zones.splice(i, 1);
    }
  }

  // fire -----------------------------------------------------------------
  igniteNear(x: number, y: number, r: number) {
    for (let ty = Math.floor(y - r); ty <= y + r; ty++) for (let tx = Math.floor(x - r); tx <= x + r; tx++) {
      if (!this.inMap(tx, ty)) continue; const i = ty * N + tx;
      if (this.trees[i] > 0 && this.fire[i] <= 0 && this.firebreak[i] <= 0) { this.fire[i] = 1; this.burning.add(i); }
    }
  }
  /** Sets a finished building alight: it takes burn damage until the fire dies out (rain helps) and re-lights while trees burn next to it. */
  lightBldg(b: Ent, dur = BURN_TIME) {
    if (b.kind !== 'bldg' || b.dead || !b.built) return;
    if (this.event?.kind === 'storm') return;
    if (!(b.burnT! > 0)) { this.burnB.add(b.id); if (b.owner === this.human) this.onEvent('error', b.b!.name + ' is on fire!'); }
    b.burnT = Math.max(b.burnT || 0, dur);
  }
  /** Fire resistance: timber burns fastest, stone and upgraded HQs resist. */
  burnResist(b: Ent) {
    if (b.b!.role === 'hq') return (b.level || 1) >= 3 ? 0.25 : (b.level || 1) === 2 ? 0.5 : 0.8;
    return b.key === 'foundry' || b.key === 'sunforge' || b.key === 'watchtower' ? 0.5 : 1;
  }
  updateBldgFire(dt: number) {
    if (this.burning.size && Math.random() < dt * 2) { // flames on the tiles next to a building light it
      for (const i of this.burning) {
        const x = i % N, y = (i / N) | 0;
        for (let oy = -1; oy <= 1; oy++) for (let ox = -1; ox <= 1; ox++) {
          if (!this.inMap(x + ox, y + oy)) continue; const o = this.occ[(y + oy) * N + x + ox]; if (!o) continue;
          const b = this.ents.get(o); if (b && b.kind === 'bldg') this.lightBldg(b);
        }
      }
    }
    if (!this.burnB.size) return;
    const raining = this.event?.kind === 'storm';
    for (const id of this.burnB) {
      const b = this.ents.get(id);
      if (!b || b.dead) { this.burnB.delete(id); continue; }
      b.burnT! -= dt * (raining ? 4 : 1);
      if (b.burnT! <= 0) { b.burnT = 0; this.burnB.delete(id); continue; }
      this.damage(b, b.maxHp * BURN_RATE * this.burnResist(b) * dt, 'fire', -1, 0, true);
      if (Math.random() < dt * 6) this.fx.push({ kind: 'spark', x: b.x + (Math.random() - 0.5) * b.size!, y: b.y + (Math.random() - 0.5) * b.size!, t: 0, life: 0.7, c: '#ff8a2a', z: 1 + Math.random() });
    }
  }
  updateFire(dt: number) {
    this.updateBldgFire(dt);
    if (!this.burning.size) return;
    const raining = this.event?.kind === 'storm';
    const spread = (this.mut.wildfire ? 0.12 : 0.025) * (raining ? 0.3 : 1);
    const toAdd: number[] = [];
    for (const i of this.burning) {
      this.trees[i] -= dt * 9;
      this.fire[i] += dt;
      if (Math.random() < dt * 2) {
        const x = i % N, y = (i / N) | 0;
        for (const [ox, oy] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1], [1, -1], [-1, 1]]) {
          const nx = x + ox, ny = y + oy; if (!this.inMap(nx, ny)) continue; const j = ny * N + nx;
          if (this.firebreak[j] > 0 || (ox && oy && (this.firebreak[y * N + nx] > 0 || this.firebreak[ny * N + x] > 0))) continue;
          if (this.trees[j] > 0 && this.fire[j] <= 0 && Math.random() < spread) toAdd.push(j);
        }
      }
      if (raining && Math.random() < dt * 0.25) { this.fire[i] = 0; this.burning.delete(i); this.burnt[i] = 1; continue; }
      if (this.trees[i] <= 0) { this.trees[i] = 0; this.fire[i] = 0; this.burning.delete(i); this.burnt[i] = 1; this.onEvent('treefell', i); }
    }
    for (const j of toAdd) { this.fire[j] = 0.01; this.burning.add(j); }
    // burn units standing next to fires (cheap: sample)
    if (Math.random() < dt * 2) {
      for (const e of this.list) {
        if (e.dead || e.kind !== 'unit' || e.u!.domain === 'air') continue;
        const x = Math.floor(e.x), y = Math.floor(e.y);
        let hot = false;
        for (const [ox, oy] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]]) { if (this.inMap(x + ox, y + oy) && this.fire[(y + oy) * N + x + ox] > 0) { hot = true; break; } }
        if (hot) { this.damage(e, 3, 'fire', -1, 0, true); if (e.u!.worker && e.order!.type === 'gather' && e.order!.tile) { const nt = this.findNearestTree(x, y, 14, e.order!.tile, e.owner); if (nt >= 0) { e.order!.tile = nt; e.path = undefined; } } }
      }
    }
  }

  // world events ------------------------------------------------------------
  updateEvents(dt: number) {
    if (this.event) {
      this.event.t += dt;
      if (this.event.kind === 'storm') {
        this.lightningT -= dt;
        if (this.lightningT <= 0) {
          this.lightningT = (this.mut.wildfire ? 1.5 : 2.5) + Math.random() * 3;
          // strike somewhere near action: random unit or random tile
          let x = 10 + Math.random() * (N - 20), y = 10 + Math.random() * (N - 20);
          if (Math.random() < 0.5) { const cand = this.list.filter(e => !e.dead && e.kind === 'unit'); if (cand.length) { const c = cand[Math.floor(Math.random() * cand.length)]; x = c.x + (Math.random() - 0.5) * 6; y = c.y + (Math.random() - 0.5) * 6; } }
          this.zones.push({ kind: 'lightning', x, y, r: 2, t: 0, life: 0.6, owner: -1 });
          this.fx.push({ kind: 'bolt', x, y, t: 0, life: 0.35 });
        }
      }
      if (this.event.t >= this.event.life) { this.onEvent('eventend', this.event); this.event = null; this.nextEventT = this.time + (this.mut.chaosWeather ? 60 : 240) + Math.random() * 120; }
    } else if (this.time >= this.nextEventT - 10 && !(this as any)._warned) {
      (this as any)._warned = true; this.onEvent('eventwarn', { kind: this.eventOrder[this.eventIdx % this.eventOrder.length] });
    } else if (this.time >= this.nextEventT) {
      (this as any)._warned = false;
      const kind = this.eventOrder[this.eventIdx++ % this.eventOrder.length];
      const names: Record<string, string> = { eclipse: 'Blood Moon', storm: 'Thunderstorm', aurora: 'Aurora of Dawn', fog: 'Creeping Fog', starfall: 'Starfall' };
      this.event = { name: names[kind], kind, t: 0, life: kind === 'storm' ? 70 : kind === 'eclipse' ? 180 : 60 };
      this.lightningT = 3;
      this.onEvent('eventstart', this.event);
      this.lightTimer = 0;
    }
    if (!this.leviathanSpawned && this.time >= 15 * 60) {
      this.leviathanSpawned = true;
      // find deep water near middle of strait
      let best = -1, bd = 1e9;
      for (let i = 0; i < N * N; i++) if (this.terrain[i] === T_WATER) { const x = i % N, y = (i / N) | 0; const d = -Math.min(...this.starts.map(st => Math.hypot(x - st.x, y - st.y))) + (this.terrain[i - 1] === T_WATER && this.terrain[i + 1] === T_WATER && this.terrain[i - N] === T_WATER && this.terrain[i + N] === T_WATER ? 0 : 50); if (d < bd) { bd = d; best = i; } }
      if (best >= 0) {
        const lv = this.spawnUnit(2, 'leviathan', (best % N) + 0.5, ((best / N) | 0) + 0.5);
        lv.home = { x: lv.x, y: lv.y };
        this.onEvent('leviathan', { x: lv.x, y: lv.y });
        this.fx.push({ kind: 'splash', x: lv.x, y: lv.y, t: 0, life: 2, r: 4 });
      }
    } else if (!this.leviathanSpawned && this.time >= 15 * 60 - 30 && !(this as any)._levWarn) { (this as any)._levWarn = true; this.onEvent('leviathanwarn'); }
    if (this.mut.meteors || this.event?.kind === 'starfall') {
      this.meteorT -= dt * (this.event?.kind === 'starfall' ? 3 : 1);
      if (this.meteorT <= 0) {
        this.meteorT = 30 + Math.random() * 20;
        this.onEvent('meteors');
        for (let k = 0; k < 4; k++) {
          const x = 8 + Math.random() * (N - 16), y = 8 + Math.random() * (N - 16);
          this.zones.push({ kind: 'meteor', x, y, r: 2.5, t: 0, life: 4 + k, owner: -1, delay: 2.5 + k * 0.7 });
        }
      }
    }
  }
  updateLeviathan(e: Ent, dt: number) {
    const atk = e.u!.attack!;
    e.acquireT! -= dt;
    if (e.acquireT! <= 0) {
      e.acquireT = 0.8;
      let best: Ent | undefined, bd = 1e9;
      this.near(e.x, e.y, 10, t => { if (isP(t.owner)) { const d = this.distTo(e, t); if (d < 9 && d < bd) { bd = d; best = t; } } });
      e.tgt = best?.id;
    }
    const t = this.get(e.tgt);
    if (t) {
      const d = this.distTo(e, t);
      if (d <= atk.range + 1) { if (e.cd! <= 0) { this.attack(e, t, atk); this.fx.push({ kind: 'splash', x: t.x, y: t.y, t: 0, life: 0.8, r: 1.5 }); } }
      else this.moveTo(e, t.x, t.y, dt);
      return;
    }
    if (!e.order!.x || this.moveTo(e, e.order!.x!, e.order!.y!, dt)) {
      // pick a new deep water point
      for (let k = 0; k < 30; k++) { const x = Math.random() * N, y = Math.random() * N; const i = this.tileOf(x, y); if (this.terrain[i] === T_WATER && (!e.home || Math.hypot(x - e.home.x, y - e.home.y) < 40)) { e.order = { type: 'move', x, y }; e.path = undefined; break; } }
    }
  }
  updateFx(dt: number) {
    for (let i = this.fx.length - 1; i >= 0; i--) { const f = this.fx[i]; f.t += dt; if (f.t >= f.life) this.fx.splice(i, 1); }
    this.shake *= Math.pow(0.02, dt);
  }
}

// ring slots around a bearer: 6 in the first ring, 12 in the second, 18 in the third; squeezed to fit inside the light
export function slotOffset(k: number, safe: number): [number, number] {
  let ring = 0, start = 0, cap = 6;
  while (k >= start + cap) { start += cap; ring++; cap = 6 * (ring + 1); }
  const idx = k - start; const maxR = Math.max(0.8, safe - 0.4);
  const r = Math.min(maxR, 1.0 + ring * 0.9) * (ring > 0 && 1.0 + ring * 0.9 > maxR ? 0.85 + 0.15 * ((idx % 2)) : 1);
  const a = (idx / cap) * Math.PI * 2 + ring * 0.5;
  return [Math.cos(a) * r, Math.sin(a) * r];
}
function formation(n: number): [number, number][] {
  const out: [number, number][] = [];
  if (n === 1) return [[0, 0]];
  const cols = Math.ceil(Math.sqrt(n)); const sp = 0.85;
  for (let k = 0; k < n; k++) { const r = Math.floor(k / cols), c = k % cols; out.push([(c - (cols - 1) / 2) * sp, (r - (Math.ceil(n / cols) - 1) / 2) * sp]); }
  return out;
}
