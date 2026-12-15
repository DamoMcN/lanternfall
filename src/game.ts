// Core simulation for Lanternfall
import { UNITS, BLDGS, MULT, TIER_COST, SUPER_CHARGE, ABILITY_CD, Faction, Domain, UnitDef, BldgDef, Cost, AttackDef } from './data';
import { N, T_WATER, T_ROCK, T_SHALLOW, T_SAND, T_MARSH, generateMap, RNG } from './map';
import { findPath } from './path';

export interface Order { type: 'idle' | 'move' | 'amove' | 'attack' | 'gather' | 'build' | 'return' | 'hold' | 'patrol'; x?: number; y?: number; target?: number; tile?: number; x2?: number; y2?: number }
export interface Ent {
  id: number; kind: 'unit' | 'bldg' | 'res' | 'obj'; owner: number; key: string;
  x: number; y: number; hp: number; maxHp: number; dead?: boolean;
  // unit
  u?: UnitDef; order?: Order; queue?: Order[]; path?: { x: number; y: number }[]; pathT?: number; cd?: number; tgt?: number;
  carry?: number; carryType?: 't' | 'o'; gatherT?: number; lastGather?: { kind: 'tree' | 'seep'; id: number; tile: number };
  fbCd?: number; xp?: number; rank?: number; facing?: number; moving?: boolean; stuckT?: number; lastPos?: [number, number]; atkAnim?: number; hitFlash?: number;
  home?: { x: number; y: number }; leash?: boolean; blind?: number; z?: number; acquireT?: number; regenT?: number; slowT?: number; summoned?: boolean;
  squad?: number; squadSpd?: number; // squad: id of the light (or dark) bearer this unit marches with
  // building
  b?: BldgDef; tx?: number; ty?: number; size?: number; built?: boolean; progress?: number; prod?: { key: string; t: number; total: number }[]; rally?: { x: number; y: number };
  charge?: number; builders?: number;
  // resource / objective
  amount?: number; objKind?: string; capture?: number; capOwner?: number; guards?: number[]; data?: any;
}
export interface Player {
  id: number; faction: Faction; res: { t: number; o: number }; supply: number; cap: number; tier: number; ai: boolean;
  heroId: number; heroCd: number; heroDeadT: number; dmgBonus: number; gatherMult: number; alive: boolean;
  stats: { gathered: number; kills: number; lost: number; built: number; trained: number; army: number[]; eco: number[] };
}
export interface Proj { x: number; y: number; z: number; sx: number; sy: number; tx: number; ty: number; tgt: number; speed: number; t: number; dur: number; atk: AttackDef; owner: number; kind: string; mult: number; src: number }
export interface Fx { kind: string; x: number; y: number; t: number; life: number; r?: number; c?: string; vx?: number; vy?: number; vz?: number; z?: number; text?: string; owner?: number }
export interface Zone { kind: 'flare' | 'swallow' | 'vortex' | 'lance' | 'lightning' | 'meteor'; x: number; y: number; r: number; t: number; life: number; owner: number; delay?: number; tick?: number }
export interface Mutators { goldRush?: boolean; meteors?: boolean; endlessNight?: boolean; glassCannons?: boolean; wildfire?: boolean; chaosWeather?: boolean; turbo?: boolean }

