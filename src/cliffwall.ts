// Vertical cliff faces. The ground mesh has one height per tile corner, so on its own a cliff can only be a steep slope. Along the foot
// of every cliff band (where the band meets lower open ground) this works out a smooth line, not the tile staircase, with a top and a
// bottom height at each point; gpu.ts turns it into a wall strip in the ground mesh and render.ts hangs ink scratches on it.
import { N } from './map';
import type { Surface } from './surface';

/** One wall: a polyline in map space. Per point: x, y, top height, bottom height (levels), and the normal pointing into the band. */
export interface CliffWall { x: Float32Array; y: Float32Array; top: Float32Array; bot: Float32Array; nx: Float32Array; ny: Float32Array }

/** how far (tiles) the wall stands back from the band's outer edge */
export const WALL_IN = 0.85;
const hash = (n: number) => { const v = Math.sin(n * 127.1 + 311.7) * 43758.5453; return v - Math.floor(v); };

export function cliffWalls(sf: Surface): CliffWall[] {
  const cm = sf.cliff, isC = (x: number, y: number) => x >= 0 && y >= 0 && x < N && y < N && cm[y * N + x] > 0;
  // 1. marching squares on the cliff mask: the band's outline, kept only where the open side is clearly lower (the foot, not the lip)
  const key = (x: number, y: number) => Math.round(x * 2) * 4096 + Math.round(y * 2);
  const adj = new Map<number, number[]>(), pt = new Map<number, [number, number]>();
  const link = (a: [number, number], b: [number, number]) => { const ka = key(a[0], a[1]), kb = key(b[0], b[1]); pt.set(ka, a); pt.set(kb, b); (adj.get(ka) ?? adj.set(ka, []).get(ka)!).push(kb); (adj.get(kb) ?? adj.set(kb, []).get(kb)!).push(ka); };
  for (let y = -1; y < N; y++) for (let x = -1; x < N; x++) {
    const code = (isC(x, y) ? 1 : 0) | (isC(x + 1, y) ? 2 : 0) | (isC(x + 1, y + 1) ? 4 : 0) | (isC(x, y + 1) ? 8 : 0); if (code === 0 || code === 15) continue;
    const T: [number, number] = [x + 1, y + 0.5], R: [number, number] = [x + 1.5, y + 1], B: [number, number] = [x + 1, y + 1.5], L: [number, number] = [x + 0.5, y + 1];
    const lines: [number, number][][] = ({ 1: [[L, T]], 2: [[T, R]], 3: [[L, R]], 4: [[R, B]], 5: [[L, T], [R, B]], 6: [[T, B]], 7: [[L, B]], 8: [[B, L]], 9: [[B, T]], 10: [[T, R], [B, L]], 11: [[B, R]], 12: [[R, L]], 13: [[R, T]], 14: [[T, L]] } as any)[code];
    for (const [p, q] of lines) {
      const mx = (p[0] + q[0]) / 2, my = (p[1] + q[1]) / 2; let nx = -(q[1] - p[1]), ny = q[0] - p[0]; const nl = Math.hypot(nx, ny) || 1; nx /= nl; ny /= nl;
      if (!isC(Math.floor(mx + nx * 0.45), Math.floor(my + ny * 0.45))) { nx = -nx; ny = -ny; }
      if (sf.height(mx + nx * 0.9, my + ny * 0.9) - sf.height(mx - nx * 0.6, my - ny * 0.6) > 0.3) link(p, q);
    }
  }
  // 2. chain the pieces into lines, then round the corners off (Chaikin, twice) so the wall curves like rock instead of following the grid
  const used = new Set<string>(), walls: CliffWall[] = [];
  const ek = (a: number, b: number) => a < b ? a + ':' + b : b + ':' + a;
  const starts = [...adj.keys()].sort((a, b) => (adj.get(a)!.length === 1 ? 0 : 1) - (adj.get(b)!.length === 1 ? 0 : 1)); // open ends first
  for (const s0 of starts) for (const first of adj.get(s0)!) {
    if (used.has(ek(s0, first))) continue;
    const chain = [s0]; let prev = s0, cur = first; used.add(ek(s0, first));
    while (true) { chain.push(cur); const nxt = adj.get(cur)!.find(k => k !== prev && !used.has(ek(cur, k))); if (nxt === undefined) break; used.add(ek(cur, nxt)); prev = cur; cur = nxt; if (cur === s0) { chain.push(cur); break; } }
    if (chain.length < 3) continue;
    let P = chain.map(k => pt.get(k)!);
    for (let it = 0; it < 2; it++) { const Q: [number, number][] = [P[0]]; for (let i = 0; i < P.length - 1; i++) { const a = P[i], b = P[i + 1]; Q.push([a[0] * 0.75 + b[0] * 0.25, a[1] * 0.75 + b[1] * 0.25], [a[0] * 0.25 + b[0] * 0.75, a[1] * 0.25 + b[1] * 0.75]); } Q.push(P[P.length - 1]); P = Q; }
    // 3. heights: the top is the band's rock shelf just behind the line (with a little unevenness), the bottom sits just under the open ground
    const n = P.length, w: CliffWall = { x: new Float32Array(n), y: new Float32Array(n), top: new Float32Array(n), bot: new Float32Array(n), nx: new Float32Array(n), ny: new Float32Array(n) };
    for (let i = 0; i < n; i++) {
      const a = P[Math.max(0, i - 1)], b = P[Math.min(n - 1, i + 1)]; let nx = -(b[1] - a[1]), ny = b[0] - a[0]; const nl = Math.hypot(nx, ny) || 1; nx /= nl; ny /= nl;
      const [x, y] = P[i]; if (sf.height(x + nx * 0.8, y + ny * 0.8) < sf.height(x - nx * 0.8, y - ny * 0.8)) { nx = -nx; ny = -ny; }
      // the wall stands at the brink, about a tile back from the band's outer edge, and drops to just above the open ground: the strip of
      // band in front of it shows below as a scree slope at the foot (a cliff face with rubble under it, not a kerb)
      const wx = x + nx * WALL_IN, wy = y + ny * WALL_IN;
      const top = Math.max(sf.height(wx, wy), sf.height(wx + nx * 0.4, wy + ny * 0.4)), bot = sf.height(x - nx * 0.3, y - ny * 0.3) + 0.02;
      w.x[i] = wx; w.y[i] = wy; w.nx[i] = nx; w.ny[i] = ny; w.bot[i] = bot;
      // a ragged top edge; no wall where the drop fades out, or where the line's sides are muddled (the far side must be cliff rock)
      const ok = isC(Math.floor(wx), Math.floor(wy)) && !isC(Math.floor(x - nx * 0.6), Math.floor(y - ny * 0.6));
      w.top[i] = !ok || top - bot < 0.25 ? bot : top + (hash(x * 3.1 + y * 7.7) - 0.5) * 0.12;
    }
    // the ends of a wall sink into the ground over a short run instead of stopping square
    for (let i = 0; i < Math.min(4, n); i++) { const f = (i + 1) / 5; w.top[i] = w.bot[i] + (w.top[i] - w.bot[i]) * f; const j = n - 1 - i; w.top[j] = w.bot[j] + (w.top[j] - w.bot[j]) * f; }
    walls.push(w);
  }
  return walls;
}
