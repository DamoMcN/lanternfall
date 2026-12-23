// Elevation ("high ground"): terraced hills with flat plateaus, slopes between them, and cliffs only
// where they make a chokepoint. Written for Lanternfall; Damon's GPT build was used as a reference only.
//
// What it makes (all in tile space, before the map's final turn and flip):
//  - grade: a smooth height per tile, 0..3 (water is 0). Flat shelves sit at whole levels, joined by slopes.
//  - cliffs: some steep slope tiles turn into rock (terrain T_ROCK, no trees). Soldiers cannot cross them,
//    so every hill has a few gaps where the slope stays open: the ramps people fight over.
// The map is 180-degree symmetric (same noise mirrored), so both bases get the same hills.
import { N, RNG, fbm, T_WATER, T_SHALLOW, T_BRIDGE, T_ROCK, T_GRASS, T_DIRT, T_SAND, T_MARSH } from './map';

export const MAX_GRADE = 3;
/** Steepest allowed change in grade between neighbouring tiles. Keeps the drawn hillside from folding over itself. */
export const MAX_STEP = 0.6;

const wet = (t: number) => t === T_WATER || t === T_SHALLOW;
const smooth = (a: number, b: number, x: number) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

export interface Relief { grade: Float32Array; cliffs: number; /** 1 where a tile is cliff rock (made by the hills, not natural rock) */ mask: Uint8Array }

