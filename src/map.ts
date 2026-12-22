import { makeRelief } from './relief';
// Map generation: 2-player rotationally symmetric worlds in several layouts (strait, rivers, lakes, isles, highlands)
// Maps were 128x128 until 2026-12-16; Damon asked for about 3x. SCALE stretches the old 128-tile layout numbers.
// Skirmish picks Large (384, default), Medium (256) or Small (128, the old size); call setMapSize before generating or starting a game.
export let N = 384;
export let SCALE = N / 128;
export const MAP_SIZES: Record<string, number> = { large: 384, medium: 256, small: 128 };
export function setMapSize(n: number) { N = n; SCALE = n / 128; }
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
  terrain: Uint8Array; trees: Float32Array; deco: Uint8Array; height: Float32Array; grade: Float32Array; cliffs: number; cliffMask: Uint8Array;
  starts: { x: number; y: number }[]; objs: MapObj[]; layout: string;
}
export const T_BRIDGE = 7;
export const LAYOUTS: Record<string, string> = {
  strait: 'The Strait', rivers: 'Crossed Rivers', lakes: 'Lakelands', isles: 'Shattered Isles', highlands: 'Dry Highlands',
};

// Every map is 180-degree rotationally symmetric so both sides are fair. The layout picks where the
// water goes; the seed also turns and flips the whole map, so bases land in different corners.
export function generateMap(seed: number, layoutPick = 'random', players = 2): GenMap {
  const rng = new RNG(seed);
  const keys = Object.keys(LAYOUTS);
  const layout = LAYOUTS[layoutPick] ? layoutPick : keys[Math.floor(rng.next() * keys.length)];
  const terrain = new Uint8Array(N * N), trees = new Float32Array(N * N), deco = new Uint8Array(N * N);
  const h1 = (SCALE > 1 ? fbm(rng, N, [96, 32, 16, 8, 4], [0.8, 1, 0.6, 0.3, 0.15]) : fbm(rng, N, [32, 16, 8, 4], [1, 0.6, 0.3, 0.15]));
  const forest = fbm(rng, N, [16, 8, 4], [1, 0.6, 0.3]);
  const rock = fbm(rng, N, [12, 6], [1, 0.5]);
  const wet = fbm(rng, N, [20, 10], [1, 0.5]);
  const height = new Float32Array(N * N);
  const j = rng.int(-4, 4), j2 = rng.int(-4, 4);
  const mid = (N - 1) / 2;
  // Two bases on a 384 map: not in the corners (too far apart, Damon 2026-12-16). Each sits 70-95 tiles from
  // the centre at a random angle on our half of the map, kept clear of the diagonal the strait runs along;
  // the other base is the 180-degree mirror, so they end up 140-190 tiles apart.
  // (Small maps keep the old corner starts.)
  const bAng = rng.range(160, 290) * Math.PI / 180, bR = rng.range(70, 95) * SCALE / 3; // Medium: bases ~95-125 apart
  const starts = SCALE > 1 ? [{ x: Math.round(mid + Math.cos(bAng) * bR) + j, y: Math.round(mid + Math.sin(bAng) * bR) + j2 }] : [{ x: 20 + j, y: 20 + j2 }];
  starts.push({ x: N - 1 - starts[0].x, y: N - 1 - starts[0].y });
  const s0 = starts[0];
  // 3rd and 4th base (when more than one AI plays): the first base turned a quarter circle round the centre, plus its 180-degree mirror.
  // The terrain is only symmetric by half turns, so these two are fair to each other but not exact copies of bases 1 and 2.
  if (players > 2) {
    const e = { x: Math.round(mid - (s0.y - mid)), y: Math.round(mid + (s0.x - mid)) };
    starts.push(e); starts.push({ x: N - 1 - e.x, y: N - 1 - e.y });
  }
  const distBase = (x: number, y: number) => Math.min(...starts.map(q => Math.hypot(x - q.x, y - q.y)));
  // river distance field from meandering paths (stamped on one half, the mirror gives the other)
  const riv = new Float32Array(N * N).fill(99);
  const stampPath = (x: number, y: number, tx: number, ty: number, wig: number) => {
    let a = Math.atan2(ty - y, tx - x); const ph = rng.range(0, 6), fq = rng.range(0.05, 0.12);
    for (let k = 0; k < 260 * SCALE; k++) {
      const want = Math.atan2(ty - y, tx - x); a = want + Math.sin(k * fq + ph) * wig;
      x += Math.cos(a); y += Math.sin(a);
      for (let oy = -6; oy <= 6; oy++) for (let ox = -6; ox <= 6; ox++) { const xx = Math.round(x) + ox, yy = Math.round(y) + oy; if (xx < 0 || yy < 0 || xx >= N || yy >= N) continue; const d = Math.hypot(ox, oy); const i = yy * N + xx; if (d < riv[i]) riv[i] = d; }
      if (Math.hypot(tx - x, ty - y) < 1.5) break;
    }
  };
  // layout parameters
  const P = {
    W: rng.range(5, 11), amp: rng.range(1, 5), fq: rng.range(8, 24), lakeT: rng.range(-0.3, -0.2),
    corners: rng.next() < 0.6, cornerR: rng.range(0.14, 0.26), centreLake: rng.range(5, 13) * Math.max(1, SCALE * 0.6), rivW: rng.range(1.8, 3.4),
    lakes: [] as { x: number; y: number; r: number }[], sea: rng.range(0.02, 0.07),
  };
  if (layout === 'rivers') {
    const n = SCALE > 1 ? rng.int(2, 4) : rng.int(1, 2);
    for (let k = 0; k < n; k++) {
      const ex = rng.next() < 0.5; const e = rng.range(45, 120) * SCALE;
      stampPath(ex ? e : 0, ex ? 0 : e, mid, mid, rng.range(0.5, 1.1));
    }
  } else if (layout === 'highlands') {
    // one winding river crossing between the bases
    const e = rng.range(40, 100) * SCALE;
    stampPath(e, 0, mid, mid, rng.range(0.6, 1.2));
    P.rivW = rng.range(2.4, 3.2);
  } else if (layout === 'lakes') {
    const n = Math.round(rng.int(2, 4) * SCALE);
    for (let k = 0; k < 40 * SCALE && P.lakes.length < n; k++) {
      const x = rng.range(10, N - 10), y = rng.range(10, N - 10), r = rng.range(7, SCALE > 1 ? 22 : 15);
      if (x + y > N - 1) continue; if (distBase(x, y) < r + 14) continue;
      P.lakes.push({ x, y, r });
    }
    if (rng.next() < 0.6 && P.lakes.length) { const l = P.lakes[0]; stampPath(l.x, l.y, mid, mid, 0.8); P.rivW = rng.range(1.6, 2.6); }
  }
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const i = y * N + x; const h = h1[i] - 0.5;
    const d = (x + y - (N - 1)) / Math.SQRT2; const along = (x - y + N) / (2 * N);
    let v = 0.2 + h * 0.5;
    if (layout === 'strait') {
      const st = Math.abs(d) - P.W - P.amp * Math.sin(along * P.fq);
      v = Math.min(st * 0.06 + h * 0.5, st < 0 ? -0.05 : 1);
      if (h < P.lakeT) v = Math.min(v, -0.1);
    } else if (layout === 'rivers' || layout === 'highlands' || layout === 'lakes') {
      if (riv[i] < 99) v = Math.min(v, (riv[i] - P.rivW) * 0.05);
      if (layout === 'rivers') { const cd = Math.hypot(x - mid, y - mid) - P.centreLake + h * 10; v = Math.min(v, cd * 0.04); }
      if (layout === 'lakes') for (const l of P.lakes) { const ld = Math.hypot(x - l.x, y - l.y) / l.r - 1 + h * 1.3; v = Math.min(v, ld * 0.5); }
      if (h < (layout === 'highlands' ? -0.3 : P.lakeT)) v = Math.min(v, -0.1);
    } else if (layout === 'isles') {
      v = h * 1.1 + P.sea + Math.max(0, 1 - distBase(x, y) / (SCALE > 1 ? 40 : 30)) * 0.35 - (Math.abs(d) < 10 ? 0.08 : 0);
    }
    if (P.corners && layout !== 'isles') {
      const c1 = Math.hypot(x - (N - 1), y) / N, c2 = Math.hypot(x, y - (N - 1)) / N;
      if (c1 < P.cornerR || c2 < P.cornerR) v = Math.min(v, (Math.min(c1, c2) - P.cornerR) * 2);
    }
    height[i] = v;
  }
  // mirror (180 degree rotation)
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    if (x + y > N - 1 || (x + y === N - 1 && x > y)) {
      const jj = (N - 1 - y) * N + (N - 1 - x), i = y * N + x;
      height[i] = height[jj]; h1[i] = h1[jj]; forest[i] = forest[jj]; rock[i] = rock[jj]; wet[i] = wet[jj];
    }
  }
  const rockT = layout === 'highlands' ? 0.6 : 0.68, forestT = layout === 'highlands' ? 0.55 : layout === 'isles' ? 0.62 : 0.58;
  for (let i = 0; i < N * N; i++) {
    const x = i % N, y = (i / N) | 0;
    const v = height[i];
    let t = T_GRASS;
    if (v < -0.035) t = T_WATER; else if (v < 0) t = T_SHALLOW; else if (v < 0.03) t = T_SAND;
    else {
      if (rock[i] > rockT && v > 0.06) t = T_ROCK;
      else if (wet[i] > 0.66) t = T_MARSH;
      else if (h1[i] > 0.62) t = T_DIRT;
    }
    if (x === 0 || y === 0 || x === N - 1 || y === N - 1) { if (t !== T_WATER && t !== T_SHALLOW) t = T_ROCK; }
    terrain[i] = t;
    if ((t === T_GRASS || t === T_DIRT || t === T_MARSH) && forest[i] > forestT) trees[i] = 120 + forest[i] * 80;
    deco[i] = Math.floor(rng.next() * 256);
  }
  const mirrorI = (i: number) => (N - 1 - ((i / N) | 0)) * N + (N - 1 - (i % N));
  const setT = (x: number, y: number, t: number) => { if (x < 1 || y < 1 || x >= N - 1 || y >= N - 1) return; const i = y * N + x; terrain[i] = t; trees[i] = 0; const m = mirrorI(i); terrain[m] = t; trees[m] = 0; };
  const objs: MapObj[] = [];
  for (const s of starts) clearArea(terrain, trees, s.x, s.y, 9, true);
  const baseFeatures = (s: { x: number; y: number }, sign: number) => {
    const p = (dx: number, dy: number) => ({ x: s.x + dx * sign, y: s.y + dy * sign });
    for (const [dx, dy] of [[7, -2], [-2, 8], [9, 7]]) { const q = p(dx, dy); clearArea(terrain, trees, q.x, q.y, 1.5, true); objs.push({ kind: 'seep', x: q.x, y: q.y, data: { amount: 2500 } }); }
    for (const [dx, dy] of [[-8, 2], [3, -9], [-7, -7]]) { const q = p(dx, dy); grove(terrain, trees, q.x, q.y, 3.5, rng); }
    { // a metal vein near every base, on open ground that workers can really walk to
      const open = (q: { x: number; y: number }) => { let n = 0; for (let dy = -3; dy <= 3; dy++) for (let dx = -3; dx <= 3; dx++) { const x = Math.round(q.x) + dx, y = Math.round(q.y) + dy; if (x < 1 || y < 1 || x >= N - 1 || y >= N - 1) continue; const t = terrain[y * N + x]; if (t !== T_WATER && t !== T_ROCK) n++; } return n; };
      // land route from the vein to the base (trees are fine, water and rock are not); returns the tiles of the route
      const route = (q: { x: number; y: number }) => {
        const sx = Math.round(s.x), sy = Math.round(s.y), qx = Math.round(q.x), qy = Math.round(q.y); const R = 34;
        const x0 = Math.max(1, Math.min(sx, qx) - R), x1 = Math.min(N - 2, Math.max(sx, qx) + R), y0 = Math.max(1, Math.min(sy, qy) - R), y1 = Math.min(N - 2, Math.max(sy, qy) + R);
        const par = new Map<number, number>(); const start = qy * N + qx; par.set(start, -1); const queue = [start];
        for (let h = 0; h < queue.length; h++) {
          const cur = queue[h]; const cx = cur % N, cy = (cur / N) | 0;
          if (Math.hypot(cx - sx, cy - sy) <= 8) { const out: number[] = []; for (let c = cur; c !== -1; c = par.get(c)!) out.push(c); return out; }
          for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1], [1, -1], [-1, 1]]) {
            const nx = cx + dx, ny = cy + dy; if (nx < x0 || nx > x1 || ny < y0 || ny > y1) continue; const ni = ny * N + nx; if (par.has(ni)) continue;
            const t = terrain[ni]; if (t === T_WATER || t === T_ROCK) continue; par.set(ni, cur); queue.push(ni);
          }
        }
        return null;
      };
      let best: { x: number; y: number } | null = null, bestRoute: number[] | null = null, bn = -1;
      for (const [dx, dy] of [[9, -9], [-9, -9], [-10, 8], [10, 10], [0, -12], [-12, 0], [12, 0], [0, 13], [-6, 12], [13, -5]]) {
        const q = p(dx, dy); if (q.x < 3 || q.y < 3 || q.x > N - 4 || q.y > N - 4) continue; const n = open(q); if (n <= bn || n < 25) continue;
        const r = route(q); if (!r) continue; best = q; bestRoute = r; bn = n; if (n >= 45) break;
      }
      if (!best) { best = p(9, -9); bestRoute = null; }
      clearArea(terrain, trees, best.x, best.y, 2.2, true); objs.push({ kind: 'ore', x: best.x, y: best.y, data: { amount: 1800 } });
      if (bestRoute) for (const c of bestRoute) clearArea(terrain, trees, c % N, (c / N) | 0, 1.2, true); // trees never wall the workers out
    }
  };
  baseFeatures(starts[0], 1); baseFeatures(starts[1], -1); if (starts.length > 2) { baseFeatures(starts[2], 1); baseFeatures(starts[3], -1); }
  // every base needs open water for docks: carve a channel to the biggest body of water
  const comp = waterComponents(terrain);
  for (const sc of starts.length > 2 ? [s0, starts[2]] : [s0]) {
  if (comp.biggest >= 0) {
    // nearest body of water big enough for a dock (not only the biggest: on a 384 map that can be 150+ tiles away)
    let best = -1, bd = 1e9;
    for (let i = 0; i < N * N; i++) if (comp.id[i] >= 0 && comp.size[comp.id[i]] > 150) { const d = Math.hypot(i % N - sc.x, ((i / N) | 0) - sc.y); if (d < bd) { bd = d; best = i; } }
    if (best >= 0 && bd > 11) {
      const tx = best % N, ty = (best / N) | 0; const a = Math.atan2(ty - sc.y, tx - sc.x);
      // a winding creek rather than a straight canal
      const sx = sc.x + Math.cos(a) * 9, sy = sc.y + Math.sin(a) * 9; const L = Math.hypot(tx - sx, ty - sy); const ph = rng.range(0, 6), amp = Math.min(6, L / 6);
      for (let k = 0; k <= L * 1.5; k++) {
        const f = k / (L * 1.5); const off = Math.sin(f * Math.PI * 2.5 + ph) * amp * Math.sin(f * Math.PI);
        const cx = sx + (tx - sx) * f - Math.sin(a) * off, cy = sy + (ty - sy) * f + Math.cos(a) * off;
        for (let oy = -1; oy <= 1; oy++) for (let ox = -1; ox <= 1; ox++) setT(Math.round(cx) + ox, Math.round(cy) + oy, T_WATER);
      }
    }
  }
  }
  // objectives: mirrored pairs, nudged per seed, moved onto land (or water for wrecks)
  const pair = (kind: string, x: number, y: number, data?: any) => {
    const wantWater = kind === 'wreck';
    let q = findTile(terrain, x + rng.range(-7, 7), y + rng.range(-7, 7), wantWater, 14, starts);
    if (!q) { if (wantWater) return; q = { x: Math.round(x), y: Math.round(y) }; }
    objs.push({ kind, x: q.x, y: q.y, data: { ...data } });
    objs.push({ kind, x: N - 1 - q.x, y: N - 1 - q.y, data: { ...data } });
  };
  const centreWater = terrain[Math.round(mid) * N + Math.round(mid)] === T_WATER;
  if (centreWater || layout === 'strait') makeIsland(terrain, trees, mid, mid, 4);
  objs.push({ kind: 'lighthouse', x: mid, y: mid });
  // the original 128-tile set, stretched to the bigger map...
  const S = SCALE;
  pair('lighthouse', 30 * S, 70 * S);
  pair('shrine', 52 * S, 30 * S);
  pair('cache', 40 * S, 50 * S, { guards: 3 });
  pair('cache', 14 * S, 58 * S, { guards: 2 });
  pair('cache', 70 * S, 12 * S, { guards: 4 });
  pair('wreck', 60 * S, 58 * S);
  pair('wreck', 100 * S, 14 * S);
  pair('seep', 36 * S, 36 * S, { amount: 3000 });
  pair('seep', 58 * S, 44 * S, { amount: 3000 });
  pair('seep', 22 * S, 82 * S, { amount: 3000 });
  pair('seep', 84 * S, 22 * S, { amount: 3000 });
  // ...plus extras scattered over our half (the mirror fills the other), so the space between isn't empty
  const extra: [string, any][] = [['lighthouse', undefined], ['lighthouse', undefined], ['shrine', undefined], ['shrine', undefined],
    ['cache', { guards: 2 }], ['cache', { guards: 3 }], ['cache', { guards: 3 }], ['cache', { guards: 4 }], ['cache', { guards: 5 }], ['wreck', undefined], ['wreck', undefined], ['wreck', undefined]];
  for (let k = 0; k < 10; k++) extra.push(['seep', { amount: 3000 }]);
  if (SCALE > 1) for (const [kind, data] of extra.slice(0, Math.round(extra.length * (SCALE - 1) / 2))) {
    for (let t = 0; t < 30; t++) {
      const x = rng.range(10, N - 10), y = rng.range(10, N - 10);
      if (x + y > N - 12 || distBase(x, y) < 30 || objs.some(o => Math.hypot(o.x - x, o.y - y) < 18)) continue;
      pair(kind, x, y, data); break;
    }
  }
  { // more veins out on the map, placed with their own random stream so existing seeds keep their layouts
    const orng = new RNG(seed ^ 0x0e0e5eed); const nOre = SCALE > 1 ? 2 + Math.round(SCALE * 1.5) : 2;
    for (let k = 0, tries = 0; k < nOre && tries < 80; tries++) {
      const x = orng.range(14, N - 14), y = orng.range(14, N - 14);
      if (x + y > N - 12 || distBase(x, y) < 24 || objs.some(o => Math.hypot(o.x - x, o.y - y) < 14)) continue;
      const q = findTile(terrain, x, y, false, 6, starts); if (!q) continue;
      objs.push({ kind: 'ore', x: q.x, y: q.y, data: { amount: 2500 } }); objs.push({ kind: 'ore', x: N - 1 - q.x, y: N - 1 - q.y, data: { amount: 2500 } }); k++;
    }
  }
  for (const o of objs) {
    if (o.kind === 'wreck') ensureWater(terrain, trees, o.x, o.y);
    else if (o.kind !== 'lighthouse' || (o.x !== mid)) clearArea(terrain, trees, o.x, o.y, o.kind === 'seep' || o.kind === 'ore' ? 1.5 : 3, true);
  }
  // bridges: walk a few routes between the bases; short water crossings get a bridge, long ones a ford
  const routes: [number, number][] = [[mid, mid], [mid - rng.range(18, 34) * SCALE, mid + rng.range(18, 34) * SCALE], [mid + rng.range(18, 34) * SCALE, mid - rng.range(18, 34) * SCALE]];
  const bridgeRoute = (wx: number, wy: number, from = s0, to = starts[1]) => {
    const pts: [number, number][] = [];
    const seg = (ax: number, ay: number, bx: number, by: number) => { const L = Math.ceil(Math.hypot(bx - ax, by - ay) * 2); for (let k = 0; k <= L; k++) pts.push([ax + (bx - ax) * k / L, ay + (by - ay) * k / L]); };
    seg(from.x, from.y, wx, wy); seg(wx, wy, to.x, to.y);
    let run: [number, number][] = []; let before: [number, number] | null = null;
    const wetT = (x: number, y: number) => { const t = terrain[y * N + x]; return t === T_WATER || t === T_SHALLOW; };
    const flush = () => {
      if (!run.length) return;
      const [ax, ay] = run[0], [bx, by] = run[run.length - 1];
      // a straight, axis-aligned bridge from the near bank to the far bank. It must cross the water
      // (water on both sides of the deck), not run down the length of a creek.
      const tryAxis = (horiz: boolean) => {
        const dir = Math.sign(horiz ? bx - ax : by - ay) || 1;
        let x = Math.round(before ? before[0] : ax), y = Math.round(before ? before[1] : ay); const span: [number, number][] = []; let landed = false;
        for (let k = 0; k < 26; k++) { if (horiz) x += dir; else y += dir; if (x < 1 || y < 1 || x >= N - 1 || y >= N - 1) break; if (!wetT(x, y)) { landed = terrain[y * N + x] !== T_ROCK; break; } span.push([x, y]); }
        if (!landed || !span.length) return null;
        let across = 0; for (const [sx, sy] of span) { const ok = horiz ? (wetT(sx, Math.max(0, sy - 2)) && wetT(sx, Math.min(N - 1, sy + 3))) : (wetT(Math.max(0, sx - 2), sy) && wetT(Math.min(N - 1, sx + 3), sy)); if (ok) across++; }
        return across >= span.length * 0.6 ? span : null;
      };
      const h0 = Math.abs(bx - ax) >= Math.abs(by - ay);
      let horiz = h0, span = tryAxis(h0); if (!span) { horiz = !h0; span = tryAxis(!h0); }
      if (span) for (const [sx, sy] of span) { setT(sx, sy, T_BRIDGE); if (horiz) { if (wetT(sx, sy + 1)) setT(sx, sy + 1, T_BRIDGE); } else if (wetT(sx + 1, sy)) setT(sx + 1, sy, T_BRIDGE); }
      else for (const [rx, ry] of run) for (let o = -1; o <= 1; o++) { const tx2 = Math.round(horiz ? rx : rx + o), ty2 = Math.round(horiz ? ry + o : ry); if (terrain[ty2 * N + tx2] === T_WATER) setT(tx2, ty2, T_SHALLOW); }
      run = [];
    };
    for (const [x, y] of pts) { const t = terrain[Math.round(y) * N + Math.round(x)]; if (t === T_WATER) run.push([x, y]); else { flush(); before = [x, y]; } }
    flush();
  };
  const linked = () => starts.slice(1).every(q => groundLinked(terrain, s0, q));
  const nRoutes = layout === 'highlands' || layout === 'isles' ? 3 : rng.int(1, 3);
  for (let k = 0; k < nRoutes; k++) bridgeRoute(routes[k][0], routes[k][1]);
  for (let k = 0; k < 10 && !groundLinked(terrain, s0, starts[1]); k++) bridgeRoute(rng.range(30, 98) * SCALE, rng.range(30, 98) * SCALE);
  // every extra base gets walked to from base 1 (a bridge or ford over any water in between)
  for (let q = 2; q < starts.length; q++) for (let k = 0; k < 8 && !groundLinked(terrain, s0, starts[q]); k++) bridgeRoute((s0.x + starts[q].x) / 2 + (k ? rng.range(-12, 12) * SCALE : 0), (s0.y + starts[q].y) / 2 + (k ? rng.range(-12, 12) * SCALE : 0), s0, starts[q]);
  // keep base areas clear of anything the bridging touched
  for (const s of starts) clearArea(terrain, trees, s.x, s.y, 7, true);
  // hills: terraced ground with slopes and a few cliffs (turns some tiles to rock, so it runs after bridging)
  const relief = makeRelief(seed, terrain, trees, starts, objs.map(o => ({ x: o.x, y: o.y, r: o.kind === 'seep' || o.kind === 'ore' ? 2 : 3.5 })), linked);
  // spin and flip the whole map so bases land in different corners
  const rot = rng.int(0, 3), flip = rng.next() < 0.5;
  const tf = (x: number, y: number): [number, number] => { let a = x, b = y; if (flip) [a, b] = [b, a]; for (let k = 0; k < rot; k++) [a, b] = [N - 1 - b, a]; return [a, b]; };
  const re = <T extends Uint8Array | Float32Array>(arr: T): T => { const out = new (arr.constructor as any)(N * N); for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const [a, b] = tf(x, y); out[b * N + a] = arr[y * N + x]; } return out; };
  const tfP = (q: { x: number; y: number }) => { const fx = Math.floor(q.x), fy = Math.floor(q.y); const [a, b] = tf(fx, fy); return { x: a + (q.x - fx), y: b + (q.y - fy) }; };
  return {
    terrain: re(terrain), trees: re(trees), deco: re(deco), height: re(height), grade: re(relief.grade), cliffs: relief.cliffs, cliffMask: re(relief.mask), layout,
    starts: starts.map(tfP), objs: objs.map(o => ({ ...o, ...tfP(o) })),
  };
}

