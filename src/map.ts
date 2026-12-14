// Map generation: 2-player rotationally symmetric island world with a central sea strip
export const N = 128;
export const T_GRASS = 0, T_DIRT = 1, T_WATER = 2, T_ROCK = 3, T_SAND = 4, T_MARSH = 5, T_SHALLOW = 6;

export class RNG {
  s: number;
  constructor(seed: number) { this.s = seed >>> 0 || 1; }
  next() { let t = (this.s += 0x6d2b79f5); t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }
  range(a: number, b: number) { return a + (b - a) * this.next(); }
  int(a: number, b: number) { return Math.floor(this.range(a, b + 1)); }
  pick<T>(arr: T[]): T { return arr[Math.floor(this.next() * arr.length)]; }
}

function valueNoise(rng: RNG, size: number, cell: number) {
  const g = Math.ceil(size / cell) + 2;
  const grid = new Float32Array(g * g).map(() => rng.next());
  const out = new Float32Array(size * size);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const fx = x / cell, fy = y / cell, ix = Math.floor(fx), iy = Math.floor(fy);
    const tx = fx - ix, ty = fy - iy;
    const sx = tx * tx * (3 - 2 * tx), sy = ty * ty * (3 - 2 * ty);
    const a = grid[iy * g + ix], b = grid[iy * g + ix + 1], c = grid[(iy + 1) * g + ix], d = grid[(iy + 1) * g + ix + 1];
    out[y * size + x] = a + (b - a) * sx + (c - a) * sy + (a - b - c + d) * sx * sy;
  }
  return out;
}
export function fbm(rng: RNG, size: number, cells: number[], weights: number[]) {
  const out = new Float32Array(size * size);
  let wsum = 0;
  cells.forEach((c, i) => { const n = valueNoise(rng, size, c); const w = weights[i]; wsum += w; for (let k = 0; k < out.length; k++) out[k] += n[k] * w; });
  for (let k = 0; k < out.length; k++) out[k] /= wsum;
  return out;
}

export interface MapObj { kind: string; x: number; y: number; data?: any }
export interface GenMap {
  terrain: Uint8Array; trees: Float32Array; deco: Uint8Array; height: Float32Array;
  starts: { x: number; y: number }[]; objs: MapObj[];
}