export function makeRelief(
  seed: number, terrain: Uint8Array, trees: Float32Array,
  starts: { x: number; y: number }[], pts: { x: number; y: number; r: number }[],
  linked: () => boolean,
): Relief {
  const size = N * N, rng = new RNG(seed ^ 0x51ec0de);
  const mirror = (i: number) => size - 1 - i;
  const upper = (i: number) => { const x = i % N, y = (i / N) | 0; return x + y > N - 1 || (x + y === N - 1 && x > y); }; // second half of the map
  const hills = fbm(rng, N, [N / 3, N / 6, N / 12, N / 24], [1, 0.62, 0.3, 0.12]);
  const fault = fbm(rng, N, [N / 10, N / 20, N / 40], [1, 0.6, 0.3]);
  // symmetric by averaging each point with its half-turn twin (copying one half would leave a visible seam down the middle)
  for (let i = 0; i < size; i++) if (!upper(i)) { const j = mirror(i); const h = (hills[i] + hills[j]) / 2, f = (fault[i] + fault[j]) / 2; hills[i] = hills[j] = h; fault[i] = fault[j] = f; }

  // distance from water, so shores are low and the land rises inland
  const dw = new Float32Array(size).fill(99); const q: number[] = [];
  for (let i = 0; i < size; i++) if (wet(terrain[i]) || terrain[i] === T_BRIDGE) { dw[i] = 0; q.push(i); }
  for (let k = 0; k < q.length; k++) {
    const i = q[k], x = i % N, y = (i / N) | 0;
    for (const [ox, oy] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, 1], [1, -1], [-1, -1]]) { const nx = x + ox, ny = y + oy; if (nx < 0 || ny < 0 || nx >= N || ny >= N) continue; const j = ny * N + nx; if (dw[j] > dw[i] + 1) { dw[j] = dw[i] + 1; q.push(j); } }
  }

  // hills -> heights. Rank the land so the spread of levels is the same on every seed
  // (about a third at each of the low and middle levels, the rest high), then terrace it.
  const land: number[] = []; for (let i = 0; i < size; i++) if (!wet(terrain[i])) land.push(i);
  const order = land.slice().sort((a, b) => hills[a] - hills[b]);
  const rank = new Float32Array(size); order.forEach((i, k) => rank[i] = k / Math.max(1, order.length - 1));
  const base = new Float32Array(size);
  for (const i of land) {
    const g = Math.pow(rank[i], 1.05) * 3.35; const f = g - Math.floor(g);
    base[i] = Math.min(MAX_GRADE, Math.floor(g) + smooth(0.42, 0.58, f)); // flat shelves, quick risers
  }
  const grade = new Float32Array(size), sg = new Float32Array(size);
  const work = (cliffAmt: number): number => {
    for (let i = 0; i < size; i++) grade[i] = wet(terrain[i]) || terrain[i] === T_BRIDGE ? 0 : Math.min(base[i], dw[i] * 0.45);
    // bases and objectives sit on level ground
    for (const s of starts) for (let y = Math.max(0, s.y - 22 | 0); y < Math.min(N, s.y + 22); y++) for (let x = Math.max(0, s.x - 22 | 0); x < Math.min(N, s.x + 22); x++) {
      const i = y * N + x; if (wet(terrain[i])) continue; const w = 1 - smooth(11, 19, Math.hypot(x - s.x, y - s.y)); grade[i] += (1 - grade[i]) * w;
    }
    for (const p of pts) for (let y = Math.max(0, p.y - p.r * 2 | 0); y < Math.min(N, p.y + p.r * 2); y++) for (let x = Math.max(0, p.x - p.r * 2 | 0); x < Math.min(N, p.x + p.r * 2); x++) {
      const i = y * N + x; if (wet(terrain[i])) continue; const here = grade[Math.round(p.y) * N + Math.round(p.x)]; const w = 1 - smooth(p.r, p.r * 2, Math.hypot(x - p.x, y - p.y)); grade[i] += (Math.round(here) - grade[i]) * w;
    }
    // no hillside steeper than MAX_STEP per tile
    for (let pass = 0; pass < 40; pass++) for (let i = N + 1; i < size - N - 1; i++) {
      if (wet(terrain[i])) continue;
      const lo = Math.min(grade[i - 1], grade[i + 1], grade[i - N], grade[i + N]), hi = Math.max(grade[i - 1], grade[i + 1], grade[i - N], grade[i + N]);
      grade[i] = Math.max(hi - MAX_STEP, Math.min(lo + MAX_STEP, grade[i]));
    }
    // the outer ring (solid rock) simply continues the ground just inside it
    for (let k = 0; k < N; k++) for (const [x, y, ix, iy] of [[k, 0, k, 1], [k, N - 1, k, N - 2], [0, k, 1, k], [N - 1, k, N - 2, k]]) grade[y * N + x] = grade[iy * N + ix];
    // a blurred copy of the ground, used to find where the whole-level steps run: smoother, longer, more sweeping cliff lines
    sg.set(grade);
    for (let pass = 0; pass < 5; pass++) { const src = sg.slice(); for (let i = N + 1; i < size - N - 1; i++) sg[i] = (src[i] * 4 + src[i - 1] * 2 + src[i + 1] * 2 + src[i - N] * 2 + src[i + N] * 2 + src[i - N - 1] + src[i - N + 1] + src[i + N - 1] + src[i + N + 1]) / 16; }
    // cliffs: where the ground is steep AND the fault line runs through, the slope turns to bare rock
    let n = 0;
    for (let i = N + 1; i < size - N - 1; i++) {
      if (wet(terrain[i]) || terrain[i] === T_ROCK || terrain[i] === T_BRIDGE || cliffAmt >= 1) continue;
      const x = i % N, y = (i / N) | 0; if (x < 2 || y < 2 || x >= N - 2 || y >= N - 2) continue;
      let steep = 0; for (const o of [-1, 1, -N, N]) steep = Math.max(steep, Math.abs(grade[i] - grade[i + o]));
      if (steep >= 0.34 && fault[i] > cliffAmt) { terrain[i] = T_ROCK; trees[i] = 0; n++; }
    }
    // a cliff is a LINE, not a belt: keep only the tiles where the ground steps from one whole level to the next (both sides of the step,
    // so the line stays solid), and let the rest of the old belt go back to ordinary slope
    n = 0;
    for (let i = N + 1; i < size - N - 1; i++) {
      if (terrain[i] !== T_ROCK || t0[i] === T_ROCK) continue;
      const r = Math.round(sg[i]); let edge = false; for (const o of [-1, 1, -N, N]) if (Math.round(sg[i + o]) !== r) edge = true;
      if (edge) n++; else { terrain[i] = t0[i]; }
    }
    // trim stubby ends: a cliff tile that touches fewer than two other cliff tiles goes back to slope (a few rounds shortens the tips)
    for (let round = 0; round < 3; round++) {
      const drop: number[] = [];
      for (let i = N + 1; i < size - N - 1; i++) {
        if (terrain[i] !== T_ROCK || t0[i] === T_ROCK) continue;
        let c = 0; for (const o of [-1, 1, -N, N, -N - 1, -N + 1, N - 1, N + 1]) if (terrain[i + o] === T_ROCK && t0[i + o] !== T_ROCK) c++;
        if (c < 2) drop.push(i);
      }
      for (const i of drop) terrain[i] = t0[i];
    }
    n = 0; for (let i = 0; i < size; i++) if (terrain[i] === T_ROCK && t0[i] !== T_ROCK) n++;
    return n;
  };
  // Try the cliffs, keep them only if the two bases can still reach each other and most of the land is still open
  const t0 = terrain.slice(), tr0 = trees.slice();
  const openBefore = reach(terrain, starts[0]);
  let cliffs = 0;
  for (const amt of [0.44, 0.5, 0.58, 0.66, 0.76, 1]) {
    terrain.set(t0); trees.set(tr0);
    cliffs = work(amt);
    if (amt >= 1) { cliffs = 0; break; }
    if (linked() && reach(terrain, starts[0]) >= openBefore * 0.93) break;
  }
  // ramps: open a pass through every long cliff band, and its half-turn twin, so plateaus have a few deliberate entrances
  const mask = new Uint8Array(size);
  for (let i = 0; i < size; i++) if (terrain[i] === T_ROCK && t0[i] !== T_ROCK) mask[i] = 1;
  // cliff material by region: high hills are bare stone (1), middling ground is earth bluff (2), low ground is pale chalk (3)
  { const hs: number[] = []; for (let i = 0; i < size; i += 7) if (mask[i]) hs.push(hills[i]); hs.sort((a, b) => a - b);
    const lo = hs[Math.floor(hs.length / 3)] ?? 0.4, hi = hs[Math.floor(hs.length * 2 / 3)] ?? 0.6;
    for (let i = 0; i < size; i++) if (mask[i]) mask[i] = hills[i] >= hi ? 1 : hills[i] >= lo ? 2 : 3; }
  if (cliffs > 0) {
    const cand: number[] = []; for (let i = 0; i < size; i++) if (mask[i]) cand.push(i);
    for (let k = cand.length - 1; k > 0; k--) { const j = Math.floor(rng.next() * (k + 1)); [cand[k], cand[j]] = [cand[j], cand[k]]; }
    const ramps: { x: number; y: number }[] = []; const open = (cx: number, cy: number) => {
      for (let y = Math.max(1, cy - 3); y <= Math.min(N - 2, cy + 3); y++) for (let x = Math.max(1, cx - 3); x <= Math.min(N - 2, cx + 3); x++) {
        const j = y * N + x; if (mask[j] && Math.hypot(x - cx, y - cy) <= 2.6) { terrain[j] = t0[j] === T_ROCK ? T_DIRT : t0[j]; mask[j] = 0; }
      }
    };
    for (const i of cand) {
      if (!mask[i]) continue; const x = i % N, y = (i / N) | 0;
      if (ramps.some(r => Math.hypot(r.x - x, r.y - y) < 17)) continue;
      ramps.push({ x, y }); const m = mirror(i); ramps.push({ x: m % N, y: (m / N) | 0 }); open(x, y); open(m % N, (m / N) | 0);
    }
  }
  // scraps of cliff left over (under 6 tiles, often what a ramp cut leaves behind) can't be drawn as a wall, so they go back to open slope
  { const seen = new Uint8Array(size);
    for (let i = 0; i < size; i++) { if (!mask[i] || seen[i]) continue; const comp = [i], st = [i]; seen[i] = 1;
      while (st.length) { const k = st.pop()!, x = k % N, y = (k / N) | 0; for (let oy = -1; oy <= 1; oy++) for (let ox = -1; ox <= 1; ox++) { const xx = x + ox, yy = y + oy; if (xx < 0 || yy < 0 || xx >= N || yy >= N) continue; const j = yy * N + xx; if (mask[j] && !seen[j]) { seen[j] = 1; st.push(j); comp.push(j); } } }
      if (comp.length < 6) for (const j of comp) { mask[j] = 0; terrain[j] = t0[j] === T_ROCK ? T_DIRT : t0[j]; } } }
  // a cliff is a real step: the ground either side of a band settles onto its own shelf (the nearest whole level) instead of sloping
  // on past the rock, so the whole rise happens at the wall. Then walkable neighbours are held within MAX_STEP of each other again
  // (cliff tiles don't count), which turns the band ends and the ramps into proper slopes between the two shelves.
  if (cliffs > 0) {
    const R = 5, dist = new Float32Array(size).fill(99); const dq: number[] = [];
    for (let i = 0; i < size; i++) if (mask[i]) { dist[i] = 0; dq.push(i); }
    for (let k = 0; k < dq.length; k++) {
      const i = dq[k], x = i % N, y = (i / N) | 0; if (dist[i] >= R) continue;
      for (const [ox, oy, w] of [[1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1], [1, 1, 1.41], [-1, 1, 1.41], [1, -1, 1.41], [-1, -1, 1.41]]) { const nx = x + ox, ny = y + oy; if (nx < 0 || ny < 0 || nx >= N || ny >= N) continue; const j = ny * N + nx; if (dist[j] > dist[i] + w) { dist[j] = dist[i] + w; dq.push(j); } }
    }
    for (let i = 0; i < size; i++) {
      if (mask[i] || dist[i] >= R || wet(terrain[i]) || terrain[i] === T_BRIDGE) continue;
      const w = 1 - smooth(1.5, R, dist[i]); grade[i] += (Math.round(sg[i]) - grade[i]) * w; // the blurred ground decides the side, the same way the cliff line was placed
    }
    // two soft passes so the shelves don't keep the tile staircase (each tile only averages with open ground on its own side of the wall)
    for (let pass = 0; pass < 2; pass++) { const src = grade.slice();
      for (let i = N + 1; i < size - N - 1; i++) {
        if (mask[i] || dist[i] >= R + 1 || wet(terrain[i]) || terrain[i] === T_BRIDGE) continue; const side = Math.round(sg[i]); let m = 0, c = 0;
        for (const o of [0, -1, 1, -N, N, -N - 1, -N + 1, N - 1, N + 1]) { const j = i + o; if (mask[j] || wet(terrain[j]) || Math.round(sg[j]) !== side) continue; m += src[j]; c++; }
        if (c) grade[i] = m / c;
      } }
    for (let pass = 0; pass < 40; pass++) for (let i = N + 1; i < size - N - 1; i++) {
      if (mask[i] || wet(terrain[i])) continue;
      let lo = 99, hi = -99; for (const o of [-1, 1, -N, N]) { if (mask[i + o]) continue; const v = grade[i + o]; if (v < lo) lo = v; if (v > hi) hi = v; }
      if (hi < -9) continue; grade[i] = Math.max(hi - MAX_STEP, Math.min(lo + MAX_STEP, grade[i]));
    }
  }
  // a thin ring of cleared ground around each cliff keeps trees from poking through the rock
  for (let i = N + 1; i < size - N - 1; i++) if (terrain[i] === T_ROCK && !(t0[i] === T_ROCK)) for (const o of [-1, 1, -N, N]) trees[i + o] = 0;
  return { grade, cliffs, mask };
}

/** How many tiles a ground unit starting at p can reach. */
function reach(terrain: Uint8Array, p: { x: number; y: number }) {
  const seen = new Uint8Array(N * N); const st = [Math.round(p.y) * N + Math.round(p.x)]; seen[st[0]] = 1; let n = 0;
  while (st.length) {
    const k = st.pop()!; n++; const x = k % N, y = (k / N) | 0;
    for (const [ox, oy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const nx = x + ox, ny = y + oy; if (nx < 0 || ny < 0 || nx >= N || ny >= N) continue; const j = ny * N + nx; const t = terrain[j]; if (!seen[j] && t !== T_WATER && t !== T_ROCK) { seen[j] = 1; st.push(j); } }
  }
  return n;
}
void T_GRASS; void T_DIRT; void T_SAND; void T_MARSH;
