// Isometric canvas renderer
import { drawPine } from './art/inkprops';
import { Game, Ent, Order, Folk, isP } from './game';
import { N, T_GRASS, T_DIRT, T_WATER, T_ROCK, T_SAND, T_MARSH, T_SHALLOW, T_BRIDGE } from './map';
import { PAL, BLDGS, UNITS } from './data';
import { drawGloam, drawGloamBldg, drawGloamSmall } from './gloam';
import { sprite, blit, hasArt, UNIT_SCALE as ART_SCALE, preload } from './sprites';
import { Gpu } from './gpu';
import { SETTINGS } from './menu';
import { Surface, LIFT } from './surface';
import { drawDark, drawInkMelt, darkState } from './art/dark';
import { drawDark2, DARK2_KEYS } from './art/dark2';
preload();

export const TW = 64, TH = 32;
const TEX = 8; // terrain texture px per tile
/** cliff face rock colours (before light): bare stone on high hills, earth bluffs, chalk on low ground */
/** floats per cliff ink line (see Renderer.buildCliffInk) */
const CINK = 8;
const chash = (n: number) => { const v = Math.sin(n * 127.1 + 311.7) * 43758.5453; return v - Math.floor(v); };
const CLIFF_STONE = [58, 58, 62], CLIFF_EARTH = [60, 56, 56], CLIFF_CHALK = [98, 96, 94];
const ink = () => SETTINGS.style === 'ink'; // Ink & Ember look (Settings > Art style; applies to the next game)
const LAMP_SC = [0.16, 0.25, 0.36]; // lamp post sprite scale per level I-III (was 0.36 for all; level I too big next to units, level III about half a building; v0.5.1)
/** Ink & Ember: a thick near-black outline around everything drawn on a sprite canvas. */
function inkOutline(src: HTMLCanvasElement) {
  const o = document.createElement('canvas'); o.width = src.width; o.height = src.height; const x = o.getContext('2d')!;
  for (let k = 0; k < 12; k++) { const a = k / 12 * Math.PI * 2; x.drawImage(src, Math.cos(a) * 2.6, Math.sin(a) * 2.6); }
  x.globalCompositeOperation = 'source-in'; x.fillStyle = '#15100c'; x.fillRect(0, 0, o.width, o.height);
  x.globalCompositeOperation = 'source-over'; x.drawImage(src, 0, 0); return o;
}

export class Camera {
  x = 0; y = 0; zoom = 1; W = 800; H = 600;
  /** the shape of the ground; set once the graphics card is drawing hills (the canvas fallback stays flat) */
  surf: Surface | null = null;
  /** Turn of the view in quarter turns (the target; can go past 0..3) and the animated angle in radians the drawing really uses. */
  rot = 0; ang = 0; co = 1; si = 0;
  /** Where the map point (wx,wy) lands once the view is turned about the middle of the map. */
  rotate(wx: number, wy: number): [number, number] {
    if (this.ang === 0) return [wx, wy];
    const c = N / 2, dx = wx - c, dy = wy - c; return [c + dx * this.co - dy * this.si, c + dx * this.si + dy * this.co];
  }
  unrotate(u: number, v: number): [number, number] {
    if (this.ang === 0) return [u, v];
    const c = N / 2, dx = u - c, dy = v - c; return [c + dx * this.co + dy * this.si, c - dx * this.si + dy * this.co];
  }
  /** Draw order depth (bigger = nearer the viewer) for a map point. */
  dep(wx: number, wy: number) { const [u, v] = this.rotate(wx, wy); return u + v; }
  /** Where a point of the world lands on screen. Height lifts it: ground, units, buildings and fx all ride the hills. */
  toScreen(wx: number, wy: number, wz = 0) {
    const h = this.surf ? this.surf.height(wx, wy) * LIFT : 0;
    const [u, v] = this.rotate(wx, wy);
    return [((u - v) * TW / 2 - this.x) * this.zoom + this.W / 2, ((u + v) * TH / 2 - wz * 40 - h - this.y) * this.zoom + this.H / 2];
  }
  /** The ground point under a screen position. With hills the lift is undone by a search (the lifted ground is monotone on screen). */
  toWorld(sx: number, sy: number) {
    const ix = (sx - this.W / 2) / this.zoom + this.x, iy = (sy - this.H / 2) / this.zoom + this.y;
    const sf = this.surf;
    if (!sf) { const a = ix / (TW / 2), b = iy / (TH / 2); return this.unrotate((a + b) / 2, (b - a) / 2); }
    // on the diagonal c = u - v fixed, walk s = u + v from the near side back until the lifted ground meets the screen row
    // (the first hit from the front is the surface you can see, even behind a cliff)
    const c = ix / (TW / 2), lo0 = Math.abs(c) - N, hi0 = 2.5 * N; let lo = lo0, hi = hi0;
    const f = (s: number) => { const [wx, wy] = this.unrotate((s + c) / 2, (s - c) / 2); return s * TH / 2 - sf.height(Math.max(0, Math.min(N - 0.01, wx)), Math.max(0, Math.min(N - 0.01, wy))) * LIFT - iy; };
    if (f(hi) > 0) { let found = false; for (let s = hi - 0.5; s >= lo - 0.5; s -= 0.5) { if (f(s) <= 0) { lo = s; hi = s + 0.5; found = true; break; } } if (!found) hi = lo; } else lo = hi;
    for (let i = 0; i < 14 && hi > lo; i++) { const s = (lo + hi) / 2; if (f(s) < 0) lo = s; else hi = s; }
    const s = (lo + hi) / 2; return this.unrotate((s + c) / 2, (s - c) / 2);
  }
  /** The cliff bands of the map (set with surf). */
  cliff: Uint8Array | null = null;
  /** True when a cliff band with higher ground behind it (nearer the viewer) stands between a map point and the camera, so the wall should cover it.
   *  The cliff faces are a gentle slope plus shading, so the ground itself never hides anyone; this walks the same screen column toward the viewer instead. */
  hiddenByTerrain(wx: number, wy: number) {
    const sf = this.surf, cl = this.cliff; if (!sf || !cl) return false;
    const [u, v] = this.rotate(wx, wy), c = u - v, s0 = u + v, h0 = sf.height(wx, wy); let inBand = false;
    for (let k = 1; k <= 12; k++) {
      const s = s0 + k * 0.5, [qx, qy] = this.unrotate((s + c) / 2, (s - c) / 2); if (qx < 0 || qy < 0 || qx >= N || qy >= N) return false;
      if (cl[(qy | 0) * N + (qx | 0)]) { inBand = true; continue; }
      if (inBand) return sf.height(qx, qy) > h0 + 0.3; // out the far side of the band: a wall only if that side is higher than the unit
    }
    return false;
  }
  centerOn(wx: number, wy: number) { const [u, v] = this.rotate(wx, wy); this.x = (u - v) * TW / 2; this.y = (u + v) * TH / 2; }
  /** Turn the view a quarter turn (+1 clockwise, -1 anticlockwise); step() animates it. */
  turn(dir: number) { this.rot += dir; }
  /** Ease the angle to its target, keeping the ground point in the middle of the screen where it was. */
  step(dt: number) {
    const target = this.rot * Math.PI / 2; if (this.ang === target) return;
    const f = this.toWorld(this.W / 2, this.H / 2);
    const d = target - this.ang; this.ang = Math.abs(d) < 0.002 ? target : this.ang + d * (1 - Math.exp(-dt * 11));
    this.co = Math.cos(this.ang); this.si = Math.sin(this.ang);
    const [u, v] = this.rotate(f[0], f[1]), h = this.surf ? this.surf.height(f[0], f[1]) * LIFT : 0;
    this.x = (u - v) * TW / 2; this.y = (u + v) * TH / 2 - h;
  }
  /** Canvas matrix [a,b,c,d,e,f] taking a map tile coordinate to the screen, turn included (ground, darkness, fog). */
  tileMatrix(scale = 1) {
    const z = this.zoom, co = this.co, si = this.si, k = N / 2;
    return [32 * z * (co - si) / scale, 16 * z * (co + si) / scale, -32 * z * (co + si) / scale, 16 * z * (co - si) / scale,
      32 * z * 2 * k * si - this.x * z + this.W / 2, 16 * z * (2 * k - 2 * k * co) - this.y * z + this.H / 2];
  }
  clamp() {
    const minX = -N * TW / 2, maxX = N * TW / 2; this.x = Math.max(minX, Math.min(maxX, this.x));
    this.y = Math.max(0, Math.min(N * TH, this.y));
  }
}

function hex(c: string, a = 1) { const n = parseInt(c.slice(1), 16); return `rgba(${n >> 16},${(n >> 8) & 255},${n & 255},${a})`; }
function shade(c: string, f: number) { const n = parseInt(c.slice(1), 16); const r = Math.min(255, (n >> 16) * f) | 0, g = Math.min(255, ((n >> 8) & 255) * f) | 0, b = Math.min(255, (n & 255) * f) | 0; return `rgb(${r},${g},${b})`; }

export class Renderer {
  ctx: CanvasRenderingContext2D; cam = new Camera(); g: Game;
  tex: HTMLCanvasElement; texCtx: CanvasRenderingContext2D;
  dark: HTMLCanvasElement; darkCtx: CanvasRenderingContext2D; darkImg: ImageData;
  glow: HTMLCanvasElement; glowCtx: CanvasRenderingContext2D; glowImg: ImageData;
  mini: HTMLCanvasElement; miniCtx: CanvasRenderingContext2D; miniBase: HTMLCanvasElement;
  dt = 0.016; flash = 0; rainAmt = 0; seenBolts = new WeakSet<object>();
  t = 0; rain: { x: number; y: number; s: number }[] = []; fogBlobs: { x: number; y: number; r: number; v: number }[] = [];
  motes: { x: number; y: number; z: number; t: number; c: string }[] = [];
  glowSprites: Record<string, HTMLCanvasElement> = {};
  hiddenIds = new Set<number>(); // units this frame that a cliff face covers
  selection = new Set<number>(); hover: Ent | null = null;
  placing: { key: string; tx: number; ty: number; ok: boolean } | null = null;
  targeting: string | null = null; fbStart: number[] | null = null; fbInfo: { len: number; reach: number; x: number; y: number } | null = null; mouseWorld = [0, 0]; dragBox: number[] | null = null;
  pings: { x: number; y: number; t: number; c: string }[] = [];
  shiftHeld = false; // Shift shows every selected unit's order line
  dirtyTex = new Set<number>(); lastLightT = -1;
  embers: { x: number; y: number; z: number; vx: number; vy: number; vz: number; t: number; life: number; s: number }[] = [];
  mainCtx: CanvasRenderingContext2D; gpu: Gpu | null = null; // the graphics-card layer, once it has started
  constructor(public canvas: HTMLCanvasElement, g: Game, miniCanvas: HTMLCanvasElement) {
    this.g = g; this.ctx = this.mainCtx = canvas.getContext('2d')!;
    this.tex = document.createElement('canvas'); this.tex.width = this.tex.height = N * TEX; this.texCtx = this.tex.getContext('2d')!;
    this.dark = document.createElement('canvas'); this.dark.width = this.dark.height = N; this.darkCtx = this.dark.getContext('2d')!; this.darkImg = this.darkCtx.createImageData(N, N);
    this.glow = document.createElement('canvas'); this.glow.width = this.glow.height = N; this.glowCtx = this.glow.getContext('2d')!; this.glowImg = this.glowCtx.createImageData(N, N);
    this.mini = miniCanvas; this.miniCtx = miniCanvas.getContext('2d')!;
    this.miniBase = document.createElement('canvas'); this.miniBase.width = this.miniBase.height = N;
    this.buildTexture(); this.buildCliffInk();
    for (let i = 0; i < 260; i++) this.rain.push({ x: Math.random(), y: Math.random(), s: 0.6 + Math.random() * 0.6 });
    for (let i = 0; i < 16; i++) this.fogBlobs.push({ x: Math.random() * N, y: Math.random() * N, r: 6 + Math.random() * 10, v: 0.2 + Math.random() * 0.4 });
    for (const k of ['amber', 'violet', 'white', 'red', 'teal', 'fire', 'lure']) this.glowSprites[k] = this.makeGlow(k);
    // start the WebGL layer; until it is up (or if the browser has no WebGL) the canvas draws everything as before
    // every graphics setting uses it (Basic only drops the effects): the canvas fallback can't lift hills or stand cliff walls, so the map
    // would look flat. Only ?canvas, or a browser with no WebGL, gets the flat canvas map.
    if (!/[?&]canvas\b/.test(location.search)) {
      const gp = new Gpu();
      const wm = document.createElement('canvas'); wm.width = wm.height = N; const wx = wm.getContext('2d')!; const wi = wx.createImageData(N, N);
      for (let i = 0; i < N * N; i++) { const t = g.terrain[i]; const v = t === T_WATER ? 255 : t === T_SHALLOW ? 150 : 0; wi.data[i * 4] = wi.data[i * 4 + 1] = wi.data[i * 4 + 2] = v; wi.data[i * 4 + 3] = 255; }
      wx.putImageData(wi, 0, 0);
      gp.init(g.surf, canvas, this.tex, this.dark, this.glow, this.glowSprites, wm).then(() => { this.gpu = gp; this.cam.surf = g.surf; this.cam.cliff = g.cliffMask; this.lastLightT = -1; }).catch(err => { console.warn('WebGL layer unavailable, using canvas', err); (window as any).__lwNoGpu = String(err?.message || err); window.dispatchEvent(new CustomEvent('lw-nogpu')); });
    }
  }
  makeGlow(kind: string) {
    const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d')!;
    const col: Record<string, string> = { amber: '255,170,70', violet: '150,80,255', white: '255,250,230', red: '255,60,40', teal: '80,255,200', fire: '255,120,30', lure: '233,238,245' };
    const gr = x.createRadialGradient(64, 64, 0, 64, 64, 64);
    gr.addColorStop(0, `rgba(${col[kind]},0.9)`); gr.addColorStop(0.25, `rgba(${col[kind]},0.35)`); gr.addColorStop(1, `rgba(${col[kind]},0)`);
    x.fillStyle = gr; x.fillRect(0, 0, 128, 128); return c;
  }

