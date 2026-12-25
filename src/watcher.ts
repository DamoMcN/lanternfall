// The Watcher: a very tall, thin manifestation of the dark that stands at the edge of a settlement's light,
// watches it, and relays what it sees (a small swarm raid aimed at the weakest lamp). It never fights and it
// always gets away: it can't be hurt, and the moment anything gets close it runs into the dark and is gone.
import type { Game, Ent } from './game';
import { isP } from './game';
import { N, T_WATER } from './map';

type Phase = 'come' | 'watch' | 'flee';
interface W { id: number; owner: number; town: Ent; px: number; py: number; ph: Phase; t: number; reports: number; tries: number; spotted?: boolean }

export const WATCHER = {
  firstAt: 5 * 60,        // earliest match time a Watcher shows up on its own: every Watcher is followed by a raid, none just stand there
  gapMin: 60, gapMax: 120, // seconds between new Watchers (until every player has one)
  perPlayer: 1, perPlayerLate: 2, lateAt: 15 * 60, // Watchers per player at once, and when the second is allowed
  reportFrom: 5 * 60,     // a Watcher always relays a pack once it has watched long enough
  reportAfter: 40,        // seconds of watching before it relays
  maxReports: 2,          // then it slips away on its own
  scare: 7,               // tiles: anything of a player's this close sends it running
  packBase: 10, packRand: 8, // pack size (plus 1 per 5 minutes of match time)
};

export class Watchers {
  list: W[] = []; spawnT = WATCHER.firstAt + Math.random() * 20;
  constructor(public g: Game) {}

  update(dt: number) {
    const g = this.g;
    this.spawnT -= dt;
    if (this.spawnT <= 0) {
      this.spawnT = WATCHER.gapMin + Math.random() * (WATCHER.gapMax - WATCHER.gapMin);
      if (g.time >= WATCHER.firstAt) this.spawn();
    }
    for (const w of this.list) this.step(w, dt);
    this.list = this.list.filter(w => { const e = g.get(w.id); return !!e && !e.dead; });
  }

  /** A twilight tile at the edge of the town's light, reached by walking out along a ray from its hall. */
  post(town: Ent): { px: number; py: number; ox: number; oy: number } | null {
    const g = this.g;
    for (let k = 0; k < 40; k++) {
      const a = Math.random() * Math.PI * 2; let r = 4;
      for (; r < 34; r += 0.5) { const x = town.x + Math.cos(a) * r, y = town.y + Math.sin(a) * r; if (x < 3 || y < 3 || x >= N - 3 || y >= N - 3) { r = 99; break; } if (g.eff[g.tileOf(x, y)] < 0.2) break; }
      if (r >= 34) continue;
      r = Math.max(4, r - 1.5); // a step inside the edge, in the twilight band where it can be seen
      const px = town.x + Math.cos(a) * r, py = town.y + Math.sin(a) * r, pi = g.tileOf(px, py);
      if (!g.passGround(pi) || g.terrain[pi] === T_WATER) continue;
      // arrive from further out in the dark
      for (let d = 18; d >= 8; d -= 2) {
        const ox = px + Math.cos(a) * d, oy = py + Math.sin(a) * d;
        if (ox < 3 || oy < 3 || ox >= N - 3 || oy >= N - 3) continue; const oi = g.tileOf(ox, oy);
        if (g.passGround(oi) && g.eff[oi] < 0.1 && !g.vis[oi]) return { px, py, ox, oy };
      }
    }
    return null;
  }

  spawn(only?: number) {
    const g = this.g;
    const towns = g.list.filter(e => !e.dead && e.kind === 'bldg' && e.built && isP(e.owner) && (only === undefined || e.owner === only) && e.b!.role === 'hq' && g.players[e.owner].alive);
    if (!towns.length) return;
    // each player has one Watcher at a time (two late in the match); lean towards towns not yet watched
    const cap = only !== undefined ? 99 : g.time >= WATCHER.lateAt ? WATCHER.perPlayerLate : WATCHER.perPlayer;
    const open = towns.filter(t => this.list.filter(w => w.owner === t.owner).length < cap); if (!open.length) return;
    const fresh = open.filter(t => !this.list.some(w => w.town === t)); const pool = fresh.length ? fresh : open;
    const town = pool[Math.floor(Math.random() * pool.length)];
    const p = this.post(town); if (!p) return;
    const e = g.spawnUnit(2, 'watcher', p.ox, p.oy); (e as any).untouchable = true;
    e.order = { type: 'move', x: p.px, y: p.py };
    this.list.push({ id: e.id, owner: town.owner, town, px: p.px, py: p.py, ph: 'come', t: 0, reports: 0, tries: 0 });
  }

