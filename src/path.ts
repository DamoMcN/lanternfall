// A* pathfinding on the tile grid with rectangle goals
import { N } from './map';

export type Passable = (i: number) => boolean;

const gScore = new Float32Array(N * N);
const fromArr = new Int32Array(N * N);
const stamp = new Uint32Array(N * N);
const closed = new Uint32Array(N * N);
let curStamp = 1;
/** True when the last search gave up on its node budget (the goal may still be reachable further on). */
export let lastCut = false;

class Heap {
  a: number[] = []; f: number[] = [];
  push(i: number, f: number) {
    const a = this.a, fs = this.f; a.push(i); fs.push(f);
    let k = a.length - 1;
    while (k > 0) { const p = (k - 1) >> 1; if (fs[p] <= fs[k]) break; [a[p], a[k]] = [a[k], a[p]]; [fs[p], fs[k]] = [fs[k], fs[p]]; k = p; }
  }
  pop(): number {
    const a = this.a, fs = this.f; const top = a[0]; const la = a.pop()!, lf = fs.pop()!;
    if (a.length) {
      a[0] = la; fs[0] = lf; let k = 0;
      for (;;) {
        const l = 2 * k + 1, r = l + 1; let m = k;
        if (l < a.length && fs[l] < fs[m]) m = l; if (r < a.length && fs[r] < fs[m]) m = r;
        if (m === k) break; [a[m], a[k]] = [a[k], a[m]]; [fs[m], fs[k]] = [fs[k], fs[m]]; k = m;
      }
    }
    return top;
  }
  get size() { return this.a.length; }
}

const DX = [1, -1, 0, 0, 1, 1, -1, -1], DY = [0, 0, 1, -1, 1, -1, 1, -1];

// goal: rectangle [gx0,gy0]-[gx1,gy1] inclusive tiles; reach = chebyshev distance allowed from rect
export function findPath(sx: number, sy: number, gx0: number, gy0: number, gx1: number, gy1: number, reach: number, pass: Passable, maxExp = 5000): { x: number; y: number }[] | null {
  sx = Math.max(0, Math.min(N - 1, sx | 0)); sy = Math.max(0, Math.min(N - 1, sy | 0));
  curStamp++;
  const start = sy * N + sx;
  const gcx = (gx0 + gx1) / 2, gcy = (gy0 + gy1) / 2;
  const distRect = (x: number, y: number) => Math.max(Math.max(gx0 - x, 0, x - gx1), Math.max(gy0 - y, 0, y - gy1));
  const h = (x: number, y: number) => { const dx = Math.max(gx0 - x, 0, x - gx1), dy = Math.max(gy0 - y, 0, y - gy1); return Math.max(dx, dy) + 0.414 * Math.min(dx, dy); };
  const heap = new Heap();
  stamp[start] = curStamp; gScore[start] = 0; fromArr[start] = -1;
  heap.push(start, h(sx, sy));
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
        heap.push(ni, ng + h(nx, ny) * 1.05);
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