  // ---------------------------------------------------------------- cliff ink
  /** Ink lines for the cliffs, worked out once in map space: the lip (thick, where the high ground ends) and the foot (thin).
   *  Drawn every frame on top of the ground with the hills' lift, so they stay crisp at every zoom and camera angle; where the face
   *  turns towards the camera, scratches hang straight down from the lip to the foot (see drawCliffInk). Stride CINK floats per line:
   *  x1, y1, x2, y2, kind (0 lip, 1 foot), inward normal x, y, depth of the band (tiles). */
  cliffInk = new Float32Array(0); cliffInkAt = new Int32Array(0);
  buildCliffInk() {
    const g = this.g, cm = g.cliffMask, sf = g.surf, segs: number[][] = [];
    // tiny scraps of cliff (under 6 tiles) get no outline: drawn on their own they look like a hatch in the ground
    const comp = new Int32Array(N * N).fill(-1), size: number[] = [];
    for (let i = 0; i < N * N; i++) { if (!cm[i] || comp[i] >= 0) continue; const id = size.length, st = [i]; comp[i] = id; let n = 0;
      while (st.length) { const k = st.pop()!; n++; const x = k % N, y = (k / N) | 0; for (let oy = -1; oy <= 1; oy++) for (let ox = -1; ox <= 1; ox++) { const xx = x + ox, yy = y + oy; if (xx < 0 || yy < 0 || xx >= N || yy >= N) continue; const j = yy * N + xx; if (cm[j] && comp[j] < 0) { comp[j] = id; st.push(j); } } }
      size.push(n); }
    const isC = (x: number, y: number) => x >= 0 && y >= 0 && x < N && y < N && cm[y * N + x] > 0;
    const big = (x: number, y: number) => isC(x, y) && size[comp[y * N + x]] >= 6;
    // marching squares over the tile centres: a line wherever cliff meets open ground, at the midpoint between the two tile centres
    for (let y = -1; y < N; y++) for (let x = -1; x < N; x++) {
      const a = isC(x, y), b = isC(x + 1, y), c = isC(x + 1, y + 1), d = isC(x, y + 1);
      const code = (a ? 1 : 0) | (b ? 2 : 0) | (c ? 4 : 0) | (d ? 8 : 0); if (code === 0 || code === 15) continue;
      if (!(big(x, y) || big(x + 1, y) || big(x + 1, y + 1) || big(x, y + 1))) continue;
      const T: [number, number] = [x + 1, y + 0.5], R: [number, number] = [x + 1.5, y + 1], B: [number, number] = [x + 1, y + 1.5], L: [number, number] = [x + 0.5, y + 1];
      const lines: [number, number][][] = ({ 1: [[L, T]], 2: [[T, R]], 3: [[L, R]], 4: [[R, B]], 5: [[L, T], [R, B]], 6: [[T, B]], 7: [[L, B]], 8: [[B, L]], 9: [[B, T]], 10: [[T, R], [B, L]], 11: [[B, R]], 12: [[R, L]], 13: [[R, T]], 14: [[T, L]] } as any)[code];
      for (const [p, q] of lines) {
        // which side is the cliff: step across the line and see which tile is cliff
        const mx = (p[0] + q[0]) / 2, my = (p[1] + q[1]) / 2; let nx = -(q[1] - p[1]), ny = q[0] - p[0]; const nl = Math.hypot(nx, ny) || 1; nx /= nl; ny /= nl;
        if (!isC(Math.floor(mx + nx * 0.45), Math.floor(my + ny * 0.45))) { nx = -nx; ny = -ny; }
        // lip if the open ground on this side stands higher than the band, foot if lower; level with it = a ramp end, no line
        const hOut = sf.height(mx - nx * 0.7, my - ny * 0.7), hIn = sf.height(mx + nx * 0.7, my + ny * 0.7);
        if (Math.abs(hOut - hIn) < 0.12) continue;
        let depth = 0.25; while (depth < 3 && isC(Math.floor(mx + nx * depth), Math.floor(my + ny * depth))) depth += 0.25;
        segs.push([p[0], p[1], q[0], q[1], hOut > hIn ? 0 : 1, nx, ny, depth]);
      }
    }
    // bucket by tile so a frame only touches the lines on screen
    const cnt = new Int32Array(N * N + 1); const tileOf = (s: number[]) => Math.min(N - 1, Math.max(0, Math.floor(s[1]))) * N + Math.min(N - 1, Math.max(0, Math.floor(s[0])));
    for (const sg of segs) cnt[tileOf(sg) + 1]++;
    for (let i = 0; i < N * N; i++) cnt[i + 1] += cnt[i];
    const out = new Float32Array(segs.length * CINK), fill = cnt.slice();
    for (const sg of segs) { const k = fill[tileOf(sg)]++; out.set(sg, k * CINK); }
    this.cliffInk = out; this.cliffInkAt = cnt;
  }
  drawCliffInk(minX: number, maxX: number, minY: number, maxY: number) {
    const ink = this.cliffInk, at = this.cliffInkAt; if (!ink.length) return;
    const c = this.ctx, cam = this.cam, z = cam.zoom; c.lineCap = 'round'; c.lineJoin = 'round';
    // a slight hand wobble, the same every frame (seeded by position) and the same at shared ends, so the lines join up
    const j = (x: number, y: number) => (chash(x * 12.9 + y * 78.2) - 0.5) * 0.14;
    const sc = (x: number, y: number) => cam.toScreen(x + j(x, y), y + j(y, x));
    // (the walls' cracks and ledges are in their own rock texture, art/rockwall.ts)
    // no outline along the lip or the foot (Damon, 23 Dec: "get rid of the outline"); the dark face, its scratches and the shadow carry the wall
  }
  // ---------------------------------------------------------------- terrain texture
  tileColor(i: number): [number, number, number] {
    const t = this.g.terrain[i]; const d = this.g.deco[i] / 255; const hgt = this.g.heightMap[i];
    switch (t) {
      case T_GRASS: return ink() ? [48 + d * 18, 98 + d * 22 + hgt * 30, 36 + d * 10] : [46 + d * 14, 72 + d * 18 + hgt * 30, 34 + d * 8];
      case T_DIRT: return [82 + d * 12, 68 + d * 10, 46];
      case T_SAND: return [128 + d * 12, 114 + d * 10, 80];
      case T_MARSH: return [40 + d * 10, 62 + d * 10, 52];
      case T_WATER: return [12, 34 + hgt * 60, 62 + hgt * 90];
      case T_SHALLOW: return [30, 80, 98];
      case T_BRIDGE: return [16, 44, 74];
      case T_ROCK: return [70 + d * 10, 70 + d * 10, 78 + d * 10];
    }
    return [0, 0, 0];
  }
  buildTexture() {
    const c = this.texCtx; const img = c.createImageData(N * TEX, N * TEX); const data = img.data;
    const S = N * TEX; const sf = this.g.surf, hv = sf.hv, V = sf.V;
    // direction each cliff tile faces, averaged over its neighbours so the light runs evenly along a line instead of flipping tile to tile
    const cgx = new Float32Array(N * N), cgy = new Float32Array(N * N);
    { const rx = new Float32Array(N * N), ry = new Float32Array(N * N);
      for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const k = y * V + x; rx[y * N + x] = (hv[k + 1] + hv[k + V + 1] - hv[k] - hv[k + V]) / 2; ry[y * N + x] = (hv[k + V] + hv[k + V + 1] - hv[k] - hv[k + 1]) / 2; }
      for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { let ax = 0, ay = 0, w = 0; for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) { const xx = x + dx, yy = y + dy; if (xx < 0 || yy < 0 || xx >= N || yy >= N || !this.g.cliffMask[yy * N + xx]) continue; ax += rx[yy * N + xx]; ay += ry[yy * N + xx]; w++; } if (w) { cgx[y * N + x] = ax / w; cgy[y * N + x] = ay / w; } } }
    // around each cliff band: how near a tile is to the band (cNear, for the foot shadow), the top and bottom of the face (cHi / cLo, so every
    // pixel knows how far down the face it is) and the band's material (cMat)
    const cNear = new Float32Array(N * N), cHi = new Float32Array(N * N), cLo = new Float32Array(N * N), cMat = new Uint8Array(N * N);
    { const cm = this.g.cliffMask;
      for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
        let best = 99, mat = 0; for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) { const xx = x + dx, yy = y + dy; if (xx < 0 || yy < 0 || xx >= N || yy >= N) continue; const m = cm[yy * N + xx]; if (!m) continue; const d = Math.hypot(dx, dy); if (d < best) { best = d; mat = m; } }
        if (best > 2.9) continue; const i = y * N + x; cNear[i] = Math.max(0.05, 1 - best / 3); cMat[i] = mat;
        let h1 = -9, h0 = 9; for (let yy = Math.max(0, y - 2); yy <= Math.min(N - 1, y + 2); yy++) for (let xx = Math.max(0, x - 2); xx <= Math.min(N - 1, x + 2); xx++) { if (!cm[yy * N + xx]) continue; for (const o of [0, 1, V, V + 1]) { const v = hv[yy * V + xx + o]; if (v > h1) h1 = v; if (v < h0) h0 = v; } }
        cHi[i] = h1; cLo[i] = h0;
      } }
    const tcol = new Float32Array(N * N * 3); for (let i = 0; i < N * N; i++) { const c3 = this.tileColor(i); tcol[i * 3] = c3[0]; tcol[i * 3 + 1] = c3[1]; tcol[i * 3 + 2] = c3[2]; }
    const wat = new Uint8Array(N * N); for (let i = 0; i < N * N; i++) { const t = this.g.terrain[i]; wat[i] = t === T_WATER || t === T_SHALLOW || t === T_BRIDGE ? 1 : 0; }
    // per-tile water count over the 4x4 window (for the shore blend), and weight tables: tx/ty only take a few values (one per texel column), so cache them
    const nwT = new Uint8Array(N * N); for (let y0 = 0; y0 < N; y0++) for (let x0 = 0; x0 < N; x0++) { let c = 0; for (let j = -1; j < 3; j++) for (let i = -1; i < 3; i++) c += wat[Math.min(N - 1, Math.max(0, y0 + j)) * N + Math.min(N - 1, Math.max(0, x0 + i))]; nwT[y0 * N + x0] = c; }
    const wC = new Map<number, number[]>(), wtab = (t: number, shore: boolean) => { const key = shore ? t + 10 : t; let w = wC.get(key); if (!w) { const s = t * t * (3 - 2 * t); w = shore ? [0, 1 - s, s, 0] : bsw(t); wC.set(key, w); } return w; };
    const bsw = (t: number): number[] => { const t2 = t * t, t3 = t2 * t; return [(1 - t) * (1 - t) * (1 - t) / 6, (3 * t3 - 6 * t2 + 4) / 6, (-3 * t3 + 3 * t2 + 3 * t + 1) / 6, t3 / 6]; };
    // the patch pattern's inner sines depend on one axis only: worked out once per row / column
    const sY17 = new Float64Array(S), sX13 = new Float64Array(S), sX071 = new Float64Array(S), sY083 = new Float64Array(S);
    for (let q = 0; q < S; q++) { const h = q / TEX; sY17[q] = Math.sin(h * 0.17); sX13[q] = Math.sin(h * 0.13); sX071[q] = Math.sin(h * 0.071 + 1.3); sY083[q] = Math.sin(h * 0.083 - 0.7); }
    for (let py = 0; py < S; py++) for (let px = 0; px < S; px++) {
      // hillshade: height at this pixel from the corner grid, light from the upper left, plus an ink contour on every slope's midline
      const hx = px / TEX, hy = py / TEX, ix = Math.min(N - 1, hx | 0), iy = Math.min(N - 1, hy | 0), ux = hx - ix, uy = hy - iy, kk = iy * V + ix;
      const h00 = hv[kk], h10 = hv[kk + 1], h01 = hv[kk + V], h11 = hv[kk + V + 1];
      const hh = (h00 * (1 - ux) + h10 * ux) * (1 - uy) + (h01 * (1 - ux) + h11 * ux) * uy;
      const gx = (h10 - h00) * (1 - uy) + (h11 - h01) * uy, gy = (h01 - h00) * (1 - ux) + (h11 - h10) * ux;
      let lit = 0.9 + 0.8 * (0.9 * gx + 0.45 * gy) + 0.02 * hh; lit = lit < 0.58 ? 0.58 : lit > 1.38 ? 1.38 : lit;
      const gm = Math.hypot(gx, gy) / TEX; let ink = 0;
      if (gm > 0.004) { const dm = Math.abs(hh - Math.floor(hh) - 0.5); ink = 1 - dm / (gm * 1.3); ink = ink < 0 ? 0 : ink * 0.55; }
      // bilinear blend between tile colors for soft transitions
      const fx = px / TEX - 0.5, fy = py / TEX - 0.5; const x0 = Math.max(0, Math.floor(fx)), y0 = Math.max(0, Math.floor(fy));
      const x1 = Math.min(N - 1, x0 + 1), y1 = Math.min(N - 1, y0 + 1); const tx = Math.min(1, Math.max(0, fx - x0)), ty = Math.min(1, Math.max(0, fy - y0));
      // cubic B-spline weights over the 4x4 tiles around the pixel: colour changes ease in and out over about two tiles, so the tile grid doesn't show
      // next to water the 4x4 mix smears teal into the shore, so there (any water and any land in the window) use a tighter one-tile smoothstep blend
      const nw = nwT[y0 * N + x0], shore = nw > 0 && nw < 16;
      const wsx = wtab(tx, shore), wsy = wtab(ty, shore);
      // big soft patches (mossy, dry, bare) so wide flat ground doesn't read as one flat colour
      const pa = Math.sin(hx * 0.21 + sY17[py] * 1.7) * Math.sin(hy * 0.19 + sX13[px] * 1.9), pb = sX071[px] * sY083[py];
      const pm = 1 + 0.075 * pa + 0.05 * pb, pg = 1 + 0.06 * pa - 0.04 * pb;
      const n = (Math.sin(px * 12.9898 + py * 78.233) * 43758.5453) % 1; const noise = (n < 0 ? n + 1 : n) * 14 - 7;
      const k = (py * S + px) * 4;
      let v0 = 0, v1 = 0, v2 = 0; // one 4x4 pass for all three channels
      for (let j = 0; j < 4; j++) { const wy = wsy[j]; if (!wy) continue; const yy = Math.min(N - 1, Math.max(0, y0 - 1 + j)) * N; for (let i = 0; i < 4; i++) { const w = wsx[i] * wy; if (!w) continue; const q = (yy + Math.min(N - 1, Math.max(0, x0 - 1 + i))) * 3; v0 += tcol[q] * w; v1 += tcol[q + 1] * w; v2 += tcol[q + 2] * w; } }
      const sh = lit * (1 - ink);
      data[k] = Math.max(0, Math.min(255, (v0 + noise) * sh * pm)); data[k + 1] = Math.max(0, Math.min(255, (v1 + noise) * sh * pg)); data[k + 2] = Math.max(0, Math.min(255, (v2 + noise) * sh * pm));
      data[k + 3] = 255;
      // cliff faces are still painted into the ground (no separate object), but drawn as a WALL in the ink style: a black ink lip with a
      // pale rim above it, a dark rock face with ink scratches hanging from the lip and a broken crack line, and a cast shadow at the foot.
      // cwr: how much of this pixel is cliff (bilinear between the four nearest tile centres); rel: 0 at the top of the face, 1 at its foot
      const cm = this.g.cliffMask, m00 = cm[y0 * N + x0], m10 = cm[y0 * N + x1], m01 = cm[y1 * N + x0], m11 = cm[y1 * N + x1];
      const ti = iy * N + ix, nearW = cNear[ti];
      if (nearW > 0) {
        const cwr = ((m00 ? 1 : 0) * (1 - tx) + (m10 ? 1 : 0) * tx) * (1 - ty) + ((m01 ? 1 : 0) * (1 - tx) + (m11 ? 1 : 0) * tx) * ty;
        const i00 = y0 * N + x0, i10 = y0 * N + x1, i01 = y1 * N + x0, i11 = y1 * N + x1;
        const hi = (cHi[i00] * (1 - tx) + cHi[i10] * tx) * (1 - ty) + (cHi[i01] * (1 - tx) + cHi[i11] * tx) * ty;
        const lo = (cLo[i00] * (1 - tx) + cLo[i10] * tx) * (1 - ty) + (cLo[i01] * (1 - tx) + cLo[i11] * tx) * ty;
        if (hi - lo > 0.25) {
          const rel = Math.max(0, Math.min(1, (hi - hh) / (hi - lo)));
          const cs = cm[ti] || m00 || m10 || m01 || m11 || cMat[ti];
          // the face's downhill direction, blended between tile centres so the scratches don't zig-zag at tile edges
          const tgx = (cgx[i00] * (1 - tx) + cgx[i10] * tx) * (1 - ty) + (cgx[i01] * (1 - tx) + cgx[i11] * tx) * ty;
          const tgy = (cgy[i00] * (1 - tx) + cgy[i10] * tx) * (1 - ty) + (cgy[i01] * (1 - tx) + cgy[i11] * tx) * ty;
          const gmm = Math.hypot(tgx, tgy) || 1, dir = Math.max(-1, Math.min(1, (0.9 * tgx + 0.45 * tgy) / gmm * 1.2));
          const cw = cwr <= 0.4 ? 0 : cwr >= 0.6 ? 1 : (cwr - 0.4) * 5;
          let r0 = data[k], g0 = data[k + 1], b0 = data[k + 2];
          // the band's flat top (rel near 0: the brink of the cliff) keeps the high ground's own colour, with only a little stone showing;
          // the rock face is painted where the ground drops (the vertical wall in gpu.ts takes its colours from here)
          const faceW = rel < 0.3 ? 0 : rel > 0.48 ? 1 : (rel - 0.3) / 0.18;
          if (cw > 0 && faceW < 1) { const q = cw * (1 - faceW) * 0.18; r0 = r0 * (1 - q) + 120 * q; g0 = g0 * (1 - q) + 112 * q; b0 = b0 * (1 - q) + 98 * q; }
          if (cw > 0 && faceW > 0) {
            const cwF = cw * faceW;
            // the face, shaded like a drawn rock wall: light from the upper left (sunny faces bright, shaded faces dark), a lit top edge
            // fading to a deep foot, soft blotches and columns of rock along the band, and a ledge (a lit step with a dark crack under it)
            const tint = cs === 1 ? CLIFF_STONE : cs === 2 ? CLIFF_EARTH : CLIFF_CHALK;
            const along = (px * -tgy + py * tgx) / gmm;
            const rf = Math.max(0, Math.min(1, (rel - 0.3) / 0.7)); let lt = 0.66 + 0.4 * dir;           // which way the face turns to the light (rf: 0 top of the face, 1 foot)
            lt *= rf < 0.18 ? 1.25 - rf * 0.6 : 1.14 - 0.8 * Math.pow((rf - 0.18) / 0.82, 1.1); // lit top, deepening to the foot
            const ua = along / 4.2, ia = Math.floor(ua), fa = ua - ia, sa = fa * fa * (3 - 2 * fa);
            lt *= 0.78 + 0.42 * (chash(ia) * (1 - sa) + chash(ia + 1) * sa);            // blotches of lighter and darker rock
            lt *= 0.92 + 0.1 * Math.sin(along * 1.3 + chash(ia + 40) * 3);               // soft vertical columns
            const ledge = 0.4 + 0.12 * (chash(Math.floor(along / 9) + 21) - 0.5);
            if (rf > ledge - 0.07 && rf < ledge) lt *= 1.18; else if (rf >= ledge && rf < ledge + 0.06 && chash(Math.floor(along / 5) + 9) > 0.3) lt *= 0.62;
            const fr = tint[0] * lt, fg = tint[1] * lt, fb = tint[2] * lt;
            // the outer strip of the band (in front of the wall) is scree that fades into the ground, so the tile steps at the band's edge don't show
            const scree = rel > 0.68 ? Math.min(1, (rel - 0.68) / 0.26) * (0.75 + 0.25 * chash(px * 0.37 + py * 0.71)) : 0;
            const cwS = cwF * (1 - scree * 0.85);
            r0 = r0 * (1 - cwS) + fr * cwS; g0 = g0 * (1 - cwS) + fg * cwS; b0 = b0 * (1 - cwS) + fb * cwS;
            if (scree > 0 && chash(px * 1.31 + py * 2.17) > 0.82) { r0 *= 0.6; g0 *= 0.6; b0 *= 0.6; } // pebbles
          }
          // a pale rim on the high ground just above the lip, a cast shadow on the low ground below the foot
          if (cwr < 0.5) {
            if (rel < 0.5) { const q = Math.max(0, 1 - Math.abs(cwr - 0.32) / 0.14) * 0.22; r0 += (238 - r0) * q; g0 += (226 - g0) * q; b0 += (186 - b0) * q; }
            else { const nw = (cNear[i00] * (1 - tx) + cNear[i10] * tx) * (1 - ty) + (cNear[i01] * (1 - tx) + cNear[i11] * tx) * ty, sh = Math.max(0, Math.min(1, (nw - 0.15) * 1.6)), q = sh * sh * 0.5 + Math.max(0, cwr - 0.3) * 1.2; r0 *= 1 - Math.min(0.75, q); g0 *= 1 - Math.min(0.75, q); b0 *= 1 - Math.min(0.72, q); } // cast shadow on the low ground, darkest tight against the foot
          }
          data[k] = Math.max(0, Math.min(255, r0)); data[k + 1] = Math.max(0, Math.min(255, g0)); data[k + 2] = Math.max(0, Math.min(255, b0));
        }
      }
    }
    c.putImageData(img, 0, 0);
    // worn tracks radiating from each base, and a trodden yard around the hall
    { let sd = (this.g.starts[0] ? (this.g.starts[0].x * 73 + this.g.starts[0].y * 131) | 0 : 7) + 11; const rnd = () => ((sd = (Math.imul(sd, 1103515245) + 12345) >>> 0) / 4294967296);
      for (const [si, st] of this.g.starts.entries()) {
        if (si === 2 && this.g.starts.length > 2) continue; // slot 2 is the dark's copy of base 0, not a base
        c.fillStyle = 'rgba(112,88,54,0.30)'; c.beginPath(); c.ellipse(st.x * TEX, st.y * TEX, 6.5 * TEX, 4.5 * TEX, 0, 0, Math.PI * 2); c.fill();
        for (let k = 0; k < 3; k++) {
          let a = rnd() * Math.PI * 2, x = st.x, y = st.y; c.strokeStyle = 'rgba(104,82,50,0.42)'; c.lineWidth = TEX * 1.05; c.lineCap = 'round'; c.beginPath(); c.moveTo(x * TEX, y * TEX);
          const len = 12 + rnd() * 12; for (let u = 0; u < len; u += 1.5) { a += (rnd() - 0.5) * 0.5; x += Math.cos(a) * 1.5; y += Math.sin(a) * 1.5; const ti = Math.floor(y) * N + Math.floor(x); if (ti < 0 || ti >= N * N || this.g.terrain[ti] !== T_GRASS && this.g.terrain[ti] !== T_DIRT) break; c.lineTo(x * TEX, y * TEX); }
          c.stroke();
        }
      }
    }
    // details: grass tufts, flowers, pebbles, foam
    for (let i = 0; i < N * N; i++) {
      const t = this.g.terrain[i], x = (i % N) * TEX, y = ((i / N) | 0) * TEX, d = this.g.deco[i];
      if (t === T_GRASS && d % 61 === 7 && this.g.trees[i] === 0) { const lx = x + 1, ly = y + 3 + (d % 3); c.fillStyle = 'rgba(14,10,8,0.55)'; c.fillRect(lx + 1, ly + 2, 7, 2); c.fillStyle = '#6a4a2c'; c.fillRect(lx, ly, 7, 2); c.fillStyle = '#8a6a44'; c.fillRect(lx, ly, 7, 1); c.fillStyle = '#c9a56a'; c.fillRect(lx + 6, ly, 1, 2); }
      if (t === T_GRASS && d % 47 === 3) { c.fillStyle = 'rgba(70,64,60,0.85)'; c.fillRect(x + 2, y + 4, 3, 2); c.fillStyle = 'rgba(120,114,104,0.9)'; c.fillRect(x + 2, y + 4, 2, 1); }
      if (ink() && t === T_GRASS) { // inked grass ticks and bright little flowers
        if (d % 3 === 0) { c.strokeStyle = 'rgba(22,36,14,0.4)'; c.lineWidth = 0.7; c.beginPath();
        const gx = x + (d % 5) + 1.5, gy = y + ((d >> 2) % 4) + 4.5; c.moveTo(gx - 1.5, gy - 3); c.lineTo(gx, gy); c.lineTo(gx + 1, gy - 3.5); c.stroke(); }
        if (d % 9 === 0) { const fx = x + (d % 6), fy = y + ((d >> 3) % 6); c.fillStyle = 'rgba(21,16,12,0.8)'; c.fillRect(fx, fy + 1, 2, 1); c.fillStyle = ['#e8413a', '#f5d142', '#b768d8', '#f0f0e6', '#ff8a3a'][d % 5]; c.fillRect(fx, fy, 2, 1); }
        continue;
      }
      if (t === T_GRASS && d % 5 === 0) { c.fillStyle = d % 3 ? '#5e8a3a' : '#8a7aa8'; c.fillRect(x + (d % 7), y + (d % 5), 1, 1); }
      if (t === T_GRASS && d % 11 === 0) { c.fillStyle = '#d8c070'; c.fillRect(x + (d % 6), y + ((d >> 3) % 6), 1, 1); }
      if (t === T_DIRT && d % 4 === 0) { c.fillStyle = '#6e5e46'; c.fillRect(x + (d % 7), y + ((d >> 2) % 7), 2, 1); }
      if (t === T_MARSH && d % 3 === 0) { c.fillStyle = '#2a4a5a'; c.fillRect(x + (d % 5), y + (d % 6), 3, 2); }
      if (t === T_ROCK && !this.g.cliffMask[i]) { c.fillStyle = '#5a5a64'; c.fillRect(x + (d % 6), y + ((d >> 2) % 6), 2, 2); }
      if (t === T_SHALLOW || t === T_WATER || t === T_BRIDGE) {
        const xx = i % N, yy = (i / N) | 0; let land = false;
        for (const [ox, oy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const nx = xx + ox, ny = yy + oy; if (nx >= 0 && ny >= 0 && nx < N && ny < N) { const tt = this.g.terrain[ny * N + nx]; if (tt !== T_WATER && tt !== T_SHALLOW && tt !== T_BRIDGE) land = true; } }
        if (land) { c.fillStyle = 'rgba(180,220,230,0.07)'; c.fillRect(x, y, TEX, TEX); }
      }
    }
    this.buildMini();
  }
  repaintTile(i: number) {
    const x = (i % N) * TEX, y = ((i / N) | 0) * TEX; const c = this.texCtx;
    if (this.g.burnt[i] === 2) { c.fillStyle = 'rgba(30,26,24,0.8)'; c.fillRect(x, y, TEX, TEX); for (let k = 0; k < 3; k++) { c.fillStyle = '#4a4440'; c.fillRect(x + Math.random() * 7, y + Math.random() * 7, 2, 1); } }
    else if (this.g.burnt[i] === 1) { c.fillStyle = 'rgba(36,32,26,0.55)'; c.fillRect(x + 1, y + 1, TEX - 2, TEX - 2); c.fillStyle = '#3a2e22'; c.fillRect(x + 3, y + 3, 2, 2); }
  }
  buildMini() {
    const c = this.miniBase.getContext('2d')!; const img = c.createImageData(N, N);
    for (let i = 0; i < N * N; i++) { const col = this.tileColor(i); const tr = this.g.trees[i] > 0; if (this.g.terrain[i] === T_BRIDGE) { img.data[i * 4] = 150; img.data[i * 4 + 1] = 110; img.data[i * 4 + 2] = 60; img.data[i * 4 + 3] = 255; continue; } const sf = this.g.surf, lv = sf.grade ? sf.grade[i] : 0, k = 1.2 * (0.8 + 0.12 * lv); img.data[i * 4] = tr ? 20 + 6 * lv : col[0] * k; img.data[i * 4 + 1] = tr ? 50 + 8 * lv : col[1] * k; img.data[i * 4 + 2] = tr ? 30 + 6 * lv : col[2] * k; img.data[i * 4 + 3] = 255; }
    c.putImageData(img, 0, 0);
  }

  // ---------------------------------------------------------------- overlays
  updateOverlays() {
    const g = this.g; const d = this.darkImg.data, gl = this.glowImg.data;
    const lp = g.players[g.human].faction === 'L';
    for (let i = 0; i < N * N; i++) {
      // land you can't see right now shows only your own light, never an enemy's (explore, find them, leave: their light is gone)
      const seen = g.vis[i]; const own = seen ? g.eff[i] : Math.min(g.eff[i], g.lightMine[i]); const memo = seen ? 0 : g.memLight[i] * 0.5; // unseen land keeps a faint memory of how lit it was
      const e = Math.max(own, memo), dk = g.darkG[i]; const exp = g.explored[i]; const remembered = memo > own;
      let a = 0.76 * (1 - e) + 0.06; // world darkness
      let r = 6, gg = 6, b = 20;
      if (dk > 0.1) { r = 5; gg = 5; b = 6; }
      if (g.event?.kind === 'eclipse') { r += 30; a = Math.min(0.94, a + 0.06); }
      if (!exp) a = 1;
      else a = Math.min(a, lp ? 0.62 : 0.7 + (1 - dk) * 0.07); // explored land looks the same seen or not (the Sandbox "Reveal map" look); never-explored stays black
      const k = i * 4; d[k] = r; d[k + 1] = gg; d[k + 2] = b; d[k + 3] = a * 255;
      const aur = g.event?.kind === 'aurora';
      // the Gloam (the Taken) see their own dark as a faint cold pallor instead of warm lamplight
      const lure = !lp && !aur && exp && dk > 0.1 && e < 0.3;
      const glowA = lure ? dk * 0.1 : exp ? e * (lp ? 0.22 : 0.2) : 0;
      gl[k] = aur ? 120 : lure ? 150 : remembered ? 200 : 255; gl[k + 1] = aur ? 230 : lure ? 155 : remembered ? 165 : 160; gl[k + 2] = aur ? 190 : lure ? 165 : remembered ? 130 : 70; gl[k + 3] = glowA * 255 * (remembered ? 0.7 : 1);
    }
    this.darkCtx.putImageData(this.darkImg, 0, 0); this.glowCtx.putImageData(this.glowImg, 0, 0);
  }
  /** Draw depth of a map tile (its centre, turn included); equals x + y when the view is not turned. */
  dp(x: number, y: number) { return this.cam.dep(x + 0.5, y + 0.5) - 1; }
  setTileTransform(scale: number) {
    const m = this.cam.tileMatrix(scale); this.ctx.setTransform(m[0], m[1], m[2], m[3], m[4], m[5]);
  }

  // ---------------------------------------------------------------- main draw
  draw(dt: number) {
    const g = this.g, cam = this.cam, gpu = this.gpu; this.t += dt; this.dt = dt; this.cam.step(dt);
    const groundDirty = this.dirtyTex.size > 0;
    for (const i of this.dirtyTex) this.repaintTile(i); this.dirtyTex.clear();
    // with the WebGL layer, the world is drawn to an offscreen canvas that sits between the ground and the darkness
    if (gpu) { gpu.begin(cam.W, cam.H); this.ctx = gpu.worldCtx; this.mainCtx.setTransform(1, 0, 0, 1, 0, 0); this.mainCtx.clearRect(0, 0, cam.W, cam.H); }
    else this.ctx = this.mainCtx;
    let ctx = this.ctx;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    if (!gpu) { ctx.fillStyle = '#05050c'; ctx.fillRect(0, 0, cam.W, cam.H); }
    const sh = g.shake; const sx = (Math.random() - 0.5) * sh, sy = (Math.random() - 0.5) * sh;
    const ox = cam.x, oy = cam.y; cam.x += sx; cam.y += sy;
    // terrain
    ctx.imageSmoothingEnabled = false;
    if (!gpu) { this.setTileTransform(TEX); ctx.drawImage(this.tex, 0, 0); }
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    // visible tile range
    const corners = [cam.toWorld(0, 0), cam.toWorld(cam.W, 0), cam.toWorld(0, cam.H), cam.toWorld(cam.W, cam.H)];
    const minX = Math.max(0, Math.floor(Math.min(...corners.map(c => c[0]))) - 2), maxX = Math.min(N - 1, Math.ceil(Math.max(...corners.map(c => c[0]))) + 9);
    const minY = Math.max(0, Math.floor(Math.min(...corners.map(c => c[1]))) - 2), maxY = Math.min(N - 1, Math.ceil(Math.max(...corners.map(c => c[1]))) + 11);
    const z = cam.zoom;
    // water shimmer
    ctx.globalCompositeOperation = 'lighter';
    for (let y = minY; y <= maxY; y++) for (let x = minX; x <= maxX; x++) {
      const i = y * N + x; const t = g.terrain[i]; if (t !== T_WATER && t !== T_SHALLOW) continue;
      const d = g.deco[i]; const ph = Math.sin(this.t * 1.5 + d * 0.3 + x * 0.4);
      if (ph > 0.6) { const [px, py] = cam.toScreen(x + 0.5, y + 0.5); ctx.strokeStyle = `rgba(120,170,220,${(ph - 0.6) * 0.5})`; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(px - 10 * z, py); ctx.lineTo(px + 8 * z, py - 1 * z); ctx.stroke(); }
    }
    ctx.globalCompositeOperation = 'source-over';
    // territory border hint and placement grid
    if (this.placing) this.drawPlacementGrid(minX, maxX, minY, maxY);
    this.drawCliffInk(minX, maxX, minY, maxY);
    // collect drawables
    const draws: { d: number; f: () => void; tx?: number; ty?: number }[] = []; this.hiddenIds.clear(); const bldgs: { e: Ent; bd: number }[] = [];
    for (let y = minY; y <= maxY; y++) for (let x = minX; x <= maxX; x++) {
      const i = y * N + x;
      if (!g.explored[i]) continue;
      if (g.trees[i] > 0) { const tr = g.trees[i]; draws.push({ d: this.dp(x, y) + 1, f: () => this.drawTree(x, y, i, tr), tx: x, ty: y }); }
      else if (g.terrain[i] === T_BRIDGE) draws.push({ d: this.dp(x, y) + 0.2, f: () => this.drawBridge(x, y) });
      else if (g.terrain[i] === T_ROCK && !g.cliffMask[i]) draws.push({ d: this.dp(x, y) + 1, f: () => this.drawRock(x, y, i), tx: x, ty: y });
      else if (g.burnt[i] === 1 && g.deco[i] % 2 === 0) draws.push({ d: this.dp(x, y) + 0.5, f: () => this.drawStump(x, y) });
      else if (g.terrain[i] === T_GRASS && g.deco[i] % 23 === 0) draws.push({ d: this.dp(x, y) + 0.5, f: () => this.drawDecor(x, y, g.deco[i]) });
      else if (g.terrain[i] === T_MARSH && g.deco[i] % 9 === 0) draws.push({ d: this.dp(x, y) + 0.5, f: () => this.drawMushroom(x, y, g.deco[i]) });
    }
    if (g.dark) for (const h of g.dark.holes) { if (h.x < minX - 3 || h.x > maxX + 3 || h.y < minY - 3 || h.y > maxY + 3 || !g.explored[g.tileOf(h.x, h.y)]) continue; draws.push({ d: this.cam.dep(h.x, h.y) + (h.mouth ? 0.95 : -1.5), f: gpu && h.mouth ? () => this.dynDraw('h' + h.x + ',' + h.y, h.x, h.y, 120, 115, 40, () => this.drawHole(h)) : () => this.drawHole(h) }); }
    const inView = (e: Ent) => e.x > minX - 3 && e.x < maxX + 3 && e.y > minY - 3 && e.y < maxY + 3;
    for (const e of g.ghosts) if (inView(e)) draws.push({ d: this.cam.dep(e.tx! + e.size! / 2, e.ty! + e.size! / 2) + e.size! - 1, f: () => this.drawBuilding(e) });
    for (const e of g.list) {
      if (e.dead || !inView(e)) continue;
      const ti = g.tileOf(e.x, e.y);
      if (e.kind === 'unit') {
        if (e.owner !== g.human && (!g.vis[ti] || e.hid)) continue;
        if (e.inInfirmary || e.carriedBy) continue; // inside the Infirmary or on a medic's back
        const air = e.u!.domain === 'air';
        const own = isP(e.owner) && e.key && hasArt(this.g.players[e.owner].faction, e.key);
        // behind a cliff face the ground hides the unit: others vanish, your own people stay as a faint ghost so you can find them
        const behind = !air && this.cam.hiddenByTerrain(e.x, e.y);
        if (behind) { this.hiddenIds.add(e.id); if (e.owner !== g.human) continue; }
        const body = gpu && !own ? () => this.dynDraw('u' + e.id, e.x, e.y, 110, 130 + (air ? 60 : 0), 45, () => this.drawUnit(e)) : () => this.drawUnit(e);
        draws.push({ d: this.cam.dep(e.x, e.y) + (air ? 200 : 0.6), tx: air ? undefined : e.x - 0.5, ty: e.y - 0.5, f: behind ? () => { const c = this.ctx; c.save(); c.globalAlpha = 0.3; body(); c.restore(); } : body });
      } else if (e.kind === 'bldg') {
        if (!g.explored[ti]) continue;
        if (g.fogged(e) && !g.vis[ti] && !e.seen) continue; // never seen: you don't know it's there
        const bd = this.cam.dep(e.tx! + e.size! / 2, e.ty! + e.size! / 2) + e.size! - 1; draws.push({ d: bd, f: () => this.drawBuilding(e) });
        bldgs.push({ e, bd });
      } else if (e.kind === 'res') { if (g.explored[ti]) draws.push({ d: this.cam.dep(e.x, e.y), f: () => this.drawSeep(e) }); }
      else if (e.kind === 'obj') { if (g.explored[ti]) draws.push({ d: this.cam.dep(e.x, e.y) + 0.5, f: gpu ? () => this.dynDraw('o' + e.id, e.x, e.y, 50, 115, 25, () => this.drawObjective(e)) : () => this.drawObjective(e) }); }
    }
    for (const f of g.folk) { // townsfolk: small uncontrolled people around work and comfort buildings
      if (!inView(f as any)) continue; const ti = g.tileOf(f.x, f.y); if (f.owner !== g.human && !g.vis[ti]) continue; if (!g.explored[ti] || f.state === 'in') continue;
      if (this.cam.hiddenByTerrain(f.x, f.y)) continue;
      draws.push({ d: this.cam.dep(f.x, f.y) + 0.55, f: gpu ? () => this.dynDraw('f' + f.id, f.x, f.y, 22, 40, 12, () => this.drawFolk(f)) : () => this.drawFolk(f) });
    }
    // formation rings: the safe area each of your bearers holds
    for (const e of g.list) {
      if (e.dead || e.kind !== 'unit' || !e.u!.bearer || e.owner !== g.human || !inView(e)) continue;
      const sel = this.selection.has(e.id); if (!sel && !(e.nFollow! > 0)) continue;
      const [gx, gy] = this.cam.toScreen(e.x, e.y); const r = g.safeR(e) * this.cam.zoom; const engage = (e.fmode || g.players[g.human].rules.bearers.fmode) === 'engage';
      ctx.save(); ctx.setLineDash([6, 5]); ctx.lineDashOffset = -this.t * 10; ctx.strokeStyle = engage ? 'rgba(255,120,90,0.55)' : g.players[g.human].faction === 'L' ? 'rgba(255,220,130,0.5)' : 'rgba(225,230,240,0.55)'; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.ellipse(gx, gy, r * 32, r * 16, 0, 0, Math.PI * 2); ctx.stroke(); ctx.restore();
      if (sel) for (const f of g.list) if (!f.dead && f.kind === 'unit' && f.order?.type === 'follow' && f.order.target === e.id) { const [fx, fy] = this.cam.toScreen(f.x, f.y); ctx.fillStyle = 'rgba(255,230,150,0.6)'; ctx.beginPath(); ctx.arc(fx, fy, 2.5, 0, Math.PI * 2); ctx.fill(); }
    }
    // selection circles under units
    for (const id of this.selection) { const e = g.get(id); if (e) this.drawSelCircle(e); }
    // squads: a dashed ring shows the bearer's light that its squad keeps inside
    { const shown = new Set<number>();
      for (const id of this.selection) { const e = g.get(id); if (!e || !e.squad || shown.has(e.squad)) continue; const b = g.get(e.squad); if (!b || b.dead) continue; shown.add(b.id);
        const z = this.cam.zoom, [bx, by] = this.cam.toScreen(b.x, b.y), lr = Math.max(2.5, (b.u!.light || b.u!.dark || 3) * 0.7) * 32 * z;
        const c = this.ctx; c.save(); c.setLineDash([6 * z, 6 * z]); c.strokeStyle = b.u!.faction === 'G' ? 'rgba(190,140,255,0.55)' : 'rgba(255,200,110,0.55)'; c.lineWidth = 1.5 * z;
        c.beginPath(); c.ellipse(bx, by, lr, lr / 2, 0, 0, Math.PI * 2); c.stroke(); c.restore(); } }
    if (gpu) this.castShadows(gpu, minX, maxX, minY, maxY);
    // rocks, trees and ground units standing in front of a building's footprint (beyond its near edges) must draw over its wide sprite, not under it
    for (const { e, bd } of bldgs) {
      const x0 = e.tx!, y0 = e.ty!, x1 = x0 + e.size!, y1 = y0 + e.size!; let umin = 1e9, umax = -1e9, vmin = 1e9, vmax = -1e9;
      for (const [cx, cy] of [[x0, y0], [x1, y0], [x1, y1], [x0, y1]]) { const [u, v] = this.cam.rotate(cx, cy); umin = Math.min(umin, u); umax = Math.max(umax, u); vmin = Math.min(vmin, v); vmax = Math.max(vmax, v); }
      for (const o of draws) {
        if (o.tx === undefined || o.d >= bd + 0.01 || o.tx < x0 - 4 || o.tx > x1 + 4 || o.ty! < y0 - 4 || o.ty! > y1 + 4) continue;
        const [u, v] = this.cam.rotate(o.tx + 0.5, o.ty! + 0.5);
        // keep their order among themselves (o.d is within ~12 of bd here), so a unit in front of a lifted tree still draws over it
        if ((u > umax && v > vmin) || (v > vmax && u > umin)) o.d = bd + 0.01 + Math.max(0, o.d - bd + 12) * 1e-4;
      }
    }
    draws.sort((a, b) => a.d - b.d);
    for (const d of draws) d.f();
    // projectiles
    for (const p of g.projs) this.drawProj(p);
    for (const pl of g.pulls) { const t = g.get(pl.id), sh = g.get(pl.src); if (!t || !sh) continue; const [ax, ay] = this.cam.toScreen(sh.x, sh.y, 0.8), [bx, by] = this.cam.toScreen(t.x, t.y, 0.6); this.ctx.strokeStyle = '#15100c'; this.ctx.lineWidth = 3 * this.cam.zoom; this.ctx.setLineDash([4 * this.cam.zoom, 3 * this.cam.zoom]); this.ctx.beginPath(); this.ctx.moveTo(ax, ay); this.ctx.lineTo(bx, by); this.ctx.stroke(); this.ctx.setLineDash([]); }
    // fx (ground-level)
    for (const f of g.fx) this.drawFx(f, false);
    // darkness overlay
    let overlaysDirty = false, tileM: number[] = [];
    if (this.lastLightT !== g.visVersion) { this.lastLightT = g.visVersion; this.updateOverlays(); overlaysDirty = true; }
    ctx.imageSmoothingEnabled = true;
    if (gpu) {
      // the darkness is drawn on the graphics card; everything after it goes on the top canvas
      tileM = cam.tileMatrix();
      ctx.globalCompositeOperation = 'source-over'; this.ctx = ctx = this.mainCtx; ctx.imageSmoothingEnabled = true;
      ctx.globalCompositeOperation = 'lighter';
    } else {
      this.setTileTransform(1);
      ctx.drawImage(this.dark, 0, 0);
      ctx.globalCompositeOperation = 'lighter';
      ctx.drawImage(this.glow, 0, 0);
    }
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    // emissive pass: lantern glows, fires, eyes
    this.drawEmissive(minX, maxX, minY, maxY);
    this.drawMotes(dt, minX, maxX, minY, maxY);
    this.drawEmbers(dt, minX, maxX, minY, maxY);
    ctx.globalCompositeOperation = 'source-over';
    this.drawEyes(dt, minX, maxX, minY, maxY);
    for (const f of g.fx) this.drawFx(f, true);
    for (const zn of g.zones) this.drawZone(zn);
    // health bars & UI-in-world
    for (const e of g.list) {
      if (e.dead || !inView(e) || (e.kind !== 'unit' && e.kind !== 'bldg')) continue;
      const vis = e.owner === g.human || (g.vis[g.tileOf(e.x, e.y)] && !e.hid);
      if (!vis || (this.hiddenIds.has(e.id) && e.owner !== g.human)) continue;
      const sel = this.selection.has(e.id);
      if (sel || e.hp < e.maxHp * 0.999 || this.hover === e) this.drawHpBar(e, sel);
      if (e.kind === 'unit' && e.rank) this.drawRank(e);
    }
    this.drawRally();
    this.drawQueues();
    if (this.placing) this.drawGhost();
    for (let i = this.pings.length - 1; i >= 0; i--) { const p = this.pings[i]; p.t += dt; if (p.t > 0.6) { this.pings.splice(i, 1); continue; } const [px, py] = cam.toScreen(p.x, p.y); ctx.strokeStyle = p.c; ctx.lineWidth = 2; ctx.beginPath(); ctx.ellipse(px, py, (1 - p.t / 0.6) * 18 * z, (1 - p.t / 0.6) * 9 * z, 0, 0, Math.PI * 2); ctx.stroke(); }
    this.drawExploreBorders();
    if (this.targeting) this.drawTargeting();
    cam.x = ox; cam.y = oy;
    this.drawWeather(dt);
    if (this.dragBox) { const [x0, y0, x1, y1] = this.dragBox; ctx.strokeStyle = '#9fffa0'; ctx.lineWidth = 1; ctx.fillStyle = 'rgba(120,255,140,0.08)'; ctx.fillRect(Math.min(x0, x1), Math.min(y0, y1), Math.abs(x1 - x0), Math.abs(y1 - y0)); ctx.strokeRect(Math.min(x0, x1), Math.min(y0, y1), Math.abs(x1 - x0), Math.abs(y1 - y0)); }
    this.drawMinimap();
    if (gpu) { this.atmos(gpu, dt); gpu.turn(cam.co, cam.si); gpu.render(tileM, groundDirty, overlaysDirty, this.t); }
  }

  /** Weather on the graphics card: rolling fog banks, rain, lightning flashes. */
  atmos(gpu: Gpu, dt: number) {
    const g = this.g, ev = g.event, fade = ev ? Math.min(1, ev.t / 4, (ev.life - ev.t) / 4) : 0;
    for (const f of g.fx) if (f.kind === 'bolt' && !this.seenBolts.has(f)) { this.seenBolts.add(f); this.flash = 1; }
    this.flash = Math.max(0, this.flash - dt * 3.2);
    this.rainAmt = ev?.kind === 'storm' ? fade : 0;
    gpu.atmos(dt, this.cam.W, this.cam.H, { amb: [0, 0, 0], lift: 0, deep: 0, tint: [1, 1, 1],
      fog: ev?.kind === 'fog' ? fade : 0, rain: this.rainAmt, flash: this.flash * (Math.random() < 0.85 ? 1 : 0.4) });
  }
  // ---------------------------------------------------------------- world objects
  /** Draw something animated into its own small canvas and show it as a GPU sprite, so it sorts with the trees and units. */
  dynDraw(key: string, wx: number, wy: number, hw: number, up: number, down: number, fn: () => void) {
    const gpu = this.gpu!, z = this.cam.zoom, [px, py] = this.cam.toScreen(wx, wy);
    const d = gpu.dyn(key, hw * 2 * z, (up + down) * z), ax = hw * z, ay = up * z;
    d.ctx.setTransform(1, 0, 0, 1, ax - px, ay - py);
    const prev = this.ctx; this.ctx = d.ctx; try { fn(); } finally { this.ctx = prev; }
    gpu.obj(d.tex, Math.round(px - ax), Math.round(py - ay), 0, 0, 1, 1);
  }
  diamond(x: number, y: number, w: number, h: number) { const c = this.ctx; c.beginPath(); c.moveTo(x, y - h); c.lineTo(x + w, y); c.lineTo(x, y + h); c.lineTo(x - w, y); c.closePath(); }
  sprites: Record<string, { c: HTMLCanvasElement; ax: number; ay: number; w: number; h: number }> = {};
  sprite(key: string, w: number, h: number, ax: number, ay: number, fn: (c: CanvasRenderingContext2D) => void) {
    if (ink()) key += '~i'; let sp = this.sprites[key];
    if (!sp) { let cv = document.createElement('canvas'); cv.width = w * 2; cv.height = h * 2; const c = cv.getContext('2d')!; c.scale(2, 2); c.translate(ax, ay); fn(c); if (ink() && /^(tree|rock)/.test(key) && !key.startsWith('tree_p') && !key.startsWith('rock_p')) cv = inkOutline(cv); sp = this.sprites[key] = { c: cv, ax, ay, w, h }; }
    return sp;
  }
  blit(sp: { c: HTMLCanvasElement; ax: number; ay: number; w: number; h: number }, px: number, py: number, sc: number) { this.ctx.drawImage(sp.c, px - sp.ax * sc, py - sp.ay * sc, sp.w * sc, sp.h * sc); }
  drawTree(x: number, y: number, i: number, wood: number) {
    const z = this.cam.zoom; const d = this.g.deco[i];
    let [px, py] = this.cam.toScreen(x + 0.5, y + 0.5);
    if (ink()) { px += ((d >> 3) % 9 - 4) * 0.9 * z; py += ((d >> 5) % 5 - 2) * 0.8 * z; } // ink pines: nudge off the tile grid so forests read as a mass, not planted rows
    const sc = z * (0.75 + (d % 5) * 0.08) * (0.5 + 0.5 * Math.min(1, wood / 100));
    const burning = this.g.fire[i] > 0; const kind = d % 3;
    const sp = ink() ? this.sprite('tree_p' + kind + (burning ? 'b' : ''), 60, 96, 30, 88, c => drawPine(c, kind, burning)) : this.sprite('tree' + kind + (burning ? 'b' : ''), 40, 64, 20, 58, c => {
      const base = burning ? '#3a2a1a' : ink() ? ['#2f6a2a', '#3f7a2c', '#2c5e3a'][kind] : kind === 0 ? '#1e4a34' : kind === 1 ? '#24502e' : '#2a4a3c';
      const hi = burning ? '#5a3a1a' : ink() ? ['#4f9a38', '#62a83c', '#468a4c'][kind] : kind === 0 ? '#2e6a48' : kind === 1 ? '#3a7040' : '#3c6a56';
      c.fillStyle = 'rgba(0,0,0,0.3)'; c.beginPath(); c.ellipse(0, 0, 14, 6, 0, 0, Math.PI * 2); c.fill();
      c.fillStyle = '#3a2618'; c.fillRect(-2, -12, 4, 12);
      if (kind === 2) { c.fillStyle = base; c.beginPath(); c.arc(0, -24, 13, 0, Math.PI * 2); c.fill(); c.fillStyle = hi; c.beginPath(); c.arc(-3, -28, 7, 0, Math.PI * 2); c.fill(); }
      else for (let k = 0; k < 3; k++) { const w = 14 - k * 3.5, top = -(18 + k * 10) - 12, bot = -(8 + k * 10); c.fillStyle = k % 2 ? hi : base; c.beginPath(); c.moveTo(0, top); c.lineTo(w, bot); c.lineTo(-w, bot); c.closePath(); c.fill(); }
    });
    // wind: shear the tree about its base so the crown sways
    const wind = 1 + this.rainAmt * 1.6; const k = (0.07 * Math.sin(this.t * (1.1 + this.rainAmt) + x * 0.35 + y * 0.22) + 0.025 * Math.sin(this.t * 2.9 + d)) * wind - this.rainAmt * 0.05;
    if (this.gpu) { this.gpu.obj(this.gpu.tex(sp.c), px, py, sp.ax / sp.w, sp.ay / sp.h, sc / 2, sc / 2, 0, Math.asin(Math.max(-0.5, Math.min(0.5, -k)))); return; }
    const c = this.ctx; c.save(); c.transform(1, 0, -k, 1, px, py); c.drawImage(sp.c, -sp.ax * sc, -sp.ay * sc, sp.w * sc, sp.h * sc); c.restore();
  }
  /** Long soft shadows on the ground, cast by trees, buildings and units away from the nearest lamp. */
  castShadows(gpu: Gpu, minX: number, maxX: number, minY: number, maxY: number) {
    const g = this.g, z = this.cam.zoom; const lamps: number[] = [];
    for (const e of g.list) {
      if (e.dead) continue;
      if (e.kind === 'bldg' && e.built && e.b!.light && g.players[e.owner].faction === 'L') { const lk = g.litK(e); if (lk > 0) lamps.push(e.x, e.y, e.b!.light * g.bRadMult(e) * 1.5 * lk); }
      else if (e.kind === 'unit' && g.lightOf(e) >= 3) lamps.push(e.x, e.y, g.lightOf(e) * 1.3);
      else if (e.kind === 'obj' && e.objKind === 'lighthouse' && e.capOwner! >= 0 && g.players[e.capOwner!].faction === 'L') lamps.push(e.x, e.y, 10);
    }
    if (!lamps.length) return;
    const cast = (x: number, y: number, size: number, skip = -1) => {
      let best = 1e9, bi = -1;
      for (let j = 0; j < lamps.length; j += 3) { if (j === skip) continue; const dx = x - lamps[j], dy = y - lamps[j + 1], d2 = dx * dx + dy * dy; if (d2 < lamps[j + 2] * lamps[j + 2] && d2 / (lamps[j + 2] * lamps[j + 2]) < best) { best = d2 / (lamps[j + 2] * lamps[j + 2]); bi = j; } }
      if (bi < 0) return;
      const dx = x - lamps[bi], dy = y - lamps[bi + 1], d = Math.max(0.3, Math.hypot(dx, dy)); const len = (0.7 + Math.min(d, 9) * 0.32) * size;
      const [ax, ay] = this.cam.toScreen(x, y), [bx, by] = this.cam.toScreen(x + dx / d * len, y + dy / d * len);
      gpu.shadow(ax, ay, Math.atan2(by - ay, bx - ax), Math.hypot(bx - ax, by - ay), 17 * z * size, 0.95 * (1 - Math.sqrt(best) * 0.5));
    };
    for (let y = minY; y <= maxY; y++) for (let x = minX; x <= maxX; x++) { const i = y * N + x; if (g.trees[i] > 0 && g.explored[i]) cast(x + 0.5, y + 0.5, 1); }
    for (const e of g.list) {
      if (e.dead || e.x < minX || e.x > maxX || e.y < minY || e.y > maxY) continue;
      if (e.kind === 'bldg' && g.explored[g.tileOf(e.x, e.y)]) cast(e.x, e.y, 1 + e.size! * 0.7);
      else if (e.kind === 'unit' && e.u!.domain === 'ground' && (e.owner === g.human || g.vis[g.tileOf(e.x, e.y)])) cast(e.x, e.y, 0.35 + e.u!.size * 0.5);
    }
  }
  /** Embers drifting up from fires and the great lamps. */
  drawEmbers(dt: number, minX: number, maxX: number, minY: number, maxY: number) {
    const g = this.g, z = this.cam.zoom;
    if (this.embers.length < 400) {
      for (const i of g.burning) { const x = i % N, y = (i / N) | 0; if (x < minX || x > maxX || y < minY || y > maxY || !g.explored[i] || Math.random() > dt * 5) continue; this.embers.push({ x: x + Math.random(), y: y + Math.random(), z: 0.2, vx: 0, vy: 0, vz: 0.6 + Math.random() * 0.8, t: 0, life: 1.5 + Math.random() * 2, s: 2 + Math.random() * 2.5 }); }
      for (const e of g.list) if (!e.dead && e.kind === 'bldg' && e.built && e.b!.light && g.litK(e) > 0.2 && (e.key === 'hearth' || e.key === 'beacon' || e.key === 'foundry' || e.size === 1) && e.x > minX && e.x < maxX && e.y > minY && e.y < maxY && g.players[e.owner].faction === 'L' && Math.random() < dt * 0.9)
        this.embers.push({ x: e.x + (Math.random() - 0.5) * 0.6, y: e.y + (Math.random() - 0.5) * 0.6, z: e.size === 1 ? 1.2 : e.key === 'beacon' ? 4.5 : 1.6, vx: 0, vy: 0, vz: 0.3 + Math.random() * 0.4, t: 0, life: 2 + Math.random() * 2, s: 1.5 + Math.random() * 1.5 });
    }
    for (let k = this.embers.length - 1; k >= 0; k--) {
      const p = this.embers[k]; p.t += dt; if (p.t > p.life) { this.embers.splice(k, 1); continue; }
      p.vx += (Math.sin(this.t * 1.7 + k) * 0.5 + 0.25) * dt; p.vy += (Math.cos(this.t * 1.3 + k * 2) * 0.5 - 0.25) * dt;
      p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
      const [px, py] = this.cam.toScreen(p.x, p.y, p.z); const f = Math.min(1, p.t * 3, (p.life - p.t) / 0.8) * (0.7 + 0.3 * Math.sin(this.t * 20 + k));
      this.glowAt(px, py, p.s, 'fire', f);
    }
  }
  drawStump(x: number, y: number) { const [px, py] = this.cam.toScreen(x + 0.5, y + 0.5); const z = this.cam.zoom; const c = this.ctx; c.fillStyle = '#2a1e16'; c.fillRect(px - 3 * z, py - 4 * z, 6 * z, 4 * z); c.fillStyle = '#4a3a2a'; c.beginPath(); c.ellipse(px, py - 4 * z, 3 * z, 1.5 * z, 0, 0, Math.PI * 2); c.fill(); }
  drawDecor(x: number, y: number, d: number) {
    const [px, py] = this.cam.toScreen(x + 0.3 + (d % 4) * 0.1, y + 0.5); const z = this.cam.zoom; const c = this.ctx;
    if (d % 2) { c.fillStyle = '#5a5a60'; c.beginPath(); c.ellipse(px, py - 2 * z, 5 * z, 3 * z, 0, 0, Math.PI * 2); c.fill(); c.fillStyle = '#76767e'; c.beginPath(); c.ellipse(px - 1 * z, py - 3 * z, 3 * z, 1.6 * z, 0, 0, Math.PI * 2); c.fill(); }
    else { c.strokeStyle = '#5a8a3a'; c.lineWidth = 1 * z; for (let k = -2; k <= 2; k++) { c.beginPath(); c.moveTo(px + k * 2 * z, py); c.lineTo(px + k * 3 * z + Math.sin(this.t + d) * z, py - 7 * z); c.stroke(); } }
  }
  drawMushroom(x: number, y: number, d: number) {
    const [px, py] = this.cam.toScreen(x + 0.5, y + 0.5); const z = this.cam.zoom; const c = this.ctx;
    c.fillStyle = '#c8c0b0'; c.fillRect(px - 1 * z, py - 5 * z, 2 * z, 5 * z);
    c.fillStyle = d % 2 ? '#3be8b0' : '#7d9bff'; c.beginPath(); c.ellipse(px, py - 5 * z, 4 * z, 2.5 * z, 0, Math.PI, 0); c.fill();
  }
  drawRock(x: number, y: number, i: number) {
    const d = this.g.deco[i] & 31; const [px, py] = this.cam.toScreen(x + 0.5, y + 0.5);
    const sp = this.sprite('rock' + d, 80, 70, 40, 46, c => {
      const n = 2 + (d % 2);
      for (let k = 0; k < n; k++) {
        const ox = ((d >> (k % 3)) * 7 + k * 3) % 5 / 5 - 0.4, oy = ((d >> ((k + 1) % 3)) * 5 + k * 7) % 5 / 5 - 0.4;
        const qx = (ox - oy) * 0.6 * 32, qy = (ox + oy) * 0.6 * 16;
        const w = 12 + ((d + k * 37) % 9), h = 14 + ((d * 7 + k * 13) % 18);
        c.fillStyle = 'rgba(0,0,0,0.3)'; c.beginPath(); c.ellipse(qx, qy, w * 1.1, w * 0.5, 0, 0, Math.PI * 2); c.fill();
        c.fillStyle = '#3a3a44'; c.beginPath(); c.moveTo(qx - w, qy); c.lineTo(qx - w * 0.7, qy - h * 0.8); c.lineTo(qx - w * 0.1, qy - h); c.lineTo(qx + w * 0.6, qy - h * 0.7); c.lineTo(qx + w, qy - h * 0.1); c.lineTo(qx + w * 0.5, qy + w * 0.35); c.lineTo(qx - w * 0.5, qy + w * 0.35); c.closePath(); c.fill();
        c.fillStyle = '#55555f'; c.beginPath(); c.moveTo(qx - w * 0.7, qy - h * 0.8); c.lineTo(qx - w * 0.1, qy - h); c.lineTo(qx + w * 0.6, qy - h * 0.7); c.lineTo(qx + w * 0.1, qy - h * 0.45); c.closePath(); c.fill();
        c.fillStyle = '#2a2a32'; c.beginPath(); c.moveTo(qx + w * 0.6, qy - h * 0.7); c.lineTo(qx + w, qy - h * 0.1); c.lineTo(qx + w * 0.5, qy + w * 0.35); c.lineTo(qx + w * 0.1, qy - h * 0.45); c.closePath(); c.fill();
        if ((d + k) % 4 === 0) { c.fillStyle = '#3a5a3a'; c.fillRect(qx - w * 0.4, qy - h * 0.85, w * 0.5, 2); }
      }
    });
    if (this.gpu) { const z = this.cam.zoom; this.gpu.obj(this.gpu.tex(sp.c), px, py, sp.ax / sp.w, sp.ay / sp.h, z / 2, z / 2); return; }
    this.blit(sp, px, py, this.cam.zoom);
  }
  drawOre(e: Ent) {
    const c = this.ctx, z = this.cam.zoom; const [px, py] = this.cam.toScreen(e.x, e.y);
    c.fillStyle = '#14110e'; c.beginPath(); c.ellipse(px, py, 22 * z, 11 * z, 0, 0, Math.PI * 2); c.fill();
    const glint = 0.55 + 0.45 * Math.sin(this.t * 1.7 + e.id);
    for (const [dx, dy, w, h] of [[-9, 2, 9, 12], [0, -2, 11, 17], [9, 3, 8, 10], [-3, 5, 7, 8]]) {
      c.fillStyle = '#4a4a54'; c.beginPath(); c.moveTo(px + dx * z - w * z, py + dy * z); c.lineTo(px + dx * z - w * 0.3 * z, py + dy * z - h * z); c.lineTo(px + dx * z + w * 0.5 * z, py + dy * z - h * 0.8 * z); c.lineTo(px + dx * z + w * z, py + dy * z); c.closePath(); c.fill();
      c.strokeStyle = '#0d0b0a'; c.lineWidth = 1.5 * z; c.stroke();
      c.fillStyle = hex('#cfd6e8', 0.35 + 0.4 * glint); c.fillRect(px + dx * z - 1 * z, py + dy * z - h * 0.7 * z, 2.5 * z, 2.5 * z);
    }
  }
  drawSeep(e: Ent) {
    if (e.key === 'ore') { this.drawOre(e); return; }
    const c = this.ctx, z = this.cam.zoom; const [px, py] = this.cam.toScreen(e.x, e.y);
    const star = e.data?.star; const lp = this.g.players[this.g.human].faction === 'L';
    if (lp && !star) { this.drawTarPit(e, px, py, z); return; }
    c.fillStyle = '#1a1410'; c.beginPath(); c.ellipse(px, py, 22 * z, 11 * z, 0, 0, Math.PI * 2); c.fill();
    const col = star ? '#9ff' : lp ? '#c98a2a' : '#3be8b0';
    const pulse = 0.6 + 0.4 * Math.sin(this.t * 2 + e.id);
    c.fillStyle = hex(star ? '#66ccff' : lp ? '#8a5a1a' : '#1a8a6a', 0.9); c.beginPath(); c.ellipse(px, py, 16 * z, 8 * z, 0, 0, Math.PI * 2); c.fill();
    c.fillStyle = col; c.globalAlpha = pulse; c.beginPath(); c.ellipse(px - 3 * z, py - 1 * z, 7 * z, 3 * z, 0, 0, Math.PI * 2); c.fill(); c.globalAlpha = 1;
    // bubbles
    for (let k = 0; k < 3; k++) { const ph = (this.t * 0.8 + k / 3 + e.id * 0.1) % 1; c.fillStyle = hex('#ffffff', 0.4 * (1 - ph)); c.beginPath(); c.arc(px + (k - 1) * 6 * z, py - ph * 14 * z, 2 * z * (1 - ph), 0, Math.PI * 2); c.fill(); }
    if (star) { c.fillStyle = '#bff'; for (let k = 0; k < 4; k++) { c.beginPath(); c.moveTo(px + (k - 1.5) * 5 * z, py); c.lineTo(px + (k - 1.5) * 5 * z + 2 * z, py - 14 * z); c.lineTo(px + (k - 1.5) * 5 * z + 4 * z, py); c.fill(); } }
  }
  /** Oil seep, Watch eyes: a grim pit of black tar with a dull amber sheen, slow bubbles and a wisp of smoke, ringed with ink hatching. */
  drawTarPit(e: Ent, px: number, py: number, z: number) {
    const c = this.ctx, t = this.t;
    c.fillStyle = 'rgba(20,14,10,0.55)'; c.beginPath(); c.ellipse(px, py + 1 * z, 27 * z, 13.5 * z, 0, 0, Math.PI * 2); c.fill(); // stained earth
    c.strokeStyle = 'rgba(21,16,12,0.7)'; c.lineWidth = 1 * z;
    for (let k = 0; k < 14; k++) { const a = k / 14 * Math.PI * 2 + e.id; const r0 = 0.88, r1 = 1.12 + 0.12 * ((k * 7 + e.id) % 3); c.beginPath(); c.moveTo(px + Math.cos(a) * 24 * r0 * z, py + Math.sin(a) * 12 * r0 * z); c.lineTo(px + Math.cos(a + 0.05) * 24 * r1 * z, py + Math.sin(a + 0.05) * 12 * r1 * z); c.stroke(); }
    c.fillStyle = '#0d0907'; c.beginPath(); c.ellipse(px, py, 21 * z, 10.5 * z, 0, 0, Math.PI * 2); c.fill();
    c.fillStyle = '#1c1410'; c.beginPath(); c.ellipse(px - 2 * z, py - 1 * z, 15 * z, 7 * z, 0, 0, Math.PI * 2); c.fill();
    c.strokeStyle = hex('#b8782a', 0.35 + 0.15 * Math.sin(t * 1.5 + e.id)); c.lineWidth = 1.6 * z; c.beginPath(); c.ellipse(px - 4 * z, py - 2 * z, 9 * z, 3.6 * z, 0, Math.PI * 1.1, Math.PI * 1.8); c.stroke(); // dull sheen
    for (let k = 0; k < 2; k++) { const ph = (t * 0.35 + k * 0.5 + e.id * 0.13) % 1; const bx = px + (k ? 7 : -8) * z, by = py + (k ? 1 : -1) * z; c.strokeStyle = hex('#8a6a3a', 0.6 * (1 - ph)); c.lineWidth = 1 * z; c.beginPath(); c.arc(bx, by - ph * 3 * z, (1.5 + 3 * ph) * z, 0, Math.PI * 2); c.stroke(); }
    for (let k = 0; k < 2; k++) { const ph = (t * 0.2 + k / 2 + e.id * 0.07) % 1; c.fillStyle = `rgba(40,34,30,${0.35 * (1 - ph)})`; c.beginPath(); c.arc(px + 3 * z + Math.sin(ph * 5 + k) * 3 * z, py - 4 * z - ph * 26 * z, (3 + ph * 7) * z, 0, Math.PI * 2); c.fill(); }
  }
  /** A townsperson: a small inked figure in a long coat, with the tool of their trade, and a little work animation. */
  drawFolk(f: Folk) {
    const c = this.ctx, z = this.cam.zoom, t = this.t; const [px, py] = this.cam.toScreen(f.x, f.y);
    const moving = f.wait <= 0, ph = t * (f.state === 'flee' ? 14 : 7) + f.phase, bob = moving ? Math.abs(Math.sin(ph)) * 1.6 * z : 0, dir = Math.cos(f.face) >= 0 ? 1 : -1;
    const coat = ({ jack: '#6a4a2a', tar: '#2e2a26', miner: '#5a5a58', patron: '#7a3a2e', priest: '#d8cba8', nurse: '#cfc6b4', farmer: '#8a7a3a', porter: '#5a4a3a' } as Record<string, string>)[f.kind] || '#6a4a2a';
    const hat = ({ jack: '#3a2a1a', tar: '#15100c', miner: '#8a7a50', patron: '#2f3340', priest: '#cfc6b4', nurse: '#e6dccb', farmer: '#c9b46a', porter: '#2a2420' } as Record<string, string>)[f.kind] || '#2f3340';
    c.fillStyle = 'rgba(0,0,0,0.3)'; c.beginPath(); c.ellipse(px, py + 1 * z, 6 * z, 2.6 * z, 0, 0, Math.PI * 2); c.fill();
    c.strokeStyle = '#15100c'; c.lineWidth = 1.3 * z; c.lineJoin = 'round';
    const top = py - 17 * z - bob;
    if (moving) { const sw = Math.sin(ph) * 2.2 * z; c.beginPath(); c.moveTo(px - 1.5 * z, py - 6 * z); c.lineTo(px - 1.5 * z + sw, py); c.moveTo(px + 1.5 * z, py - 6 * z); c.lineTo(px + 1.5 * z - sw, py); c.stroke(); }
    c.fillStyle = coat; c.beginPath(); c.moveTo(px - 4 * z, py - 2 * z - bob * 0.3); c.lineTo(px - 3 * z, top + 5 * z); c.lineTo(px + 3 * z, top + 5 * z); c.lineTo(px + 4 * z, py - 2 * z - bob * 0.3); c.closePath(); c.fill(); c.stroke();
    c.fillStyle = '#d9b99a'; c.beginPath(); c.arc(px, top + 3.2 * z, 2.7 * z, 0, Math.PI * 2); c.fill(); c.stroke();
    c.fillStyle = hat; c.beginPath(); c.ellipse(px, top + 1.6 * z, 4.6 * z, 1.5 * z, 0, 0, Math.PI * 2); c.fill(); c.stroke(); c.fillRect(px - 2 * z, top - 2 * z, 4 * z, 3.4 * z); c.strokeRect(px - 2 * z, top - 2 * z, 4 * z, 3.4 * z);
    // tool, swung when working
    const swing = f.state === 'work' ? Math.sin(t * 9 + f.phase) * 0.7 : 0.25; const hx = px + dir * 3.5 * z, hy = top + 8 * z;
    c.strokeStyle = '#15100c'; c.lineWidth = 1.6 * z; c.beginPath(); c.moveTo(hx, hy);
    const tl = f.kind === 'jack' || f.kind === 'farmer' ? 9 : f.kind === 'miner' ? 9 : f.kind === 'tar' ? 12 : f.kind === 'priest' ? 8 : 5;
    const ex = hx + dir * Math.cos(-1.1 + swing * dir) * tl * z, ey = hy + Math.sin(-1.1 + swing * dir) * tl * z; c.lineTo(ex, ey); c.stroke();
    if (f.kind === 'farmer') { c.fillStyle = '#6a4a2a'; c.fillRect(ex - 2.5 * z, ey - 1 * z, 5 * z, 1.6 * z); } else if (f.kind === 'porter') { c.fillStyle = '#7a5a30'; c.fillRect(ex - 2 * z, ey - 2 * z, 4 * z, 4 * z); } else if (f.kind === 'jack' || f.kind === 'miner') { c.fillStyle = '#9aa0a8'; c.fillRect(ex - 2 * z, ey - 1.5 * z, 4 * z, 2.4 * z); }
    else if (f.kind === 'priest' || f.kind === 'nurse') { c.fillStyle = '#f2a541'; c.beginPath(); c.arc(ex, ey, 1.8 * z, 0, Math.PI * 2); c.fill(); }
    else if (f.kind === 'patron') { c.fillStyle = '#c9a34a'; c.fillRect(ex - 1.5 * z, ey - 2 * z, 3 * z, 3.4 * z); }
  }
  drawHole(h: any) {
    const c = this.ctx, z = this.cam.zoom; const [px, py] = this.cam.toScreen(h.x, h.y);
    const r = (h.kind === 'cave' ? 58 : h.kind === 'pit' ? (h.deep ? 46 : 38) : 30) * z;
    const moon = this.g.event?.kind === 'eclipse';
    c.save();
    if (h.mouth) { // a cave opening in a rock face: outcrop behind, dark arch facing out
      const w = (h.kind === 'cave' ? 84 : 54) * z, ht = (h.kind === 'cave' ? 92 : 62) * z, bx = px - 10 * z, by = py - 4 * z;
      c.fillStyle = 'rgba(0,0,0,0.4)'; c.beginPath(); c.ellipse(bx, by + 6 * z, w * 1.2, w * 0.45, 0, 0, Math.PI * 2); c.fill();
      c.fillStyle = '#3a3a44'; c.beginPath(); c.moveTo(bx - w, by + 4 * z); c.lineTo(bx - w * 0.85, by - ht * 0.7); c.lineTo(bx - w * 0.3, by - ht); c.lineTo(bx + w * 0.4, by - ht * 0.9); c.lineTo(bx + w, by - ht * 0.3); c.lineTo(bx + w * 0.9, by + 6 * z); c.closePath(); c.fill();
      c.fillStyle = '#55555f'; c.beginPath(); c.moveTo(bx - w * 0.85, by - ht * 0.7); c.lineTo(bx - w * 0.3, by - ht); c.lineTo(bx + w * 0.4, by - ht * 0.9); c.lineTo(bx - w * 0.05, by - ht * 0.6); c.closePath(); c.fill();
      c.fillStyle = '#2a2a32'; c.beginPath(); c.moveTo(bx + w * 0.4, by - ht * 0.9); c.lineTo(bx + w, by - ht * 0.3); c.lineTo(bx + w * 0.9, by + 6 * z); c.lineTo(bx + w * 0.35, by - ht * 0.2); c.closePath(); c.fill();
      // the opening, with a faint glow from the things inside
      if (!h.sealed) { const gr = c.createRadialGradient(bx, by - ht * 0.25, 0, bx, by - ht * 0.25, w * 0.9); const gc = moon ? '255,50,40' : '63,240,216'; gr.addColorStop(0, `rgba(${gc},${h.open > 0 ? 0.35 : 0.18})`); gr.addColorStop(1, `rgba(${gc},0)`); c.fillStyle = gr; c.beginPath(); c.arc(bx, by - ht * 0.25, w * 0.9, 0, Math.PI * 2); c.fill(); }
      const aw = w * 0.5, ah = ht * 0.62;
      c.fillStyle = '#000'; c.beginPath(); c.moveTo(bx - aw, by + 6 * z); c.quadraticCurveTo(bx - aw * 1.05, by - ah, bx, by - ah); c.quadraticCurveTo(bx + aw * 1.05, by - ah, bx + aw, by + 6 * z); c.closePath(); c.fill();
      c.strokeStyle = '#1c1c22'; c.lineWidth = 3 * z; c.stroke();
      // rubble spilling out
      c.fillStyle = '#44444e'; for (const [ox, oy, rr] of [[-0.9, 0.25, 5], [0.8, 0.3, 4], [0.5, 0.5, 3], [-0.5, 0.55, 3]]) { c.beginPath(); c.ellipse(bx + ox * w, by + oy * ht * 0.4 + 6 * z, rr * z * 1.4, rr * z * 0.8, 0, 0, Math.PI * 2); c.fill(); }
      if (h.sealed) { c.strokeStyle = 'rgba(255,200,110,0.6)'; c.lineWidth = 2 * z; c.setLineDash([4 * z, 4 * z]); c.beginPath(); c.moveTo(bx - aw, by + 6 * z); c.quadraticCurveTo(bx - aw * 1.05, by - ah, bx, by - ah); c.quadraticCurveTo(bx + aw * 1.05, by - ah, bx + aw, by + 6 * z); c.stroke(); }
      else { const col = moon ? '255,60,50' : '63,240,216'; const k = h.open > 0 ? 1 : 0.4 + 0.3 * Math.sin(this.t * 2 + h.y);
        for (let i = 0; i < (h.kind === 'cave' ? 4 : 2); i++) { const ex = bx + (i - (h.kind === 'cave' ? 1.5 : 0.5)) * aw * 0.45, ey = by - ah * (0.3 + 0.15 * Math.sin(i * 2.3 + h.x)); c.fillStyle = `rgba(${col},${k})`; c.beginPath(); c.arc(ex, ey, 1.8 * z, 0, Math.PI * 2); c.fill(); } }
      c.restore(); return;
    }
    // churned earth rim
    c.fillStyle = h.kind === 'pit' ? '#1c1b1a' : '#1a140e'; c.beginPath(); c.ellipse(px, py, r * 1.25, r * 0.62, 0, 0, Math.PI * 2); c.fill();
    c.fillStyle = '#000'; c.beginPath(); c.ellipse(px, py + 2 * z, r, r * 0.46, 0, 0, Math.PI * 2); c.fill();
    if (h.kind === 'cave') { c.fillStyle = '#100c09'; c.beginPath(); c.moveTo(px - r * 1.1, py); c.quadraticCurveTo(px - r * 0.6, py - r * 1.2, px, py - r * 1.05); c.quadraticCurveTo(px + r * 0.7, py - r * 1.1, px + r * 1.1, py); c.quadraticCurveTo(px, py - r * 0.35, px - r * 1.1, py); c.fill(); }
    if (h.sealed || h.dead) { c.strokeStyle = 'rgba(255,200,110,0.6)'; c.lineWidth = 2 * z; c.setLineDash([4 * z, 4 * z]); c.beginPath(); c.ellipse(px, py + 2 * z, r, r * 0.46, 0, 0, Math.PI * 2); c.stroke(); }
    else if (h.kind === 'pit') { const k = 0.5 + 0.5 * Math.sin(this.t * 1.3 + h.x); c.fillStyle = `rgba(255,255,255,${0.5 + 0.5 * k})`; for (const o of [-4, 4]) { c.beginPath(); c.arc(px + o * z, py + 1 * z, 1.6 * z, 0, Math.PI * 2); c.fill(); } }
    else { const col = moon ? '255,60,50' : '63,240,216'; const k = h.open > 0 ? 1 : 0.35 + 0.25 * Math.sin(this.t * 2 + h.y);
      for (let i = 0; i < 3; i++) { const a = this.t * 0.7 + i * 2.1 + h.x; c.fillStyle = `rgba(${col},${k})`; c.beginPath(); c.arc(px + Math.cos(a) * r * 0.5, py + 2 * z + Math.sin(a) * r * 0.2, 2 * z, 0, Math.PI * 2); c.fill(); } }
    c.restore();
  }
  drawObjective(e: Ent) {
    const c = this.ctx, z = this.cam.zoom; const [px, py] = this.cam.toScreen(e.x, e.y); const k = e.objKind;
    const ownerCol = e.capOwner! >= 0 ? PAL[this.g.players[e.capOwner!].faction].team : '#888';
    if (k === 'lighthouse') {
      c.fillStyle = 'rgba(0,0,0,0.35)'; c.beginPath(); c.ellipse(px, py, 26 * z, 13 * z, 0, 0, Math.PI * 2); c.fill();
      c.fillStyle = '#5a5a62'; c.beginPath(); c.moveTo(px - 12 * z, py); c.lineTo(px - 7 * z, py - 80 * z); c.lineTo(px + 7 * z, py - 80 * z); c.lineTo(px + 12 * z, py); c.closePath(); c.fill();
      c.fillStyle = '#7a3030'; for (let s = 0; s < 3; s++) c.fillRect(px - (11 - s * 1.5) * z, py - (18 + s * 22) * z, (22 - s * 3) * z, 8 * z);
      c.fillStyle = '#2a2a30'; c.fillRect(px - 10 * z, py - 92 * z, 20 * z, 12 * z);
      c.fillStyle = e.capOwner! >= 0 ? ownerCol : '#444'; c.fillRect(px - 7 * z, py - 90 * z, 14 * z, 9 * z);
      c.fillStyle = '#3a3a42'; c.beginPath(); c.moveTo(px - 12 * z, py - 92 * z); c.lineTo(px, py - 104 * z); c.lineTo(px + 12 * z, py - 92 * z); c.fill();
      this.drawCaptureRing(e, px, py);
    } else if (k === 'shrine') {
      c.fillStyle = '#4a4650'; this.diamond(px, py, 26 * z, 13 * z); c.fill();
      c.fillStyle = '#6a6470'; this.diamond(px, py - 4 * z, 22 * z, 11 * z); c.fill();
      for (const [dx, dy] of [[-14, -4], [14, -4], [0, -11], [0, 3]]) { c.fillStyle = '#5a5662'; c.fillRect(px + dx * z - 3 * z, py + dy * z - 24 * z, 6 * z, 22 * z); }
      c.fillStyle = e.capOwner! >= 0 ? ownerCol : '#aa8844'; c.beginPath(); c.arc(px, py - 22 * z + Math.sin(this.t * 2) * 3 * z, 6 * z, 0, Math.PI * 2); c.fill();
      this.drawCaptureRing(e, px, py);
    } else if (k === 'cache') {
      c.fillStyle = '#4a3220'; c.fillRect(px - 10 * z, py - 12 * z, 20 * z, 12 * z);
      c.fillStyle = '#6a4a2a'; c.beginPath(); c.ellipse(px, py - 12 * z, 10 * z, 5 * z, 0, Math.PI, 0); c.fill();
      c.fillStyle = '#e0b040'; c.fillRect(px - 2 * z, py - 10 * z, 4 * z, 5 * z);
      c.fillStyle = hex('#ffe080', 0.5 + 0.5 * Math.sin(this.t * 3)); c.fillRect(px - 9 * z, py - 13 * z, 18 * z, 1.5 * z);
    } else if (k === 'wreck') {
      const bob = Math.sin(this.t + e.id) * 2 * z;
      c.fillStyle = '#3a2a1c'; c.beginPath(); c.moveTo(px - 22 * z, py - 2 * z + bob); c.lineTo(px + 18 * z, py - 8 * z + bob); c.lineTo(px + 12 * z, py + 4 * z + bob); c.lineTo(px - 16 * z, py + 6 * z + bob); c.closePath(); c.fill();
      c.strokeStyle = '#2a1e14'; c.lineWidth = 3 * z; c.beginPath(); c.moveTo(px, py + bob); c.lineTo(px + 6 * z, py - 30 * z + bob); c.stroke();
      c.fillStyle = hex('#ffe080', 0.4 + 0.3 * Math.sin(this.t * 4)); c.beginPath(); c.arc(px - 6 * z, py - 4 * z + bob, 3 * z, 0, Math.PI * 2); c.fill();
    }
  }
  drawCaptureRing(e: Ent, px: number, py: number) {
    const c = this.ctx, z = this.cam.zoom; const cap = e.capture!;
    if (Math.abs(cap) < 0.01 || Math.abs(cap) >= 1) return;
    const who = cap > 0 ? 0 : 1; c.strokeStyle = PAL[this.g.players[who].faction].team; c.lineWidth = 3 * z;
    c.beginPath(); c.ellipse(px, py, 40 * z, 20 * z, 0, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * Math.abs(cap)); c.stroke();
  }

  // buildings --------------------------------------------------------
  /** An enemy building you can't see right now is drawn as last seen: no flicker or animation. */
  drawBuilding(e: Ent) {
    const prev = this.ctx, t0 = this.t; const frozen = e.owner !== this.g.human && isP(e.owner) && !this.g.vis[this.g.tileOf(e.x, e.y)];
    if (frozen) this.t = 0; this.frozenB = frozen;
    const sn = frozen && this.g.fogged(e) ? e.seen : undefined, live = sn ? { built: e.built, progress: e.progress, level: e.level, upgs: e.upgs, hp: e.hp, maxHp: e.maxHp, hitFlash: e.hitFlash } : undefined;
    if (sn) { e.built = sn.built; e.progress = sn.progress; e.level = sn.level; e.upgs = sn.upgs; e.hp = sn.hp; e.maxHp = sn.maxHp; e.hitFlash = 0; } // draw it as you last saw it
    try { this.drawBuilding0(e); } finally { if (live) Object.assign(e, live); this.ctx = prev; this.t = t0; this.frozenB = false; }
  }
  /** true while drawing an unseen enemy building: live-only extras (work effects, superweapon charge) are skipped */
  frozenB = false;
  drawBuilding0(e: Ent) {
    let c = this.ctx; const z = this.cam.zoom, b = e.b!; const f = this.g.players[e.owner].faction; const pal = PAL[f];
    const s = e.size!;
    const p = (x: number, y: number, h = 0) => { const [sx, sy] = this.cam.toScreen(x, y); return [sx, sy - h * z]; };
    const tx = e.tx!, ty = e.ty!;
    const inset = 0.12;
    const x0 = tx + inset, y0 = ty + inset, x1 = tx + s - inset, y1 = ty + s - inset;
    const prog = e.built ? 1 : Math.max(0.15, e.progress!);
    const H = ({ beacon: 62, heart: 52, lamppost: 6, gloomspire: 6, cottage: 18, broodpod: 14, barracks: 30, den: 26, dockyard: 22, grotto: 18, aerie: 34, roost: 34, foundry: 30, ossuary: 30, watchtower: 18, lurker: 14, sunforge: 40, maw: 26, cistern: 14, rotcache: 12 } as any)[e.key] || 24;
    const h = H * prog;
    const flash = e.hitFlash! > 0;
    const wall = flash ? '#fff' : f === 'L' ? (e.key === 'foundry' || e.key === 'sunforge' ? '#6a5a4a' : '#7a5a3a') : '#2e1e40';
    const wallR = flash ? '#ddd' : f === 'L' ? shade(e.key === 'foundry' || e.key === 'sunforge' ? '#6a5a4a' : '#7a5a3a', 0.7) : '#22162e';
    // shadow
    const [a1, a2] = p(x0, y0), [b1, b2] = p(x1 + 0.4, y0), [c1, c2] = p(x1 + 0.4, y1 + 0.4), [d1, d2] = p(x0, y1);
    if (!ink()) { c.fillStyle = 'rgba(0,0,0,0.35)'; c.beginPath(); c.moveTo(a1, a2); c.lineTo(b1, b2); c.lineTo(c1, c2); c.lineTo(d1, d2); c.fill(); }
    else if (e.key === 'farm') { const q = [p(x0, y0), p(x1, y0), p(x1, y1), p(x0, y1)], mx = (q[0][0] + q[2][0]) / 2, my = (q[0][1] + q[2][1]) / 2 - (q[2][1] - q[0][1]) * 0.1, k = 0.7, sq = q.map(v => [mx + (v[0] - mx) * k, my + (v[1] - my) * k]); this.drawFarmPlot(c, sq[0], sq[1], sq[2], sq[3], tx * 31 + ty * 17); }
    else this.drawGroundWearCached(c, this.cam.toScreen(e.x, e.y)[0], this.cam.toScreen(e.x, e.y)[1] + (e.size === 1 ? 0 : 3 * e.size! + 0.66 * e.size!) * this.cam.zoom - (2 * s + 0.8) * 16 * this.cam.zoom * 0.02, (s + 0.2) * 32 * this.cam.zoom * 0.6, (s + 0.4) * 16 * this.cam.zoom * 0.4, tx * 31 + ty * 17, !e.built ? 0.6 : 1); // ink style: worn grass patch + soft shadow instead of a dark diamond (Damon 2026-12-22)
    if (this.drawBldgArt(e, f, prog, flash)) { if (this.gpu) c = this.ctx = this.mainCtx; if (s === 1) { this.drawLevel(e, f, p(e.x, e.y, 0)); return; } }
    else if (s === 1) { if (b.role === 'tower') this.drawTower(e, f, pal, prog); else this.drawSpire(e, f, pal, prog); this.drawLevel(e, f, p(e.x, e.y, 0)); return; }
    // walls: left face (x0,y1)->(x1,y1), right face (x1,y0)->(x1,y1)
    const face = (pts: number[][], col: string) => { c.fillStyle = col; c.beginPath(); c.moveTo(pts[0][0], pts[0][1]); for (const q of pts.slice(1)) c.lineTo(q[0], q[1]); c.closePath(); c.fill(); };
    const sf = isP(e.owner) && e.owner !== 0 && f === 'L' ? 'S' : f; const art = hasArt(sf, e.key) && !!sprite(sf, e.key, e.level || 1, this.bldgPx(e));
    if (art) { /* drawn above */ }
    else if (f === 'L') {
      face([p(x0, y1), p(x1, y1), p(x1, y1, h), p(x0, y1, h)], wall);
      face([p(x1, y0), p(x1, y1), p(x1, y1, h), p(x1, y0, h)], wallR);
      // timber beams
      c.strokeStyle = '#3a2414'; c.lineWidth = 1.5 * z;
      for (let k = 0; k <= s; k++) { const t = k / s; const [ax, ay] = p(x0 + (x1 - x0) * t, y1), [bx, by] = p(x0 + (x1 - x0) * t, y1, h); c.beginPath(); c.moveTo(ax, ay); c.lineTo(bx, by); c.stroke(); const [cx2, cy2] = p(x1, y0 + (y1 - y0) * t), [dx2, dy2] = p(x1, y0 + (y1 - y0) * t, h); c.beginPath(); c.moveTo(cx2, cy2); c.lineTo(dx2, dy2); c.stroke(); }
      // windows lit
      if (e.built) {
        c.fillStyle = hex('#ffcc66', 0.8 + 0.2 * Math.sin(this.t * 3 + e.id));
        for (let k = 0; k < s; k++) { const [wx, wy] = p(x0 + (k + 0.5) * (x1 - x0) / s, y1, h * 0.55); c.fillRect(wx - 2.5 * z, wy - 3 * z, 5 * z, 6 * z); const [vx, vy] = p(x1, y0 + (k + 0.5) * (y1 - y0) / s, h * 0.55); c.fillRect(vx - 2.5 * z, vy - 3 * z, 5 * z, 6 * z); }
      }
      // roof
      if (e.built || prog > 0.6) {
        const rh = s * 12; const roofC = e.key === 'foundry' || e.key === 'sunforge' ? '#3a3a40' : (e.level || 1) >= 3 ? '#b8862a' : e.key === 'cottage' ? '#6a3a22' : e.key === 'barracks' ? '#7a2a2a' : '#8a2a1e'; const roofD = shade(roofC, 0.7);
        const mid1 = p((x0 + x1) / 2, y0, h + rh), mid2 = p((x0 + x1) / 2, y1, h + rh);
        if (e.key === 'aerie' || e.key === 'sunforge' || e.key === 'cistern' || e.key === 'foundry') {
          face([p(x0, y0, h), p(x1, y0, h), p(x1, y1, h), p(x0, y1, h)], '#5a4a3a');
        } else {
          face([p(x0, y0, h), p(x0, y1, h), mid2, mid1], shade(roofC, 0.8));
          face([p(x1, y0, h), p(x1, y1, h), mid2, mid1], roofC);
          face([p(x0, y1, h), p(x1, y1, h), mid2], roofD);
        }
      } else face([p(x0, y0, h), p(x1, y0, h), p(x1, y1, h), p(x0, y1, h)], '#5a4a3a');
      this.buildingExtrasL(e, p, h, prog);
    } else {
      // Gloam: Drowned Choir clams, coral and bone
      const [cx, cy] = p(e.x, e.y);
      if (flash) c.filter = 'brightness(3)';
      drawGloamBldg(c, e.key, cx, cy, s, z, prog, { t: this.t + e.id * 0.37, lv: e.level || 1, up: (k: string) => this.g.hasUpg(e, k), charge: e.charge || 0, built: !!e.built });
      c.filter = 'none';
    }
    if (e.built && e.working && !this.frozenB) this.drawWorkFx(e, p);
    if (e.built && e.noRoom && e.owner === this.g.human) { const [hx, hy] = p(e.x, e.y, h + 26); c.font = `${Math.max(9, 11 * z)}px serif`; c.textAlign = 'center'; c.fillStyle = 'rgba(21,16,12,0.8)'; c.fillRect(hx - 38 * z, hy - 11 * z, 76 * z, 14 * z); c.fillStyle = '#f2c777'; c.fillText('No room: build housing', hx, hy); c.textAlign = 'start'; }
    if (!e.built) { // scaffolding
      c.strokeStyle = 'rgba(200,180,140,0.7)'; c.lineWidth = 1 * z;
      for (let k = 0; k < 4; k++) { const [ax, ay] = p(x0 + k * (x1 - x0) / 3, y1, 0), [bx, by] = p(x0 + k * (x1 - x0) / 3, y1, H); c.beginPath(); c.moveTo(ax, ay); c.lineTo(bx, by); c.stroke(); }
    }
    if (b.super && e.built && !this.frozenB) { // charge indicator (hidden on unseen enemy buildings: it would leak their charge)
      const [cx, cy] = p(e.x, e.y, H + 30); const ch = e.charge! / 180;
      c.strokeStyle = 'rgba(0,0,0,0.6)'; c.lineWidth = 5 * z; c.beginPath(); c.arc(cx, cy, 10 * z, 0, Math.PI * 2); c.stroke();
      c.strokeStyle = ch >= 1 ? (f === 'L' ? '#fff2a0' : '#e0a0ff') : pal.light; c.lineWidth = 3 * z; c.beginPath(); c.arc(cx, cy, 10 * z, -Math.PI / 2, -Math.PI / 2 + ch * Math.PI * 2); c.stroke();
    }
    if (prog >= 1 && !art) this.buildingDecor(e, f, p, h, x0, y0, x1, y1);
    this.drawLevel(e, f, p(x0, y1, h + 4));
    // team banner
    if (!(ink() && e.owner === 0)) { const [bx, by] = p(x0, y1, h + 4); c.fillStyle = pal.team; c.fillRect(bx, by - 14 * z, 1.5 * z, 14 * z); c.fillRect(bx + 1.5 * z, by - 14 * z, 7 * z, 5 * z); } // ink style: your own buildings carry no flag (other owners keep their team flag)
  }
  /** Gathering buildings at work: black smoke from the rendery, dust from the mine, flying chips at the lumber camp. */
  drawWorkFx(e: Ent, p: (x: number, y: number, h?: number) => number[]) {
    const c = this.ctx, z = this.cam.zoom, t = this.t, s = e.size!; const [bx, by] = p(e.x + s * 0.28, e.y - s * 0.28, 0);
    if (e.key === 'rendery') {
      // smoke rises from the chimney top in the sprite (concept point 160,70; sprite origin is concept 100,180 at scale s*0.33*z)
      let sx = bx, sy = by - 50 * z; if (ink()) { const [ox, oy] = this.cam.toScreen(e.x, e.y), sc = s * 0.33 * z; sx = ox + 60 * sc; sy = oy + s * 3 * z - 110 * sc; }
      for (let k = 0; k < 4; k++) { const ph = (t * 0.25 + k / 4) % 1; c.fillStyle = `rgba(28,24,22,${0.55 * (1 - ph)})`; c.beginPath(); c.arc(sx + Math.sin(ph * 6 + k) * 5 * z + ph * 10 * z, sy - ph * 55 * z, (5 + ph * 12) * z, 0, Math.PI * 2); c.fill(); }
    }
    else if (e.key === 'mine') { const [mx, my] = p(e.x - s * 0.15, e.y + s * 0.4, 0); for (let k = 0; k < 3; k++) { const ph = (t * 0.5 + k / 3) % 1; c.fillStyle = `rgba(150,140,125,${0.4 * (1 - ph)})`; c.beginPath(); c.arc(mx + (k - 1) * 8 * z, my - (6 + ph * 14) * z, (3 + ph * 5) * z, 0, Math.PI * 2); c.fill(); } }
    else if (e.key === 'lumbercamp') { const [lx, ly] = p(e.x + s * 0.3, e.y + s * 0.3, 0); for (let k = 0; k < 3; k++) { const ph = (t * 1.3 + k / 3 + e.id * 0.1) % 1; c.fillStyle = hex('#d9b878', 0.85 * (1 - ph)); c.fillRect(lx + (k - 1) * 7 * z + ph * 6 * z, ly - (4 + Math.sin(ph * Math.PI) * 12) * z, 2.2 * z, 1.4 * z); } }
  }
  bldgPx(e: Ent) { return Math.min(720, 160 * (e.size || 1)); }
  /** Ink style: the farm sits on a square plot of worn earth covering its whole footprint, with grass tufts along the edge. */
  drawFarmPlot(c: CanvasRenderingContext2D, A: number[], B: number[], C: number[], D: number[], seed: number) {
    const rnd = (i: number) => { const v = Math.sin(seed * 12.9898 + i * 78.233) * 43758.5453; return v - Math.floor(v); };
    const L = (a: number[], b: number[], t: number) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
    c.save(); c.fillStyle = 'rgba(96,74,38,0.9)'; c.beginPath(); c.moveTo(A[0], A[1]); c.lineTo(B[0], B[1]); c.lineTo(C[0], C[1]); c.lineTo(D[0], D[1]); c.closePath(); c.fill();
    c.strokeStyle = 'rgba(52,34,16,0.55)'; c.lineWidth = Math.max(1, Math.abs(B[0] - A[0]) * 0.012);
    for (let i = 1; i < 6; i++) { const a = L(A, D, i / 6), b = L(B, C, i / 6); c.beginPath(); c.moveTo(a[0], a[1]); c.lineTo(b[0], b[1]); c.stroke(); } // plough furrows
    c.strokeStyle = 'rgba(40,90,30,0.85)'; c.lineWidth = Math.max(1, Math.abs(B[0] - A[0]) * 0.016);
    const edges = [[A, B], [B, C], [C, D], [D, A]];
    for (let e = 0; e < 4; e++) for (let i = 0; i < 9; i++) { const q = L(edges[e][0], edges[e][1], (i + rnd(e * 9 + i)) / 9); const h = Math.abs(B[0] - A[0]) * 0.035; c.beginPath(); c.moveTo(q[0], q[1]); c.lineTo(q[0] - h * 0.3, q[1] - h); c.moveTo(q[0], q[1]); c.lineTo(q[0] + h * 0.35, q[1] - h * 0.9); c.stroke(); }
    c.restore();
  }
  /** Cached version of drawGroundWear: the gradients cost ~0.2 ms per building per frame, so each look (size, seed, built) is drawn once at zoom 1 and blitted scaled. */
  wearCache = new Map<string, { cv: HTMLCanvasElement; r: number }>();
  drawGroundWearCached(c: CanvasRenderingContext2D, cx: number, cy: number, rx: number, ry: number, seed: number, k: number) {
    const z = this.cam.zoom, R = Math.max(4, Math.round(rx / z)), RY = Math.max(2, Math.round(ry / z)), sd = ((seed % 6) + 6) % 6;
    const key = R + '|' + RY + '|' + sd + '|' + k; let w = this.wearCache.get(key);
    if (!w) {
      const S = 2, half = Math.ceil(R * 1.4) + 2, cv = document.createElement('canvas'); cv.width = cv.height = half * 2 * S;
      const cc = cv.getContext('2d')!; cc.scale(S, S); this.drawGroundWear(cc, half, half, R, RY, sd, k); w = { cv, r: half }; this.wearCache.set(key, w);
    }
    const sc = rx / R; c.drawImage(w.cv, cx - w.r * sc, cy - w.r * sc, w.r * 2 * sc, w.r * 2 * sc);
  }
  /** Ink style ground under a building: trampled/worn grass patch with a few tufts, then a soft cast shadow offset away from the light. */
  drawGroundWear(c: CanvasRenderingContext2D, cx: number, cy: number, rx: number, ry: number, seed: number, k: number) {
    const rnd = (i: number) => { const v = Math.sin(seed * 12.9898 + i * 78.233) * 43758.5453; return v - Math.floor(v); };
    c.save();
    // worn earth: soft brown-tan blob, uneven edge
    c.translate(cx, cy); c.scale(1, ry / rx);
    const g = c.createRadialGradient(0, 0, rx * 0.15, 0, 0, rx * 1.08);
    g.addColorStop(0, `rgba(96,74,38,${0.95 * k})`); g.addColorStop(0.65, `rgba(92,80,38,${0.7 * k})`); g.addColorStop(1, 'rgba(100,110,44,0)');
    c.fillStyle = g; c.beginPath();
    for (let i = 0; i <= 18; i++) { const a = i / 18 * Math.PI * 2, r = rx * (1 + (rnd(i) - 0.5) * 0.18); const x = Math.cos(a) * r, y = Math.sin(a) * r; i ? c.lineTo(x, y) : c.moveTo(x, y); }
    c.fill();
    // scuffs and tufts around the edge
    c.strokeStyle = 'rgba(60,40,20,0.35)'; c.lineWidth = Math.max(1, rx * 0.012);
    for (let i = 0; i < 9; i++) { const a = rnd(30 + i) * 6.28, r = rx * (0.35 + rnd(40 + i) * 0.5); const x = Math.cos(a) * r, y = Math.sin(a) * r; c.beginPath(); c.moveTo(x, y); c.lineTo(x + rx * 0.06, y - rx * 0.02); c.stroke(); }
    c.strokeStyle = 'rgba(40,90,30,0.75)'; c.lineWidth = Math.max(1, rx * 0.014);
    for (let i = 0; i < 14; i++) { const a = rnd(60 + i) * 6.28, r = rx * (0.9 + rnd(80 + i) * 0.16); const x = Math.cos(a) * r, y = Math.sin(a) * r; c.beginPath(); c.moveTo(x, y); c.lineTo(x - rx * 0.02, y - rx * 0.07); c.moveTo(x, y); c.lineTo(x + rx * 0.025, y - rx * 0.06); c.stroke(); }
    c.restore();
    // soft cast shadow, offset right and down
    c.save(); c.translate(cx + rx * 0.22, cy + ry * 0.12); c.scale(1, ry / rx);
    const sg = c.createRadialGradient(0, 0, rx * 0.1, 0, 0, rx * 0.95);
    sg.addColorStop(0, `rgba(10,8,4,${0.55 * k})`); sg.addColorStop(0.7, `rgba(10,8,4,${0.3 * k})`); sg.addColorStop(1, 'rgba(10,8,4,0)');
    c.fillStyle = sg; c.beginPath(); c.arc(0, 0, rx * 0.95, 0, Math.PI * 2); c.fill(); c.restore();
  }
  /** Concept-art buildings for the Last Watch and the Taken. Returns false if the art isn't ready (old drawing is used). */
  drawBldgArt(e: Ent, f: string, prog: number, flash: boolean) {
    if (isP(e.owner) && e.owner !== 0 && f === 'L') f = 'S';
    if (!hasArt(f, e.key)) return false; const spr = sprite(f, e.key, e.level || 1, this.bldgPx(e), e.key === 'beacon' ? (e.upgs || []).join(',') : ''); if (!spr) return false;
    const c = this.ctx, z = this.cam.zoom, s = e.size!; const [cx, cy] = this.cam.toScreen(e.x, e.y);
    const one = s === 1, sc = (one ? (e.key === 'watchtower' && ink() ? 0.5 : e.key === 'lamppost' ? LAMP_SC[Math.min(3, e.level || 1) - 1] : 0.36) : s * 0.33) * z;
    if (this.gpu) { const k = 280 * sc / spr.width; const t = prog >= 1 ? this.gpu.tex(spr) : this.gpu.clipTex(spr, Math.min(1, Math.max(0.05, prog) * 250 / 280 + 30 / 280));
      this.gpu.obj(t, cx, cy + (one ? 0 : s * 3 * z) + 30 * sc, 0.5, 1, k, k, 0, 0, e.built ? 1 : 0.8, flash); return true; }
    c.save(); c.translate(cx, cy + (one ? 0 : s * 3 * z)); if (flash) c.filter = 'brightness(2.5)'; if (!e.built) c.globalAlpha = 0.8;
    blit(c, spr, sc, prog); c.restore(); return true;
  }
  buildingExtrasL(e: Ent, p: (x: number, y: number, h?: number) => number[], h: number, prog: number) {
    const c = this.ctx, z = this.cam.zoom; if (prog < 1) return;
    const [cx, cy] = p(e.x, e.y, h + e.size! * 12);
    if (e.key === 'beacon') { // great lantern tower
      c.fillStyle = '#5a4030'; c.fillRect(cx - 6 * z, cy - 30 * z, 12 * z, 30 * z);
      c.fillStyle = '#ffe9a0'; c.fillRect(cx - 7 * z, cy - 44 * z, 14 * z, 14 * z);
      c.fillStyle = '#3a2a1a'; c.beginPath(); c.moveTo(cx - 10 * z, cy - 44 * z); c.lineTo(cx, cy - 56 * z); c.lineTo(cx + 10 * z, cy - 44 * z); c.fill();
    } else if (e.key === 'watchtower') {
      const [tx, ty] = p(e.x, e.y, h);
      c.fillStyle = '#6a4a2a'; c.fillRect(tx - 7 * z, ty - 40 * z, 14 * z, 40 * z);
      c.fillStyle = '#4a3020'; c.fillRect(tx - 11 * z, ty - 46 * z, 22 * z, 6 * z);
      c.fillStyle = '#ffe9a0'; c.fillRect(tx - 5 * z, ty - 56 * z, 10 * z, 10 * z);
      c.fillStyle = '#3a2a1a'; c.beginPath(); c.moveTo(tx - 9 * z, ty - 56 * z); c.lineTo(tx, ty - 66 * z); c.lineTo(tx + 9 * z, ty - 56 * z); c.fill();
    } else if (e.key === 'aerie') {
      const [tx, ty] = p(e.x, e.y, h); c.strokeStyle = '#3a2a1a'; c.lineWidth = 2 * z; c.beginPath(); c.moveTo(tx, ty); c.lineTo(tx, ty - 40 * z); c.stroke();
      const sw = Math.sin(this.t * 2) * 6 * z; c.fillStyle = '#d0603a'; c.beginPath(); c.moveTo(tx + sw, ty - 60 * z); c.lineTo(tx + 10 * z + sw, ty - 48 * z); c.lineTo(tx + sw, ty - 36 * z); c.lineTo(tx - 10 * z + sw, ty - 48 * z); c.fill();
      c.strokeStyle = '#aaa'; c.lineWidth = 0.5 * z; c.beginPath(); c.moveTo(tx, ty - 40 * z); c.lineTo(tx + sw, ty - 36 * z); c.stroke();
    } else if (e.key === 'foundry') {
      const [tx, ty] = p(e.x + 0.6, e.y - 0.6, h); c.fillStyle = '#2a2a30'; c.fillRect(tx - 4 * z, ty - 30 * z, 8 * z, 30 * z);
      for (let k = 0; k < 3; k++) { const ph = (this.t * 0.4 + k / 3) % 1; c.fillStyle = `rgba(80,80,90,${0.5 * (1 - ph)})`; c.beginPath(); c.arc(tx + ph * 10 * z, ty - 32 * z - ph * 30 * z, (4 + ph * 10) * z, 0, Math.PI * 2); c.fill(); }
    } else if (e.key === 'sunforge') {
      const [tx, ty] = p(e.x, e.y, h); const ch = e.charge! / 180;
      c.strokeStyle = '#b08a4a'; c.lineWidth = 4 * z; c.beginPath(); c.moveTo(tx - 20 * z, ty); c.lineTo(tx, ty - 70 * z); c.lineTo(tx + 20 * z, ty); c.stroke();
      c.fillStyle = `rgba(255,${200 + ch * 55},${100 + ch * 100},1)`; c.beginPath(); c.arc(tx, ty - 74 * z, (6 + ch * 6) * z, 0, Math.PI * 2); c.fill();
      for (let k = 0; k < 3; k++) { const a = this.t * (1 + ch * 3) + k * 2.1; c.fillStyle = '#d0a050'; c.beginPath(); c.arc(tx + Math.cos(a) * 18 * z, ty - 74 * z + Math.sin(a) * 6 * z, 3 * z, 0, Math.PI * 2); c.fill(); }
    } else if (e.key === 'dockyard') {
      const [tx, ty] = p(e.tx! + e.size!, e.ty! + e.size! / 2, 0); c.strokeStyle = '#4a3020'; c.lineWidth = 3 * z; c.beginPath(); c.moveTo(tx, ty); c.lineTo(tx + 20 * z, ty + 10 * z); c.stroke();
      c.strokeStyle = '#3a2a1a'; c.lineWidth = 2 * z; c.beginPath(); c.moveTo(cx - 10 * z, cy + 10 * z); c.lineTo(cx - 10 * z, cy - 20 * z); c.lineTo(cx + 10 * z, cy - 6 * z); c.stroke();
    } else if (e.key === 'cistern') {
      const [tx, ty] = p(e.x, e.y, h); c.fillStyle = '#4a4a50'; c.beginPath(); c.ellipse(tx, ty - 8 * z, 16 * z, 8 * z, 0, 0, Math.PI * 2); c.fill(); c.fillStyle = '#c98a2a'; c.beginPath(); c.ellipse(tx, ty - 9 * z, 12 * z, 5 * z, 0, 0, Math.PI * 2); c.fill();
    }
  }
  // 1x1 defensive towers: tall and narrow so they read as towers, not halls
  drawTower(e: Ent, f: string, pal: any, prog: number) {
    const c = this.ctx, z = this.cam.zoom; const [px, py] = this.cam.toScreen(e.x, e.y); const h = 78 * prog * z; const flash = e.hitFlash! > 0;
    if (f === 'L') {
      c.fillStyle = flash ? '#fff' : '#6a6470'; c.beginPath(); c.moveTo(px - 13 * z, py); c.lineTo(px - 9 * z, py - h); c.lineTo(px + 9 * z, py - h); c.lineTo(px + 13 * z, py); c.fill();
      c.fillStyle = flash ? '#ddd' : '#4e4a56'; c.beginPath(); c.moveTo(px, py + 2 * z); c.lineTo(px, py - h); c.lineTo(px + 9 * z, py - h); c.lineTo(px + 13 * z, py); c.fill();
      c.strokeStyle = 'rgba(0,0,0,0.3)'; c.lineWidth = 1 * z; for (let k = 1; k < 6; k++) { const yy = py - h * k / 6; c.beginPath(); c.moveTo(px - 12 * z + k * 0.6 * z, yy); c.lineTo(px + 12 * z - k * 0.6 * z, yy); c.stroke(); }
      if (prog < 1) return;
      c.fillStyle = '#ffcc66'; c.fillRect(px - 2 * z, py - h * 0.55, 4 * z, 7 * z);
      c.fillStyle = '#4a3020'; c.fillRect(px - 14 * z, py - h - 5 * z, 28 * z, 6 * z);
      for (let k = 0; k < 4; k++) c.fillRect(px - 14 * z + k * 8 * z, py - h - 10 * z, 4 * z, 5 * z);
      const lens = this.g.hasUpg(e, 'lens');
      c.fillStyle = lens ? '#fff4c0' : '#ffe9a0'; c.fillRect(px - 6 * z, py - h - 22 * z, 12 * z, 12 * z);
      if (lens) { c.fillStyle = 'rgba(255,200,80,0.9)'; c.beginPath(); c.arc(px, py - h - 16 * z, 4.5 * z, 0, Math.PI * 2); c.fill(); }
      c.fillStyle = '#3a2a1a'; c.beginPath(); c.moveTo(px - 10 * z, py - h - 22 * z); c.lineTo(px, py - h - 36 * z); c.lineTo(px + 10 * z, py - h - 22 * z); c.fill();
      if (this.g.hasUpg(e, 'scope')) { c.fillStyle = '#b08a4a'; c.save(); c.translate(px + 9 * z, py - h - 12 * z); c.rotate(-0.4); c.fillRect(0, -1.5 * z, 14 * z, 3 * z); c.restore(); }
    } else {
      if (flash) c.filter = 'brightness(3)';
      drawGloamSmall(c, e.key, px, py, z, prog, this.t + e.id, (k: string) => this.g.hasUpg(e, k)); c.filter = 'none';
    }
  }
  // level pips: I, II, III shown as small gold studs
  drawLevel(e: Ent, f: string, at: number[]) {
    const lv = e.level || 1; if (lv <= 1 || !e.built) return;
    const c = this.ctx, z = this.cam.zoom; const [x, y] = at;
    for (let k = 0; k < lv; k++) { c.fillStyle = f === 'L' ? '#ffd040' : '#e9eef5'; c.beginPath(); c.moveTo(x + (k * 7 + 12) * z, y - 4 * z); c.lineTo(x + (k * 7 + 15) * z, y - 8 * z); c.lineTo(x + (k * 7 + 18) * z, y - 4 * z); c.lineTo(x + (k * 7 + 15) * z, y); c.fill(); }
  }
  // per-building silhouette details and visible upgrades
  buildingDecor(e: Ent, f: string, p: (x: number, y: number, h?: number) => number[], h: number, x0: number, y0: number, x1: number, y1: number) {
    const c = this.ctx, z = this.cam.zoom, k = e.key, lv = e.level || 1; const up = (u: string) => this.g.hasUpg(e, u);
    const smoke = (sx: number, sy: number, n: number, col: string) => { for (let i = 0; i < n; i++) { const ph = (this.t * 0.35 + i / n + e.id * 0.13) % 1; c.fillStyle = col.replace('A', String(0.45 * (1 - ph))); c.beginPath(); c.arc(sx + ph * 8 * z, sy - ph * 26 * z, (3 + ph * 8) * z, 0, Math.PI * 2); c.fill(); } };
    if (f === 'L') {
      if (lv >= 2) { // brass trim along the eaves
        c.strokeStyle = lv >= 3 ? '#ffd040' : '#c09040'; c.lineWidth = 2 * z; c.beginPath(); const a = p(x0, y1, h), b2 = p(x1, y1, h), d = p(x1, y0, h); c.moveTo(a[0], a[1]); c.lineTo(b2[0], b2[1]); c.lineTo(d[0], d[1]); c.stroke();
      }
      if (k === 'cottage') { const [cx, cy] = p(x0 + 0.5, y0 + 0.5, h + 14); c.fillStyle = '#4a3a30'; c.fillRect(cx - 3 * z, cy - 10 * z, 6 * z, 12 * z); smoke(cx, cy - 12 * z, up('hearth') ? 5 : 3, up('hearth') ? 'rgba(255,160,80,A)' : 'rgba(90,90,100,A)'); }
      else if (k === 'barracks') {
        const [cx, cy] = p(x1 - 0.3, y1 + 0.2, 0); c.strokeStyle = '#3a2a1a'; c.lineWidth = 2 * z; c.beginPath(); c.moveTo(cx, cy); c.lineTo(cx, cy - 40 * z); c.stroke();
        c.fillStyle = '#c0392b'; c.beginPath(); c.moveTo(cx, cy - 40 * z); c.lineTo(cx + 14 * z + Math.sin(this.t * 3) * 2 * z, cy - 35 * z); c.lineTo(cx, cy - 30 * z); c.fill();
        const [rx, ry] = p(x0 + 0.2, y1 + 0.25, 0); c.strokeStyle = '#ccc'; c.lineWidth = 1.5 * z; for (let i = 0; i < 3; i++) { c.beginPath(); c.moveTo(rx + i * 5 * z, ry); c.lineTo(rx + i * 5 * z + 3 * z, ry - 14 * z); c.stroke(); }
        if (up('drill')) { const [dx, dy] = p(x0 - 0.4, y0 + 1.2, 0); for (let i = 0; i < 2; i++) { c.fillStyle = '#8a6a3a'; c.fillRect(dx + i * 12 * z, dy - 14 * z, 3 * z, 14 * z); c.fillStyle = '#c8a060'; c.beginPath(); c.arc(dx + i * 12 * z + 1.5 * z, dy - 16 * z, 4 * z, 0, Math.PI * 2); c.fill(); } }
      } else if (k === 'beacon') {
        for (const [tx, ty] of [[x0 + 0.5, y1 - 0.5], [x1 - 0.5, y0 + 0.5]]) { const [qx, qy] = p(tx, ty, h); c.fillStyle = '#6a5a4a'; c.fillRect(qx - 6 * z, qy - 22 * z, 12 * z, 22 * z); c.fillStyle = '#3a2a1a'; c.beginPath(); c.moveTo(qx - 8 * z, qy - 22 * z); c.lineTo(qx, qy - 34 * z); c.lineTo(qx + 8 * z, qy - 22 * z); c.fill(); c.fillStyle = '#ffcc66'; c.fillRect(qx - 2 * z, qy - 16 * z, 4 * z, 6 * z); }
        if (up('ballistae')) { const [qx, qy] = p(x1 - 0.5, y1 - 0.5, h); c.fillStyle = '#5a3a20'; c.fillRect(qx - 8 * z, qy - 6 * z, 16 * z, 4 * z); c.strokeStyle = '#3a2a1a'; c.lineWidth = 2 * z; c.beginPath(); c.arc(qx, qy - 4 * z, 10 * z, Math.PI * 1.1, Math.PI * 1.9); c.stroke(); }
      } else if (k === 'cistern') {
        const [cx, cy] = p(e.x, e.y, h); c.fillStyle = '#6a5a4a'; c.beginPath(); c.ellipse(cx, cy, 20 * z, 10 * z, 0, 0, Math.PI * 2); c.fill();
        if (up('refinery')) { c.strokeStyle = '#a08050'; c.lineWidth = 3 * z; c.beginPath(); c.moveTo(cx + 14 * z, cy); c.lineTo(cx + 14 * z, cy - 26 * z); c.lineTo(cx + 22 * z, cy - 26 * z); c.stroke(); smoke(cx + 22 * z, cy - 28 * z, 3, 'rgba(255,190,90,A)'); }
      } else if (k === 'foundry') {
        const n = up('bellows') ? 3 : 2;
        for (let i = 0; i < n; i++) { const [tx, ty] = p(x0 + 0.6 + i * 0.9, y0 + 0.6, h); c.fillStyle = '#2a2a30'; c.fillRect(tx - 4 * z, ty - 34 * z, 8 * z, 34 * z); smoke(tx, ty - 36 * z, 3, up('bellows') ? 'rgba(255,130,60,A)' : 'rgba(80,80,90,A)'); }
        const [dx, dy] = p(x0 + (x1 - x0) / 2, y1, h * 0.35); c.fillStyle = `rgba(255,${140 + 60 * Math.sin(this.t * 5)},40,0.95)`; c.fillRect(dx - 8 * z, dy - 6 * z, 16 * z, 12 * z);
      } else if (k === 'dockyard' && up('drydock')) { const [cx, cy] = p(x1, y0 + 0.5, h); c.strokeStyle = '#4a3020'; c.lineWidth = 2.5 * z; c.beginPath(); c.moveTo(cx, cy); c.lineTo(cx, cy - 34 * z); c.lineTo(cx + 22 * z, cy - 24 * z); c.stroke(); c.lineWidth = 1 * z; c.beginPath(); c.moveTo(cx + 22 * z, cy - 24 * z); c.lineTo(cx + 22 * z, cy - 8 * z); c.stroke(); }
      else if (k === 'aerie' && up('winches')) { const [cx, cy] = p(x0 + 0.6, y1 - 0.6, h); c.fillStyle = '#8a6a3a'; c.beginPath(); c.arc(cx, cy - 6 * z, 6 * z, 0, Math.PI * 2); c.fill(); c.strokeStyle = '#ddd'; c.lineWidth = 0.6 * z; c.beginPath(); c.moveTo(cx, cy - 6 * z); c.lineTo(cx + 20 * z, cy - 50 * z); c.stroke(); }
      else if (k === 'sunforge' && up('capacitor')) { const [cx, cy] = p(e.x, e.y, h); for (const sx of [-26, 26]) { c.fillStyle = '#b08a4a'; c.fillRect(cx + (sx - 3) * z, cy - 30 * z, 6 * z, 30 * z); c.fillStyle = '#fff2a0'; c.beginPath(); c.arc(cx + sx * z, cy - 33 * z, 4 * z, 0, Math.PI * 2); c.fill(); } }
    }
  }
  drawSpire(e: Ent, f: string, pal: any, prog: number) {
    const c = this.ctx, z = this.cam.zoom; const [px, py] = this.cam.toScreen(e.x, e.y); const big = this.g.hasUpg(e, 'greatlamp'); const h = (big ? 58 : 46) * prog * z;
    if (f === 'L') {
      c.fillStyle = '#2a2018'; c.fillRect(px - 2 * z, py - h, 4 * z, h);
      c.fillStyle = '#3a2a1a'; c.fillRect(px - 6 * z, py - 3 * z, 12 * z, 3 * z);
      const s = big ? 1.6 : 1;
      if (prog >= 1) { c.fillStyle = '#ffe9a0'; c.fillRect(px - 4 * s * z, py - h - 8 * s * z, 8 * s * z, 9 * s * z); c.fillStyle = '#2a2018'; c.beginPath(); c.moveTo(px - 6 * s * z, py - h - 8 * s * z); c.lineTo(px, py - h - 14 * s * z); c.lineTo(px + 6 * s * z, py - h - 8 * s * z); c.fill(); }
    } else drawGloamSmall(c, e.key, px, py, z, prog, this.t + e.id, (k: string) => this.g.hasUpg(e, k));
  }

  // a timber bridge deck over water, with rails on the sides that face water
  drawBridge(x: number, y: number) {
    const c = this.ctx, z = this.cam.zoom, g = this.g; const H = 4;
    const p = (a: number, b: number, h = 0) => { const [sx, sy] = this.cam.toScreen(a, b); return [sx, sy - h * z]; };
    const wet = (a: number, b: number) => { if (a < 0 || b < 0 || a >= N || b >= N) return true; const t = g.terrain[b * N + a]; return t === T_WATER || t === T_SHALLOW; };
    const poly = (pts: number[][], col: string) => { c.fillStyle = col; c.beginPath(); c.moveTo(pts[0][0], pts[0][1]); for (const q of pts.slice(1)) c.lineTo(q[0], q[1]); c.closePath(); c.fill(); };
    // front faces give the deck thickness
    if (wet(x, y + 1)) poly([p(x, y + 1), p(x + 1, y + 1), p(x + 1, y + 1, H), p(x, y + 1, H)], '#3a2716');
    if (wet(x + 1, y)) poly([p(x + 1, y), p(x + 1, y + 1), p(x + 1, y + 1, H), p(x + 1, y, H)], '#2e1f12');
    poly([p(x, y, H), p(x + 1, y, H), p(x + 1, y + 1, H), p(x, y + 1, H)], '#7a5634');
    const alongX = wet(x, y - 1) || wet(x, y + 1);
    c.strokeStyle = 'rgba(40,24,12,0.7)'; c.lineWidth = 1 * z;
    for (let k = 1; k < 4; k++) { const f = k / 4; const [a1, a2] = alongX ? p(x + f, y, H) : p(x, y + f, H); const [b1, b2] = alongX ? p(x + f, y + 1, H) : p(x + 1, y + f, H); c.beginPath(); c.moveTo(a1, a2); c.lineTo(b1, b2); c.stroke(); }
    c.strokeStyle = '#4a3220'; c.lineWidth = 2 * z;
    const rail = (ax: number, ay: number, bx: number, by: number) => { const [a1, a2] = p(ax, ay, H + 7), [b1, b2] = p(bx, by, H + 7); c.beginPath(); c.moveTo(a1, a2); c.lineTo(b1, b2); c.stroke(); for (const [qx, qy] of [[ax, ay], [bx, by]]) { const [u1, u2] = p(qx, qy, H), [v1, v2] = p(qx, qy, H + 8); c.beginPath(); c.moveTo(u1, u2); c.lineTo(v1, v2); c.stroke(); } };
    if (wet(x, y - 1)) rail(x, y + 0.08, x + 1, y + 0.08);
    if (wet(x, y + 1)) rail(x, y + 0.92, x + 1, y + 0.92);
    if (wet(x - 1, y)) rail(x + 0.08, y, x + 0.08, y + 1);
    if (wet(x + 1, y)) rail(x + 0.92, y, x + 0.92, y + 1);
  }

  // units ------------------------------------------------------------
  drawUnit(e: Ent) {
    const c = this.ctx, z = this.cam.zoom, u = e.u!;
    const f = isP(e.owner) ? this.g.players[e.owner].faction : 'N'; const pal = (PAL as any)[f];
    const air = u.domain === 'air'; const sea = u.domain === 'sea';
    const bob = air ? Math.sin(this.t * 3 + e.id) * 3 : sea ? Math.sin(this.t * 2 + e.id) * 1.5 : (e.moving ? Math.abs(Math.sin(this.t * 10 + e.id)) * 2 : 0);
    const [gx, gy] = this.cam.toScreen(e.x, e.y);
    const lift = air ? 48 : 0;
    const px = gx, py = gy - (lift + bob) * z;
    // shadow
    c.fillStyle = air ? 'rgba(0,0,0,0.4)' : 'rgba(0,0,0,0.35)'; c.beginPath(); c.ellipse(gx, gy, u.size * (air ? 40 : 30) * z, u.size * (air ? 20 : 15) * z, 0, 0, Math.PI * 2); c.fill();
    // team ring
    if (isP(e.owner)) { c.strokeStyle = this.g.isAlly(this.g.human, e.owner) ? 'rgba(80,160,255,0.75)' : e.owner !== 0 ? 'rgba(220,50,40,0.7)' : hex(pal.team, 0.55); c.lineWidth = 1.5 * z; c.beginPath(); c.ellipse(gx, gy, u.size * 26 * z, u.size * 13 * z, 0, 0, Math.PI * 2); c.stroke(); }
    const sdx = Math.cos(e.facing || 0) - Math.sin(e.facing || 0); const flip = sdx < 0 ? -1 : 1;
    const sf = isP(e.owner) && e.owner !== 0 && f === 'L' ? 'S' : f; const art = this.gpu && (f === 'L' || f === 'G') && e.key && hasArt(sf, e.key) ? sprite(sf, e.key, 1, 200) : null;
    if (art) {
      const sc = (ART_SCALE[u.shape] || 0.22) * z, k = 280 * sc / art.width, atk = (e.atkAnim || 0) > 0 ? 1 : 0;
      // turn smoothly instead of snapping left-right, and only once the heading has clearly changed
      if (e.flipS === undefined) e.flipS = flip;
      const want = Math.abs(sdx) > 0.3 ? flip : Math.sign(e.flipS) || 1; e.flipS += Math.max(-1, Math.min(1, (want - e.flipS))) * Math.min(1, this.dt * 9);
      const fs = Math.abs(e.flipS) < 0.15 ? Math.sign(e.flipS || 1) * 0.15 : e.flipS, dir = Math.sign(fs);
      // people walk with a small sway; mounts, machines, boats and fliers glide without wobbling
      const steady = u.domain !== 'ground' || ['knight', 'colossus', 'siege', 'boat', 'bigship'].includes(u.shape), ph = (this.t + e.id) * 9;
      const bobY = e.moving && !steady ? Math.abs(Math.sin(ph)) * 1.2 * z : 0, rot = e.moving && !steady ? Math.sin(ph) * 0.045 : 0;
      this.gpu!.obj(this.gpu!.tex(art), px + atk * 4 * dir * z, py - bobY, 0.5, 250 / 280, fs * k, k, dir * rot + (e.down ? 1.45 * dir : 0), 0, e.down ? 0.7 : 1, e.hitFlash! > 0); return;
    }
    c.save(); c.translate(px, py); c.scale(flip * z, z); if (e.down) { c.rotate(1.45); c.globalAlpha = 0.7; }
    if (e.hitFlash! > 0) c.filter = 'brightness(3)';
    const atk = (e.atkAnim || 0) > 0 ? 1 : 0;
    drawShape(c, u.shape, f, pal, this.t + e.id, atk, e); if ((e as any).ds) (e as any).ds.flip = flip;
    c.restore();
  }
  drawSelCircle(e: Ent) {
    const c = this.ctx, z = this.cam.zoom; const [gx, gy] = this.cam.toScreen(e.x, e.y);
    const own = e.owner === this.g.human; c.strokeStyle = own ? '#8fff8f' : e.owner === 2 || e.owner === -1 ? '#ffff80' : '#ff6060'; c.lineWidth = 2 * z;
    if (e.kind === 'bldg') { const s = e.size!; c.beginPath(); c.moveTo(gx, gy - s * 16 * z - 2); c.lineTo(gx + s * 32 * z + 2, gy); c.lineTo(gx, gy + s * 16 * z + 2); c.lineTo(gx - s * 32 * z - 2, gy); c.closePath(); c.stroke(); }
    else { const r = (e.u?.size || 0.4) * 34 * z; c.beginPath(); c.ellipse(gx, gy, r, r / 2, 0, 0, Math.PI * 2); c.stroke(); }
  }
  drawHpBar(e: Ent, sel: boolean) {
    const c = this.ctx, z = this.cam.zoom; let [gx, gy] = this.cam.toScreen(e.x, e.y);
    let w = 26 * z, top: number;
    if (e.kind === 'bldg') { w = e.size! * 20 * z; top = gy - (e.size! * 16 + 50) * z; }
    else { const air = e.u!.domain === 'air'; top = gy - ((air ? 48 : 0) + e.u!.size * 60 + 20) * z; w = Math.max(20, e.u!.size * 50) * z; }
    const fr = Math.max(0, e.hp / e.maxHp);
    c.fillStyle = 'rgba(0,0,0,0.7)'; c.fillRect(gx - w / 2 - 1, top - 1, w + 2, 5);
    c.fillStyle = fr > 0.6 ? '#5f5' : fr > 0.3 ? '#fd4' : '#f44'; if (e.owner !== this.g.human && isP(e.owner)) c.fillStyle = fr > 0.3 ? '#e55' : '#a22';
    if (e.owner === 2) c.fillStyle = '#dd8';
    c.fillRect(gx - w / 2, top, w * fr, 3);
    if (e.kind === 'bldg' && !e.built) { c.fillStyle = '#8cf'; c.fillRect(gx - w / 2, top + 4, w * e.progress!, 2); }
    if (e.kind === 'bldg' && e.prod && e.prod.length && e.owner === this.g.human) { const q = e.prod[0]; c.fillStyle = '#fc6'; c.fillRect(gx - w / 2, top + 4, w * q.t / q.total, 2); }
    if (e.u?.worker && e.carry) { c.fillStyle = e.carryType === 't' ? '#9a6a3a' : e.carryType === 'm' ? '#b8c2d8' : '#3be8b0'; c.fillRect(gx - 3, top - 7, 6, 4); }
    void sel;
  }
  drawRank(e: Ent) {
    const c = this.ctx, z = this.cam.zoom; const [gx, gy] = this.cam.toScreen(e.x, e.y);
    const top = gy - ((e.u!.domain === 'air' ? 48 : 0) + e.u!.size * 60 + 28) * z;
    c.fillStyle = '#ffd700';
    for (let k = 0; k < e.rank!; k++) { const x = gx - (e.rank! - 1) * 4 + k * 8; c.beginPath(); c.moveTo(x - 3, top); c.lineTo(x, top - 3); c.lineTo(x + 3, top); c.lineTo(x, top - 1.5); c.fill(); }
  }
  /** Shift-queued orders: a line from each selected unit through every order it still has, with a dot at each stop. */
  drawQueues() {
    const c = this.ctx, g = this.g, cam = this.cam, G = g.players[g.human]?.faction === 'G';
    // muted, lamp-lit tones so the path reads as a faint trail on the ground rather than a UI overlay
    const col: Record<string, string> = G
      ? { move: '196,208,228', amove: '210,140,130', attack: '220,110,100', patrol: '160,184,214', gather: '140,200,190', build: '200,200,170', return: '140,200,190', follow: '220,226,240' }
      : { move: '255,208,140', amove: '235,130,80', attack: '225,95,70', patrol: '180,190,215', gather: '170,210,160', build: '245,205,120', return: '170,210,160', follow: '255,224,150' };
    // one trail per group: units heading through the same places (a squad, or units ordered together) share a line
    const groups = new Map<string, { n: number; x: number; y: number; orders: Order[]; pts: ({ x: number; y: number; n: number } | null)[] }>();
    let count = 0;
    for (const id of this.selection) {
      if (++count > 120) break;
      const e = g.get(id); if (!e || e.kind !== 'unit' || e.owner !== g.human || !e.order) continue;
      const orders = [e.order, ...(e.queue || [])]; if (orders.length < 2 && !this.shiftHeld) continue; // one order: only while Shift is down
      const pts = orders.map(o => g.orderPoint(o)); if (!pts.some(Boolean)) continue;
      const key = (e.squad && this.selection.has(e.squad) ? 'sq' + e.squad + ':' + orders.length : '') || orders.map((o, k) => o.type + (pts[k] ? Math.round(pts[k]!.x / 6) + ',' + Math.round(pts[k]!.y / 6) : '')).join('|');
      let gr = groups.get(key);
      if (!gr) groups.set(key, gr = { n: 0, x: 0, y: 0, orders, pts: pts.map(p => p && { x: 0, y: 0, n: 0 }) });
      gr.n++; gr.x += e.x; gr.y += e.y; pts.forEach((p, k) => { const q = gr!.pts[k]; if (p && q) { q.x += p.x; q.y += p.y; q.n++; } });
    }
    c.save(); c.lineWidth = 1.6; c.lineCap = 'round'; c.setLineDash([1, 7]);
    for (const gr of groups.values()) {
      let [px, py] = cam.toScreen(gr.x / gr.n, gr.y / gr.n);
      gr.orders.forEach((o, k) => {
        const pt = gr.pts[k]; if (!pt || !pt.n) return; const rgb = col[o.type] || '210,200,180';
        const [x, y] = cam.toScreen(pt.x / pt.n, pt.y / pt.n);
        c.strokeStyle = `rgba(${rgb},0.38)`; c.beginPath(); c.moveTo(px, py); c.lineTo(x, y); c.stroke();
        if (o.type === 'patrol' && o.x2 !== undefined) { const [bx, by] = cam.toScreen(o.x2, o.y2!); c.strokeStyle = `rgba(${rgb},0.2)`; c.beginPath(); c.moveTo(x, y); c.lineTo(bx, by); c.stroke(); }
        // waypoint: a small flattened ring lying on the ground, with a faint glow
        c.setLineDash([]); c.strokeStyle = `rgba(${rgb},0.55)`; c.shadowColor = `rgba(${rgb},0.6)`; c.shadowBlur = 6;
        c.beginPath(); c.ellipse(x, y, 5 * cam.zoom, 2.5 * cam.zoom, 0, 0, Math.PI * 2); c.stroke();
        c.shadowBlur = 0; c.setLineDash([1, 7]);
        px = x; py = y;
      });
    }
    c.restore();
  }
  drawRally() {
    const c = this.ctx; for (const id of this.selection) { const b = this.g.get(id); if (!b || b.kind !== 'bldg' || !b.rally || b.owner !== this.g.human) continue; const [x0, y0] = this.cam.toScreen(b.x, b.y); const [x1, y1] = this.cam.toScreen(b.rally.x, b.rally.y); c.setLineDash([4, 4]); c.strokeStyle = 'rgba(160,255,160,0.6)'; c.beginPath(); c.moveTo(x0, y0); c.lineTo(x1, y1); c.stroke(); c.setLineDash([]); c.fillStyle = '#8f8'; c.fillRect(x1, y1 - 14, 2, 14); c.fillRect(x1 + 2, y1 - 14, 8, 5); }
  }

  // red eyes in the shadows: the neutral things that wait at the edge of the light
  ambEyes: { x: number; y: number; t: number; life: number; ph: number }[] = []; eyeSpawnT = 0;
  eyePair(x: number, y: number, a: number, s = 1, white = false) {
    const c = this.ctx, z = this.cam.zoom; const g2 = 3.2 * z * s, r = 1.5 * z * s;
    for (const ox of [-g2, g2]) { const gr = c.createRadialGradient(x + ox, y, 0, x + ox, y, r * 3.4); gr.addColorStop(0, white ? 'rgba(235,240,255,0.3)' : 'rgba(255,30,20,0.32)'); gr.addColorStop(1, white ? 'rgba(235,240,255,0)' : 'rgba(255,0,0,0)'); c.globalAlpha = a; c.fillStyle = gr; c.beginPath(); c.arc(x + ox, y, r * 3.4, 0, Math.PI * 2); c.fill(); }
    c.globalAlpha = a; c.fillStyle = white ? '#ffffff' : '#ff3a2a'; c.beginPath(); c.ellipse(x - g2, y, r * 1.2, r * 0.8, 0.25, 0, Math.PI * 2); c.ellipse(x + g2, y, r * 1.2, r * 0.8, -0.25, 0, Math.PI * 2); c.fill();
    c.globalAlpha = 1;
  }
  drawEyes(dt: number, minX: number, maxX: number, minY: number, maxY: number) {
    const g = this.g, c = this.ctx, z = this.cam.zoom;
    const wild = (i: number) => g.eff[i] < 0.12 && g.darkG[i] < 0.12;
    const claimed = (i: number) => g.eff[i] >= 0.42 || g.darkG[i] >= 0.42;
    this.eyeSpawnT -= dt;
    if (this.eyeSpawnT <= 0 && this.ambEyes.length < 9) {
      this.eyeSpawnT = 0.4;
      for (let k = 0; k < 6; k++) {
        const x = minX + Math.random() * (maxX - minX), y = minY + Math.random() * (maxY - minY);
        if (x < 2 || y < 2 || x >= N - 2 || y >= N - 2) continue; const i = g.tileOf(x, y);
        if (!wild(i) || g.terrain[i] === T_WATER) continue;
        let near = false; for (let a = 0; a < 8 && !near; a++) { const ang = a * Math.PI / 4, j = g.tileOf(Math.min(N - 1, Math.max(0, x + Math.cos(ang) * 3)), Math.min(N - 1, Math.max(0, y + Math.sin(ang) * 3))); if (claimed(j)) near = true; }
        if (!near) continue;
        this.ambEyes.push({ x, y, t: 0, life: 4 + Math.random() * 6, ph: Math.random() * 10 }); break;
      }
    }
    for (const e of this.ambEyes) {
      e.t += dt; const [sx, sy] = this.cam.toScreen(e.x, e.y); const fade = Math.min(1, e.t / 1.2, (e.life - e.t) / 1.2);
      const blink = Math.sin(this.t * 0.9 + e.ph) > 0.97 ? 0.1 : 1;
      if (fade > 0) this.eyePair(sx, sy - 16 * z, fade * blink * 0.85, 0.9);
    }
    this.ambEyes = this.ambEyes.filter(e => e.t < e.life && g.eff[g.tileOf(e.x, e.y)] < 0.2);
    // snatchers lurking in the shadows: a pair of white pinpricks, now and then
    if (g.dark) for (const st of g.dark.stalkers) {
      const ti = g.tileOf(st.x, st.y); if (!g.vis[ti] || g.eff[ti] > 0.3) continue;
      const blink = Math.sin(this.t * 0.7 + st.id * 3) > 0.35 ? 1 : 0; if (!blink) continue;
      const [sx, sy] = this.cam.toScreen(st.x, st.y); this.eyePair(sx, sy - 20 * z, 0.75, 0.8, true);
    }
    // snatchers that have picked a victim
    for (const s of g.snatches) {
      if (s.phase === 'gone') continue; const v = g.get(s.id); if (!v) continue;
      const [ex, ey] = this.cam.toScreen(s.ex, s.ey);
      if (s.phase === 'watch') { const a = Math.min(1, s.t / 0.7); this.eyePair(ex, ey - 18 * z, a, 1.3); }
      else {
        const [vx, vy] = this.cam.toScreen(v.x, v.y);
        c.strokeStyle = 'rgba(4,2,2,0.95)'; c.lineCap = 'round';
        for (let k = 0; k < 3; k++) { c.lineWidth = (5 - k * 1.4) * z; c.beginPath(); c.moveTo(ex + (k - 1) * 3 * z, ey - 12 * z); c.quadraticCurveTo((ex + vx) / 2 + (k - 1) * 10 * z, Math.min(ey, vy) - 26 * z, vx + (k - 1) * 4 * z, vy - 10 * z); c.stroke(); }
        this.eyePair(ex, ey - 20 * z, 1, 1.5);
      }
    }
  }
  // emissive -----------------------------------------------------------
  glowAt(x: number, y: number, r: number, kind: string, a = 1) {
    // on the GPU, glows are added and then bloomed, so big ones are dimmed to match the canvas look; hero halos most of all
    if (this.gpu && this.ctx === this.mainCtx) { this.gpu.glow(x, y, r * this.cam.zoom, kind, r < 8 ? a : a * (kind === "white" ? 0.5 : 0.75)); return; }
    const c = this.ctx; c.globalAlpha = a; const s = r * this.cam.zoom; c.drawImage(this.glowSprites[kind], x - s, y - s, s * 2, s * 2); c.globalAlpha = 1;
  }
  drawEmissive(minX: number, maxX: number, minY: number, maxY: number) {
    const g = this.g, z = this.cam.zoom;
    // lamp-carrying units bunched together share their glow, so a crowd doesn't stack into a white blob
    const lamps = g.list.filter(e => !e.dead && e.kind === 'unit' && g.lightOf(e) && isP(e.owner) && g.players[e.owner].faction === 'L');
    const crowd = new Map<number, number>();
    for (const a of lamps) { let n = 0; for (const b of lamps) if (b !== a && Math.abs(b.x - a.x) < 2 && Math.abs(b.y - a.y) < 2 && Math.hypot(b.x - a.x, b.y - a.y) < 2) n++; crowd.set(a.id, n); }
    for (const e of g.list) {
      if (e.dead || e.x < minX - 4 || e.x > maxX + 4 || e.y < minY - 4 || e.y > maxY + 4) continue;
      const ti = g.tileOf(e.x, e.y);
      if (e.kind === 'unit') {
        if (e.owner !== g.human && (!g.vis[ti] || e.hid)) {
          // an enemy lantern still shows as a faint glow through the fog: you know something is there, not how many
          if (isP(e.owner) && e.glow && g.hasLantern(e) && g.lanternK(e) > 0 && !g.vis[ti]) { const [gx, gy] = this.cam.toScreen(Math.floor(e.x / 6) * 6 + 3, Math.floor(e.y / 6) * 6 + 3, 0); this.glowAt(gx, gy - 20 * z, (g.lanternK(e) > 0.5 ? 40 : 18), 'amber', 0.35); }
          continue;
        }
        const f = isP(e.owner) ? g.players[e.owner].faction : 'N'; const air = e.u!.domain === 'air';
        const [px, py] = this.cam.toScreen(e.x, e.y, air ? 1.2 : 0);
        const flick = 0.85 + 0.15 * Math.sin(this.t * 13 + e.id * 7);
        if (f === 'L') { const share = 0.3 + 0.7 / Math.sqrt(1 + (crowd.get(e.id) || 0) * 0.8); const lk = g.hasLantern(e) ? g.lanternK(e) : 1; if (lk > 0) this.glowAt(px, py - e.u!.size * 30 * z, (g.lightOf(e) ? 14 + g.lightOf(e) * 10 * (0.6 + 0.4 * share) * lk : 14) * flick, 'amber', (g.lightOf(e) ? 0.85 * share : 0.3) * (lk < 1 ? 0.7 : 1)); }
        else if (f === 'G') this.glowAt(px, py - e.u!.size * 30 * z, 12 + (e.u!.dark || 0) * 4, 'lure', 0.35);
        else if (e.key === 'leviathan') this.glowAt(px, py - 30 * z, 60, 'teal', 0.4);
        else this.glowAt(px, py - 10 * z, 10, 'red', 0.4);
        if (e.u!.hero) this.glowAt(px, py - 20 * z, 50 + Math.sin(this.t * 3) * 6, f === 'L' ? 'white' : 'lure', 0.5);
      } else if (e.kind === 'bldg' && e.built && g.explored[ti] && (e.owner === g.human || g.vis[ti] || e.glow || !isP(e.owner))) {
        const f = g.players[e.owner].faction; const [px, py] = this.cam.toScreen(e.x, e.y); const lk = f === 'L' ? g.litK(e) : 1; // a snuffed lamp loses its halo too
        if (f === 'L') { if (lk > 0.02) { const lift = e.key === 'lamppost' ? [30, 50, 80][Math.min(3, e.level || 1) - 1] : e.key === 'watchtower' ? 110 : e.size === 1 ? (this.g.hasUpg(e, 'greatlamp') ? 66 : 50) : e.key === 'beacon' ? 182 : 30; this.glowAt(px, py - lift * z, (e.b!.light || 3) * (e.key === 'lamppost' ? 9 : 14) * this.g.bRadMult(e) * (0.92 + 0.08 * Math.sin(this.t * 7 + e.id)), 'amber', 0.85 * lk); } }
        else this.glowAt(px, py - (e.key === 'lurker' ? 100 : e.size === 1 ? 55 : 30) * z, (e.b!.dark || 3) * 8, 'lure', 0.4);
      } else if (e.kind === 'res' && g.explored[ti]) { const [px, py] = this.cam.toScreen(e.x, e.y); this.glowAt(px, py, e.key === 'ore' ? 16 : 30, e.data?.star ? 'teal' : g.players[g.human].faction === 'L' ? 'fire' : 'teal', 0.35); }
      else if (e.kind === 'obj' && g.explored[ti]) {
        const [px, py] = this.cam.toScreen(e.x, e.y);
        if (e.objKind === 'lighthouse') { const col = e.capOwner! < 0 ? 'white' : g.players[e.capOwner!].faction === 'L' ? 'amber' : 'lure'; this.glowAt(px, py - 86 * z, 60 + 10 * Math.sin(this.t * 2), col, e.capOwner! < 0 ? 0.3 : 0.9); if (e.capOwner! >= 0 && g.players[e.capOwner!].faction === 'L') this.drawBeam(px, py - 86 * z); }
        else if (e.objKind === 'shrine') this.glowAt(px, py - 22 * z, 36, e.capOwner! < 0 ? 'fire' : g.players[e.capOwner!].faction === 'L' ? 'amber' : 'lure', 0.7);
        else if (e.objKind === 'cache' || e.objKind === 'wreck') this.glowAt(px, py - 8 * z, 26, 'fire', 0.5 + 0.3 * Math.sin(this.t * 3));
      }
    }
    // fires
    for (const i of g.burning) {
      const x = i % N, y = (i / N) | 0; if (x < minX || x > maxX || y < minY || y > maxY || !g.explored[i]) continue;
      const [px, py] = this.cam.toScreen(x + 0.5, y + 0.5);
      this.glowAt(px, py - 16 * z, 40 + Math.sin(this.t * 9 + i) * 6, 'fire', 0.9);
      this.drawFlames(px, py, i);
    }
    // firebreaks: shimmering cold barrier lines
    for (const i of g.fbTiles) {
      const x = i % N, y = (i / N) | 0; if (x < minX || x > maxX || y < minY || y > maxY || !g.explored[i]) continue;
      const [px, py] = this.cam.toScreen(x + 0.5, y + 0.5); const a = Math.min(1, g.firebreak[i] / 20);
      const c = this.ctx; c.fillStyle = `rgba(110,210,255,${0.28 * a})`; this.diamond(px, py, 30 * z, 15 * z); c.fill();
      c.strokeStyle = `rgba(190,240,255,${0.6 * a})`; c.lineWidth = 1; c.stroke();
      if ((i + Math.floor(this.t * 2)) % 3 === 0) this.glowAt(px, py - 4 * z, 18 + 4 * Math.sin(this.t * 4 + i), 'teal', 0.5 * a);
    }
    // burning buildings glow and flicker
    for (const b of g.list) { if (b.kind !== 'bldg' || !(b.burnT! > 0) || b.dead || !g.visibleToOwner(g.human, b)) continue; for (let n = 0; n < 3; n++) { const [px, py] = this.cam.toScreen(b.x + (n - 1) * b.size! * 0.25, b.y + (n % 2 ? 0.2 : -0.2) * b.size!, 1.2 + n * 0.4); this.glowAt(px, py - 6, (22 + 6 * Math.sin(this.t * 9 + n * 2)) * this.cam.zoom, 'fire', 0.85); } }
    // projectiles glow
    for (const p of g.projs) { if (!this.fxSeen(p.x, p.y)) continue; const [px, py] = this.cam.toScreen(p.x, p.y, p.z); const k = p.kind; if (k === 'firebolt' || k === 'flame' || k === 'shell' || k === 'bomb' || k === 'flask') this.glowAt(px, py, 18, 'fire', 0.8); else if (k === 'voidbolt' || k === 'skull') this.glowAt(px, py, 16, 'violet', 0.8); else if (k === 'spit') this.glowAt(px, py, 8, 'teal', 0.6); }
  }
  drawMotes(dt: number, minX: number, maxX: number, minY: number, maxY: number) {
    const g = this.g, c = this.ctx, z = this.cam.zoom;
    // spawn: fireflies over dark forests, sky lanterns from Lamplighter halls, spores from Gloam hearts
    for (let k = 0; k < 3 && this.motes.length < 220; k++) {
      const x = minX + Math.random() * (maxX - minX), y = minY + Math.random() * (maxY - minY); const i = g.tileOf(x, y);
      if (g.inMap(x, y) && g.vis[i] && g.trees[i] > 0 && g.eff[i] < 0.4 && Math.random() < 0.5) this.motes.push({ x, y, z: 0.3 + Math.random() * 0.6, t: 0, c: Math.random() < 0.8 ? 'ff' : 'sp' });
    }
    if (Math.random() < dt * 1.2) for (const e of g.list) {
      if (e.dead || e.kind !== 'bldg' || !e.built || (e.b!.role !== 'hq' && e.b!.role !== 'super') || !g.vis[g.tileOf(e.x, e.y)]) continue;
      if (Math.random() < 0.5) this.motes.push({ x: e.x + (Math.random() - 0.5) * 2, y: e.y + (Math.random() - 0.5) * 2, z: 1.5, t: 0, c: g.players[e.owner].faction === 'L' ? 'sky' : 'spore' });
    }
    for (let k = this.motes.length - 1; k >= 0; k--) {
      const m = this.motes[k]; m.t += dt;
      const life = m.c === 'sky' ? 14 : m.c === 'spore' ? 8 : 5;
      if (m.t > life) { this.motes.splice(k, 1); continue; }
      if (m.c === 'sky') { m.z += dt * 0.35; m.x += dt * 0.25; m.y -= dt * 0.1; }
      else if (m.c === 'spore') { m.z += dt * 0.2; m.x += Math.sin(m.t * 2 + k) * dt * 0.4; }
      else { m.x += Math.sin(m.t * 1.7 + k) * dt * 0.5; m.y += Math.cos(m.t * 1.3 + k) * dt * 0.5; m.z += Math.sin(m.t * 3 + k) * dt * 0.2; }
      const [px, py] = this.cam.toScreen(m.x, m.y, m.z);
      const a = Math.min(1, m.t, life - m.t) * (m.c === 'ff' ? 0.5 + 0.5 * Math.sin(m.t * 6 + k) : 1);
      if (m.c === 'sky') { this.glowAt(px, py, 16, 'amber', a * 0.8); c.fillStyle = `rgba(255,200,110,${a})`; c.fillRect(px - 2.5 * z, py - 3 * z, 5 * z, 6 * z); }
      else if (m.c === 'spore') this.glowAt(px, py, 10, 'violet', a * 0.8);
      else if (m.c === 'sp') this.glowAt(px, py, 6, 'teal', a);
      else this.glowAt(px, py, 6, 'fire', a);
    }
  }
  drawBeam(px: number, py: number) {
    const c = this.ctx, z = this.cam.zoom; const a = this.t * 0.6;
    c.save(); c.translate(px, py); c.rotate(Math.sin(a) * 0.9 + Math.PI / 2 * 0);
    const gr = c.createLinearGradient(0, 0, 300 * z, 0); gr.addColorStop(0, 'rgba(255,220,140,0.35)'); gr.addColorStop(1, 'rgba(255,220,140,0)');
    c.fillStyle = gr; c.beginPath(); c.moveTo(0, 0); c.lineTo(300 * z, -30 * z); c.lineTo(300 * z, 30 * z); c.fill(); c.restore();
  }
  drawFlames(px: number, py: number, i: number) {
    const c = this.ctx, z = this.cam.zoom;
    for (let k = 0; k < 3; k++) {
      const ph = (this.t * 1.6 + k / 3 + i * 0.137) % 1; const sway = Math.sin(this.t * 7 + i + k) * 3 * z;
      const x = px + ((i * 7 + k * 11) % 13 - 6) * z, y = py - 12 * z - ph * 10 * z;
      const h = (18 - ph * 10) * z, w = (6 - ph * 3) * z;
      c.fillStyle = `rgba(255,${150 + (1 - ph) * 80},${40},${0.85 * (1 - ph * 0.7)})`;
      c.beginPath(); c.moveTo(x - w, y); c.quadraticCurveTo(x - w * 0.6, y - h * 0.6, x + sway, y - h); c.quadraticCurveTo(x + w * 0.6, y - h * 0.6, x + w, y); c.quadraticCurveTo(x, y + w * 0.6, x - w, y); c.fill();
      c.fillStyle = `rgba(255,240,180,${0.7 * (1 - ph)})`; c.beginPath(); c.ellipse(x, y - h * 0.25, w * 0.4, h * 0.25, 0, 0, Math.PI * 2); c.fill();
    }
    // embers
    const e = (this.t * 0.7 + i * 0.31) % 1; c.fillStyle = `rgba(255,180,80,${1 - e})`; c.fillRect(px + Math.sin(i + this.t) * 10 * z, py - 20 * z - e * 50 * z, 2, 2);
  }
  // projectiles and fx ---------------------------------------------------
  /** Combat effects (arrows, bolts, impacts) only show on tiles you can currently see; no pinpricks in the dark. */
  fxSeen(x: number, y: number) { const g = this.g; return g.inMap(x, y) && !!g.vis[g.tileOf(x, y)]; }
  drawProj(p: any) {
    if (!this.fxSeen(p.x, p.y)) return;
    const c = this.ctx, z = this.cam.zoom; const [px, py] = this.cam.toScreen(p.x, p.y, p.z);
    const k = p.kind;
    if (k === 'harpoon') { const [qx, qy] = this.cam.toScreen(p.sx, p.sy, 0.8); c.strokeStyle = '#15100c'; c.lineWidth = 2 * z; c.setLineDash([4 * z, 3 * z]); c.beginPath(); c.moveTo(qx, qy); c.lineTo(px, py); c.stroke(); c.setLineDash([]); c.fillStyle = '#8a939a'; c.beginPath(); c.arc(px, py, 3.2 * z, 0, Math.PI * 2); c.fill(); }
    else if (k === 'arrow' || k === 'bolt') { const [qx, qy] = this.cam.toScreen(p.sx, p.sy, 0.6); const a = Math.atan2(py - qy, px - qx); c.strokeStyle = k === 'bolt' ? '#ffe9a0' : '#d8c8a0'; c.lineWidth = 1.5 * z; c.beginPath(); c.moveTo(px, py); c.lineTo(px - Math.cos(a) * 10 * z, py - Math.sin(a) * 10 * z); c.stroke(); }
    else if (k === 'spit') { c.fillStyle = '#7dffb0'; c.beginPath(); c.arc(px, py, 3 * z, 0, Math.PI * 2); c.fill(); }
    else if (k === 'flask') { c.fillStyle = '#6b5a3e'; c.beginPath(); c.arc(px, py, 3.5 * z, 0, Math.PI * 2); c.fill(); c.strokeStyle = '#15100c'; c.lineWidth = 1; c.stroke(); c.fillStyle = '#ffb347'; c.beginPath(); c.arc(px + 1.5 * z, py - 4 * z, (2.2 + Math.sin(this.t * 30)) * z, 0, Math.PI * 2); c.fill(); }
    else if (k === 'shell' || k === 'bomb') { c.fillStyle = '#ffb040'; c.beginPath(); c.arc(px, py, 4 * z, 0, Math.PI * 2); c.fill(); c.fillStyle = 'rgba(120,120,120,0.4)'; c.beginPath(); c.arc(px - 4 * z, py + 3 * z, 3 * z, 0, Math.PI * 2); c.fill(); }
    else if (k === 'skull') { c.fillStyle = '#e8e0d0'; c.beginPath(); c.arc(px, py, 5 * z, 0, Math.PI * 2); c.fill(); c.fillStyle = '#f4f7ff'; c.fillRect(px - 2.5 * z, py - 1 * z, 2 * z, 2 * z); c.fillRect(px + 0.5 * z, py - 1 * z, 2 * z, 2 * z); }
    else if (k === 'flame') { for (let n = 0; n < 4; n++) { const t = n / 4; const [fx, fy] = this.cam.toScreen(p.x - (p.x - p.sx) * t * 0.5, p.y - (p.y - p.sy) * t * 0.5, p.z); c.fillStyle = `rgba(255,${180 - n * 30},40,${0.9 - t})`; c.beginPath(); c.arc(fx, fy, (6 - n) * z, 0, Math.PI * 2); c.fill(); } }
    else if (k === 'firebolt') { c.fillStyle = '#fff4c0'; c.beginPath(); c.arc(px, py, 4 * z, 0, Math.PI * 2); c.fill(); }
    else if (k === 'voidbolt') { c.fillStyle = '#d0a0ff'; c.beginPath(); c.arc(px, py, 4 * z, 0, Math.PI * 2); c.fill(); c.fillStyle = '#1a0a2a'; c.beginPath(); c.arc(px, py, 2 * z, 0, Math.PI * 2); c.fill(); }
  }
  drawFx(f: any, post: boolean) {
    if (!this.fxSeen(f.x, f.y)) return;
    const c = this.ctx, z = this.cam.zoom; if (f.t < 0) return; const k = f.t / f.life;
    const [px, py] = this.cam.toScreen(f.x, f.y, f.z || 0);
    if (!post) {
      if (f.kind === 'ink') { c.save(); c.translate(px, py); c.scale(f.flip * z, z); drawInkMelt(c, f.fr, f.sc, f.t, !!f.a2); c.restore(); }
      else if (f.kind === 'death') {
        c.globalAlpha = 1 - k; c.fillStyle = f.c === 'L' ? '#5a3a1a' : f.c === 'G' ? '#2a1640' : '#3a3a30'; c.beginPath(); c.ellipse(px, py, 10 * z, 5 * z, 0, 0, Math.PI * 2); c.fill(); c.globalAlpha = 1;
      } else if (f.kind === 'collapse') { c.fillStyle = `rgba(90,80,70,${0.6 * (1 - k)})`; for (let n = 0; n < 6; n++) { c.beginPath(); c.arc(px + Math.cos(n) * f.r * 20 * z * k, py - k * 30 * z + Math.sin(n) * f.r * 8 * z, (10 + k * 20) * z, 0, Math.PI * 2); c.fill(); } }
      else if (f.kind === 'splash') { c.strokeStyle = `rgba(180,220,255,${1 - k})`; c.lineWidth = 2 * z; c.beginPath(); c.ellipse(px, py, f.r * 32 * z * k, f.r * 16 * z * k, 0, 0, Math.PI * 2); c.stroke(); }
      return;
    }
    if (f.kind === 'boom') {
      this.glowAt(px, py - 8 * z, f.r * 40 * (1 - k * 0.5), 'fire', 1 - k);
      c.fillStyle = `rgba(255,${220 - k * 180},${80 - k * 80},${1 - k})`; c.beginPath(); c.arc(px, py - 8 * z, f.r * 18 * z * (0.3 + k), 0, Math.PI * 2); c.fill();
      c.fillStyle = `rgba(60,55,50,${0.5 * (1 - k)})`; c.beginPath(); c.arc(px, py - 8 * z - k * 30 * z, f.r * 14 * z * (0.5 + k), 0, Math.PI * 2); c.fill();
    } else if (f.kind === 'spark') { c.fillStyle = f.c; for (let n = 0; n < 4; n++) { const a = n * 1.6 + f.x; c.fillRect(px + Math.cos(a) * k * 10 * z, py - 10 * z + Math.sin(a) * k * 10 * z, 2, 2); } }
    else if (f.kind === 'nova') { c.strokeStyle = f.c; c.globalAlpha = 1 - k; c.lineWidth = 4 * z * (1 - k) + 1; c.beginPath(); c.ellipse(px, py, f.r * 32 * z * k, f.r * 16 * z * k, 0, 0, Math.PI * 2); c.stroke(); c.globalAlpha = 1; this.glowAt(px, py, f.r * 30 * (1 - k), 'white', (1 - k) * 0.6); }
    else if (f.kind === 'implode') { c.strokeStyle = f.c; c.globalAlpha = 1 - k; c.lineWidth = 3 * z; c.beginPath(); c.ellipse(px, py, f.r * 32 * z * (1 - k), f.r * 16 * z * (1 - k), 0, 0, Math.PI * 2); c.stroke(); c.globalAlpha = 1; }
    else if (f.kind === 'death') { // soul / ember rising
      const col = f.c === 'L' ? '255,200,120' : f.c === 'G' ? '170,110,255' : '200,200,160';
      c.fillStyle = `rgba(${col},${1 - k})`; for (let n = 0; n < 3; n++) { c.beginPath(); c.arc(px + Math.sin(k * 6 + n * 2) * 6 * z, py - 10 * z - k * 40 * z - n * 6 * z, 2 * z, 0, Math.PI * 2); c.fill(); }
    } else if (f.kind === 'bolt') {
      c.strokeStyle = `rgba(220,230,255,${1 - k})`; c.lineWidth = 3; c.beginPath(); let x = px + 40, y = -10; c.moveTo(x, y);
      const steps = 10; for (let n = 1; n <= steps; n++) { x = px + 40 * (1 - n / steps) + (Math.random() - 0.5) * 30; y = (py) * n / steps; c.lineTo(x, y); } c.stroke();
      this.glowAt(px, py, 120, 'white', 1 - k);
      c.fillStyle = `rgba(200,210,255,${0.25 * (1 - k)})`; c.fillRect(0, 0, this.cam.W, this.cam.H);
    } else if (f.kind === 'rankup') { c.fillStyle = `rgba(255,215,0,${1 - k})`; c.font = `bold ${14 * z}px sans-serif`; c.textAlign = 'center'; c.fillText('★ RANK UP', px, py - 60 * z - k * 30 * z); }
    else if (f.kind === 'fall') { c.fillStyle = `rgba(80,60,50,${1 - k})`; c.beginPath(); c.arc(px, py - 48 * z * (1 - k), 6 * z, 0, Math.PI * 2); c.fill(); if (k > 0.9) this.glowAt(px, py, 30, 'fire', 1); }
    else if (f.kind === 'text') { c.fillStyle = `rgba(255,240,200,${1 - k})`; c.font = `bold ${13 * z}px sans-serif`; c.textAlign = 'center'; c.fillText(f.text, px, py - 40 * z - k * 30 * z); }
  }
  drawZone(zn: any) {
    const c = this.ctx, z = this.cam.zoom; const [px, py] = this.cam.toScreen(zn.x, zn.y); const t = zn.t;
    if (zn.kind === 'flare') { const a = Math.max(0, 1 - t / zn.life); this.glowAt(px, py, 180, 'white', 0.25 * a + (t < 0.5 ? (0.5 - t) * 2 : 0)); }
    else if (zn.kind === 'shield') {
      const f = this.g.players[zn.owner]?.faction || 'L'; const a = Math.min(1, t * 4) * Math.min(1, (zn.life - t) * 2);
      const rx = zn.r * 32 * z, ry = zn.r * 16 * z;
      c.save(); c.globalAlpha = a;
      const gr = c.createRadialGradient(px, py - ry, ry * 0.2, px, py - ry * 0.4, rx);
      gr.addColorStop(0, f === 'L' ? 'rgba(255,240,180,0.05)' : 'rgba(160,100,255,0.05)'); gr.addColorStop(1, f === 'L' ? 'rgba(255,220,120,0.28)' : 'rgba(140,80,255,0.3)');
      c.fillStyle = gr; c.beginPath(); c.ellipse(px, py, rx, ry, 0, 0, Math.PI); c.ellipse(px, py, rx, rx * 0.9, 0, Math.PI, 0, true); c.fill();
      c.strokeStyle = f === 'L' ? 'rgba(255,235,160,0.8)' : 'rgba(190,140,255,0.85)'; c.lineWidth = 1.5 * z;
      c.beginPath(); c.ellipse(px, py, rx, rx * 0.9, 0, Math.PI, 0); c.stroke();
      c.beginPath(); c.ellipse(px, py, rx, ry, 0, 0, Math.PI * 2); c.stroke();
      for (let k = 0; k < 6; k++) { const ang = Math.PI + (k / 5) * Math.PI; c.globalAlpha = a * (0.3 + 0.3 * Math.sin(t * 6 + k)); c.beginPath(); c.moveTo(px + Math.cos(ang) * rx, py + Math.sin(ang) * rx * 0.9); c.lineTo(px, py - rx * 0.9); c.stroke(); }
      c.restore();
    }
    else if (zn.kind === 'swallow') {
      const a = Math.min(1, t * 2) * Math.min(1, (zn.life - t) / 2);
      c.save(); c.globalAlpha = 0.55 * a; c.fillStyle = '#0a0014'; c.beginPath(); c.ellipse(px, py, zn.r * 32 * z, zn.r * 16 * z, 0, 0, Math.PI * 2); c.fill();
      c.strokeStyle = '#8a40ff'; c.lineWidth = 2 * z; for (let n = 0; n < 5; n++) { const r = ((t * 0.3 + n / 5) % 1) * zn.r; c.beginPath(); c.ellipse(px, py, r * 32 * z, r * 16 * z, 0, 0, Math.PI * 2); c.stroke(); }
      c.restore();
    } else if (zn.kind === 'lance') {
      if (t < zn.delay) { const blink = Math.sin(t * 20) > 0; c.strokeStyle = blink ? '#fff2a0' : '#ff8040'; c.lineWidth = 3 * z; c.setLineDash([8, 6]); c.beginPath(); c.ellipse(px, py, zn.r * 32 * z, zn.r * 16 * z, 0, 0, Math.PI * 2); c.stroke(); c.setLineDash([]); c.strokeStyle = 'rgba(255,240,180,0.6)'; c.lineWidth = 2 * (t / zn.delay) * 10; c.beginPath(); c.moveTo(px, 0); c.lineTo(px, py); c.stroke(); }
      else if (t < zn.delay + 4.2) {
        const w = zn.r * 32 * z * (0.7 + 0.3 * Math.sin(t * 30));
        const gr = c.createLinearGradient(px - w, 0, px + w, 0); gr.addColorStop(0, 'rgba(255,200,80,0)'); gr.addColorStop(0.3, 'rgba(255,230,150,0.85)'); gr.addColorStop(0.5, 'rgba(255,255,240,1)'); gr.addColorStop(0.7, 'rgba(255,230,150,0.85)'); gr.addColorStop(1, 'rgba(255,200,80,0)');
        c.fillStyle = gr; c.fillRect(px - w, 0, w * 2, py);
        c.fillStyle = 'rgba(255,250,220,0.9)'; c.beginPath(); c.ellipse(px, py, w, w / 2, 0, 0, Math.PI * 2); c.fill();
        c.fillStyle = 'rgba(255,240,200,0.12)'; c.fillRect(0, 0, this.cam.W, this.cam.H);
        this.glowAt(px, py, 400, 'white', 0.6);
      }
    } else if (zn.kind === 'vortex') {
      const a = t < zn.delay ? t / zn.delay : 1;
      c.save(); c.translate(px, py); c.scale(1, 0.5);
      for (let n = 0; n < 7; n++) { c.rotate(t * 2 + n); c.strokeStyle = `rgba(${140 + n * 10},60,255,${0.6 * a})`; c.lineWidth = 4 * z; c.beginPath(); c.arc(0, 0, (zn.r * 32 - n * 22) * z * Math.max(0.1, a), 0, Math.PI * 1.2); c.stroke(); }
      c.fillStyle = `rgba(0,0,0,${0.85 * a})`; c.beginPath(); c.arc(0, 0, 40 * z * a, 0, Math.PI * 2); c.fill();
      c.restore();
      if (t >= zn.delay) this.glowAt(px, py, 120, 'violet', 0.5);
    } else if (zn.kind === 'meteor' && t < zn.delay) {
      const k = t / zn.delay; const sx = px + 300 * (1 - k), sy = py - 700 * (1 - k);
      c.strokeStyle = 'rgba(255,200,120,0.7)'; c.lineWidth = 3; c.beginPath(); c.moveTo(sx, sy); c.lineTo(sx + 60, sy - 140); c.stroke();
      this.glowAt(sx, sy, 40, 'fire', 1);
      c.strokeStyle = 'rgba(255,80,40,0.6)'; c.setLineDash([5, 5]); c.beginPath(); c.ellipse(px, py, zn.r * 32 * z, zn.r * 16 * z, 0, 0, Math.PI * 2); c.stroke(); c.setLineDash([]);
    }
  }

  // placement --------------------------------------------------------
  drawPlacementGrid(minX: number, maxX: number, minY: number, maxY: number) {
    const g = this.g, c = this.ctx, z = this.cam.zoom; const own = g.human; const f = g.players[own].faction;
    for (let y = minY; y <= maxY; y++) for (let x = minX; x <= maxX; x++) {
      const i = y * N + x; const ok = f === 'L' ? g.eff[i] >= 0.45 : g.darkG[i] >= 0.45 && g.eff[i] < 0.45;
      if (!ok || !g.explored[i]) continue;
      const [px, py] = this.cam.toScreen(x + 0.5, y + 0.5);
      c.fillStyle = f === 'L' ? 'rgba(255,200,100,0.07)' : 'rgba(160,100,255,0.09)'; this.diamond(px, py, 32 * z, 16 * z); c.fill();
    }
  }
  drawGhost() {
    const p = this.placing!; const b = BLDGS[p.key]; const c = this.ctx, z = this.cam.zoom;
    for (let y = p.ty; y < p.ty + b.size; y++) for (let x = p.tx; x < p.tx + b.size; x++) {
      const [px, py] = this.cam.toScreen(x + 0.5, y + 0.5); c.fillStyle = p.ok ? 'rgba(120,255,120,0.35)' : 'rgba(255,80,80,0.4)'; this.diamond(px, py, 32 * z, 16 * z); c.fill();
    }
    const r = b.light || b.dark || 0; if (r) { const [px, py] = this.cam.toScreen(p.tx + b.size / 2, p.ty + b.size / 2); c.strokeStyle = b.light ? 'rgba(255,200,100,0.5)' : 'rgba(160,100,255,0.5)'; c.setLineDash([6, 6]); c.beginPath(); c.ellipse(px, py, r * 32 * z * 1.41, r * 16 * z * 1.41, 0, 0, Math.PI * 2); c.stroke(); c.setLineDash([]); }
  }
  /** An iso outline of a world-space box: the explore border. */
  drawBox(b: number[], col: string) {
    const c = this.ctx; const pts = [[b[0], b[1]], [b[2], b[1]], [b[2], b[3]], [b[0], b[3]]].map(([x, y]) => this.cam.toScreen(x, y));
    c.strokeStyle = col; c.lineWidth = 2; c.setLineDash([8, 6]); c.beginPath(); pts.forEach(([x, y], i) => i ? c.lineTo(x, y) : c.moveTo(x, y)); c.closePath(); c.stroke(); c.setLineDash([]);
  }
  drawExploreBorders() {
    const shown = new Set<string>();
    for (const id of this.selection) { const e = this.g.get(id); const b = e?.order?.type === 'explore' ? e.order.box : null; if (!b || shown.has(b.join())) continue; shown.add(b.join()); this.drawBox(b, 'rgba(255,200,110,0.7)'); }
  }
  drawTargeting() {
    if (this.targeting === 'firebreak') return this.drawFbPreview();
    if (this.targeting === 'explore') { const [mx, my] = this.mouseWorld; if (this.fbStart) this.drawBox([this.fbStart[0], this.fbStart[1], mx, my], 'rgba(255,220,140,0.9)'); return; }
    const [x, y] = this.mouseWorld; const [px, py] = this.cam.toScreen(x, y); const c = this.ctx, z = this.cam.zoom;
    const r = this.targeting === 'burn' ? 1.7 : this.targeting === 'lance' ? 5 : this.targeting === 'vortex' ? 6.5 : 7;
    c.strokeStyle = this.targeting === 'burn' ? '#ff8a2a' : this.targeting === 'lance' || this.targeting === 'flare' ? '#ffe080' : '#b070ff'; c.lineWidth = 2; c.setLineDash([6, 4]);
    c.beginPath(); c.ellipse(px, py, r * 32 * z * 1.41, r * 16 * z * 1.41, 0, 0, Math.PI * 2); c.stroke(); c.setLineDash([]);
  }

  drawFbPreview() {
    const c = this.ctx, z = this.cam.zoom, fi = this.fbInfo; if (!fi) return;
    const [ux, uy] = this.cam.toScreen(fi.x, fi.y);
    c.strokeStyle = 'rgba(140,220,255,0.45)'; c.lineWidth = 1.5; c.setLineDash([5, 5]);
    c.beginPath(); c.ellipse(ux, uy, fi.reach * 32 * z * 1.41, fi.reach * 16 * z * 1.41, 0, 0, Math.PI * 2); c.stroke(); c.setLineDash([]);
    const [mx, my] = this.mouseWorld; const st = this.fbStart || [mx, my];
    const ok = Math.hypot((st[0] + mx) / 2 - fi.x, (st[1] + my) / 2 - fi.y) <= fi.reach;
    for (const i of this.g.fbLine(st[0], st[1], mx, my, fi.len)) {
      const [px, py] = this.cam.toScreen((i % N) + 0.5, ((i / N) | 0) + 0.5);
      c.fillStyle = ok ? 'rgba(120,220,255,0.45)' : 'rgba(255,90,90,0.45)'; this.diamond(px, py, 32 * z, 16 * z); c.fill();
    }
  }

  // weather & atmosphere ----------------------------------------------
  drawWeather(dt: number) {
    const g = this.g, c = this.ctx, W = this.cam.W, H = this.cam.H;
    const ev = g.event?.kind;
    const fade = g.event ? Math.min(1, g.event.t / 4, (g.event.life - g.event.t) / 4) : 0;
    if (this.gpu && (ev === 'storm' || ev === 'fog')) return; // drawn on the graphics card
    if (ev === 'storm') {
      c.strokeStyle = `rgba(160,180,220,${0.35 * fade})`; c.lineWidth = 1;
      c.beginPath(); for (const r of this.rain) { r.y += dt * 1.6 * r.s; r.x -= dt * 0.25 * r.s; if (r.y > 1) { r.y = 0; r.x = Math.random() * 1.2; } if (r.x < 0) r.x += 1.2; const x = r.x * W, y = r.y * H; c.moveTo(x, y); c.lineTo(x - 6, y + 18 * r.s); } c.stroke();
      c.fillStyle = `rgba(10,14,30,${0.25 * fade})`; c.fillRect(0, 0, W, H);
    } else if (ev === 'eclipse') {
      c.fillStyle = `rgba(90,0,10,${0.18 * fade})`; c.fillRect(0, 0, W, H);
      // blood moon
      const mx = W - 120, my = 110; const gr = c.createRadialGradient(mx, my, 10, mx, my, 120); gr.addColorStop(0, `rgba(255,40,30,${0.4 * fade})`); gr.addColorStop(1, 'rgba(255,0,0,0)'); c.fillStyle = gr; c.fillRect(mx - 120, my - 120, 240, 240);
      c.fillStyle = `rgba(150,10,10,${fade})`; c.beginPath(); c.arc(mx, my, 34, 0, Math.PI * 2); c.fill(); c.fillStyle = `rgba(10,0,0,${fade})`; c.beginPath(); c.arc(mx + 8, my - 4, 30, 0, Math.PI * 2); c.fill();
    } else if (ev === 'aurora') {
      for (let k = 0; k < 4; k++) {
        c.beginPath(); for (let x = 0; x <= W; x += 20) { const y = 60 + k * 30 + Math.sin(x * 0.006 + this.t * 0.5 + k) * 30; x === 0 ? c.moveTo(x, y) : c.lineTo(x, y); }
        c.strokeStyle = `rgba(${80 + k * 30},255,${180 - k * 20},${0.18 * fade})`; c.lineWidth = 30 - k * 5; c.stroke();
      }
    } else if (ev === 'fog') {
      for (const b of this.fogBlobs) { b.x += dt * b.v; if (b.x > N) b.x = 0; const [px, py] = this.cam.toScreen(b.x, b.y); const r = b.r * 40 * this.cam.zoom; const gr = c.createRadialGradient(px, py, 0, px, py, r); gr.addColorStop(0, `rgba(140,150,160,${0.35 * fade})`); gr.addColorStop(1, 'rgba(140,150,160,0)'); c.fillStyle = gr; c.fillRect(px - r, py - r, r * 2, r * 2); }
    }
  }

  // minimap -----------------------------------------------------------
  drawMinimap() {
    const m = this.miniCtx, W = this.mini.width, H = this.mini.height, g = this.g;
    m.setTransform(1, 0, 0, 1, 0, 0); m.fillStyle = '#000'; m.fillRect(0, 0, W, H);
    // diamond mapping: tile (x,y) -> ((x - y) / N * W/2 + W/2, (x + y) / N * H/2)
    const s = W / N / 2;
    { const co = Math.cos(this.cam.ang), si = Math.sin(this.cam.ang), q = s * H / W, k = N; m.setTransform(s * (co - si), q * (co + si), -s * (co + si), q * (co - si), s * k * si + W / 2, q * (k - k * co)); }
    m.drawImage(this.miniBase, 0, 0);
    m.imageSmoothingEnabled = true; m.drawImage(this.dark, 0, 0);
    for (const e of g.ghosts) { m.fillStyle = '#f22'; m.fillRect(e.tx!, e.ty!, e.size!, e.size!); } // destroyed out of sight: still shown as last seen
    for (const e of g.list) {
      if (e.dead) continue; const ti = g.tileOf(e.x, e.y);
      if (e.kind === 'unit') { if (e.key === 'watcher') continue; /* Watchers never show on the minimap */ if (e.owner !== g.human && !g.vis[ti]) continue; m.fillStyle = e.owner === g.human ? '#7f7' : g.isAlly(g.human, e.owner) ? '#5bf' : isP(e.owner) ? '#f55' : '#dd8'; m.fillRect(e.x - 0.7, e.y - 0.7, 1.6, 1.6); }
      else if (e.kind === 'bldg') { if (!g.explored[ti] || (g.fogged(e) && !g.vis[ti] && !e.seen)) continue; m.fillStyle = e.owner === g.human ? '#3f3' : g.isAlly(g.human, e.owner) ? '#39f' : '#f22'; m.fillRect(e.tx!, e.ty!, e.size!, e.size!); }
      else if (e.kind === 'obj') { if (!g.explored[ti]) continue; m.fillStyle = e.capOwner === g.human ? '#7f7' : e.capOwner! >= 0 ? '#f55' : '#ff0'; m.fillRect(e.x - 1.5, e.y - 1.5, 3, 3); }
      else if (e.kind === 'res') { if (!g.explored[ti]) continue; m.fillStyle = e.key === 'ore' ? '#b8c2d8' : '#3be8b0'; m.fillRect(e.x - 1, e.y - 1, 2, 2); }
    }
    // nearly beaten enemies: their remaining HQs pulse on the minimap even in unexplored dark, so the match can be finished
    { const nb = g.nearlyBeaten(g.human); if (nb.length) { const pulse = 0.5 + 0.5 * Math.sin(performance.now() / 250); for (const e of g.list) { if (e.dead || e.kind !== 'bldg' || e.b!.role !== 'hq' || !nb.includes(e.owner)) continue; const cx = e.tx! + e.size! / 2, cy = e.ty! + e.size! / 2; m.strokeStyle = '#ff3'; m.lineWidth = 2 / s; m.beginPath(); m.arc(cx, cy, 5 + pulse * 3, 0, Math.PI * 2); m.stroke(); m.fillStyle = '#f22'; m.fillRect(cx - 3, cy - 3, 6, 6); } } }
    if (g.dark) for (const h of g.dark.holes) { if (!g.explored[g.tileOf(h.x, h.y)]) continue; m.fillStyle = h.kind === 'pit' ? '#ddd' : h.sealed ? '#665' : g.event?.kind === 'eclipse' ? '#f33' : '#3fd'; const r = h.kind === 'cave' ? 2.4 : 1.6; m.fillRect(h.x - r, h.y - r, r * 2, r * 2); }
    for (const i of g.burning) { if (g.explored[i]) { m.fillStyle = '#f80'; m.fillRect(i % N, (i / N) | 0, 1, 1); } }
    // camera viewport
    const cs = [this.cam.toWorld(0, 0), this.cam.toWorld(this.cam.W, 0), this.cam.toWorld(this.cam.W, this.cam.H), this.cam.toWorld(0, this.cam.H)];
    m.strokeStyle = '#fff'; m.lineWidth = 1 / s; m.beginPath(); m.moveTo(cs[0][0], cs[0][1]); for (const p of cs.slice(1)) m.lineTo(p[0], p[1]); m.closePath(); m.stroke();
    for (const p of this.pings) { m.strokeStyle = p.c; m.beginPath(); m.arc(p.x, p.y, 4, 0, Math.PI * 2); m.stroke(); }
    m.setTransform(1, 0, 0, 1, 0, 0);
  }
  miniToWorld(mx: number, my: number) {
    const W = this.mini.width, H = this.mini.height; const a = (mx - W / 2) / (W / 2) * N, b = my / (H / 2) * N;
    return this.cam.unrotate((a + b) / 2, (b - a) / 2);
  }
}