  /** A raid is about to land on this player: put a Watcher where they will see it, on the side the pack comes from, at the dark edge near the building it is aimed at (it is the only clue they get). */
  lure(owner: number, tx: number, ty: number, sx: number, sy: number) {
    const g = this.g;
    const town = g.list.filter(e => !e.dead && e.kind === 'bldg' && e.built && e.owner === owner && e.b!.role === 'hq')
      .sort((a, b) => Math.hypot(a.x - tx, a.y - ty) - Math.hypot(b.x - tx, b.y - ty))[0]; if (!town) return;
    if (this.list.filter(w => w.owner === owner && w.ph !== 'flee').length >= 3) return;
    const base = Math.atan2(sy - ty, sx - tx);
    for (const da of [0, 0.3, -0.3, 0.6, -0.6, 0.9, -0.9]) {
      const a = base + da; let r = 2.5;
      for (; r < 16; r += 0.5) if (g.eff[g.tileOf(tx + Math.cos(a) * r, ty + Math.sin(a) * r)] < 0.2) break;
      r = Math.min(9, Math.max(3, r - 1.2)); // just inside the edge, close enough to the building to be in its sight
      const px = tx + Math.cos(a) * r, py = ty + Math.sin(a) * r; if (px < 3 || py < 3 || px >= N - 3 || py >= N - 3 || !g.passGround(g.tileOf(px, py)) || g.terrain[g.tileOf(px, py)] === T_WATER) continue;
      if (this.list.some(o => o.owner === owner && Math.hypot(o.px - px, o.py - py) < 6)) return; // one is already standing there
      let ox = px, oy = py; for (let d = 12; d >= 6; d -= 2) { const x = px + Math.cos(a) * d, y = py + Math.sin(a) * d; if (x >= 3 && y >= 3 && x < N - 3 && y < N - 3 && g.passGround(g.tileOf(x, y))) { ox = x; oy = y; break; } }
      const e = g.spawnUnit(2, 'watcher', ox, oy); (e as any).untouchable = true; e.order = { type: 'move', x: px, y: py };
      this.list.push({ id: e.id, owner, town, px, py, ph: 'come', t: 0, reports: 0, tries: 0 }); return;
    }
  }

  /** Anything of a player's close enough to scare it. */
  scared(e: Ent): boolean {
    const g = this.g, r2 = WATCHER.scare * WATCHER.scare;
    for (const o of g.list) {
      if (o.dead || !isP(o.owner) || o.kind !== 'unit' || o.u!.worker) continue; // workers going about their day do not scare it
      const dx = o.x - e.x, dy = o.y - e.y; if (dx * dx + dy * dy < r2) return true;
    }
    return false;
  }

  flee(w: W, e: Ent) {
    const g = this.g; w.ph = 'flee'; w.t = 0; e.spdMult = 2.4; (e as any).wph = 'flee';
    const base = Math.atan2(e.y - w.town.y, e.x - w.town.x);
    for (let k = 0; k < 20; k++) {
      const a = base + (Math.random() - 0.5) * 1.2, d = 26 + Math.random() * 10, x = e.x + Math.cos(a) * d, y = e.y + Math.sin(a) * d;
      if (x < 3 || y < 3 || x >= N - 3 || y >= N - 3) continue; if (!g.passGround(g.tileOf(x, y))) continue;
      e.tgt = undefined; e.order = { type: 'move', x, y }; e.path = undefined; return;
    }
    e.order = { type: 'move', x: e.x + Math.cos(base) * 12, y: e.y + Math.sin(base) * 12 }; e.path = undefined;
  }

