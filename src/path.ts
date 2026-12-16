// A* pathfinding on the tile grid with rectangle goals
import { N } from './map';

export type Passable = (i: number) => boolean;

// sized on first use and again whenever the map size changes
let gScore = new Float32Array(0), fromArr = new Int32Array(0), stamp = new Uint32Array(0), closed = new Uint32Array(0);
let curStamp = 1;
/** True when the last search gave up on its node budget (the goal may still be reachable further on). */
export let lastCut = false;

// binary min-heap on typed arrays (the old array-of-tuples heap was most of the pathing cost on big maps)
class Heap {
  a = new Int32Array(1 << 16); f = new Float32Array(1 << 16); n = 0;
  clear() { this.n = 0; }
  push(i: number, fv: number) {
    if (this.n === this.a.length) { const a2 = new Int32Array(this.n * 2), f2 = new Float32Array(this.n * 2); a2.set(this.a); f2.set(this.f); this.a = a2; this.f = f2; }
    const a = this.a, fs = this.f; let k = this.n++;
    while (k > 0) { const p = (k - 1) >> 1; if (fs[p] <= fv) break; a[k] = a[p]; fs[k] = fs[p]; k = p; }
    a[k] = i; fs[k] = fv;
  }
  pop(): number {
    const a = this.a, fs = this.f; const top = a[0]; const n = --this.n;
    if (n > 0) {
      const li = a[n], lf = fs[n]; let k = 0;
      for (;;) {
        const l = 2 * k + 1; if (l >= n) break;
        const r = l + 1; const m = r < n && fs[r] < fs[l] ? r : l;
        if (fs[m] >= lf) break; a[k] = a[m]; fs[k] = fs[m]; k = m;
      }
      a[k] = li; fs[k] = lf;
    }
    return top;
  }
  get size() { return this.n; }
}
const heap = new Heap();

const DX = [1, -1, 0, 0, 1, 1, -1, -1], DY = [0, 0, 1, -1, 1, -1, 1, -1];

// goal: rectangle [gx0,gy0]-[gx1,gy1] inclusive tiles; reach = chebyshev distance allowed from rect
export function findPath(sx: number, sy: number, gx0: number, gy0: number, gx1: number, gy1: number, reach: number, pass: Passable, maxExp = 12000): { x: number; y: number }[] | null {
  sx = Math.max(0, Math.min(N - 1, sx | 0)); sy = Math.max(0, Math.min(N - 1, sy | 0));
  if (stamp.length !== N * N) { gScore = new Float32Array(N * N); fromArr = new Int32Array(N * N); stamp = new Uint32Array(N * N); closed = new Uint32Array(N * N); curStamp = 1; }
  curStamp++;
  const start = sy * N + sx;
  const gcx = (gx0 + gx1) / 2, gcy = (gy0 + gy1) / 2;
  const distRect = (x: number, y: number) => Math.max(Math.max(gx0 - x, 0, x - gx1), Math.max(gy0 - y, 0, y - gy1));
  const h = (x: number, y: number) => { const dx = Math.max(gx0 - x, 0, x - gx1), dy = Math.max(gy0 - y, 0, y - gy1); return Math.max(dx, dy) + 0.414 * Math.min(dx, dy); };
  heap.clear();
  stamp[start] = curStamp; gScore[start] = 0; fromArr[start] = -1;
  heap.push(start, h(sx, sy));
  // long searches lean harder on the heuristic: a slightly less perfect route for far fewer tiles searched
  const w = h(sx, sy) > 40 ? 1.6 : 1.05;
  let best = start, bestH = h(sx, sy), exp = 0; lastCut = false;
  while (heap.size) {
    const cur = heap.pop();
    if (closed[cur] === curStamp) continue;
    closed[cur] = curStamp;
    const cx = cur % N, cy = (cur / N) | 0;
    if (distRect(cx, cy) <= reach) { best = cur; bestH = 0; break; }
    const hh = h(cx, cy);
    if (hh < bestH) { bestH = hh; best = cur; }
    if (++exp > maxExp) { lastCut = true; break; }
    for (let d = 0; d < 8; d++) {
      const nx = cx + DX[d], ny = cy + DY[d];
      if (nx < 0 || ny < 0 || nx >= N || ny >= N) continue;
      const ni = ny * N + nx;
      if (!pass(ni)) continue;
      if (d >= 4 && (!pass(cy * N + nx) || !pass(ny * N + cx))) continue;
      const ng = gScore[cur] + (d >= 4 ? 1.414 : 1);
      if (stamp[ni] !== curStamp || ng < gScore[ni]) {
        stamp[ni] = curStamp; gScore[ni] = ng; fromArr[ni] = cur;
        heap.push(ni, ng + h(nx, ny) * w);
      }
    }
  }
  void gcx; void gcy;
  // reconstruct
  const pts: { x: number; y: number }[] = [];
  let c = best;
  while (c !== -1 && c !== start) { pts.push({ x: (c % N) + 0.5, y: ((c / N) | 0) + 0.5 }); c = fromArr[c]; }
  pts.reverse();
  return smooth(sx + 0.5, sy + 0.5, pts, pass);
}

function lineClear(x0: number, y0: number, x1: number, y1: number, pass: Passable) {
  const dist = Math.hypot(x1 - x0, y1 - y0); const steps = Math.ceil(dist * 3);
  for (let s = 1; s <= steps; s++) {
    const t = s / steps; const x = x0 + (x1 - x0) * t, y = y0 + (y1 - y0) * t;
    // check a small box to avoid clipping corners
    for (const [ox, oy] of [[0.3, 0.3], [-0.3, 0.3], [0.3, -0.3], [-0.3, -0.3]]) {
      const tx = Math.floor(x + ox), ty = Math.floor(y + oy);
      if (tx < 0 || ty < 0 || tx >= N || ty >= N || !pass(ty * N + tx)) return false;
    }
  }
  return true;
}
function smooth(sx: number, sy: number, pts: { x: number; y: number }[], pass: Passable) {
  if (pts.length < 2) return pts;
  const out: { x: number; y: number }[] = [];
  let ax = sx, ay = sy, i = 0;
  while (i < pts.length) {
    let j = Math.min(pts.length - 1, i + 12);
    while (j > i && !lineClear(ax, ay, pts[j].x, pts[j].y, pass)) j--;
    out.push(pts[j]); ax = pts[j].x; ay = pts[j].y; i = j + 1;
  }
  return out;
}
