// The shape of the ground. Shared by the game rules (speed, damage, sight) and the renderer (where things are drawn,
// where a click lands), so everything agrees about the same hillside.
//
// grade: one height per tile, 0..3 "levels". Heights live on the tile CORNERS (vertex grid, N+1 by N+1) and every tile is
// split into two triangles along one diagonal, exactly like the mesh the graphics card draws, so a sprite standing on
// the ground sits exactly on the drawn surface.
import { N, T_WATER, T_SHALLOW, T_BRIDGE } from './map';
import { cliffWalls, type CliffWall } from './cliffwall';

/** Screen pixels one level of height lifts the ground at zoom 1. */
export const LIFT = 24;

export class Surface {
  readonly n: number; readonly V: number;
  /** corner heights, (n+1) x (n+1) */
  readonly hv: Float32Array;
  /** whole-number level per tile for combat and tooltips (0..3) */
  readonly level: Uint8Array;
  /** lifted: false while the graphics card isn't drawing hills (canvas fallback): everything then renders flat */
  /** CLIFF: extra drop (in levels) added to each side of a cliff band, so the face stands taller than the slope under it */
  constructor(readonly grade: Float32Array, terrain: Uint8Array, readonly cliff: Uint8Array = new Uint8Array(grade.length)) {
    const n = this.n = N, V = this.V = N + 1;
    this.hv = new Float32Array(V * V); this.level = new Uint8Array(n * n);
    const flat = (t: number) => t === T_WATER || t === T_SHALLOW || t === T_BRIDGE;
    for (let i = 0; i < n * n; i++) this.level[i] = flat(terrain[i]) ? 0 : Math.max(0, Math.min(3, Math.round(grade[i])));
    const CLIFF = 0.3;
    for (let y = 0; y <= n; y++) for (let x = 0; x <= n; x++) {
      let sum = 0, cnt = 0, low = false, cl = 0, sumAll = 0, cntAll = 0;
      for (let oy = -1; oy <= 0; oy++) for (let ox = -1; ox <= 0; ox++) {
        const tx = x + ox, ty = y + oy; if (tx < 0 || ty < 0 || tx >= n || ty >= n) continue;
        const i = ty * n + tx; if (flat(terrain[i])) low = true; sumAll += grade[i]; cntAll++;
        if (cliff[i]) cl++; else { sum += grade[i]; cnt++; }
      }
      // a corner that touches water or a bridge deck stays at water level, so shores run down to the water and water stays flat.
      // Cliff tiles don't count: the face between two shelves runs from the high shelf's height to the low shelf's.
      let h = low || !cntAll ? 0 : cnt ? sum / cnt : sumAll / cntAll;
      if (!low && cl >= 2 && cnt) {
        // is this corner on the high or the low side of the band? compare with the ground a little further out
        let m = 0, mc = 0; for (let oy = -2; oy <= 1; oy++) for (let ox = -2; ox <= 1; ox++) { const tx = x + ox, ty = y + oy; if (tx < 0 || ty < 0 || tx >= n || ty >= n) continue; const i = ty * n + tx; if (!cliff[i]) { m += grade[i]; mc++; } }
        const mid = mc ? m / mc : h; const k = (cl - 1) / 3; if (h > mid + 0.02) h += CLIFF * k; else if (h < mid - 0.02) h -= CLIFF * k; // fades out towards the ends of a band
      }
      this.hv[y * V + x] = h < 0 ? 0 : h;
    }
    // round off the tile staircase along a cliff: corners next to a cliff tile (and not pinned to water level) move halfway to the mean of their 8 neighbours,
    // so a ledge that runs diagonally across the tile grid draws as one diagonal line, not a row of steps
    { const src = this.hv.slice(), at = (x: number, y: number) => src[Math.min(V - 1, Math.max(0, y)) * V + Math.min(V - 1, Math.max(0, x))];
      for (let y = 0; y < V; y++) for (let x = 0; x < V; x++) {
        const i = y * V + x; if (src[i] <= 0) continue;
        let near = false; for (let oy = -1; oy <= 0 && !near; oy++) for (let ox = -1; ox <= 0; ox++) { const tx = x + ox, ty = y + oy; if (tx >= 0 && ty >= 0 && tx < n && ty < n && cliff[ty * n + tx]) { near = true; break; } }
        if (!near) continue;
        let m = 0; for (let oy = -1; oy <= 1; oy++) for (let ox = -1; ox <= 1; ox++) if (ox || oy) m += at(x + ox, y + oy);
        this.hv[i] = src[i] * 0.5 + (m / 8) * 0.5;
      } }
    // corners INSIDE a cliff band (all four tiles round them are cliff) take the height of the band's top, so the band is a flat rock shelf
    // and the whole drop happens in its last row, where the vertical wall stands (see cliffwall.ts). No walkable tile touches these corners.
    { const src = this.hv.slice(), inner = (x: number, y: number) => x > 0 && y > 0 && x < n && y < n && cliff[(y - 1) * n + x - 1] > 0 && cliff[(y - 1) * n + x] > 0 && cliff[y * n + x - 1] > 0 && cliff[y * n + x] > 0;
      for (let y = 1; y < n; y++) for (let x = 1; x < n; x++) {
        if (!inner(x, y)) continue;
        let top = src[y * V + x]; for (let oy = -1; oy <= 1; oy++) for (let ox = -1; ox <= 1; ox++) { const xx = x + ox, yy = y + oy; if (xx < 0 || yy < 0 || xx > n || yy > n || inner(xx, yy)) continue; top = Math.max(top, src[yy * V + xx]); }
        this.hv[y * V + x] = top;
      } }
    // never steeper than 0.6 per tile along either axis, even where a shore pins corners to 0 (pull heights down towards the pins);
    // the faces of cliffs are the one exception
    const hv = this.hv, M = 0.6, cl = (tx: number, ty: number) => tx >= 0 && ty >= 0 && tx < n && ty < n && cliff[ty * n + tx] > 0;
    const hEdge = (x: number, y: number) => cl(x, y - 1) || cl(x, y);      // edge (x,y)-(x+1,y)
    const vEdge = (x: number, y: number) => cl(x - 1, y) || cl(x, y);      // edge (x,y)-(x,y+1)
    for (let round = 0; round < 2; round++) {
      for (let y = 0; y < V; y++) for (let x = 0; x < V; x++) { const i = y * V + x; if (x > 0 && !hEdge(x - 1, y)) hv[i] = Math.min(hv[i], hv[i - 1] + M); if (y > 0 && !vEdge(x, y - 1)) hv[i] = Math.min(hv[i], hv[i - V] + M); }
      for (let y = V - 1; y >= 0; y--) for (let x = V - 1; x >= 0; x--) { const i = y * V + x; if (x < V - 1 && !hEdge(x, y)) hv[i] = Math.min(hv[i], hv[i + 1] + M); if (y < V - 1 && !vEdge(x, y)) hv[i] = Math.min(hv[i], hv[i + V] + M); }
    }
  }
  private _walls: CliffWall[] | null = null;
  /** The cliffs' vertical faces, worked out once on first use (cliffwall.ts). */
  get walls(): CliffWall[] { return this._walls ??= cliffWalls(this); }
  /** Height (in levels) at a point in tile coordinates, following the same two triangles per tile as the drawn mesh. */
  height(x: number, y: number): number {
    const n = this.n, V = this.V;
    if (x <= 0) x = 0; else if (x >= n - 1e-6) x = n - 1e-6; if (y <= 0) y = 0; else if (y >= n - 1e-6) y = n - 1e-6;
    const ix = x | 0, iy = y | 0, fx = x - ix, fy = y - iy, k = iy * V + ix, hv = this.hv;
    const h00 = hv[k], h10 = hv[k + 1], h01 = hv[k + V], h11 = hv[k + V + 1];
    // diagonal from the (x+1, y) corner to the (x, y+1) corner
    return fx + fy <= 1 ? h00 + (h10 - h00) * fx + (h01 - h00) * fy : h11 + (h01 - h11) * (1 - fx) + (h10 - h11) * (1 - fy);
  }
  /** Rise per tile when walking from (x, y) in direction (dx, dy) (unit vector). Positive = uphill. */
  slope(x: number, y: number, dx: number, dy: number): number { return this.height(x + dx * 0.5, y + dy * 0.5) - this.height(x - dx * 0.5, y - dy * 0.5); }
  /** Highest and lowest corner under a rectangle of tiles: how flat a footprint is. */
  range(tx: number, ty: number, w: number, h: number): number {
    const V = this.V; let lo = 99, hi = -99;
    for (let y = ty; y <= ty + h; y++) for (let x = tx; x <= tx + w; x++) { const v = this.hv[y * V + x]; if (v < lo) lo = v; if (v > hi) hi = v; }
    return hi - lo;
  }
}