export function generateMap(seed: number): GenMap {
  const rng = new RNG(seed);
  const terrain = new Uint8Array(N * N), trees = new Float32Array(N * N), deco = new Uint8Array(N * N);
  const h1 = fbm(rng, N, [32, 16, 8, 4], [1, 0.6, 0.3, 0.15]);
  const forest = fbm(rng, N, [16, 8, 4], [1, 0.6, 0.3]);
  const rock = fbm(rng, N, [12, 6], [1, 0.5]);
  const wet = fbm(rng, N, [20, 10], [1, 0.5]);
  const height = new Float32Array(N * N);
  const starts = [{ x: 20, y: 20 }, { x: N - 21, y: N - 21 }];
  const fords = [0.5, 0.2, 0.8]; // positions along the strait (t along anti-diagonal)
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    // only compute "upper half" (x + y <= N-1) and mirror for symmetry
    let i = y * N + x;
    const d = (x + y - (N - 1)) / Math.SQRT2; // distance from anti-diagonal
    let h = h1[i] - 0.5;
    // strait: deep in the middle
    const along = (x - y + N) / (2 * N); // 0..1 along strait
    const strait = Math.abs(d) - 8 - 2.5 * Math.sin(along * 17);
    let v = Math.min(strait * 0.06 + h * 0.5, strait < 0 ? -0.05 : 1);
    // fords (shallow crossings) at some points
    for (const f of fords) { const fd = Math.abs(along - f) * N; if (fd < 3.5 && v < 0) v = -0.01; }
    // lakes
    if (h < -0.24) v = Math.min(v, -0.1);
    // map edge islands/coast: corners opposite to bases are sea
    const corner = Math.hypot(x - (N - 1), y) / N;
    const corner2 = Math.hypot(x, y - (N - 1)) / N;
    if (corner < 0.22 || corner2 < 0.22) v = Math.min(v, (Math.min(corner, corner2) - 0.22) * 2);
    height[i] = v;
  }
  // mirror
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    if (x + y > N - 1 || (x + y === N - 1 && x > y)) {
      const j = (N - 1 - y) * N + (N - 1 - x);
      height[y * N + x] = height[j];
      h1[y * N + x] = h1[j]; forest[y * N + x] = forest[j]; rock[y * N + x] = rock[j]; wet[y * N + x] = wet[j];
    }
  }
  for (let i = 0; i < N * N; i++) {
    const x = i % N, y = (i / N) | 0;
    const v = height[i];
    let t = T_GRASS;
    if (v < -0.035) t = T_WATER; else if (v < 0) t = T_SHALLOW; else if (v < 0.03) t = T_SAND;
    else {
      if (rock[i] > 0.68 && v > 0.06) t = T_ROCK;
      else if (wet[i] > 0.66) t = T_MARSH;
      else if (h1[i] > 0.62) t = T_DIRT;
    }
    if (x === 0 || y === 0 || x === N - 1 || y === N - 1) { if (t !== T_WATER && t !== T_SHALLOW) t = T_ROCK; }
    terrain[i] = t;
    if ((t === T_GRASS || t === T_DIRT || t === T_MARSH) && forest[i] > 0.58) trees[i] = 120 + forest[i] * 80;
    deco[i] = Math.floor(rng.next() * 256);
  }
  // shallow water is walkable (fords). Make deep water in the strait centre
  // clear base areas
  const objs: MapObj[] = [];
  for (const s of starts) clearArea(terrain, trees, s.x, s.y, 9, true);
  // seeps & forests near each base (symmetric)
  const baseFeatures = (s: { x: number; y: number }, sign: number) => {
    const p = (dx: number, dy: number) => ({ x: s.x + dx * sign, y: s.y + dy * sign });
    for (const [dx, dy] of [[7, -2], [-2, 8], [9, 7]]) { const q = p(dx, dy); clearArea(terrain, trees, q.x, q.y, 1.5, true); objs.push({ kind: 'seep', x: q.x, y: q.y, data: { amount: 2500 } }); }
    // forest groves next to base
    for (const [dx, dy] of [[-8, 2], [3, -9], [-7, -7]]) { const q = p(dx, dy); grove(terrain, trees, q.x, q.y, 3.5, rng); }
  };
  baseFeatures(starts[0], 1); baseFeatures(starts[1], -1);
  // ensure each base has water access to the strait for docks: carve a channel towards the strait
  for (const [s, sign] of [[starts[0], 1], [starts[1], -1]] as [any, number][]) {
    let cx = s.x + sign * 9, cy = s.y - sign * 1;
    for (let k = 0; k < 80; k++) {
      for (let oy = -1; oy <= 1; oy++) for (let ox = -1; ox <= 1; ox++) {
        const ii = (Math.round(cy) + oy) * N + Math.round(cx) + ox;
        if (ii >= 0 && ii < N * N) { terrain[ii] = T_WATER; trees[ii] = 0; }
      }
      if (Math.abs(cx + cy - (N - 1)) < 7) break;
      cx += sign * 0.7; cy += sign * 0.7;
    }
  }
  // objectives (placed in mirrored pairs + center)
  const mid = (N - 1) / 2;
  const pair = (kind: string, x: number, y: number, data?: any) => {
    objs.push({ kind, x, y, data: { ...data } });
    objs.push({ kind, x: N - 1 - x, y: N - 1 - y, data: { ...data } });
  };
  // lighthouses: center island + two flanking
  makeIsland(terrain, trees, mid, mid, 4);
  objs.push({ kind: 'lighthouse', x: mid, y: mid });
  pair('lighthouse', 30, 70);
  pair('shrine', 52, 30);
  pair('cache', 40, 50, { guards: 3 });
  pair('cache', 14, 58, { guards: 2 });
  pair('cache', 70, 12, { guards: 4 });
  pair('wreck', 60, 58);
  pair('wreck', 100, 14);
  pair('seep', 36, 36, { amount: 3000 });
  pair('seep', 58, 44, { amount: 3000 });
  pair('seep', 22, 82, { amount: 3000 });
  pair('seep', 84, 22, { amount: 3000 });
  for (const o of objs) {
    if (o.kind === 'wreck') { o.x = Math.round(o.x); o.y = Math.round(o.y); ensureWater(terrain, trees, o.x, o.y); }
    else if (o.kind !== 'lighthouse' || (o.x !== mid)) clearArea(terrain, trees, o.x, o.y, o.kind === 'seep' ? 1.5 : 3, true);
  }
  return { terrain, trees, deco, height, starts, objs };
}

function clearArea(terrain: Uint8Array, trees: Float32Array, cx: number, cy: number, r: number, land: boolean) {
  for (let y = Math.floor(cy - r - 1); y <= cy + r + 1; y++) for (let x = Math.floor(cx - r - 1); x <= cx + r + 1; x++) {
    if (x < 1 || y < 1 || x >= N - 1 || y >= N - 1) continue;
    if (Math.hypot(x - cx, y - cy) > r) continue;
    const i = y * N + x; trees[i] = 0;
    if (land && (terrain[i] === T_WATER || terrain[i] === T_SHALLOW || terrain[i] === T_ROCK)) terrain[i] = T_GRASS;
  }
}
function grove(terrain: Uint8Array, trees: Float32Array, cx: number, cy: number, r: number, rng: RNG) {
  for (let y = Math.floor(cy - r); y <= cy + r; y++) for (let x = Math.floor(cx - r); x <= cx + r; x++) {
    if (x < 1 || y < 1 || x >= N - 1 || y >= N - 1) continue;
    const i = y * N + x;
    if (Math.hypot(x - cx, y - cy) < r * (0.7 + rng.next() * 0.3) && (terrain[i] === T_GRASS || terrain[i] === T_DIRT)) trees[i] = 150;
  }
}
function makeIsland(terrain: Uint8Array, trees: Float32Array, cx: number, cy: number, r: number) {
  for (let y = Math.floor(cy - r - 2); y <= cy + r + 2; y++) for (let x = Math.floor(cx - r - 2); x <= cx + r + 2; x++) {
    const d = Math.hypot(x - cx, y - cy), i = y * N + x;
    if (d < r) { terrain[i] = d < r - 1.2 ? T_GRASS : T_SAND; trees[i] = 0; }
  }
}
function ensureWater(terrain: Uint8Array, trees: Float32Array, cx: number, cy: number) {
  for (let y = cy - 1; y <= cy + 1; y++) for (let x = cx - 1; x <= cx + 1; x++) { const i = y * N + x; terrain[i] = T_WATER; trees[i] = 0; }
}