// ======================================================================= unit shapes
// Drawn in local coords: origin at feet, up is -y, facing right. Scale ~ 1px = 1 unit at zoom 1.
/** The Imitator: an exact copy of a real unit (e.copy = its unit key), pure black, with white eyes. Attackable like any unit. */
function drawImitator(c: CanvasRenderingContext2D, t: number, atk: number, walk: number, e: Ent) {
  const cu = UNITS[(e as any).copy || 'lampguard'] || UNITS['lampguard']; const f = 'L';
  c.save(); c.filter = 'brightness(0)'; drawShape(c, cu.shape, f, (PAL as any)[f], t, atk, { ...(e as any), key: (e as any).copy || 'lampguard', u: cu, owner: 0 } as any); c.filter = 'none'; c.restore();
  const hy = -(cu.size || 0.4) * 82 - 6; c.fillStyle = '#fbf6e4'; c.shadowColor = 'rgba(228,236,255,.8)'; c.shadowBlur = 6;
  for (const dx of [-2.6, 2.6]) { c.beginPath(); c.ellipse(dx + 2, hy, 1.3, 1.6, 0, 0, 6.2832); c.fill(); } c.shadowBlur = 0;
}
export function drawShape(c: CanvasRenderingContext2D, shape: string, f: string, pal: any, t: number, atk: number, e: Ent) {
  const L = f === 'L', G = f === 'G';
  const walk = e.moving ? Math.sin(t * 10) : 0;
  if ((e.key === 'angler' || e.key === 'hollow') && drawDark(c, e.key, t, e, performance.now() / 1000)) return; // Crawler / Mauler: baked take-two ink art
  if (e.key && DARK2_KEYS.has(e.key)) { // not spawned by anything yet; spawn by hand with g.spawnUnit(2, key, x, y) to test
    if (e.key === 'imitator') { drawImitator(c, t, atk, walk, e); return; }
    if (drawDark2(c, e.key, t, e, performance.now() / 1000)) return;
  }
  if (e.key === 'angler') { c.save(); c.scale(0.62, 0.62); drawGloam(c, 'archer', t, atk, walk, e); c.restore(); return; }
  const artAs = (e.u as any)?.artAs;
  if (artAs) { const spr = sprite('G', artAs, 1, 200); if (spr) { c.save(); if (walk) c.rotate(walk * 0.05); if (atk) c.translate(4, 0); blit(c, spr, ART_SCALE[shape] || 0.22); c.restore(); return; } }
  if ((L || G) && e.key && hasArt(f, e.key)) {
    const sf = isP(e.owner) && e.owner !== 0 && L ? 'S' : f;
    const sc = ART_SCALE[shape] || 0.22; const spr = sprite(sf, e.key, 1, 200);
    if (spr) { c.save(); if (walk) c.rotate(walk * 0.06); if (atk) c.translate(4, 0); blit(c, spr, sc); c.restore(); return; }
  }
  if (G && drawGloam(c, shape, t, atk, walk, e)) return;
  const body = L ? '#6a4a2a' : G ? '#1e1230' : '#4a4a3a';
  const accent = pal.main;
  switch (shape) {
    case 'worker': {
      if (L) {
        leg(c, -3, walk); leg(c, 3, -walk);
        c.fillStyle = '#7a5a3a'; c.fillRect(-5, -18, 10, 11);
        c.fillStyle = accent; c.beginPath(); c.moveTo(-6, -18); c.lineTo(0, -28); c.lineTo(6, -18); c.fill(); // hood
        c.fillStyle = '#e8c8a0'; c.fillRect(-2, -21, 4, 3);
        // lantern on pole
        c.strokeStyle = '#3a2a1a'; c.lineWidth = 1.5; c.beginPath(); c.moveTo(5, -12); c.lineTo(10, -24); c.stroke(); c.fillStyle = '#ffe9a0'; c.fillRect(8, -24, 5, 6);
        if (atk) { c.strokeStyle = '#aaa'; c.lineWidth = 2; c.beginPath(); c.moveTo(-4, -14); c.lineTo(-12, -6 - Math.sin(t * 20) * 6); c.stroke(); }
      } else {
        c.fillStyle = '#2a1a3a'; c.beginPath(); c.ellipse(0, -7, 9, 7 + walk, 0, 0, Math.PI * 2); c.fill();
        c.fillStyle = '#3a2650'; for (let k = 0; k < 3; k++) { c.beginPath(); c.ellipse(-5 + k * 5, -9, 2.5, 5, 0, 0, Math.PI * 2); c.fill(); }
        c.fillStyle = '#3be8b0'; c.fillRect(6, -10, 2, 2); c.fillRect(3, -11, 2, 2);
        if (atk) { c.fillStyle = '#e0d8c0'; c.beginPath(); c.moveTo(9, -6); c.lineTo(13, -4 - Math.sin(t * 20) * 3); c.lineTo(9, -3); c.fill(); }
      }
      break;
    }
    case 'porter': {
      if (L) { // hooded porter with a big lantern hung from a shoulder pole
        leg(c, -3, walk); leg(c, 3, -walk);
        c.fillStyle = '#6a5038'; c.fillRect(-5, -19, 10, 12);
        c.fillStyle = '#9a7a4a'; c.beginPath(); c.moveTo(-6, -19); c.lineTo(0, -29); c.lineTo(6, -19); c.fill();
        c.fillStyle = '#e8c8a0'; c.fillRect(-2, -22, 4, 3);
        c.strokeStyle = '#3a2a1a'; c.lineWidth = 2; c.beginPath(); c.moveTo(-4, -17); c.lineTo(10, -40); c.stroke();
        const sw = Math.sin(t * 4) * 2;
        c.strokeStyle = '#3a2a1a'; c.lineWidth = 1; c.beginPath(); c.moveTo(10, -40); c.lineTo(12 + sw, -34); c.stroke();
        c.fillStyle = '#3a2a1a'; c.fillRect(7 + sw, -34, 10, 2);
        c.fillStyle = '#ffe9a0'; c.fillRect(8 + sw, -32, 8, 10); c.fillStyle = '#fff6d0'; c.fillRect(10 + sw, -30, 4, 6);
        c.fillStyle = '#3a2a1a'; c.fillRect(7 + sw, -22, 10, 2);
      } else { // hunched grub hauling a pulsing sac of night
        c.fillStyle = '#24163a'; c.beginPath(); c.ellipse(0, -7, 8, 6 + walk * 0.5, 0, 0, Math.PI * 2); c.fill();
        const p = 1 + 0.08 * Math.sin(t * 3);
        c.fillStyle = '#0a0412'; c.beginPath(); c.ellipse(-3, -20, 9 * p, 10 * p, 0, 0, Math.PI * 2); c.fill();
        c.strokeStyle = 'rgba(160,100,255,0.6)'; c.lineWidth = 1; c.beginPath(); c.ellipse(-3, -20, 9 * p, 10 * p, 0, 0, Math.PI * 2); c.stroke();
        c.fillStyle = 'rgba(120,60,220,0.5)'; c.beginPath(); c.arc(-5, -23, 2.5, 0, Math.PI * 2); c.fill();
        c.fillStyle = '#3be8b0'; c.fillRect(6, -10, 2, 2);
      }
      break;
    }
    case 'bearer': {
      if (L) { // armoured standard-bearer: tower shield and a tall lamp-standard
        leg(c, -4, walk, 3); leg(c, 4, -walk, 3);
        c.fillStyle = '#8a8a96'; c.fillRect(-7, -26, 14, 17); c.fillStyle = accent; c.fillRect(-7, -18, 14, 3);
        c.fillStyle = '#b0b0bc'; c.beginPath(); c.arc(0, -29, 5.5, Math.PI, 0); c.fill(); c.fillRect(-5.5, -29, 11, 4);
        c.strokeStyle = '#3a2a1a'; c.lineWidth = 2.5; c.beginPath(); c.moveTo(5, -10); c.lineTo(7, -54); c.stroke();
        c.fillStyle = '#c09030'; c.fillRect(2, -60, 10, 3);
        c.fillStyle = '#ffe9a0'; c.fillRect(3, -57, 8, 8 + Math.sin(t * 6)); c.fillStyle = '#fff'; c.fillRect(6, -55, 2, 4);
        c.fillStyle = accent; c.beginPath(); c.moveTo(7, -48); c.lineTo(16, -45); c.lineTo(7, -41); c.fill();
        // tower shield in front
        c.fillStyle = '#5a3a20'; c.beginPath(); c.moveTo(-12, -28); c.lineTo(-2, -28); c.lineTo(-2, -8); c.quadraticCurveTo(-7, -3, -12, -8); c.fill();
        c.strokeStyle = '#d0a040'; c.lineWidth = 1.5; c.stroke();
        c.fillStyle = '#ffd27a'; c.beginPath(); c.arc(-7, -18, 2.5, 0, Math.PI * 2); c.fill();
      } else { // shrouded horror with a crooked staff of living dark
        c.fillStyle = '#120a1c'; c.beginPath(); c.moveTo(-12, 0); c.quadraticCurveTo(-14, -26, 0, -36); c.quadraticCurveTo(14, -26, 12, 0);
        for (let k = 0; k < 5; k++) c.lineTo(12 - k * 6 - 3, -3 + Math.sin(t * 6 + k) * 2); c.fill();
        c.fillStyle = '#2a1a44'; c.beginPath(); c.ellipse(-9, -18, 5, 9, 0.2, 0, Math.PI * 2); c.fill();
        c.fillStyle = '#3be8b0'; c.fillRect(1, -29, 2, 2); c.fillRect(5, -29, 2, 2);
        c.strokeStyle = '#d8d0c0'; c.lineWidth = 2; c.beginPath(); c.moveTo(9, -6); c.lineTo(12, -50); c.lineTo(8, -54); c.stroke();
        const p = 1 + 0.15 * Math.sin(t * 3);
        c.fillStyle = '#05000a'; c.beginPath(); c.arc(11, -56, 6 * p, 0, Math.PI * 2); c.fill();
        c.strokeStyle = 'rgba(170,110,255,0.8)'; c.lineWidth = 1; c.beginPath(); c.arc(11, -56, 6 * p, 0, Math.PI * 2); c.stroke();
      }
      break;
    }
    case 'infantry': {
      if (L) {
        leg(c, -3, walk); leg(c, 3, -walk);
        c.fillStyle = '#8a6a3a'; c.fillRect(-6, -22, 12, 14); c.fillStyle = accent; c.fillRect(-6, -16, 12, 3);
        c.fillStyle = '#c0c0c8'; c.beginPath(); c.arc(0, -25, 5, Math.PI, 0); c.fill(); c.fillStyle = '#e8c8a0'; c.fillRect(-3, -25, 6, 4);
        c.fillStyle = '#7a4a2a'; c.beginPath(); c.ellipse(-7, -15, 4, 7, 0, 0, Math.PI * 2); c.fill(); c.fillStyle = accent; c.beginPath(); c.arc(-7, -15, 2, 0, Math.PI * 2); c.fill();
        const sw = atk ? Math.sin(t * 25) * 1.2 : 0; c.save(); c.translate(6, -16); c.rotate(-0.8 + sw); c.fillStyle = '#d0d0d8'; c.fillRect(0, -1, 14, 2.5); c.fillStyle = '#5a3a1a'; c.fillRect(-2, -2, 3, 4.5); c.restore();
      } else { // shade: wispy hooded wraith
        c.fillStyle = '#140a20';
        c.beginPath(); c.moveTo(-8, 0); c.quadraticCurveTo(-10, -18, 0, -30); c.quadraticCurveTo(10, -18, 8, 0);
        for (let k = 0; k < 4; k++) c.lineTo(8 - k * 4 - 2, -4 + Math.sin(t * 8 + k) * 2); c.fill();
        c.fillStyle = '#3be8b0'; c.fillRect(1, -24, 2, 2); c.fillRect(5, -24, 2, 2);
        const sw = atk ? Math.sin(t * 25) * 1.2 : 0; c.save(); c.translate(6, -16); c.rotate(-0.4 + sw); c.strokeStyle = '#a080d0'; c.lineWidth = 2; c.beginPath(); c.moveTo(0, 0); c.quadraticCurveTo(8, -4, 12, 2); c.stroke(); c.restore();
      }
      break;
    }
    case 'archer': {
      if (L) {
        leg(c, -3, walk); leg(c, 3, -walk);
        c.fillStyle = '#4a6a5a'; c.fillRect(-5, -21, 10, 13); c.fillStyle = '#e8c8a0'; c.beginPath(); c.arc(0, -24, 4, 0, Math.PI * 2); c.fill();
        c.fillStyle = '#2a4a3a'; c.beginPath(); c.moveTo(-5, -24); c.lineTo(0, -31); c.lineTo(5, -24); c.fill();
        c.strokeStyle = '#a0e0ff'; c.lineWidth = 2; c.beginPath(); c.arc(4, -16, 9, -1.2, 1.2); c.stroke(); c.strokeStyle = '#ddd'; c.lineWidth = 0.6; c.beginPath(); c.moveTo(4 + 9 * Math.cos(-1.2), -16 + 9 * Math.sin(-1.2)); c.lineTo(atk ? 0 : 4, -16); c.lineTo(4 + 9 * Math.cos(1.2), -16 + 9 * Math.sin(1.2)); c.stroke();
      } else { // spitter: bloated slug with a mouth
        c.fillStyle = '#2a1a40'; c.beginPath(); c.ellipse(0, -9, 10, 8, 0, 0, Math.PI * 2); c.fill();
        c.fillStyle = '#3a2a5a'; c.beginPath(); c.ellipse(4, -16, 6, 6 + (atk ? 2 : 0), 0, 0, Math.PI * 2); c.fill();
        c.fillStyle = '#3be8b0'; c.beginPath(); c.arc(8, -16, atk ? 3 : 2, 0, Math.PI * 2); c.fill();
        c.fillStyle = '#7dffb0'; c.fillRect(3, -20, 2, 2);
      }
      break;
    }
    case 'knight': {
      if (L) { // horse + rider + brazier
        c.fillStyle = '#5a3a2a'; c.beginPath(); c.ellipse(0, -14, 14, 7, 0, 0, Math.PI * 2); c.fill();
        c.strokeStyle = '#4a2a1a'; c.lineWidth = 3; for (const lx of [-9, -4, 5, 10]) { c.beginPath(); c.moveTo(lx, -10); c.lineTo(lx + walk * 3 * (lx > 0 ? 1 : -1), 0); c.stroke(); }
        c.fillStyle = '#5a3a2a'; c.beginPath(); c.moveTo(10, -16); c.lineTo(18, -26); c.lineTo(21, -22); c.lineTo(13, -12); c.fill();
        c.fillStyle = '#9a9aa8'; c.fillRect(-4, -32, 9, 14); c.fillStyle = '#c0c0c8'; c.beginPath(); c.arc(0, -34, 5, 0, Math.PI * 2); c.fill();
        c.fillStyle = accent; c.fillRect(-8, -22, 16, 3);
        c.strokeStyle = '#3a2a1a'; c.lineWidth = 2; c.beginPath(); c.moveTo(-4, -26); c.lineTo(-10, -44); c.stroke(); c.fillStyle = '#ffb040'; c.beginPath(); c.arc(-10, -46, 4 + Math.sin(t * 12), 0, Math.PI * 2); c.fill();
        const sw = atk ? Math.sin(t * 25) : 0; c.save(); c.translate(5, -26); c.rotate(-0.4 + sw); c.fillStyle = '#ddd'; c.fillRect(0, -1, 18, 3); c.restore();
      } else { // husk brute
        c.fillStyle = '#24163a'; c.beginPath(); c.ellipse(0, -16, 14, 15, 0, 0, Math.PI * 2); c.fill();
        c.fillStyle = '#1a0e28'; c.beginPath(); c.ellipse(6, -26, 7, 6, 0, 0, Math.PI * 2); c.fill();
        leg(c, -6, walk, 4, '#1a0e28'); leg(c, 6, -walk, 4, '#1a0e28');
        const sw = atk ? Math.sin(t * 20) * 6 : 0; c.fillStyle = '#2a1a44'; c.beginPath(); c.ellipse(13, -14 + sw, 5, 9, 0.3, 0, Math.PI * 2); c.fill();
        c.fillStyle = '#3be8b0'; c.fillRect(8, -28, 2, 2); c.fillRect(11, -27, 2, 2);
        c.strokeStyle = '#d8d0c0'; c.lineWidth = 1.5; for (let k = 0; k < 3; k++) { c.beginPath(); c.moveTo(-8 + k * 5, -28); c.lineTo(-10 + k * 5, -36); c.stroke(); }
      }
      break;
    }
    case 'siege': {
      if (L) {
        c.fillStyle = '#4a3020'; c.fillRect(-14, -10, 28, 6);
        wheel(c, -9, -4, 5, t * (e.moving ? 5 : 0)); wheel(c, 9, -4, 5, t * (e.moving ? 5 : 0));
        c.save(); c.translate(0, -12); c.rotate(-0.7 - (atk ? 0.2 : 0)); c.fillStyle = '#b08a4a'; c.fillRect(-4, -5, 18, 10); c.fillStyle = '#2a2a2a'; c.beginPath(); c.arc(14, 0, 4, 0, Math.PI * 2); c.fill(); c.restore();
      } else {
        c.fillStyle = '#d8d0c0'; c.fillRect(-14, -8, 28, 4); for (const lx of [-12, -4, 4, 12]) { c.fillRect(lx - 1, -6, 2, 6); }
        c.fillStyle = '#2a1a3a'; c.beginPath(); c.ellipse(0, -10, 12, 6, 0, 0, Math.PI * 2); c.fill();
        c.save(); c.translate(-4, -12); c.rotate(atk ? -1.6 : -0.4); c.strokeStyle = '#d8d0c0'; c.lineWidth = 3; c.beginPath(); c.moveTo(0, 0); c.lineTo(20, 0); c.stroke(); c.fillStyle = '#e8e0d0'; c.beginPath(); c.arc(20, -2, 4, 0, Math.PI * 2); c.fill(); c.restore();
      }
      break;
    }
    case 'colossus': {
      if (L) {
        const sw = walk * 3;
        c.fillStyle = '#8a6a30'; c.fillRect(-12 + sw, -22, 8, 22); c.fillRect(4 - sw, -22, 8, 22);
        c.fillStyle = '#b08a40'; c.beginPath(); c.moveTo(-18, -22); c.lineTo(18, -22); c.lineTo(14, -58); c.lineTo(-14, -58); c.fill();
        c.fillStyle = '#ffb040'; c.beginPath(); c.arc(0, -40, 7 + Math.sin(t * 10), 0, Math.PI * 2); c.fill();
        c.fillStyle = '#8a6a30'; c.fillRect(-9, -70, 18, 12); c.fillStyle = '#ffe9a0'; c.fillRect(-6, -66, 12, 3);
        c.fillStyle = '#7a5a28'; c.fillRect(-26, -56, 8, 24); c.save(); c.translate(18, -50); c.rotate(atk ? -0.2 : 0.3); c.fillRect(0, -4, 22, 8); c.fillStyle = '#3a3a3a'; c.fillRect(20, -3, 6, 6); c.restore();
        c.fillStyle = '#5a5a60'; c.fillRect(-4, -82, 3, 12); c.fillRect(2, -80, 3, 10);
      } else { // mawlord
        c.fillStyle = '#1a0e28'; c.beginPath(); c.ellipse(0, -30, 26, 30, 0, 0, Math.PI * 2); c.fill();
        const open = atk ? 10 : 4 + Math.sin(t * 2) * 2;
        c.fillStyle = '#5a0a2a'; c.beginPath(); c.ellipse(10, -30, 12, open, 0, 0, Math.PI * 2); c.fill();
        c.fillStyle = '#e8e0d0'; for (let k = 0; k < 6; k++) { c.beginPath(); c.moveTo(2 + k * 3, -30 - open); c.lineTo(3.5 + k * 3, -30 - open + 5); c.lineTo(5 + k * 3, -30 - open); c.fill(); c.beginPath(); c.moveTo(2 + k * 3, -30 + open); c.lineTo(3.5 + k * 3, -30 + open - 5); c.lineTo(5 + k * 3, -30 + open); c.fill(); }
        c.fillStyle = '#3be8b0'; for (let k = 0; k < 5; k++) { c.beginPath(); c.arc(-12 + k * 5, -50 + (k % 2) * 4, 2, 0, Math.PI * 2); c.fill(); }
        c.strokeStyle = '#140a20'; c.lineWidth = 4; for (let k = 0; k < 4; k++) { c.beginPath(); c.moveTo(-18 + k * 10, -6); c.quadraticCurveTo(-22 + k * 12 + walk * 4, 2, -20 + k * 12, 0); c.stroke(); }
      }
      break;
    }
    case 'boat': {
      if (L) {
        c.fillStyle = '#5a3a1a'; c.beginPath(); c.moveTo(-16, -6); c.lineTo(18, -6); c.lineTo(12, 2); c.lineTo(-12, 2); c.closePath(); c.fill();
        c.strokeStyle = '#3a2a1a'; c.lineWidth = 1.5; c.beginPath(); c.moveTo(0, -6); c.lineTo(0, -30); c.stroke();
        c.fillStyle = '#e8dcc0'; c.beginPath(); c.moveTo(1, -29); c.lineTo(13, -10); c.lineTo(1, -10); c.fill();
        c.fillStyle = '#ffe9a0'; c.fillRect(-12, -14, 4, 5);
      } else {
        c.strokeStyle = '#1e3040'; c.lineWidth = 7; c.beginPath(); c.moveTo(-18, 0); c.quadraticCurveTo(-8, -10 + Math.sin(t * 4) * 3, 2, -2); c.quadraticCurveTo(10, 6, 16, -6); c.stroke();
        c.fillStyle = '#1e3040'; c.beginPath(); c.ellipse(17, -9, 5, 4, 0, 0, Math.PI * 2); c.fill(); c.fillStyle = '#3be8b0'; c.fillRect(18, -11, 2, 2);
        c.fillStyle = '#140a20'; c.beginPath(); c.moveTo(-4, -6); c.quadraticCurveTo(-6, -18, 0, -22); c.quadraticCurveTo(4, -16, 2, -6); c.fill();
      }
      waterRing(c, 18, t);
      break;
    }
    case 'bigship': {
      if (L) {
        c.fillStyle = '#3a3a42'; c.beginPath(); c.moveTo(-26, -8); c.lineTo(28, -8); c.lineTo(20, 4); c.lineTo(-20, 4); c.closePath(); c.fill();
        c.fillStyle = '#5a5a64'; c.fillRect(-14, -18, 24, 10);
        c.fillStyle = '#2a2a30'; c.fillRect(-6, -32, 6, 14); for (let k = 0; k < 2; k++) { const ph = (t * 0.5 + k / 2) % 1; c.fillStyle = `rgba(90,90,100,${0.6 * (1 - ph)})`; c.beginPath(); c.arc(-3 - ph * 10, -34 - ph * 20, 4 + ph * 6, 0, Math.PI * 2); c.fill(); }
        c.save(); c.translate(10, -16); c.rotate(atk ? -0.5 : -0.2); c.fillStyle = '#b08a4a'; c.fillRect(0, -3, 16, 6); c.restore();
      } else {
        c.fillStyle = '#2a2420'; c.beginPath(); c.moveTo(-26, -6); c.lineTo(26, -10); c.lineTo(20, 4); c.lineTo(-22, 4); c.closePath(); c.fill();
        c.strokeStyle = '#1a1410'; c.lineWidth = 2; c.beginPath(); c.moveTo(-4, -8); c.lineTo(-8, -40); c.stroke();
        c.fillStyle = 'rgba(60,40,80,0.8)'; c.beginPath(); c.moveTo(-8, -38); c.lineTo(8, -30); c.lineTo(2, -20); c.lineTo(-6, -16); c.fill();
        c.fillStyle = '#3be8b0'; for (let k = 0; k < 4; k++) c.fillRect(-16 + k * 8, -4, 2, 2);
      }
      waterRing(c, 28, t);
      break;
    }
    case 'kite': {
      if (L) {
        const sw = Math.sin(t * 2) * 0.2; c.save(); c.rotate(sw);
        c.fillStyle = '#d0603a'; c.beginPath(); c.moveTo(0, -24); c.lineTo(12, -10); c.lineTo(0, 6); c.lineTo(-12, -10); c.closePath(); c.fill();
        c.strokeStyle = '#3a2a1a'; c.lineWidth = 1; c.beginPath(); c.moveTo(0, -24); c.lineTo(0, 6); c.moveTo(-12, -10); c.lineTo(12, -10); c.stroke();
        c.fillStyle = '#ffe9a0'; c.fillRect(-3, 6, 6, 7); c.restore();
      } else {
        const fl = Math.sin(t * 18) * 0.6;
        c.fillStyle = '#5a4a7a'; c.save(); c.rotate(fl); c.beginPath(); c.ellipse(-9, -8, 10, 6, -0.3, 0, Math.PI * 2); c.fill(); c.restore();
        c.save(); c.rotate(-fl); c.beginPath(); c.ellipse(9, -8, 10, 6, 0.3, 0, Math.PI * 2); c.fill(); c.restore();
        c.fillStyle = '#1a0e28'; c.beginPath(); c.ellipse(0, -8, 3, 8, 0, 0, Math.PI * 2); c.fill();
        c.fillStyle = '#e9eef5'; c.beginPath(); c.arc(-8, -8, 2, 0, Math.PI * 2); c.arc(8, -8, 2, 0, Math.PI * 2); c.fill();
      }
      break;
    }
    case 'flyer': {
      if (L) {
        c.fillStyle = '#8a6a30'; c.beginPath(); c.ellipse(0, -8, 12, 6, 0, 0, Math.PI * 2); c.fill();
        c.fillStyle = '#b08a40'; c.fillRect(-14, -9, 6, 3);
        c.strokeStyle = 'rgba(220,220,220,0.7)'; c.lineWidth = 2; const r = t * 40; c.beginPath(); c.moveTo(Math.cos(r) * 18, -18 + Math.sin(r) * 3); c.lineTo(-Math.cos(r) * 18, -18 - Math.sin(r) * 3); c.stroke();
        c.strokeStyle = '#5a4a3a'; c.lineWidth = 1.5; c.beginPath(); c.moveTo(0, -12); c.lineTo(0, -18); c.stroke();
        c.fillStyle = '#ffe9a0'; c.beginPath(); c.arc(10, -8, 2.5, 0, Math.PI * 2); c.fill();
      } else {
        const fl = Math.sin(t * 9) * 8;
        c.fillStyle = '#140a20'; c.beginPath(); c.moveTo(0, -8); c.lineTo(-22, -16 - fl); c.lineTo(-10, -6); c.lineTo(-16, 0 - fl * 0.5); c.lineTo(0, -4); c.lineTo(16, 0 - fl * 0.5); c.lineTo(10, -6); c.lineTo(22, -16 - fl); c.closePath(); c.fill();
        c.fillStyle = '#e8e0f0'; c.beginPath(); c.arc(4, -8, 3, 0, Math.PI * 2); c.fill(); c.fillStyle = '#3be8b0'; c.fillRect(5, -9, 1.5, 1.5);
      }
      break;
    }
    case 'airship': {
      if (L) {
        const gr = c.createLinearGradient(0, -48, 0, -20); gr.addColorStop(0, '#d8b070'); gr.addColorStop(1, '#8a6a30');
        c.fillStyle = gr; c.beginPath(); c.ellipse(0, -34, 36, 14, 0, 0, Math.PI * 2); c.fill();
        c.strokeStyle = '#6a4a20'; c.lineWidth = 1; for (let k = -2; k <= 2; k++) { c.beginPath(); c.ellipse(k * 12, -34, 2, 14, 0, 0, Math.PI * 2); c.stroke(); }
        c.fillStyle = '#5a3a1a'; c.fillRect(-14, -18, 28, 8); c.fillStyle = '#ffe9a0'; for (let k = 0; k < 4; k++) c.fillRect(-11 + k * 7, -16, 3, 3);
        c.fillStyle = '#a05a2a'; c.beginPath(); c.moveTo(-34, -34); c.lineTo(-44, -44); c.lineTo(-44, -24); c.fill();
        c.fillStyle = '#fff2a0'; c.beginPath(); c.arc(0, -8, 5, 0, Math.PI * 2); c.fill();
      } else {
        const fl = Math.sin(t * 2) * 8;
        c.fillStyle = '#140a20'; c.beginPath(); c.moveTo(30, -30); c.quadraticCurveTo(0, -50 - fl, -40, -34 - fl); c.quadraticCurveTo(-10, -26, -40, -18 + fl); c.quadraticCurveTo(0, -12 + fl, 30, -30); c.fill();
        c.strokeStyle = '#140a20'; c.lineWidth = 3; c.beginPath(); c.moveTo(-36, -26); c.quadraticCurveTo(-56, -26 + fl, -66, -20); c.stroke();
        c.fillStyle = '#3be8b0'; c.beginPath(); c.arc(22, -32, 2.5, 0, Math.PI * 2); c.arc(22, -27, 2.5, 0, Math.PI * 2); c.fill();
        c.strokeStyle = '#7d4bd1'; c.lineWidth = 1; for (let k = 0; k < 4; k++) { c.beginPath(); c.moveTo(10 - k * 10, -38 + k); c.lineTo(10 - k * 10, -24 - k); c.stroke(); }
      }
      break;
    }
    case 'hero': {
      if (L) {
        leg(c, -3, walk); leg(c, 3, -walk);
        c.fillStyle = '#c0392b'; c.beginPath(); c.moveTo(-6, -26); c.lineTo(-12 - walk * 2, -2); c.lineTo(4, -6); c.fill(); // cape
        c.fillStyle = '#f0e0c0'; c.fillRect(-5, -24, 10, 16); c.fillStyle = '#e8a33c'; c.fillRect(-5, -18, 10, 2);
        c.fillStyle = '#e8c8a0'; c.beginPath(); c.arc(0, -28, 4.5, 0, Math.PI * 2); c.fill();
        c.fillStyle = '#ffd27a'; c.beginPath(); c.moveTo(-5, -31); c.lineTo(-3, -37); c.lineTo(0, -33); c.lineTo(3, -37); c.lineTo(5, -31); c.fill(); // crown of flame
        c.strokeStyle = '#8a6a30'; c.lineWidth = 2; c.beginPath(); c.moveTo(8, -4); c.lineTo(10, -40); c.stroke();
        c.fillStyle = '#fff4c0'; c.beginPath(); c.arc(10, -42, 5 + Math.sin(t * 8) + (atk ? 3 : 0), 0, Math.PI * 2); c.fill();
      } else {
        c.fillStyle = '#0e0618'; c.beginPath(); c.moveTo(-14, 0); c.quadraticCurveTo(-14, -30, 0, -44); c.quadraticCurveTo(14, -30, 14, 0); for (let k = 0; k < 6; k++) c.lineTo(14 - k * 5.6, -3 + Math.sin(t * 6 + k) * 3); c.fill();
        c.fillStyle = '#2a1640'; c.beginPath(); c.ellipse(0, -34, 8, 9, 0, 0, Math.PI * 2); c.fill();
        c.fillStyle = '#e9eef5'; for (let k = 0; k < 3; k++) { c.beginPath(); c.arc(-4 + k * 4, -35 + (k === 1 ? -3 : 0), 1.6, 0, Math.PI * 2); c.fill(); }
        c.strokeStyle = '#5a2a8a'; c.lineWidth = 2; for (let k = 0; k < 4; k++) { const a = t * 1.5 + k * 1.57; c.beginPath(); c.moveTo(0, -20); c.quadraticCurveTo(Math.cos(a) * 20, -20 + Math.sin(a) * 8, Math.cos(a) * 26, -14 + Math.sin(a) * 10); c.stroke(); }
        if (atk) { c.fillStyle = '#d0a0ff'; c.beginPath(); c.arc(12, -26, 5, 0, Math.PI * 2); c.fill(); }
      }
      break;
    }
    case 'watcher': { // very tall and thin, like a dead tree: it only shows a face when its head turns
      const ph = (e as any).wph || 'watch', run = ph === 'flee', ink = '#070506', edge = '#6a5240';
      const cyc = (t * 0.9) % 9, turned = run || (cyc > 3.6 && cyc < 6.4); // stills for a long time, then a quarter turn
      c.save(); c.scale(0.7, 0.7); if (run) c.rotate(0.3); else if (walk) c.rotate(walk * 0.015);
      c.fillStyle = ink; c.strokeStyle = edge; c.lineWidth = 1.4; c.lineJoin = 'round'; c.lineCap = 'round';
      const body = new Path2D('M-8 0C-6 -55 -3 -95 -4 -137L4 -137C3 -95 7 -55 10 0z'); c.fill(body); c.stroke(body);
      c.strokeStyle = ink; c.lineWidth = 2.6; const arms = new Path2D('M-3 -109C-9 -85 -17 -55 -21 -29M4 -109C11 -81 19 -53 23 -27'); c.stroke(arms);
      c.lineWidth = 1.2; c.stroke(new Path2D('M-21 -29l-3 9M-21 -29l1 10M-21 -29l5 8M23 -27l3 9M23 -27l-1 10M23 -27l-5 8'));
      c.strokeStyle = '#2a1f19'; c.lineWidth = 1; c.beginPath(); for (let k = 0; k < 8; k++) { const y = -120 + k * 14; c.moveTo(-3, y); c.lineTo(2, y + 6); } c.stroke();
      c.save(); c.translate(0, -137); c.rotate(turned ? 0.28 : 0); c.translate(0, 137);
      c.fillStyle = ink; c.strokeStyle = edge; c.lineWidth = 1.2; c.beginPath(); c.ellipse(0, -145, 6.5, 11, 0, 0, Math.PI * 2); c.fill(); c.stroke();
      c.strokeStyle = ink; c.lineWidth = 2.2; c.stroke(new Path2D('M-4 -153L-12 -173L-18 -183M4 -153L11 -175L20 -185M0 -156L0 -177M-12 -173l-8 2M11 -175l8 4'));
      if (turned) { c.fillStyle = 'rgba(223,232,255,0.3)'; c.beginPath(); c.arc(-2.5, -147, 4, 0, Math.PI * 2); c.arc(3.5, -147, 4, 0, Math.PI * 2); c.fill(); c.fillStyle = '#efe9d6'; c.beginPath(); c.arc(-2.5, -147, 1.5, 0, Math.PI * 2); c.arc(3.5, -147, 1.5, 0, Math.PI * 2); c.fill(); }
      c.restore(); c.restore();
      break;
    }
    case 'beast': { // a thing from the shadows: almost invisible, only its red eyes show
      c.fillStyle = 'rgba(8,5,5,0.92)'; c.beginPath(); c.moveTo(-18, 0); c.quadraticCurveTo(-16, -26, 4, -28); c.quadraticCurveTo(22, -26, 20, -6); c.lineTo(20, 0); c.fill();
      c.strokeStyle = 'rgba(8,5,5,0.92)'; c.lineWidth = 3; c.lineCap = 'round'; for (const lx of [-14, -6, 6, 14]) { c.beginPath(); c.moveTo(lx, -6); c.lineTo(lx + walk * 4 + (lx < 0 ? -4 : 4), 2); c.stroke(); }
      c.lineWidth = 1.5; for (let k = 0; k < 4; k++) { c.beginPath(); c.moveTo(18, -10 + k * 2); c.quadraticCurveTo(26, -12 + k * 3, 30 + (atk ? 6 : 0), -6 + k * 3); c.stroke(); }
      const bl = Math.sin(t * 1.3) > 0.96 ? 0.2 : 1;
      c.fillStyle = 'rgba(255,30,30,0.35)'; c.beginPath(); c.arc(8, -20, 5, 0, Math.PI * 2); c.arc(15, -20, 5, 0, Math.PI * 2); c.fill();
      c.fillStyle = '#ff3a2a'; c.globalAlpha = bl; c.beginPath(); c.ellipse(8, -20, 2, 1.3, 0.3, 0, Math.PI * 2); c.ellipse(15, -20, 2, 1.3, -0.3, 0, Math.PI * 2); c.fill(); c.globalAlpha = 1;
      break;
    }
    case 'leviathan': {
      // serpent coils emerging from the water
      for (let k = 0; k < 4; k++) {
        const x = -60 + k * 34, ph = Math.sin(t * 1.5 + k);
        c.fillStyle = k % 2 ? '#1a4a5a' : '#145060'; c.beginPath(); c.ellipse(x, -4 - ph * 4, 16, 18 + ph * 4, 0, Math.PI, 0); c.fill();
        c.fillStyle = '#3be8b0'; c.globalAlpha = 0.5; c.fillRect(x - 2, -20 - ph * 6, 4, 3); c.globalAlpha = 1;
      }
      const hp = atk ? -20 : 0;
      c.fillStyle = '#145060'; c.beginPath(); c.moveTo(62, 0); c.quadraticCurveTo(70, -50, 80, -80 + hp); c.lineTo(100, -76 + hp); c.quadraticCurveTo(84, -40, 86, 0); c.fill();
      c.fillStyle = '#1a6070'; c.beginPath(); c.ellipse(92, -84 + hp, 18, 12, 0.3, 0, Math.PI * 2); c.fill();
      c.fillStyle = '#e8f8ff'; for (let k = 0; k < 5; k++) { c.beginPath(); c.moveTo(96 + k * 3, -78 + hp); c.lineTo(97 + k * 3, -72 + hp); c.lineTo(99 + k * 3, -78 + hp); c.fill(); }
      c.fillStyle = '#ffe066'; c.beginPath(); c.arc(98, -90 + hp, 3.5, 0, Math.PI * 2); c.fill();
      c.strokeStyle = '#0e3a46'; c.lineWidth = 2; for (let k = 0; k < 4; k++) { c.beginPath(); c.moveTo(80, -92 + hp - k * 2); c.lineTo(70 - k * 4, -104 + hp - k * 3); c.stroke(); }
      waterRing(c, 110, t);
      break;
    }
  }
}
function leg(c: CanvasRenderingContext2D, x: number, w: number, wid = 2.5, col = '#3a2a1a') { c.strokeStyle = col; c.lineWidth = wid; c.beginPath(); c.moveTo(x, -9); c.lineTo(x + w * 3, 0); c.stroke(); }
function wheel(c: CanvasRenderingContext2D, x: number, y: number, r: number, a: number) { c.strokeStyle = '#2a1a10'; c.lineWidth = 2; c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.stroke(); c.beginPath(); c.moveTo(x + Math.cos(a) * r, y + Math.sin(a) * r); c.lineTo(x - Math.cos(a) * r, y - Math.sin(a) * r); c.stroke(); }
function waterRing(c: CanvasRenderingContext2D, r: number, t: number) { c.strokeStyle = `rgba(180,220,255,${0.3 + 0.2 * Math.sin(t * 3)})`; c.lineWidth = 1; c.beginPath(); c.ellipse(0, 2, r, r * 0.3, 0, 0, Math.PI * 2); c.stroke(); }

