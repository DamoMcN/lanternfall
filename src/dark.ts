// Dark threats (test build): the swarm and the Taken, both AI-only, both owner 2.
// The swarm lives in holes scattered through the dark: a few packs always roam, a raid now and then,
// and under the Blood Moon (3 min) every hole floods out. The Taken hold three deep pits and snatch.
import type { Game, Ent } from './game';
import { isP } from './game';
import { N, SCALE, T_WATER, T_ROCK, T_SHALLOW } from './map';

export interface Hole { mouth?: boolean; x: number; y: number; kind: 'swarm' | 'cave' | 'pit'; deep?: boolean; sealed: boolean; open: number; guards: number[]; tallDone?: boolean; tallId?: number; dead?: boolean }

const SWARM_CAP = 360;
const BLOOD_PACK_EVERY = 40; // seconds between Blood Moon surges
/** Threat clock numbers (one place to tune). Each player is raided on their own clock, from a dark tile near their town. */
export const THREAT = {
  fullAt: 35 * 60,                // match time when the clock alone reaches 1.0
  gapA: 8 * 60, gapB: 3.5 * 60,   // seconds between raids at threat 0 and 1
  sizeA: 15, sizeB: 80,           // raid size at threat 0 and 1
  warn: 22,                       // seconds between the warning ping and the pack arriving
  spawnMin: 15, spawnMax: 25,     // spawn distance from the target, in tiles
  heatPerBldg: 0.000001, heatPerFight: 0.000006, heatPerEdge: 0.00002, // /s: how much your size, noise and outposts add
  smothererAt: 0.5, smothererMax: 3, // threat where Smotherer darkness starts creeping in, and how many patches per raid at most
  smoCreep: 0.55, smoR0: 2.5, smoR1: 5.5, smoHp: 220, smoDps: 5, // creep speed (tiles/s), radius while young and grown, health, damage per defending unit per second
  snuffSec: 12, relightSec: 10, // seconds for the darkness to put a lamp out, and to recover after
  grinnerAt: 0.4, huskAt: 0.8,    // threat where Taken start joining raids
};
export type Mood = 'calm' | 'uneasy' | 'hunted';
export interface Smother { id: number; x: number; y: number; r: number; hp: number; owner: number; age: number; tx?: number; ty?: number }
interface PendingRaid { t: number; sx: number; sy: number; tx: number; ty: number; n: number; owner: number; warned: boolean }

export interface Stalker { id: number; x: number; y: number; tx: number; ty: number; life: number; tgt: number; busy: number; pit: Hole }

export class Dark {
  stalkers: Stalker[] = []; stalkT = 0; sid = 1;
  holes: Hole[] = [];
  roamers: number[][] = []; // packs of ids
  raidT: Record<number, number> = {}; // per player: seconds until that player's next raid (first around minute 8-10)
  smoth: Smother[] = []; anySnuff = false;
  heat = 0; pending: PendingRaid[] = []; lastHit: Record<number, number> = {};
  surgeT = 0; wasMoon = false; pitT = 0; roamT = 0;
  constructor(public g: Game) { this.place(); }