function waterComponents(terrain: Uint8Array) {
  const id = new Int32Array(N * N).fill(-1); let biggest = -1, bsize = 0, cur = 0; const st: number[] = []; const sizes: number[] = [];
  for (let i = 0; i < N * N; i++) {
    if (id[i] >= 0 || terrain[i] !== T_WATER) continue;
    let size = 0; st.push(i); id[i] = cur;
    while (st.length) { const k = st.pop()!; size++; const x = k % N, y = (k / N) | 0; for (const [ox, oy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const nx = x + ox, ny = y + oy; if (nx < 0 || ny < 0 || nx >= N || ny >= N) continue; const j = ny * N + nx; if (id[j] < 0 && terrain[j] === T_WATER) { id[j] = cur; st.push(j); } } }
    sizes.push(size); if (size > bsize) { bsize = size; biggest = cur; } cur++;
  }
  return { id, size: sizes, biggest: bsize > 150 ? biggest : -1 };
}
function groundLinked(terrain: Uint8Array, a: { x: number; y: number }, b: { x: number; y: number }) {
  const seen = new Uint8Array(N * N); const st = [Math.round(a.y) * N + Math.round(a.x)]; seen[st[0]] = 1; const goal = Math.round(b.y) * N + Math.round(b.x);
  while (st.length) { const k = st.pop()!; if (k === goal) return true; const x = k % N, y = (k / N) | 0; for (const [ox, oy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const nx = x + ox, ny = y + oy; if (nx < 0 || ny < 0 || nx >= N || ny >= N) continue; const j = ny * N + nx; const t = terrain[j]; if (!seen[j] && t !== T_WATER && t !== T_ROCK) { seen[j] = 1; st.push(j); } } }
  return false;
}
function findTile(terrain: Uint8Array, x: number, y: number, water: boolean, r: number, starts: { x: number; y: number }[]) {
  const cx = Math.round(x), cy = Math.round(y);
  for (let d = 0; d <= r; d++) for (let oy = -d; oy <= d; oy++) for (let ox = -d; ox <= d; ox++) {
    if (Math.max(Math.abs(ox), Math.abs(oy)) !== d) continue;
    const tx = cx + ox, ty = cy + oy; if (tx < 4 || ty < 4 || tx >= N - 4 || ty >= N - 4) continue;
    if (tx + ty >= N - 2) continue; // stay on our half so the mirror doesn't collide
    if (starts.some(s => Math.hypot(s.x - tx, s.y - ty) < 13)) continue;
    let ok = true;
    for (let qy = -1; qy <= 1 && ok; qy++) for (let qx = -1; qx <= 1 && ok; qx++) { const t = terrain[(ty + qy) * N + tx + qx]; ok = water ? t === T_WATER : (t !== T_WATER && t !== T_SHALLOW && t !== T_ROCK && t !== T_BRIDGE); }
    if (ok) return { x: tx, y: ty };
  }
  return null;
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