const iconCache: Record<string, string> = {};
/** Number of concept-art portraits made so far (the HUD redraws when it grows, replacing early fallback icons). */
export let portraitCount = 0;
// units whose lantern pole or brazier stands well above their head: frame lower down
const PORTRAIT_BAND: Record<string, number[]> = { porter: [0.3, 0.38, 0.6], brazier: [0.3, 0.36, 0.6] };
/** A building's picture from its concept art, fitted into a square. Empty string while the art loads. */
export function bldgPic(key: string, faction: string, size = 56, lvl = 1): string {
  const k = 'b:' + key + faction + size + ':' + lvl; if (iconCache[k]) return iconCache[k];
  const f = faction === 'L' || faction === 'G' ? faction : BLDGS[key]?.faction || 'L';
  const spr = hasArt(f, key) ? sprite(f, key, lvl, 256) : null; if (!spr) return '';
  let d: Uint8ClampedArray; try { d = spr.getContext('2d')!.getImageData(0, 0, spr.width, spr.height).data; } catch { return ''; }
  let x0 = spr.width, y0 = spr.height, x1 = 0, y1 = 0;
  for (let y = 0; y < spr.height; y++) for (let x = 0; x < spr.width; x++) if (d[(y * spr.width + x) * 4 + 3] > 40) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  if (x1 <= x0) return '';
  const side = Math.max(x1 - x0, y1 - y0) * 1.06, sx = (x0 + x1) / 2 - side / 2, sy = (y0 + y1) / 2 - side / 2;
  const cv = document.createElement('canvas'); cv.width = cv.height = size; const c = cv.getContext('2d')!;
  c.imageSmoothingQuality = 'high'; c.filter = 'brightness(1.2)'; c.drawImage(spr, sx, sy, side, side, 0, 0, size, size);
  portraitCount++;
  return iconCache[k] = cv.toDataURL();
}
/** A unit's portrait from its concept art: head to knees, framed square. Falls back to the drawn icon while the art loads. */
export function unitPic(key: string, faction: string, size = 56): string {
  const k = 'p:' + key + faction + size; if (iconCache[k]) return iconCache[k];
  const def = UNITS[key]; const f = faction === 'L' || faction === 'G' ? faction : def?.faction || 'L';
  const spr = hasArt(f, key) ? sprite(f, key, 1, 256) : null;
  if (!spr) return def ? unitIcon(def.shape, faction, size) : '';
  let d: Uint8ClampedArray; try { d = spr.getContext('2d')!.getImageData(0, 0, spr.width, spr.height).data; } catch { return def ? unitIcon(def.shape, faction, size) : ''; }
  let x0 = spr.width, y0 = spr.height, x1 = 0, y1 = 0;
  for (let y = 0; y < spr.height; y++) for (let x = 0; x < spr.width; x++) if (d[(y * spr.width + x) * 4 + 3] > 40) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  if (x1 <= x0) return def ? unitIcon(def.shape, faction, size) : '';
  const bw = x1 - x0, bh = y1 - y0, W = spr.width;
  let side: number, sx: number, sy: number;
  if (bw > bh * 1.1 || ['boat', 'bigship', 'siege', 'airship', 'colossus'].includes(def?.shape || '')) { side = Math.max(bw, bh) * 1.04; sx = (x0 + x1) / 2 - side / 2; sy = (y0 + y1) / 2 - side / 2; }
  else { // a figure: head and shoulders down to the waist, centred on the head rather than on a spear or lantern pole
    const band = PORTRAIT_BAND[key] || [0, 0.08, 0.4]; // [top of crop, head rows from, to] as fractions of the figure's height
    side = Math.max(bh * (band[0] ? 0.55 : 0.62), 24); let m = 0, n = 0;
    for (let y = y0 + Math.floor(bh * band[1]); y < y0 + bh * band[2]; y++) for (let x = x0; x <= x1; x++) { const a = d[(y * W + x) * 4 + 3]; if (a > 40) { m += x * a; n += a; } }
    const hx = n ? m / n : (x0 + x1) / 2; sx = hx - side / 2; sy = y0 + bh * band[0] - side * 0.04;
  }
  const cv = document.createElement('canvas'); cv.width = cv.height = size; const c = cv.getContext('2d')!;
  c.imageSmoothingQuality = 'high'; c.filter = 'brightness(1.25) contrast(1.05)'; c.drawImage(spr, sx, sy, side, side, 0, 0, size, size);
  portraitCount++;
  return iconCache[k] = cv.toDataURL();
}
export function unitIcon(shape: string, faction: string, size = 56): string {
  const k = shape + faction + size; if (iconCache[k]) return iconCache[k];
  const cv = document.createElement('canvas'); cv.width = cv.height = size; const c = cv.getContext('2d')!;
  const big = ['colossus', 'airship', 'bigship'].includes(shape) ? 0.55 : shape === 'leviathan' ? 0.3 : 1;
  c.translate(size / 2 - (shape === 'leviathan' ? 20 : 0), size * (shape === 'airship' ? 0.95 : 0.82)); c.scale(big * size / 56 * 1.2, big * size / 56 * 1.2);
  drawShape(c, shape, faction, (PAL as any)[faction], 0.5, 0, { moving: false } as any);
  return iconCache[k] = cv.toDataURL();
}