  free(x: number, y: number) {
    const g = this.g; if (x < 4 || y < 4 || x >= N - 4 || y >= N - 4) return false;
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      const i = (y + dy) * N + (x + dx), t = g.terrain[i];
      if (t === T_WATER || t === T_ROCK || t === T_SHALLOW || g.trees[i] > 0 || g.occ[i]) return false;
    }
    return true;
  }
  // a cave mouth: rock behind it (up-left on screen), open ground in front for the swarm to pour out
  mouthOk(x: number, y: number) {
    const g = this.g; if (x < 5 || y < 5 || x >= N - 5 || y >= N - 5) return false;
    const R = (dx: number, dy: number) => g.terrain[(y + dy) * N + x + dx] === T_ROCK;
    const back = +R(-1, -1) + +R(-1, 0) + +R(0, -1);
    if (back < 2) return false;
    for (const [dx, dy] of [[0, 0], [1, 0], [0, 1], [1, 1]]) { const i = (y + dy) * N + x + dx, t = g.terrain[i]; if (t === T_WATER || t === T_ROCK || t === T_SHALLOW || g.trees[i] > 0 || g.occ[i]) return false; }
    return true;
  }
  place() {
    const g = this.g, r = g.rng, s = g.starts;
    const dStart = (x: number, y: number) => Math.min(...s.map(st => Math.hypot(x - st.x, y - st.y)));
    const spaced = (x: number, y: number, d: number) => this.holes.every(h => Math.hypot(h.x - x, h.y - y) >= d);
    const tryPlace = (kind: Hole['kind'], minStart: number, gap: number, score?: (x: number, y: number) => number, mouth = false) => {
      let best: [number, number] | null = null, bs = -1e9;
      for (let k = 0; k < (mouth ? 4000 : score ? 600 : 200) * SCALE; k++) {
        const x = r.int(5, N - 6), y = r.int(5, N - 6);
        if (!(mouth ? this.mouthOk(x, y) : this.free(x, y)) || dStart(x, y) < minStart || !spaced(x, y, gap)) continue;
        const sc = score ? score(x, y) : 0; if (!score) { best = [x, y]; break; }
        if (sc > bs) { bs = sc; best = [x, y]; }
      }
      if (best) this.holes.push({ x: best[0] + 0.5, y: best[1] + 0.5, kind, sealed: false, open: 0, guards: [], mouth });
      return !!best;
    };
    // the great cave: as central as possible, between the two bases
    const mx = (s[0].x + s[1].x) / 2, my = (s[0].y + s[1].y) / 2;
    if (!tryPlace('cave', 24, 0, (x, y) => -Math.hypot(x - mx, y - my), true)) tryPlace('cave', 24, 0, (x, y) => -Math.hypot(x - mx, y - my));
    // Taken pits: deepest dark, far from both bases and from each other
    // bigger maps (3x since 2026-12-16) get more pits and caves, spread further apart
    for (let k = 0; k < Math.max(3, Math.round(2 * SCALE)); k++) tryPlace('pit', Math.max(30, 20 * SCALE), Math.max(26, 17 * SCALE), (x, y) => dStart(x, y) + Math.min(...this.holes.map(h => Math.hypot(h.x - x, h.y - y))) * 0.5 + r.next() * 6);
    const pits = this.holes.filter(h => h.kind === 'pit');
    if (pits.length) pits.reduce((a, b) => dStart(a.x, a.y) > dStart(b.x, b.y) ? a : b).deep = true;
    // swarm holes: ~10 scattered through the dark
    // swarm: most come out of caves in the rock faces, a few out of holes in open ground
    const sw = Math.max(1, Math.round(SCALE * 0.8));
    for (let k = 0; k < 7 * sw; k++) tryPlace('swarm', 20 * sw, 13 * sw, undefined, true);
    while (this.holes.filter(h => h.kind === 'swarm').length < 10 * sw) if (!tryPlace('swarm', 20 * sw, 13 * sw)) break;
  }

  spawn(key: string, x: number, y: number): Ent {
    const e = this.g.spawnUnit(2, key, x + (Math.random() - 0.5) * 2.6, y + (Math.random() - 0.5) * 2.6);
    return e;
  }
  swarmCount() { let n = 0; for (const e of this.g.list) if (!e.dead && e.owner === 2 && e.key === 'angler') n++; return n; }
  // a point in the dark to wander to
  darkPoint(nx: number, ny: number, R: number) {
    const g = this.g;
    for (let k = 0; k < 20; k++) {
      const x = Math.floor(nx + (Math.random() - 0.5) * 2 * R), y = Math.floor(ny + (Math.random() - 0.5) * 2 * R);
      if (x < 2 || y < 2 || x >= N - 2 || y >= N - 2) continue; const i = y * N + x;
      if (g.terrain[i] === T_WATER || g.terrain[i] === T_ROCK || g.trees[i] > 0 || g.eff[i] > 0.15) continue;
      return { x: x + 0.5, y: y + 0.5 };
    }
    return null;
  }
  // the most tempting weak light near a hole: lamp posts and outlying player buildings/workers
  raidTarget(h: Hole): { x: number; y: number } | null {
    const g = this.g; let best: Ent | null = null, bd = 1e9;
    for (const e of g.list) {
      if (e.dead || !isP(e.owner)) continue;
      let d = Math.hypot(e.x - h.x, e.y - h.y);
      if (e.kind === 'bldg') { if (e.b!.role === 'light') d -= 8; else if (e.b!.role === 'hq') d += 25; }
      else if (e.kind === 'unit') { if (!e.u!.worker) continue; d += 4; } else continue;
      if (d < bd) { bd = d; best = e; }
    }
    return best ? { x: best.x, y: best.y } : null;
  }
  /** 0 at the start, 1 about minute 35, higher if you are big, noisy or spread out. */
  threat() { return Math.min(1.6, this.g.time / THREAT.fullAt + this.heat); }
  heatTick(dt: number) {
    const g = this.g; let b = 0, fight = 0, edge = 0; const hqs: Record<number, Ent[]> = {};
    for (const e of g.list) {
      if (e.dead || !isP(e.owner)) continue;
      if (e.kind === 'bldg' && e.built) { b++; if (e.b!.role === 'hq') (hqs[e.owner] ||= []).push(e); }
      else if (e.kind === 'unit' && e.tgt) fight++;
    }
    for (const e of g.list) if (!e.dead && e.kind === 'bldg' && e.built && isP(e.owner) && e.b!.role !== 'hq') { const h = hqs[e.owner]; if (h && h.every(q => Math.hypot(q.x - e.x, q.y - e.y) > 18)) edge++; }
    this.heat = Math.min(0.4, this.heat + dt * (b * THREAT.heatPerBldg + Math.min(fight, 30) * THREAT.heatPerFight + edge * THREAT.heatPerEdge));
  }
  /** Raid one player's town from a dark, unseen tile near it; the pack arrives after the warning. Every player has their own clock. */
  planRaid(th: number, owner: number) {
    const g = this.g, mine = g.list.filter(e => !e.dead && e.kind === 'bldg' && e.built && e.owner === owner && e.b!.role === 'hq');
    if (!mine.length) return;
    if (SWARM_CAP - this.swarmCount() < 10) { this.raidT[owner] = 30; return; } // swarm at its cap: no warning for a raid that can't spawn, try again soon
    const town = mine[Math.floor(Math.random() * mine.length)];
    // often hit an outlying building of that player first, not the hall
    const outs = g.list.filter(e => !e.dead && e.kind === 'bldg' && e.built && e.owner === town.owner && e.b!.role !== 'hq' && Math.hypot(e.x - town.x, e.y - town.y) > 8);
    const tgt = outs.length && Math.random() < 0.6 ? outs[Math.floor(Math.random() * outs.length)] : town;
    // the spawn must be on the same walkable ground as the target (not across water, behind cliffs or inside walls)
    const lab = g.regions('ground'); const want = new Set<number>();
    for (let dy = -3; dy <= 3; dy++) for (let dx = -3; dx <= 3; dx++) { const x = Math.floor(tgt.x) + dx, y = Math.floor(tgt.y) + dy; if (x >= 0 && y >= 0 && x < N && y < N && lab[y * N + x] >= 0) want.add(lab[y * N + x]); }
    let sp: { x: number; y: number } | null = null;
    for (let k = 0; k < 80 && !sp; k++) {
      const a = Math.random() * Math.PI * 2, r = THREAT.spawnMin + Math.random() * (THREAT.spawnMax - THREAT.spawnMin);
      const x = Math.floor(tgt.x + Math.cos(a) * r), y = Math.floor(tgt.y + Math.sin(a) * r);
      if (x < 3 || y < 3 || x >= N - 3 || y >= N - 3) continue; const i = y * N + x;
      if (g.terrain[i] === T_WATER || g.terrain[i] === T_ROCK || g.trees[i] > 0 || g.eff[i] > 0.12 || g.vis[i] || !want.has(lab[i])) continue;
      sp = { x: x + 0.5, y: y + 0.5 };
    }
    if (!sp) { const o = this.holes.filter(h => h.kind !== 'pit' && !h.sealed); if (!o.length) return; const h = o.reduce((a, b) => Math.hypot(a.x - tgt.x, a.y - tgt.y) < Math.hypot(b.x - tgt.x, b.y - tgt.y) ? a : b); sp = { x: h.x, y: h.y }; }
    const n = Math.round(THREAT.sizeA + (THREAT.sizeB - THREAT.sizeA) * Math.min(1, th));
    // the warning only comes if the player has spotted a Watcher at their edge: it turns towards the dark when something is coming
    const warned = g.watchers.warns(tgt.owner);
    this.pending.push({ t: THREAT.warn, sx: sp.x, sy: sp.y, tx: tgt.x, ty: tgt.y, n, owner: tgt.owner, warned });
    if (warned) { this.lastHit[tgt.owner] = g.time; g.onEvent('swarmraid', { x: tgt.x, y: tgt.y, owner: tgt.owner }); g.onEvent('watcherwarn', { owner: tgt.owner }); }
  }
  spawnRaid(r: PendingRaid) {
    const th = this.threat(), cap = Math.max(0, SWARM_CAP - this.swarmCount());
    for (let k = 0; k < Math.min(r.n, cap); k++) {
      const q = Math.random(), key = th > THREAT.huskAt && q < 0.06 ? 'tkhusk' : th > THREAT.grinnerAt && q < 0.2 ? 'tkgrinner' : 'angler';
      const e = this.spawn(key, r.sx, r.sy); (e as any).raider = true;
      if (key === 'angler') (e as any).swarm = true; else (e as any).taken = true;
      e.order = { type: 'amove', x: r.tx + (Math.random() - 0.5) * 3, y: r.ty + (Math.random() - 0.5) * 3 };
    }
    // late raids bring Smotherer darkness: a patch of ink that creeps in from the dark edge toward the nearest lamp and quenches it
    if (th > THREAT.smothererAt) {
      const k = Math.min(THREAT.smothererMax, 1 + Math.floor((th - THREAT.smothererAt) * 4));
      const room = Math.max(0, 2 - this.smoth.filter(m => m.owner === r.owner).length); // at most 2 patches per player at once
      for (let i = 0; i < Math.min(k, room); i++) this.smoth.push({ id: this.sid++, x: r.sx + (Math.random() - 0.5) * 4, y: r.sy + (Math.random() - 0.5) * 4, r: THREAT.smoR0, hp: THREAT.smoHp, owner: r.owner, age: 0 });
      if (r.warned) this.g.onEvent('smotherer', { x: r.tx, y: r.ty, owner: r.owner });
    }
  }
  /** Smotherer darkness: creeps toward the nearest lit building, grows as it goes, drains what it touches. Your units standing in it (and Solar Flare) wear it down. Game.computeLight stamps each patch as darkness. */
  updateSmotherers(dt: number) {
    const g = this.g; if (!this.smoth.length && !this.anySnuff) return;
    const lamps = g.list.filter(e => !e.dead && e.kind === 'bldg' && e.built && isP(e.owner) && e.b!.light);
    const touched = new Set<number>(); let hurt = false;
    for (const sm of this.smoth) {
      sm.age += dt; sm.r = Math.min(THREAT.smoR1, THREAT.smoR0 + sm.age * 0.05);
      let best: Ent | null = null, bd = 1e9;
      for (const l of lamps) { const d = Math.hypot(l.x - sm.x, l.y - sm.y); if (d < bd && (l.owner === sm.owner || !best)) { bd = d; best = l; } }
      if (best) { sm.tx = best.x; sm.ty = best.y; }
      if (best && bd > 0.5) { const st = Math.min(bd, THREAT.smoCreep * dt); sm.x += (best.x - sm.x) / bd * st; sm.y += (best.y - sm.y) / bd * st; }
      for (const l of lamps) if (Math.hypot(l.x - sm.x, l.y - sm.y) < sm.r * 0.7) { touched.add(l.id); const sn = Math.min(1, ((l as any).snuff || 0) + dt / THREAT.snuffSec); if (sn >= 1 && ((l as any).snuff || 0) < 1) g.onEvent('snuffed', { x: l.x, y: l.y, owner: l.owner }); (l as any).snuff = sn; hurt = true; }
      // defenders: player fighters standing in the dark patch burn it back
      let dps = 0; for (const e of g.list) if (!e.dead && e.kind === 'unit' && isP(e.owner) && !e.u!.worker && Math.hypot(e.x - sm.x, e.y - sm.y) < sm.r + 1) dps += THREAT.smoDps;
      for (const z of g.zones) if (z.kind === 'flare' && Math.hypot(z.x - sm.x, z.y - sm.y) < z.r + sm.r) dps += 40;
      sm.hp -= dps * dt;
    }
    this.smoth = this.smoth.filter(sm => sm.hp > 0 && sm.age < 600);
    for (const l of lamps) { const sn = (l as any).snuff || 0; if (sn > 0 && !touched.has(l.id)) (l as any).snuff = Math.max(0, sn - dt / THREAT.relightSec); }
    this.anySnuff = hurt || lamps.some(l => ((l as any).snuff || 0) > 0);
  }
  /** How hunted a player feels: shown beside the clock. */
  mood(owner: number): Mood {
    const g = this.g;
    if (this.pending.some(r => r.owner === owner && r.warned) || g.time - (this.lastHit[owner] ?? -1e9) < 75) return 'hunted';
    const th = this.threat();
    return th > 0.55 || (this.raidT[owner] ?? 1e9) < 60 ? 'uneasy' : 'calm';
  }
  sendPack(h: Hole, n: number, raid: boolean) {
    const tgt = raid ? this.raidTarget(h) : null; const ids: number[] = [];
    for (let k = 0; k < n; k++) {
      const e = this.spawn('angler', h.x, h.y); (e as any).swarm = true; (e as any).raider = raid; ids.push(e.id);
      if (tgt) e.order = { type: 'amove', x: tgt.x + (Math.random() - 0.5) * 3, y: tgt.y + (Math.random() - 0.5) * 3 };
    }
    h.open = 2.5;
    return ids;
  }

  update(dt: number) {
    const g = this.g, moon = g.event?.kind === 'eclipse';
    for (const h of this.holes) {
      if (h.open > 0) h.open -= dt;
      const lit = g.eff[Math.floor(h.y) * N + Math.floor(h.x)] > 0.45;
      if (h.kind !== 'pit' && !moon) h.sealed = lit; // lighting a hole seals it (until the next Blood Moon)
    }
    const open = this.holes.filter(h => h.kind !== 'pit' && !h.sealed);
    // Blood Moon: every hole floods out
    if (moon && !this.wasMoon) { this.surgeT = 4; for (const h of this.holes) if (h.kind !== 'pit' && h.sealed && Math.random() < 0.5) h.sealed = false; g.onEvent('swarmrise', {}); }
    if (!moon && this.wasMoon) { this.recall(); for (const o of this.g.pids) this.raidT[o] = Math.max(this.raidT[o] ?? 0, 120 + Math.random() * 90); } // jittered, so the players' raids don't all land on the same second // a breather after the Blood Moon before the next raid
    this.wasMoon = moon;
    if (moon) {
      this.surgeT -= dt;
      if (this.surgeT <= 0 && this.swarmCount() < SWARM_CAP) {
        this.surgeT = BLOOD_PACK_EVERY;
        const holes = open.filter(h => h.kind === 'cave').concat(open.filter(h => h.kind === 'swarm').sort(() => Math.random() - 0.5).slice(0, 4));
        const total = 55 + Math.floor(Math.random() * 30); let left = total;
        holes.forEach((h, i) => { const n = i === holes.length - 1 ? left : Math.min(left, Math.ceil(total / holes.length)); left -= n; if (n > 0) this.sendPack(h, n, true); });
      }
    } else {
      // the threat clock decides when each player is raided (own timers, so 4 players each get a 1v1 pace)
      const th = this.threat();
      for (const o of g.pids) {
        if (!g.players[o].alive) continue;
        if (this.raidT[o] === undefined) this.raidT[o] = 8 * 60 + Math.random() * 120;
        this.raidT[o] -= dt;
        if (this.raidT[o] <= 0) { this.raidT[o] = (THREAT.gapA + (THREAT.gapB - THREAT.gapA) * Math.min(1, th)) * (0.85 + Math.random() * 0.3); this.planRaid(th, o); }
      }
    }
    this.heatTick(dt);
    this.updateSmotherers(dt);
    for (const r of this.pending) r.t -= dt;
    for (const r of this.pending.filter(r => r.t <= 0)) this.spawnRaid(r);
    this.pending = this.pending.filter(r => r.t > 0);
    // roaming packs: always a few wandering the dark
    this.roamT -= dt;
    if (this.roamT <= 0) {
      this.roamT = 2;
      this.roamers = this.roamers.map(p => p.filter(id => g.get(id))).filter(p => p.length);
      const want = g.time < 6 * 60 ? 2 : g.time < 20 * 60 ? 3 : 4;
      if (this.roamers.length < want && open.length && Math.random() < 0.25) {
        const h = open[Math.floor(Math.random() * open.length)];
        this.roamers.push(this.sendPack(h, 8 + Math.floor(Math.random() * 8), false));
      }
      for (const p of this.roamers) {
        const lead = g.get(p[0])!; if (lead.tgt || (lead.order?.type !== 'idle' && lead.path && lead.path.length)) continue;
        const dst = this.darkPoint(lead.x, lead.y, 18) || this.darkPoint(open[0]?.x || lead.x, open[0]?.y || lead.y, 6); if (!dst) continue;
        for (const id of p) { const e = g.get(id); if (e && !e.tgt) e.order = { type: 'amove', x: dst.x + (Math.random() - 0.5) * 2, y: dst.y + (Math.random() - 0.5) * 2 }; e && (e.path = undefined); }
      }
      // raiders that finished their job wander back into the dark and join the roamers' habits
      for (const e of g.list) if (!e.dead && (e as any).raider && !moon && e.order?.type === 'idle' && !e.tgt) { (e as any).raider = false; const dst = this.darkPoint(e.x, e.y, 14); if (dst) e.order = { type: 'amove', x: dst.x, y: dst.y }; }
      // the dead swarm units hold on to their raid flag; a crawler back at its hole slips underground
      for (const e of g.list) if (!e.dead && (e as any).homing) { const h = (e as any).homing as Hole; if (Math.hypot(e.x - h.x, e.y - h.y) < 1.5) g.kill(e, -1, true); else if (e.order?.type === 'idle') e.order = { type: 'move', x: h.x, y: h.y }; }
    }
    this.updatePits(dt);
    this.updateStalkers(dt);
  }
  // the moon sets: survivors crawl back underground
  recall() {
    const g = this.g; const holes = this.holes.filter(h => h.kind !== 'pit');
    if (!holes.length) return;
    for (const e of g.list) {
      if (e.dead || e.owner !== 2 || e.key !== 'angler') continue;
      if (this.roamers.some(p => p.includes(e.id)) && Math.random() < 0.4) continue; // a few stay out
      const h = holes.reduce((a, b) => Math.hypot(a.x - e.x, a.y - e.y) < Math.hypot(b.x - e.x, b.y - e.y) ? a : b);
      (e as any).homing = h; (e as any).raider = false; e.tgt = undefined; e.order = { type: 'move', x: h.x, y: h.y }; e.path = undefined;
    }
    g.onEvent('swarmrecall', {});
  }
  // snatchers: unseen Taken that drift through the shadows after light. Stronger light pulls harder; Kitelights pull hardest.
  lure(e: Ent): number {
    const L = e.kind === 'unit' ? (e.u!.light || 0) : e.built ? (e.b!.light || 0) * 0.5 : 0;
    const base = e.kind === 'unit' ? 1 : 0;
    return (base + L * L * 0.5) * (e.kind === 'unit' && e.u!.domain === 'air' ? 2.5 : 1);
  }
  updateStalkers(dt: number) {
    const g = this.g;
    this.stalkT -= dt;
    if (this.stalkT <= 0) {
      this.stalkT = 1;
      const pits = this.holes.filter(h => h.kind === 'pit' && !h.dead);
      const want = Math.min(6, 3 + Math.floor(g.time / 600));
      // they come and go: sometimes one is out there, sometimes not
      if (pits.length && this.stalkers.length < want && Math.random() < 0.05) {
        const h = pits[Math.floor(Math.random() * pits.length)];
        this.stalkers.push({ id: this.sid++, x: h.x, y: h.y, tx: h.x, ty: h.y, life: 90 + Math.random() * 120, tgt: 0, busy: 0, pit: h });
      }
      for (const s of this.stalkers) {
        // pick the most alluring light within reach (with a little randomness so they don't all pile on one)
        let best: Ent | null = null, bs = 0;
        for (const e of g.list) {
          if (e.dead || !isP(e.owner) || (e.kind !== 'unit' && e.kind !== 'bldg')) continue;
          const d = Math.hypot(e.x - s.x, e.y - s.y); if (d > 70) continue;
          const sc = this.lure(e) / (d + 6) * (e.id === s.tgt ? 1.4 : 1) * (0.8 + Math.random() * 0.4);
          if (sc > bs) { bs = sc; best = e; }
        }
        if (!best || s.life <= 0) { s.tgt = 0; s.tx = s.pit.x; s.ty = s.pit.y; continue; }
        s.tgt = best.id;
        // wait just outside the light around it, on the side nearest the stalker
        const a = Math.atan2(s.y - best.y, s.x - best.x); let r = 1.5;
        while (r < 14) { const x = best.x + Math.cos(a) * r, y = best.y + Math.sin(a) * r; if (x < 1 || y < 1 || x >= N - 1 || y >= N - 1) break; if (g.eff[Math.floor(y) * N + Math.floor(x)] < 0.12) break; r += 0.5; }
        s.tx = best.x + Math.cos(a) * r + (Math.random() - 0.5) * 1.5; s.ty = best.y + Math.sin(a) * r + (Math.random() - 0.5) * 1.5;
      }
    }
    for (const s of this.stalkers) {
      s.life -= dt; if (s.busy > 0) s.busy -= dt;
      const dx = s.tx - s.x, dy = s.ty - s.y, d = Math.hypot(dx, dy); if (d < 0.1) continue;
      const step = Math.min(d, 3.4 * dt), nx = s.x + dx / d * step, ny = s.y + dy / d * step;
      if (g.eff[Math.floor(ny) * N + Math.floor(nx)] > 0.3 && g.eff[Math.floor(s.y) * N + Math.floor(s.x)] <= 0.3) continue; // never step into real light
      s.x = nx; s.y = ny;
    }
    // out of time and back home: gone underground
    this.stalkers = this.stalkers.filter(s => !(s.life <= 0 && Math.hypot(s.x - s.pit.x, s.y - s.pit.y) < 1.5) && !s.pit.dead);
  }
  /** A snatcher close enough to grab this unit, if any. */
  stalkerNear(e: Ent, r = 4): Stalker | null {
    let best: Stalker | null = null, bd = r;
    for (const s of this.stalkers) { if (s.busy > 0) continue; const d = Math.hypot(s.x - e.x, s.y - e.y); if (d < bd) { bd = d; best = s; } }
    return best;
  }
  updatePits(dt: number) {
    const g = this.g; this.pitT -= dt;
    if (this.pitT > 0) return; this.pitT = 3;
    for (const h of this.holes) {
      if (h.kind !== 'pit' || h.dead) continue;
      h.guards = h.guards.filter(id => g.get(id));
      // a strong flying light nearby lures the pit's Taken away from home
      let kite: Ent | null = null, kd = 16;
      for (const e of g.list) if (!e.dead && isP(e.owner) && e.kind === 'unit' && e.u!.domain === 'air' && (e.u!.light || 0) >= 8) { const d = Math.hypot(e.x - h.x, e.y - h.y); if (d < kd) { kd = d; kite = e; } }
      for (const id of h.guards) { const e = g.get(id)!; if (!e.home) continue;
        if (kite) { const k = Math.min(1, 8 / Math.max(1, kd)), j = (id % 5) - 2; const nx = h.x + (kite.x - h.x) * k + j * 0.6, ny = h.y + (kite.y - h.y) * k - j * 0.6; if (Math.hypot(nx - e.home.x, ny - e.home.y) > 1.5) { e.home = { x: nx, y: ny }; if (!e.tgt) { e.order = { type: 'move', x: nx, y: ny }; e.path = undefined; } } }
        else if (Math.hypot(e.home.x - h.x, e.home.y - h.y) > 3) { e.home = { x: h.x + (Math.random() - 0.5) * 2, y: h.y + (Math.random() - 0.5) * 2 }; if (!e.tgt) e.order = { type: 'move', x: e.home.x, y: e.home.y }; } }
      if (h.tallId && !g.get(h.tallId) && h.tallDone) { h.dead = true; g.onEvent('pitsealed', { x: h.x, y: h.y }); continue; }
      const cap = 4;
      if (g.time < 1 || (h.guards.length < cap && Math.random() < (h.guards.length < 2 ? 0.15 : 0.035))) {
        const n = g.time < 1 ? 3 : 1;
        for (let k = 0; k < n; k++) {
          const key = h.guards.length % 3 === 2 ? 'tkhusk' : 'tkgrinner';
          const e = this.spawn(key, h.x, h.y); e.home = { x: e.x, y: e.y }; e.leash = true; (e as any).taken = true; h.guards.push(e.id);
        }
      }
      if (h.deep && !h.tallDone && g.time > 25 * 60) {
        h.tallDone = true; const e = this.spawn('tktall', h.x, h.y); e.home = { x: h.x, y: h.y }; e.leash = true; (e as any).taken = true; h.tallId = e.id;
        g.onEvent('tallone', { x: h.x, y: h.y });
      }
    }
  }
}