export class Game {
  rng: RNG; time = 0; nextId = 1;
  terrain: Uint8Array; trees: Float32Array; treeMax: Float32Array; deco: Uint8Array; heightMap: Float32Array; burnt: Uint8Array;
  fire = new Float32Array(N * N); burning = new Set<number>();
  firebreak = new Float32Array(N * N); fbTiles = new Set<number>();
  occ = new Int32Array(N * N); // building id occupying tile
  lightL = new Float32Array(N * N); darkG = new Float32Array(N * N); eff = new Float32Array(N * N);
  vis = new Uint8Array(N * N); explored = new Uint8Array(N * N);
  ents = new Map<number, Ent>(); list: Ent[] = []; projs: Proj[] = []; fx: Fx[] = []; zones: Zone[] = [];
  players: Player[] = []; human = 0; starts: { x: number; y: number }[];
  buckets: Ent[][] = []; lightTimer = 0; visTimer = 0; slowTimer = 0; statTimer = 0;
  event: { name: string; kind: string; t: number; life: number } | null = null; nextEventT = 300; eventIdx = 0; eventOrder: string[];
  lightMult = 1; leviathanSpawned = false; winner = -1; meteorT = 40; lightningT = 0;
  mut: Mutators; difficulty: string;
  onEvent: (type: string, data?: any) => void = () => { };
  shake = 0; pathBudget = 0; visVersion = 0;
  constructor(opts: { seed: number; faction: Faction; difficulty: string; mutators: Mutators }) {
    this.rng = new RNG(opts.seed ^ 0x9e3779b9);
    this.mut = opts.mutators; this.difficulty = opts.difficulty;
    const m = generateMap(opts.seed);
    this.terrain = m.terrain; this.trees = m.trees; this.treeMax = new Float32Array(m.trees); this.deco = m.deco; this.heightMap = m.height; this.starts = m.starts;
    this.burnt = new Uint8Array(N * N);
    for (let i = 0; i < 256; i++) this.buckets.push([]);
    const pf = opts.faction, af: Faction = pf === 'L' ? 'G' : 'L';
    const mkP = (id: number, faction: Faction, ai: boolean): Player => ({ id, faction, res: { t: 400, o: 200 }, supply: 0, cap: 0, tier: 1, ai, heroId: 0, heroCd: 0, heroDeadT: 0, dmgBonus: 0,
      gatherMult: 1, alive: true, stats: { gathered: 0, kills: 0, lost: 0, built: 0, trained: 0, army: [], eco: [] } });
    this.players = [mkP(0, pf, false), mkP(1, af, true), mkP(2, 'L', false)];
    this.players[2].alive = false;
    const diffMult = { easy: 0.75, normal: 1.0, hard: 1.35 }[opts.difficulty] || 1;
    this.players[1].gatherMult = diffMult;
    if (this.mut.goldRush) { this.players[0].gatherMult *= 2; this.players[1].gatherMult *= 2; }
    // starting bases
    for (let p = 0; p < 2; p++) {
      const s = m.starts[p], f = this.players[p].faction;
      const hq = this.placeBuilding(p, f === 'L' ? 'beacon' : 'heart', s.x - 2, s.y - 2, true);
      void hq;
      const wk = f === 'L' ? 'wickling' : 'grub';
      for (let k = 0; k < 5; k++) this.spawnUnit(p, wk, s.x + 3 + (k % 3), s.y + 3 + Math.floor(k / 3));
      const sc = f === 'L' ? 'lampguard' : 'shade';
      this.spawnUnit(p, sc, s.x - 3, s.y + 3);
      this.spawnUnit(p, sc, s.x - 3, s.y + 4);
    }
    for (const o of m.objs) {
      if (o.kind === 'seep') { const e = this.addEnt({ kind: 'res', owner: -1, key: 'seep', x: o.x + 0.5, y: o.y + 0.5, hp: 1, maxHp: 1, amount: o.data.amount }); this.occ[Math.floor(o.y) * N + Math.floor(o.x)] = e.id; }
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
    this.eventOrder = ['eclipse', 'storm', 'aurora', 'starfall', 'fog', 'eclipse', 'storm', 'aurora', 'starfall'];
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
    if (u.hero && owner < 2) this.players[owner].heroId = e.id;
    if (owner < 2) this.players[owner].supply += u.supply;
    return e;
  }
  placeBuilding(owner: number, key: string, tx: number, ty: number, complete: boolean): Ent {
    const b = BLDGS[key];
    const e = this.addEnt({ kind: 'bldg', owner, key, b, tx, ty, size: b.size, x: tx + b.size / 2, y: ty + b.size / 2, hp: complete ? b.hp : b.hp * 0.1, maxHp: b.hp,
      built: complete, progress: complete ? 1 : 0, prod: [], cd: 0, charge: 0, builders: 0 });
    for (let y = ty; y < ty + b.size; y++) for (let x = tx; x < tx + b.size; x++) { this.occ[y * N + x] = e.id; this.trees[y * N + x] = 0; }
    if (complete) this.recalcSupply();
    return e;
  }
  recalcSupply() {
    for (const p of this.players) p.cap = 0;
    for (const e of this.list) if (!e.dead && e.kind === 'bldg' && e.built && e.b!.supply && e.owner < 2) this.players[e.owner].cap += e.b!.supply!;
    for (const p of this.players) p.cap = Math.min(200, p.cap);
  }
  isEnemy(a: number, b: number) { return a !== b && a >= 0 && b >= 0; }
  tileOf(x: number, y: number) { return Math.floor(y) * N + Math.floor(x); }
  inMap(x: number, y: number) { return x >= 0 && y >= 0 && x < N && y < N; }

  passGround = (i: number) => { const t = this.terrain[i]; return t !== T_WATER && t !== T_ROCK && this.trees[i] <= 0 && this.occ[i] === 0; };
  passSea = (i: number) => { const t = this.terrain[i]; return (t === T_WATER || t === T_SHALLOW) && this.occ[i] === 0; };
  passAir = (_i: number) => true;
  passFor(d: Domain) { return d === 'ground' ? this.passGround : d === 'sea' ? this.passSea : this.passAir; }

  // ------------------------------------------------------------ queries
  rebuildBuckets() {
    for (const b of this.buckets) b.length = 0;
    for (const e of this.list) { if (e.dead || (e.kind !== 'unit' && e.kind !== 'bldg')) continue; const bx = Math.min(15, Math.max(0, (e.x / 8) | 0)), by = Math.min(15, Math.max(0, (e.y / 8) | 0)); this.buckets[by * 16 + bx].push(e); }
  }
  near(x: number, y: number, r: number, fn: (e: Ent) => void) {
    const x0 = Math.max(0, ((x - r) / 8) | 0), x1 = Math.min(15, ((x + r) / 8) | 0), y0 = Math.max(0, ((y - r) / 8) | 0), y1 = Math.min(15, ((y + r) / 8) | 0);
    for (let by = y0; by <= y1; by++) for (let bx = x0; bx <= x1; bx++) for (const e of this.buckets[by * 16 + bx]) if (!e.dead) fn(e);
  }
  distTo(a: Ent, b: Ent) {
    if (b.kind === 'bldg') { const cx = Math.max(b.tx!, Math.min(b.tx! + b.size!, a.x)), cy = Math.max(b.ty!, Math.min(b.ty! + b.size!, a.y)); return Math.hypot(a.x - cx, a.y - cy); }
    return Math.hypot(a.x - b.x, a.y - b.y) - (b.u ? b.u.size : 0);
  }
  domainOf(e: Ent): Domain { return e.kind === 'bldg' ? 'ground' : e.u!.domain; }
  canTarget(atk: AttackDef, t: Ent) { return atk.targets.includes(this.domainOf(t)); }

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
      if (t === T_WATER || t === T_SHALLOW || t === T_ROCK) return { ok: false, why: 'Blocked terrain' };
      if (this.trees[i] > 0 || this.occ[i]) return { ok: false, why: 'Blocked' };
      if (!this.explored[i] && owner === this.human) return { ok: false, why: 'Unexplored' };
    }
    if (b.shore) {
      for (let y = ty - 1; y <= ty + b.size; y++) for (let x = tx - 1; x <= tx + b.size; x++) {
        if (x >= tx && x < tx + b.size && y >= ty && y < ty + b.size) continue;
        if (!this.inMap(x, y)) continue; const t = this.terrain[y * N + x]; if (t === T_WATER || t === T_SHALLOW) water++;
      }
      if (water < 2) return { ok: false, why: 'Must touch water' };
    }
    if (!this.territoryOk(owner, tx + b.size / 2, ty + b.size / 2, key)) return { ok: false, why: this.players[owner].faction === 'L' ? 'Must be built in your light' : 'Must be built in your darkness' };
    // units in the way (ground units of others) are pushed later; allow
    return { ok: true };
  }
  afford(p: Player, c: Cost) { return p.res.t >= c.t && p.res.o >= c.o; }
  pay(p: Player, c: Cost) { p.res.t -= c.t; p.res.o -= c.o; }
  refund(p: Player, c: Cost, f = 1) { p.res.t += c.t * f; p.res.o += c.o * f; }

  // ------------------------------------------------------------ commands
  /** A unit that carries light (Lamplighters) or darkness (Choir) and can lead a squad. Workers never lead. */
  isBearer(e: Ent) { return e.kind === 'unit' && !e.u!.worker && ((e.u!.light || 0) >= 3 || (e.u!.dark || 0) >= 3); }
  /** Player move orders: units ordered together with a bearer join its squad and march at the squad's slowest speed,
   *  staying inside the bearer's light. Several squads can be ordered at once and each keeps its own bearer. */
  cmdMoveSquads(ids: number[], x: number, y: number, amove = false, queued = false) {
    const units = ids.map(i => this.get(i)).filter(e => e && e.kind === 'unit' && !e.u!.worker) as Ent[];
    const bearers = units.filter(u => this.isBearer(u));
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
    for (const id of ids) { const u = this.get(id); if (!u || u.kind !== 'unit' || !u.u!.attack) { if (u && u.kind === 'unit') { const t = this.get(target); if (t) this.setOrder(u, { type: 'move', x: t.x, y: t.y }, queued); } continue; } this.setOrder(u, { type: 'attack', target }, queued); }
  }
  cmdGather(ids: number[], target: number, tile: number) {
    for (const id of ids) { const u = this.get(id); if (!u || !u.u!.worker) continue; this.setOrder(u, { type: 'gather', target, tile }); }
  }
  cmdStop(ids: number[]) { for (const id of ids) { const u = this.get(id); if (u && u.kind === 'unit') { u.order = { type: 'idle' }; u.queue = []; u.path = undefined; u.tgt = undefined; } } }
  cmdHold(ids: number[]) { for (const id of ids) { const u = this.get(id); if (u && u.kind === 'unit') { u.order = { type: 'hold' }; u.queue = []; u.path = undefined; } } }
  cmdPatrol(ids: number[], x: number, y: number) { for (const id of ids) { const u = this.get(id); if (u && u.kind === 'unit') this.setOrder(u, { type: 'patrol', x, y, x2: u.x, y2: u.y }); } }
  cmdBuild(ids: number[], key: string, tx: number, ty: number, queued = false): boolean {
    const workers = ids.map(i => this.get(i)).filter(e => e && e.u?.worker) as Ent[];
    if (!workers.length) return false;
    const owner = workers[0].owner; const p = this.players[owner]; const b = BLDGS[key];
    const chk = this.canPlace(owner, key, tx, ty);
    if (!chk.ok) { if (owner === this.human) this.onEvent('error', chk.why); return false; }
    if (!this.afford(p, b.cost)) { if (owner === this.human) this.onEvent('error', 'Not enough resources'); return false; }
    this.pay(p, b.cost);
    const e = this.placeBuilding(owner, key, tx, ty, false);
    // push units out of footprint
    for (const u of this.list) if (!u.dead && u.kind === 'unit' && u.u!.domain === 'ground' && u.x >= tx - 0.3 && u.x <= tx + b.size + 0.3 && u.y >= ty - 0.3 && u.y <= ty + b.size + 0.3) this.ejectUnit(u);
    for (const w of workers) this.setOrder(w, { type: 'build', target: e.id }, queued);
    if (owner === this.human) this.onEvent('sfx', { name: 'place', x: e.x, y: e.y });
    return true;
  }
  cmdRepair(ids: number[], target: number) { for (const id of ids) { const u = this.get(id); if (u && u.u?.worker) this.setOrder(u, { type: 'build', target }); } }
  setOrder(u: Ent, o: Order, queued = false) {
    if (queued && u.order!.type !== 'idle' && u.order!.type !== 'hold') { u.queue!.push(o); return; }
    u.order = o; u.queue = []; u.path = undefined; u.tgt = undefined; u.stuckT = 0;
    if (o.type === 'patrol' && o.x2 === undefined) { o.x2 = u.x; o.y2 = u.y; }
  }
  train(bid: number, key: string): boolean {
    const b = this.get(bid); if (!b || !b.built) return false;
    const p = this.players[b.owner];
    if (b.prod!.length >= 6) return false;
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
    if (!this.afford(p, u.cost)) { if (b.owner === this.human) this.onEvent('error', 'Not enough resources'); return false; }
    const pending = this.list.reduce((s, e) => s + (!e.dead && e.kind === 'bldg' && e.owner === b.owner ? e.prod!.reduce((a, q) => a + (UNITS[q.key]?.supply || 0), 0) : 0), 0);
    if (p.supply + pending + u.supply > p.cap) { if (b.owner === this.human) this.onEvent('error', p.faction === 'L' ? 'Build more Cottages' : 'Grow more Brood Pods'); return false; }
    this.pay(p, u.cost); b.prod!.push({ key, t: 0, total: u.time }); return true;
  }
  cancelTrain(bid: number, idx: number) {
    const b = this.get(bid); if (!b || !b.prod![idx]) return;
    const q = b.prod!.splice(idx, 1)[0]; const p = this.players[b.owner];
    this.refund(p, q.key.startsWith('tier') ? TIER_COST[q.key] : UNITS[q.key].cost);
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
      this.near(x, y, 7, e => { if (this.isEnemy(e.owner, h.owner) && Math.hypot(e.x - x, e.y - y) < 7) { this.damage(e, 140, 'magic', h.owner, h.id); if (e.kind === 'unit') e.blind = 6; } });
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
    this.updateEvents(dt);
    this.updateFx(dt);
    this.separate(dt);
    // compact list occasionally
    if (this.list.length > 50 && Math.random() < 0.02) { this.list = this.list.filter(e => !e.dead); }
    this.statTimer -= dt;
    if (this.statTimer <= 0) {
      this.statTimer = 10;
      for (const p of this.players.slice(0, 2)) {
        let army = 0, eco = 0;
        for (const e of this.list) if (!e.dead && e.owner === p.id && e.kind === 'unit') { if (e.u!.worker) eco++; else army += e.u!.cost.t + e.u!.cost.o; }
        p.stats.army.push(army); p.stats.eco.push(eco);
      }
    }
  }

  // light & darkness ------------------------------------------------
  computeLight() {
    this.visVersion++;
    const L = this.lightL, D = this.darkG; L.fill(0); D.fill(0);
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
        if (e.b!.light) stamp(L, e.x, e.y, e.b!.light * evL * nightL * done);
        if (e.b!.dark) stamp(D, e.x, e.y, e.b!.dark * evD * done);
        void f;
      } else if (e.kind === 'unit') {
        if (e.u!.light && !e.u!.worker && (e.u!.light >= 4 || e.u!.hero)) stamp(L, e.x, e.y, e.u!.light * evL * nightL, 0.9);
        if (e.u!.dark && (e.u!.dark >= 3)) stamp(D, e.x, e.y, e.u!.dark * evD, 0.9);
      } else if (e.kind === 'obj' && (e.objKind === 'lighthouse') && e.capOwner! >= 0) {
        const f = this.players[e.capOwner!].faction;
        if (f === 'L') stamp(L, e.x, e.y, 12 * evL * nightL); else stamp(D, e.x, e.y, 12 * evD);
      }
    }
    for (const z of this.zones) {
      if (z.kind === 'flare' || z.kind === 'lance' || z.kind === 'meteor' || z.kind === 'lightning') stamp(L, z.x, z.y, z.kind === 'flare' ? 9 : z.kind === 'lance' ? 8 : 4, 1);
      if (z.kind === 'swallow' || z.kind === 'vortex') stamp(D, z.x, z.y, z.r + 2, 1);
    }
    for (const i of this.burning) stamp(L, (i % N) + 0.5, ((i / N) | 0) + 0.5, 3.2, 0.85);
    for (let i = 0; i < N * N; i++) this.eff[i] = Math.max(0, Math.min(1, L[i] - D[i] * 0.85));
  }
  computeVis() {
    this.visVersion++;
    const vis = this.vis; vis.fill(0);
    const h = this.human; const fac = this.players[h].faction;
    const reveal = (x: number, y: number, r: number) => {
      const x0 = Math.max(0, Math.floor(x - r)), x1 = Math.min(N - 1, Math.ceil(x + r)), y0 = Math.max(0, Math.floor(y - r)), y1 = Math.min(N - 1, Math.ceil(y + r));
      const r2 = r * r;
      for (let ty = y0; ty <= y1; ty++) for (let tx = x0; tx <= x1; tx++) { const dx = tx + 0.5 - x, dy = ty + 0.5 - y; if (dx * dx + dy * dy <= r2) { const i = ty * N + tx; vis[i] = 1; this.explored[i] = 1; } }
    };
    const fogMult = this.event?.kind === 'fog' ? 0.6 : 1;
    for (const e of this.list) {
      if (e.dead || e.owner !== h) continue;
      if (e.kind === 'unit') {
        let s = e.u!.sight * fogMult;
        if (fac === 'L' && e.u!.domain !== 'air' && this.eff[this.tileOf(e.x, e.y)] < 0.25 && !e.u!.light) s = Math.max(3, s * 0.6);
        reveal(e.x, e.y, s);
      } else if (e.kind === 'bldg') reveal(e.x, e.y, (e.built ? e.b!.sight : 3) * fogMult + e.size! / 2);
    }
    for (const e of this.list) if (!e.dead && e.kind === 'obj' && e.capOwner === h && e.objKind === 'lighthouse') reveal(e.x, e.y, 12);
    for (const z of this.zones) if (z.owner === h) reveal(z.x, z.y, z.r + 2);
  }
  visibleTo(owner: number, e: Ent) { if (owner !== this.human) return true; if (e.owner === owner) return true; const i = this.tileOf(e.x, e.y); return this.vis[i] === 1; }

  // slow tick: darkness damage, regen, objectives -----------------------
  slowTick(dt: number) {
    for (const i of this.fbTiles) { this.firebreak[i] -= dt; if (this.firebreak[i] <= 0) { this.firebreak[i] = 0; this.fbTiles.delete(i); } }
    const glass = this.mut.glassCannons ? 2 : 1; void glass;
    for (const e of this.list) {
      if (e.dead) continue;
      if (e.kind === 'unit' && e.owner < 2) {
        const f = this.players[e.owner].faction; const i = this.tileOf(e.x, e.y);
        const air = e.u!.domain === 'air';
        if (f === 'L') {
          if (this.eff[i] < 0.2 && !e.u!.hero && !air) { this.damage(e, 0.6 * dt * (this.event?.kind === 'eclipse' ? 1.5 : 1), 'dark', -1, 0, true); }
          else if (this.eff[i] > 0.6 && e.hp < e.maxHp) e.hp = Math.min(e.maxHp, e.hp + 1.0 * dt);
        } else {
          if (this.eff[i] > 0.55 && !e.u!.hero) this.damage(e, 2.4 * dt * (this.event?.kind === 'aurora' ? 1.8 : 1), 'light', -1, 0, true);
          else if (this.darkG[i] > 0.3 || this.eff[i] < 0.12) { if (e.hp < e.maxHp) e.hp = Math.min(e.maxHp, e.hp + 1.0 * dt); }
        }
        if (e.blind! > 0) e.blind! -= dt;
        // hero regen
        if (e.u!.hero && e.hp < e.maxHp) e.hp = Math.min(e.maxHp, e.hp + 2 * dt);
      } else if (e.kind === 'unit' && e.owner === 2 && e.leash) {
        if (e.hp < e.maxHp && e.order!.type === 'idle') e.hp = Math.min(e.maxHp, e.hp + 5 * dt);
      }
      if (e.kind === 'obj') this.updateObjective(e, dt);
      if (e.kind === 'bldg' && e.built && e.owner < 2) {
        // buildings in enemy territory decay slowly ("wrong light")
        const f = this.players[e.owner].faction; const i = this.tileOf(e.x, e.y);
        if (f === 'G' && this.eff[i] > 0.75 && this.darkG[i] < 0.2) this.damage(e, 3 * dt, 'light', -1, 0, true);
      }
    }
    // lighthouse income
    for (const e of this.list) if (!e.dead && e.kind === 'obj' && e.objKind === 'lighthouse' && e.capOwner! >= 0 && e.capOwner! < 2) this.players[e.capOwner!].res.o += 1.5 * dt;
    // shrine bonus
    for (const p of this.players) p.dmgBonus = 0;
    for (const e of this.list) if (!e.dead && e.kind === 'obj' && e.objKind === 'shrine' && e.capOwner! >= 0 && e.capOwner! < 2) this.players[e.capOwner!].dmgBonus += 0.15;
    // defeat check
    for (const p of this.players.slice(0, 2)) {
      if (!p.alive) continue;
      const has = this.list.some(e => !e.dead && e.owner === p.id && ((e.kind === 'bldg' && e.b!.role !== 'light' && e.b!.role !== 'tower') || (e.kind === 'unit' && e.u!.worker)));
      if (!has) { p.alive = false; this.winner = 1 - p.id; this.onEvent('gameover', { winner: this.winner }); }
    }
  }
  updateObjective(o: Ent, dt: number) {
    const k = o.objKind!;
    if (k === 'lighthouse' || k === 'shrine') {
      const counts = [0, 0];
      this.near(o.x, o.y, 4, e => { if (e.kind === 'unit' && e.owner < 2 && !e.u!.worker && e.u!.domain !== 'air' && Math.hypot(e.x - o.x, e.y - o.y) < 4) counts[e.owner]++; });
      let pusher = -1;
      if (counts[0] > 0 && counts[1] === 0) pusher = 0; else if (counts[1] > 0 && counts[0] === 0) pusher = 1;
      if (pusher >= 0 && o.capOwner !== pusher) {
        // capture progress toward pusher: progress sign: + = player0, - = player1
        const dir = pusher === 0 ? 1 : -1; const rate = dt / 10 * Math.min(3, 1 + counts[pusher] * 0.25);
        o.capture = Math.max(-1, Math.min(1, o.capture! + dir * rate));
        if (o.capOwner! >= 0 && Math.sign(o.capture!) !== (o.capOwner === 0 ? 1 : -1)) { const prev = o.capOwner!; o.capOwner = -1; this.onEvent('objlost', { obj: o, owner: prev }); }
        if (Math.abs(o.capture!) >= 1) { o.capOwner = pusher; this.onEvent('objcap', { obj: o, owner: pusher }); }
      }
    } else if (k === 'cache') {
      const alive = o.guards!.some(g => this.get(g));
      if (alive) return;
      let taker = -1;
      this.near(o.x, o.y, 2, e => { if (e.kind === 'unit' && e.owner < 2 && e.u!.domain === 'ground' && Math.hypot(e.x - o.x, e.y - o.y) < 1.8) taker = e.owner; });
      if (taker >= 0) {
        const p = this.players[taker]; const roll = this.rng.next();
        let msg = '';
        if (roll < 0.45) { p.res.t += 300; p.res.o += 250; msg = 'Relic cache: +300 / +250 resources'; }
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
      this.near(o.x, o.y, 2.5, e => { if (e.kind === 'unit' && e.owner < 2 && e.u!.domain === 'sea' && Math.hypot(e.x - o.x, e.y - o.y) < 2.2) taker = e.owner; });
      if (taker >= 0) {
        this.players[taker].res.o += 350; this.players[taker].res.t += 150;
        this.onEvent('relic', { owner: taker, msg: 'Sunken treasure salvaged: +150 / +350', x: o.x, y: o.y });
        this.fx.push({ kind: 'nova', x: o.x, y: o.y, t: 0, life: 1, r: 2.5, c: '#66e0ff' });
        o.dead = true; this.ents.delete(o.id);
      }
    }
  }

  // units ------------------------------------------------------------
  updateUnit(e: Ent, dt: number) {
    const u = e.u!; const o = e.order!;
    if (e.cd! > 0) e.cd! -= dt * (e.blind! > 0 ? 0.5 : 1);
    if (e.fbCd! > 0) e.fbCd! -= dt;
    if (e.atkAnim! > 0) e.atkAnim! -= dt;
    if (e.hitFlash! > 0) e.hitFlash! -= dt;
    e.moving = false;
    if (e.key === 'leviathan') return this.updateLeviathan(e, dt);
    // auto-acquire
    e.acquireT! -= dt;
    const canAuto = u.attack && (o.type === 'idle' || o.type === 'amove' || o.type === 'hold' || o.type === 'patrol' || (o.type === 'gather' && false));
    if (canAuto && e.acquireT! <= 0) {
      e.acquireT = 0.4 + Math.random() * 0.2;
      const cur = this.get(e.tgt);
      if (!cur || this.distTo(e, cur) > u.sight + 1) {
        const range = o.type === 'hold' ? u.attack!.range + 0.5 : (e.leash ? 4.5 : u.sight);
        e.tgt = this.findTarget(e, range)?.id;
      }
    }
    // workers flee/fight back? keep simple: they ignore
    switch (o.type) {
      case 'idle': case 'hold': case 'amove': case 'patrol': {
        const t = this.get(e.tgt);
        if (t && u.attack && (o.type !== 'hold' || this.distTo(e, t) <= u.attack.range + 0.3)) { this.engage(e, t, dt, o.type !== 'hold'); break; }
        e.tgt = undefined;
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
      case 'attack': {
        const t = this.get(o.target);
        if (!t || (t.owner !== -1 && !this.visibleToOwner(e.owner, t))) { this.nextOrder(e); break; }
        this.engage(e, t, dt, true); break;
      }
      case 'gather': this.doGather(e, dt); break;
      case 'return': this.doReturn(e, dt); break;
      case 'build': this.doBuild(e, dt); break;
    }
    if (e.leash && e.home && Math.hypot(e.x - e.home.x, e.y - e.home.y) > 9) { e.tgt = undefined; e.order = { type: 'move', x: e.home.x, y: e.home.y }; e.path = undefined; }
    e.z = u.domain === 'air' ? 1 : 0;
  }
  visibleToOwner(owner: number, t: Ent) { return owner !== this.human || t.kind === 'bldg' || this.vis[this.tileOf(t.x, t.y)] === 1; }
  nextOrder(e: Ent) { e.path = undefined; e.tgt = undefined; e.order = e.queue!.shift() || { type: 'idle' }; }
  findTarget(e: Ent, range: number): Ent | undefined {
    let best: Ent | undefined, bd = 1e9; const atk = e.u?.attack || e.b?.attack; if (!atk) return;
    this.near(e.x, e.y, range + 2, t => {
      if (!this.isEnemy(e.owner, t.owner) || t.dead) return;
      if (t.owner === 2 && e.owner < 2 && !(e.order?.type === 'amove' || e.tgt)) { if (t.order?.type === 'idle') return; }
      if (e.owner === 2 && t.kind === 'bldg') return;
      if (!this.canTarget(atk, t)) return;
      if (atk.range < 2 && e.u && t.kind === 'unit' && t.u!.domain !== e.u.domain && e.u.domain !== 'air') return;
      if (e.owner === this.human && !this.visibleToOwner(e.owner, t)) return;
      let d = this.distTo(e, t); if (d > range) return;
      if (t.kind === 'bldg') d += 6; // prefer units
      if (t.u?.worker) d += 1.5;
      if (t.u && !t.u.attack) d += 2;
      if (d < bd) { bd = d; best = t; }
    });
    return best;
  }
  engage(e: Ent, t: Ent, dt: number, chase: boolean) {
    const atk = e.u!.attack!; if (!atk) { this.nextOrder(e); return; }
    if (!this.canTarget(atk, t)) { this.nextOrder(e); return; }
    const d = this.distTo(e, t);
    if (atk.range < 2 && t.kind === 'unit' && t.u!.domain !== e.u!.domain && e.u!.domain !== 'air' && d > atk.range + 0.5) { if (e.order!.type === 'attack') this.nextOrder(e); else e.tgt = undefined; return; }
    if (d <= atk.range + 0.15 && !(atk.minRange && d < atk.minRange)) {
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
  attack(e: Ent, t: Ent, atk: AttackDef) {
    let mult = 1 + (e.rank || 0) * 0.12 + this.players[e.owner]?.dmgBonus || 0;
    if (e.owner < 2 && this.players[e.owner].faction === 'G') { const i = this.tileOf(e.x, e.y); if (this.darkG[i] > 0.3 || this.eff[i] < 0.12) mult += 0.15; if (this.event?.kind === 'eclipse') mult += 0.25; }
    if (e.owner < 2 && this.players[e.owner].faction === 'L') { if (this.eff[this.tileOf(e.x, e.y)] > 0.5) mult += 0.2; if (this.event?.kind === 'aurora') mult += 0.2; }
    if (this.mut.glassCannons) mult *= 2;
    e.cd = atk.cd; e.atkAnim = 0.25;
    if (atk.proj) {
      const dist = Math.hypot(t.x - e.x, t.y - e.y);
      const speed = atk.proj === 'shell' || atk.proj === 'skull' ? 7 : atk.proj === 'bomb' ? 4 : atk.proj === 'flame' ? 9 : 14;
      this.projs.push({ x: e.x, y: e.y, z: (e.z || 0) + 0.6, sx: e.x, sy: e.y, tx: t.x, ty: t.y, tgt: t.id, speed, t: 0, dur: Math.max(0.1, dist / speed), atk, owner: e.owner, kind: atk.proj, mult, src: e.id });
      this.onEvent('sfx', { name: 'shot_' + atk.proj, x: e.x, y: e.y });
    } else {
      if (atk.splash) this.splash(t.x, t.y, atk, e.owner, mult, e.id); else this.damage(t, atk.dmg * mult, atk.type, e.owner, e.id);
      this.onEvent('sfx', { name: atk.type === 'siege' ? 'smash' : 'hit', x: e.x, y: e.y });
      this.fx.push({ kind: 'spark', x: t.x, y: t.y, t: 0, life: 0.3, c: e.owner < 2 && this.players[e.owner].faction === 'L' ? '#ffd27a' : '#c49bff' });
    }
  }
  splash(x: number, y: number, atk: AttackDef, owner: number, mult: number, src: number) {
    const r = atk.splash || 0.5;
    this.near(x, y, r + 2, t => {
      if (!this.isEnemy(owner, t.owner)) return;
      if (!this.canTarget(atk, t)) return;
      const d = t.kind === 'bldg' ? this.distPoint(t, x, y) : Math.hypot(t.x - x, t.y - y);
      if (d > r) return;
      this.damage(t, atk.dmg * mult * (d < r * 0.4 ? 1 : 0.6), atk.type, owner, src);
    });
    if (atk.ignite && this.rng.next() < atk.ignite) this.igniteNear(x, y, 1.5);
    this.fx.push({ kind: 'boom', x, y, t: 0, life: 0.6, r });
  }
  distPoint(b: Ent, x: number, y: number) { const cx = Math.max(b.tx!, Math.min(b.tx! + b.size!, x)), cy = Math.max(b.ty!, Math.min(b.ty! + b.size!, y)); return Math.hypot(x - cx, y - cy); }
  damage(t: Ent, amt: number, type: string, srcOwner: number, srcId: number, raw = false) {
    if (t.dead || t.kind === 'res' || t.kind === 'obj') return;
    let armor = t.kind === 'bldg' ? 'building' : t.u!.armor;
    let dmg = raw ? amt : amt * ((MULT as any)[type]?.[armor] ?? 1);
    if (!raw && t.kind === 'bldg' && !t.built) dmg *= 1.5;
    t.hp -= dmg; t.hitFlash = 0.12;
    if (!raw && srcOwner >= 0 && t.kind === 'unit') {
      // retaliate if idle
      const src = this.get(srcId);
      if (src && t.u!.attack && (t.order!.type === 'idle' || (t.order!.type === 'gather' && false)) && !t.tgt && this.canTarget(t.u!.attack, src)) t.tgt = src.id;
      if (t.owner === 2 && t.leash && src) { // pull the camp
        for (const g of this.list) if (!g.dead && g.owner === 2 && g.leash && Math.hypot(g.x - t.x, g.y - t.y) < 5 && !g.tgt) g.tgt = src.id;
      }
      if (t.owner < 2 && t.u!.worker && src && t.order!.type !== 'attack') { /* workers keep working */ }
    }
    if (t.owner === this.human && srcOwner >= 0 && srcOwner !== this.human) this.onEvent('attacked', { x: t.x, y: t.y, bldg: t.kind === 'bldg', worker: t.u?.worker });
    if (t.hp <= 0) this.kill(t, srcOwner, false, srcId);
  }
  kill(t: Ent, killerOwner: number, silent = false, srcId = 0) {
    if (t.dead) return;
    t.dead = true; t.hp = 0; this.ents.delete(t.id);
    if (t.kind === 'unit') {
      if (t.owner < 2 && !t.summoned) this.players[t.owner].supply -= t.u!.supply;
      if (t.owner < 2) this.players[t.owner].stats.lost++;
      if (t.u!.hero && t.owner < 2) { this.players[t.owner].heroDeadT = 60; this.onEvent('herodied', { owner: t.owner }); }
      this.fx.push({ kind: 'death', x: t.x, y: t.y, t: 0, life: 1.2, owner: t.owner, z: t.z, c: t.owner < 2 ? this.players[t.owner].faction : 'N' });
      if (t.u!.domain === 'sea') this.fx.push({ kind: 'splash', x: t.x, y: t.y, t: 0, life: 1, r: t.u!.size * 2 });
      if (t.u!.domain === 'air') this.fx.push({ kind: 'fall', x: t.x, y: t.y, t: 0, life: 1, r: t.u!.size, c: t.owner < 2 ? this.players[t.owner].faction : 'N' });
      // swallow zone: dead Lamplighters become shades
      if (t.owner < 2 && this.players[t.owner].faction === 'L' && !t.u!.hero) {
        for (const z of this.zones) if (z.kind === 'swallow' && Math.hypot(z.x - t.x, z.y - t.y) < z.r && t.u!.domain === 'ground') {
          const s = this.spawnUnit(z.owner, 'shade', t.x, t.y); s.summoned = true; this.players[z.owner].supply -= s.u!.supply; s.order = { type: 'amove', x: t.x, y: t.y };
          this.fx.push({ kind: 'implode', x: t.x, y: t.y, t: 0, life: 0.6, r: 1, c: '#5a2a9a' }); break;
        }
      }
      if (t.key === 'leviathan' && killerOwner >= 0 && killerOwner < 2) {
        const p = this.players[killerOwner]; p.res.o += 1000; p.res.t += 600; p.dmgBonus += 0;
        this.onEvent('leviathan_slain', { owner: killerOwner });
        this.fx.push({ kind: 'nova', x: t.x, y: t.y, t: 0, life: 2, r: 8, c: '#66e0ff' }); this.shake = 12;
      }
      this.onEvent('sfx', { name: t.u!.domain === 'air' ? 'fall' : t.u!.armor === 'heavy' || t.u!.domain === 'sea' ? 'boom' : 'die', x: t.x, y: t.y });
    } else if (t.kind === 'bldg') {
      for (let y = t.ty!; y < t.ty! + t.size!; y++) for (let x = t.tx!; x < t.tx! + t.size!; x++) { this.occ[y * N + x] = 0; this.burnt[y * N + x] = 2; this.onEvent('treefell', y * N + x); }
      if (!silent) {
        this.fx.push({ kind: 'collapse', x: t.x, y: t.y, t: 0, life: 2, r: t.size!, c: this.players[t.owner].faction });
        for (let k = 0; k < 6; k++) this.fx.push({ kind: 'boom', x: t.x + (Math.random() - 0.5) * t.size!, y: t.y + (Math.random() - 0.5) * t.size!, t: -k * 0.15, life: 0.7, r: 1.2 });
        this.shake = Math.max(this.shake, t.size! * 2);
        this.onEvent('sfx', { name: 'collapse', x: t.x, y: t.y });
        if (t.owner === this.human) this.onEvent('bldglost', { key: t.key });
      }
      this.recalcSupply();
      // refund queue
      for (const q of t.prod || []) this.refund(this.players[t.owner], q.key.startsWith('tier') ? TIER_COST[q.key] : UNITS[q.key].cost, 0.5);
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
    if (killerOwner >= 0 && killerOwner < 2 && t.owner !== killerOwner) this.players[killerOwner].stats.kills++;
  }

  moveTo(e: Ent, x: number, y: number, dt: number, bldg?: Ent): boolean {
    const u = e.u!;
    if (!bldg && Math.hypot(e.x - x, e.y - y) < 0.35) return true;
    if (bldg && this.distTo(e, bldg) < 0.6) return true;
    const pass = this.passFor(u.domain);
    if (!e.path || e.path.length === 0) {
      if (e.pathT && this.time - e.pathT < 0.25 && e.path) return false;
      if (u.domain !== 'air') { if (this.pathBudget <= 0) return false; this.pathBudget--; }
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
        if (e.path.length) { const lp = e.path[e.path.length - 1]; const gd = bldg ? this.distPoint(bldg, lp.x, lp.y) : Math.hypot(lp.x - x, lp.y - y); if (gd > 2.5) e.pathT = this.time + 1.2; }
        if (!e.path.length) { if (!bldg && Math.hypot(e.x - x, e.y - y) < 1.5) return true; e.stuckT = (e.stuckT || 0) + 1; if (e.stuckT! > 3) { e.stuckT = 0; return true; } return false; }
      }
    }
    const wp = e.path[0];
    const dx = wp.x - e.x, dy = wp.y - e.y, d = Math.hypot(dx, dy);
    let sp = (e.squad ? this.squadPace(e) : u.speed) * dt;
    if (u.domain === 'ground') { const t = this.terrain[this.tileOf(e.x, e.y)]; if (t === T_MARSH || t === T_SHALLOW) sp *= 0.7; else if (t === T_SAND) sp *= 0.9; }
    if (e.slowT! > 0) { sp *= 0.5; e.slowT! -= dt; }
    if (d <= sp) { e.x = wp.x; e.y = wp.y; e.path.shift(); if (!e.path.length) { if (bldg) return this.distTo(e, bldg) < 1.2; return Math.hypot(e.x - x, e.y - y) < 0.6; } }
    else {
      const nx = e.x + dx / d * sp, ny = e.y + dy / d * sp;
      if (u.domain === 'air' || pass(this.tileOf(nx, ny))) { e.x = nx; e.y = ny; }
      else { e.path = undefined; }
      e.facing = Math.atan2(dy, dx);
    }
    e.moving = true;
    // stuck detection
    if (!e.lastPos || this.time - (e.stuckT || 0) > 1.5) { /* noop */ }
    return false;
  }
  ejectUnit(u: Ent) {
    const pass = this.passFor(u.u!.domain);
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
          const am = a.moving && !c.moving ? 0.2 : !a.moving && c.moving ? 0.8 : 0.5;
          const px = dx / d * push, py = dy / d * push;
          this.nudge(a, -px * (1 - am) * 2, -py * (1 - am) * 2);
          this.nudge(c, px * am * 2, py * am * 2);
        }
      }
    }
  }
  nudge(e: Ent, dx: number, dy: number) {
    if (e.key === 'leviathan') return;
    const nx = e.x + dx, ny = e.y + dy;
    if (!this.inMap(nx, ny)) return;
    const pass = this.passFor(e.u!.domain);
    if (pass(this.tileOf(nx, ny))) { e.x = nx; e.y = ny; }
  }

  // economy -----------------------------------------------------------
  doGather(e: Ent, dt: number) {
    const o = e.order!;
    if ((e.carry || 0) >= 10) { this.setOrderKeepGather(e); return; }
    let tx: number, ty: number, isTree = false, seep: Ent | undefined;
    if (o.target) { seep = this.get(o.target); if (!seep || seep.amount! <= 0) { const n = this.findNearestRes(e, 'seep', e.x, e.y); if (!n) { e.order = { type: 'idle' }; return; } o.target = n.id; seep = n; } tx = Math.floor(seep.x); ty = Math.floor(seep.y); }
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
        if (this.pathBudget <= 0) return; this.pathBudget--;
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
      const ty2: 't' | 'o' = isTree ? 't' : 'o';
      if (e.carryType !== ty2) { e.carry = 0; e.carryType = ty2; }
      const take = 1;
      if (isTree) { this.trees[o.tile!] -= take; if (this.trees[o.tile!] <= 0) { this.trees[o.tile!] = 0; this.burnt[o.tile!] = 1; this.onEvent('treefell', o.tile); } }
      else { seep!.amount! -= take; if (seep!.amount! <= 0) { this.occ[this.tileOf(seep!.x, seep!.y)] = 0; seep!.dead = true; this.ents.delete(seep!.id); } }
      e.carry = (e.carry || 0) + take;
      if (Math.random() < 0.3) this.onEvent('sfx', { name: isTree ? 'chop' : 'slurp', x: e.x, y: e.y });
      e.lastGather = { kind: isTree ? 'tree' : 'seep', id: o.target || 0, tile: o.tile || 0 };
    }
  }
  setOrderKeepGather(e: Ent) { const g = e.order!; e.order = { type: 'return' }; e.queue = [g]; e.path = undefined; }
  doReturn(e: Ent, dt: number) {
    if (!e.carry) { this.nextOrder(e); return; }
    let drop: Ent | undefined, bd = 1e9;
    for (const b of this.list) if (!b.dead && b.kind === 'bldg' && b.owner === e.owner && b.built && b.b!.dropoff) { const d = this.distTo(e, b); if (d < bd) { bd = d; drop = b; } }
    if (!drop) { e.order = { type: 'idle' }; return; }
    if (this.distTo(e, drop) < 1.0) {
      const p = this.players[e.owner]; const amt = e.carry! * p.gatherMult;
      if (e.carryType === 't') p.res.t += amt; else p.res.o += amt;
      p.stats.gathered += amt; e.carry = 0; e.path = undefined;
      this.nextOrder(e);
      if (e.order!.type === 'idle' && e.lastGather) e.order = e.lastGather.kind === 'tree' ? { type: 'gather', tile: e.lastGather.tile } : { type: 'gather', target: e.lastGather.id };
      return;
    }
    this.moveTo(e, drop.x, drop.y, dt, drop);
  }
  doBuild(e: Ent, dt: number) {
    const b = this.get(e.order!.target);
    if (!b || b.kind !== 'bldg' || b.owner !== e.owner) { this.nextOrder(e); return; }
    if (b.built && b.hp >= b.maxHp) { this.nextOrder(e); if (e.order!.type === 'idle') this.autoGather(e); return; }
    if (this.distTo(e, b) > 1.1) { this.moveTo(e, b.x, b.y, dt, b); return; }
    e.path = undefined; e.facing = Math.atan2(b.y - e.y, b.x - e.x); e.atkAnim = 0.1;
    b.builders = (b.builders || 0) + 1;
    const share = 1 / Math.sqrt(Math.max(1, b.builders));
    if (!b.built) {
      const inc = dt / b.b!.time * share * (this.players[e.owner].ai ? (this.difficulty === 'hard' ? 1.2 : 1) : 1);
      b.progress! += inc; b.hp = Math.min(b.maxHp, b.hp + b.maxHp * 0.9 * inc);
      if (Math.random() < dt * 2) this.onEvent('sfx', { name: 'hammer', x: b.x, y: b.y });
      if (b.progress! >= 1) {
        b.progress = 1; b.built = true; this.recalcSupply(); this.players[b.owner].stats.built++;
        this.fx.push({ kind: 'nova', x: b.x, y: b.y, t: 0, life: 0.8, r: b.size!, c: this.players[b.owner].faction === 'L' ? '#ffd27a' : '#a070ff' });
        if (b.owner === this.human) this.onEvent('built', { key: b.key, x: b.x, y: b.y });
        if (b.b!.super && b.owner !== this.human) this.onEvent('enemysuper', { key: b.key });
        this.nextOrder(e); if (e.order!.type === 'idle') this.autoGather(e);
      }
    } else {
      // repair: costs a trickle
      const p = this.players[e.owner];
      if (p.res.t > 1) { b.hp = Math.min(b.maxHp, b.hp + b.maxHp * dt / b.b!.time * 0.5 * share); p.res.t -= dt * 0.5; }
    }
  }
  autoGather(e: Ent) {
    const t = this.findNearestTree(Math.floor(e.x), Math.floor(e.y), 10, undefined, e.owner);
    if (t >= 0) e.order = { type: 'gather', tile: t };
  }
  findNearestTree(cx: number, cy: number, r: number, exclude?: number, owner = -1): number {
    let best = -1, bd = 1e9; const fac = owner >= 0 && owner < 2 ? this.players[owner].faction : '';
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
      let t = this.get(b.tgt);
      if (!t || this.distTo(b, t) > atk.range + b.size! / 2) { b.acquireT = (b.acquireT || 0) - dt; if (b.acquireT! <= 0) { b.acquireT = 0.5; t = this.findTarget({ ...b, x: b.x, y: b.y } as Ent, atk.range + b.size! / 2); b.tgt = t?.id; } }
      if (t && b.cd! <= 0 && Math.hypot(t.x - b.x, t.y - b.y) <= atk.range + b.size! / 2) {
        b.cd = atk.cd;
        const dist = Math.hypot(t.x - b.x, t.y - b.y);
        this.projs.push({ x: b.x, y: b.y, z: 2, sx: b.x, sy: b.y, tx: t.x, ty: t.y, tgt: t.id, speed: 14, t: 0, dur: dist / 14, atk, owner: b.owner, kind: atk.proj || 'arrow', mult: 1 + this.players[b.owner].dmgBonus, src: b.id });
      }
    }
    if (b.b!.super) { b.charge = Math.min(SUPER_CHARGE, (b.charge || 0) + dt); if (b.charge >= SUPER_CHARGE && !(b as any)._readyAnn) { (b as any)._readyAnn = true; this.onEvent('superready', { owner: b.owner, key: b.key }); } if (b.charge < SUPER_CHARGE) (b as any)._readyAnn = false; }
    const q = b.prod!;
    if (q.length) {
      const item = q[0]; const p = this.players[b.owner];
      const speed = p.ai ? (this.difficulty === 'hard' ? 1.25 : this.difficulty === 'easy' ? 0.8 : 1) : 1;
      item.t += dt * speed * (this.mut.turbo ? 1 : 1);
      if (item.t >= item.total) {
        if (item.key.startsWith('tier')) {
          p.tier = item.key === 'tier2' ? 2 : 3; q.shift();
          this.onEvent('tier', { owner: b.owner, tier: p.tier });
          this.fx.push({ kind: 'nova', x: b.x, y: b.y, t: 0, life: 1.5, r: 8, c: p.faction === 'L' ? '#ffd27a' : '#a070ff' });
        } else {
          const u = UNITS[item.key];
          const pos = this.spawnPos(b, u.domain);
          if (!pos) return;
          q.shift();
          const e = this.spawnUnit(b.owner, item.key, pos.x, pos.y);
          // spawnUnit adds supply; the queue already reserved, fine
          p.stats.trained++;
          if (b.rally) {
            if (u.worker) {
              const ti = this.tileOf(b.rally.x, b.rally.y);
              const res = this.list.find(r => !r.dead && r.kind === 'res' && Math.hypot(r.x - b.rally!.x, r.y - b.rally!.y) < 1);
              if (res) e.order = { type: 'gather', target: res.id };
              else if (this.trees[ti] > 0) e.order = { type: 'gather', tile: ti };
              else e.order = { type: 'move', x: b.rally.x, y: b.rally.y };
            } else e.order = { type: 'amove', x: b.rally.x + (Math.random() - 0.5) * 2, y: b.rally.y + (Math.random() - 0.5) * 2 };
          } else if (u.worker) this.autoGather(e);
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
  updateProjs(dt: number) {
    for (let i = this.projs.length - 1; i >= 0; i--) {
      const p = this.projs[i]; p.t += dt;
      const t = this.get(p.tgt);
      const homing = !(p.kind === 'shell' || p.kind === 'skull' || p.kind === 'bomb');
      if (t && homing) { p.tx = t.x; p.ty = t.y; }
      const k = Math.min(1, p.t / p.dur);
      p.x = p.sx + (p.tx - p.sx) * k; p.y = p.sy + (p.ty - p.sy) * k;
      const arc = p.kind === 'shell' || p.kind === 'skull' ? 3 : p.kind === 'arrow' ? 0.8 : 0;
      const tz = t ? (t.z || 0) : 0;
      p.z = (1 - k) * (p.z) + k * tz; p.z = (p.kind === 'bomb' ? 1 - k : 0.6 * (1 - k) + tz * k) + Math.sin(k * Math.PI) * arc;
      if (k >= 1) {
        this.projs.splice(i, 1);
        if (p.atk.splash) this.splash(p.tx, p.ty, p.atk, p.owner, p.mult, p.src);
        else if (t) { this.damage(t, p.atk.dmg * p.mult, p.atk.type, p.owner, p.src); this.fx.push({ kind: 'spark', x: t.x, y: t.y, t: 0, life: 0.25, c: p.kind === 'spit' || p.kind === 'voidbolt' ? '#7dffb0' : '#ffd27a', z: t.z }); }
        if (p.kind === 'firebolt' && this.rng.next() < 0.05) this.igniteNear(p.tx, p.ty, 0.8);
      }
    }
  }

  // zones (abilities, superweapons, weather) ------------------------------
  updateZones(dt: number) {
    for (let i = this.zones.length - 1; i >= 0; i--) {
      const z = this.zones[i]; z.t += dt;
      if (z.kind === 'swallow') {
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
  updateFire(dt: number) {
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
      if (this.event.t >= this.event.life) { this.onEvent('eventend', this.event); this.event = null; this.nextEventT = this.time + (this.mut.chaosWeather ? 60 : 150) + Math.random() * 60; }
    } else if (this.time >= this.nextEventT - 10 && !(this as any)._warned) {
      (this as any)._warned = true; this.onEvent('eventwarn', { kind: this.eventOrder[this.eventIdx % this.eventOrder.length] });
    } else if (this.time >= this.nextEventT) {
      (this as any)._warned = false;
      const kind = this.eventOrder[this.eventIdx++ % this.eventOrder.length];
      const names: Record<string, string> = { eclipse: 'Blood Eclipse', storm: 'Thunderstorm', aurora: 'Aurora of Dawn', fog: 'Creeping Fog', starfall: 'Starfall' };
      this.event = { name: names[kind], kind, t: 0, life: kind === 'storm' ? 70 : 60 };
      this.lightningT = 3;
      this.onEvent('eventstart', this.event);
      this.lightTimer = 0;
    }
    if (!this.leviathanSpawned && this.time >= 15 * 60) {
      this.leviathanSpawned = true;
      // find deep water near middle of strait
      let best = -1, bd = 1e9;
      for (let i = 0; i < N * N; i++) if (this.terrain[i] === T_WATER) { const x = i % N, y = (i / N) | 0; const d = Math.hypot(x - 92, y - 35); if (d < bd) { bd = d; best = i; } }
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
      this.near(e.x, e.y, 10, t => { if (t.owner >= 0 && t.owner < 2) { const d = this.distTo(e, t); if (d < 9 && d < bd) { bd = d; best = t; } } });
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
      for (let k = 0; k < 30; k++) { const x = Math.random() * N, y = Math.random() * N; const i = this.tileOf(x, y); if (this.terrain[i] === T_WATER && Math.abs(x + y - (N - 1)) < 20) { e.order = { type: 'move', x, y }; e.path = undefined; break; } }
    }
  }
  updateFx(dt: number) {
    for (let i = this.fx.length - 1; i >= 0; i--) { const f = this.fx[i]; f.t += dt; if (f.t >= f.life) this.fx.splice(i, 1); }
    this.shake *= Math.pow(0.02, dt);
  }
}

function formation(n: number): [number, number][] {
  const out: [number, number][] = [];
  if (n === 1) return [[0, 0]];
  const cols = Math.ceil(Math.sqrt(n)); const sp = 0.85;
  for (let k = 0; k < n; k++) { const r = Math.floor(k / cols), c = k % cols; out.push([(c - (cols - 1) / 2) * sp, (r - (Math.ceil(n / cols) - 1) / 2) * sp]); }
  return out;
}