  step(w: W, dt: number) {
    const g = this.g, e = g.get(w.id); if (!e || e.dead) return;
    e.hp = e.maxHp; w.t += dt;
    if (w.town.dead || !g.players[w.owner].alive) { if (w.ph !== 'flee') this.flee(w, e); }
    if (w.ph === 'come') {
      (e as any).wph = 'come';
      if (this.scared(e)) { this.flee(w, e); return; }
      if (Math.hypot(e.x - w.px, e.y - w.py) < 1.2) { w.ph = 'watch'; w.t = 0; e.order = { type: 'idle' }; e.path = undefined; (e as any).wph = 'watch'; g.onEvent('watcherspot', { owner: w.owner, x: e.x, y: e.y }); }
      else if (e.order?.type === 'idle' || (!e.path?.length && w.t > 4)) { if (++w.tries > 4) { this.flee(w, e); return; } e.order = { type: 'move', x: w.px, y: w.py }; e.path = undefined; w.t = 0; }
    } else if (w.ph === 'watch') {
      e.order = { type: 'idle' }; e.facing = Math.atan2(w.town.y - e.y, w.town.x - e.x);
      if (g.vis[g.tileOf(e.x, e.y)]) w.spotted = true; // the player has laid eyes on it (and so would get its warning)
      if (this.scared(e)) { this.flee(w, e); return; }
      if (w.t >= WATCHER.reportAfter && g.time >= WATCHER.reportFrom) { w.t = 0; w.reports++; this.report(w, e); if (w.reports >= WATCHER.maxReports) this.flee(w, e); }
    } else {
      // running: gone once it is far from every player's unit and out of the light, or after a while
      let near = 1e9; for (const o of g.list) if (!o.dead && isP(o.owner) && o.kind === 'unit') near = Math.min(near, Math.hypot(o.x - e.x, o.y - e.y));
      const vis = g.vis[g.tileOf(e.x, e.y)];
      if ((near > 16 && !vis) || w.t > 14 || (e.order?.type === 'idle' && w.t > 2)) g.kill(e, -1, true);
    }
  }

  /** It relays what it saw: a small pack comes out of the nearest open hole and heads for that player's weakest lamp. */
  report(w: W, e: Ent) {
    const g = this.g, dk = g.dark;
    const holes = dk.holes.filter(h => h.kind !== 'pit' && !h.sealed); if (!holes.length) return;
    const h = holes.reduce((a, b) => Math.hypot(a.x - e.x, a.y - e.y) < Math.hypot(b.x - e.x, b.y - e.y) ? a : b);
    // weakest lamp: a light building far from the hall, else any building
    let tgt: Ent | null = null, bs = -1e9;
    for (const o of g.list) {
      if (o.dead || o.owner !== w.owner || o.kind !== 'bldg' || !o.built) continue;
      const s = (o.b!.role === 'light' ? 10 : 0) + Math.hypot(o.x - w.town.x, o.y - w.town.y) * 0.3 - (o.hp / o.maxHp) * 2 - Math.hypot(o.x - h.x, o.y - h.y) * 0.05;
      if (s > bs) { bs = s; tgt = o; }
    }
    if (!tgt) return;
    const n = Math.min(Math.max(0, 360 - dk.swarmCount()), WATCHER.packBase + Math.floor(Math.random() * WATCHER.packRand) + Math.floor(g.time / 300)); // respect the swarm cap
    for (let k = 0; k < n; k++) {
      const a = dk.spawn('angler', h.x, h.y); (a as any).swarm = true; (a as any).raider = true;
      a.order = { type: 'amove', x: tgt.x + (Math.random() - 0.5) * 3, y: tgt.y + (Math.random() - 0.5) * 3 };
    }
    h.open = 2.5;
    if (g.vis[g.tileOf(e.x, e.y)]) w.spotted = true;
    if (w.spotted) g.onEvent('watcherreport', { owner: w.owner, x: tgt.x, y: tgt.y, wx: e.x, wy: e.y }); // no message about a Watcher the player never saw
  }
}
