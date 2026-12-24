// The shape of the map as the GAME RULES see it: one record, written once at map generation, read by every rule (sight, damage,
// line of fire, slope speed, morale, where you can build, AI placement). How the terrain is DRAWN (surface.ts mesh heights, cliff walls,
// textures) is worked out from this record and never read back by the rules, so a new look can't change how the game plays.
//
// Per tile:
//  level  0..3, the terrace the tile is on (water is 0)
//  kind   what the tile is: open ground, cliff, ramp (the slope between two levels), water, natural rock; CAVE is reserved for later
//  grade  the rule height in levels: whole numbers on flat terraces, in-between only on ramps (smooth, so slope speed eases in)
//  rampUp for ramp tiles, the uphill direction 1..8 (E, SE, S, SW, W, NW, N, NE), 0 elsewhere
//  floor  0 = the surface. Reserved for underground caves (every tile is 0 for now)
import { N, T_WATER, T_SHALLOW, T_BRIDGE, T_ROCK } from './map';

export const K_OPEN = 0, K_CLIFF = 1, K_RAMP = 2, K_WATER = 3, K_ROCK = 4, K_CAVE = 5;
/** how far from a whole level a tile's grade must be to count as a ramp */
export const RAMP_EPS = 0.12;
const DIRS: [number, number][] = [[1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1], [0, -1], [1, -1]];

export class Terrain {
  readonly level: Uint8Array; readonly kind: Uint8Array; readonly rampUp: Uint8Array; readonly floor: Uint8Array;
  /** cliff tiles and their material (1 stone, 2 earth bluff, 3 chalk), 0 elsewhere: the drawing uses the material */
  readonly cliff: Uint8Array;
  constructor(readonly grade: Float32Array, terrain: Uint8Array, cliff: Uint8Array) {
    const n = N * N; this.cliff = cliff;
    this.level = new Uint8Array(n); this.kind = new Uint8Array(n); this.rampUp = new Uint8Array(n); this.floor = new Uint8Array(n);
    for (let i = 0; i < n; i++) {
      const t = terrain[i], wet = t === T_WATER || t === T_SHALLOW || t === T_BRIDGE, g = grade[i];
      this.level[i] = wet ? 0 : Math.max(0, Math.min(3, Math.round(g)));
      this.kind[i] = cliff[i] ? K_CLIFF : wet ? K_WATER : t === T_ROCK ? K_ROCK : Math.abs(g - Math.round(g)) > RAMP_EPS ? K_RAMP : K_OPEN;
    }
    for (let y = 1; y < N - 1; y++) for (let x = 1; x < N - 1; x++) {
      const i = y * N + x; if (this.kind[i] !== K_RAMP) continue;
      let best = 0, bd = 0; DIRS.forEach(([dx, dy], d) => { const j = (y + dy) * N + x + dx; if (this.kind[j] === K_CLIFF || this.kind[j] === K_WATER) return; const s = (grade[j] - grade[i]) / Math.hypot(dx, dy); if (s > best) { best = s; bd = d + 1; } });
      this.rampUp[i] = bd;
    }
  }
  private idx(x: number, y: number) { return Math.min(N - 1, Math.max(0, y | 0)) * N + Math.min(N - 1, Math.max(0, x | 0)); }
  /** The terrace (0..3) at a map point. Damage, sight, light and morale use this. */
  levelAt(x: number, y: number) { return this.level[this.idx(x, y)]; }
  /** Rule height in levels at a map point, blended between tile centres (flat on terraces, a smooth rise across ramps). */
  heightAt(x: number, y: number) {
    const fx = Math.min(N - 1.001, Math.max(0, x - 0.5)), fy = Math.min(N - 1.001, Math.max(0, y - 0.5)), ix = fx | 0, iy = fy | 0, ux = fx - ix, uy = fy - iy, g = this.grade, i = iy * N + ix;
    return (g[i] * (1 - ux) + g[i + 1] * ux) * (1 - uy) + (g[i + N] * (1 - ux) + g[i + N + 1] * ux) * uy;
  }
  /** Rise per tile walking from (x, y) in direction (dx, dy) (unit vector); 0 off ramps. Positive = uphill. */
  slope(x: number, y: number, dx: number, dy: number) {
    if (this.kind[this.idx(x, y)] !== K_RAMP) return 0;
    return this.heightAt(x + dx * 0.5, y + dy * 0.5) - this.heightAt(x - dx * 0.5, y - dy * 0.5);
  }
  /** Spread of rule height under a footprint of w x h tiles at (tx, ty): 0 = perfectly flat. */
  spread(tx: number, ty: number, w: number, h: number) {
    let lo = 99, hi = -99;
    for (let y = ty; y < ty + h; y++) for (let x = tx; x < tx + w; x++) { const g = this.grade[this.idx(x, y)]; if (g < lo) lo = g; if (g > hi) hi = g; }
    return hi - lo;
  }
}
