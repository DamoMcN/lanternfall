// Pixel-art effects from pixelfx (https://github.com/patch-gg/pixelfx, MIT, vendored in src/vendor/pixelfx).
// Each effect is simulated once at load and baked into cropped canvas frames, then played back per game event,
// so a big battle costs one drawImage per live effect.
// @ts-ignore vendored JS
import { createFx, createFrame, clearFrame, composite } from './vendor/pixelfx/core/index.js';
// @ts-ignore
import * as explosion from './vendor/pixelfx/fx/explosions/small-explosion.js';
// @ts-ignore
import * as implosion from './vendor/pixelfx/fx/explosions/implosion.js';
// @ts-ignore
import * as hitSpark from './vendor/pixelfx/fx/impacts/hit-spark.js';
// @ts-ignore
import * as soulRise from './vendor/pixelfx/fx/spawn/soul-rise.js';
// @ts-ignore
import * as strike from './vendor/pixelfx/fx/lightning/lightning-strike.js';
// @ts-ignore
import * as splash from './vendor/pixelfx/fx/water/splash.js';
// @ts-ignore
import * as darkBlast from './vendor/pixelfx/fx/shadow/dark-explosion.js';

const FPS = 24;
// game palettes: Lamplighter amber, Gloam violet, Gloam acid green, neutral ash
const AMBER = ['#3a1a08', '#7a3a10', '#c46a1c', '#f0a040', '#ffd27a', '#fff0c0', '#ffffff'];
const VIOLET = ['#0a0614', '#2a1150', '#4a2290', '#7d4bd1', '#c49bff', '#ead8ff', '#ffffff'];
const ACID = ['#06140c', '#0f3a22', '#1f7a46', '#3fbf74', '#7dffb0', '#d0ffe4', '#ffffff'];
const ASH = ['#141410', '#2e2e26', '#4a4a3e', '#7a7a66', '#b0b098', '#e0e0d0', '#ffffff'];

interface Def { mod: any; opts?: any; dur: number }
const DEFS: Record<string, Def> = {
  'boom-s': { mod: explosion, opts: { size: 0.45, stone: '#4a3a2a' }, dur: 1.2 },
  'boom-m': { mod: explosion, opts: { size: 0.8, stone: '#4a3a2a' }, dur: 1.6 },
  'spark-L': { mod: hitSpark, opts: { palette: AMBER, height: 14 }, dur: 0.5 },
  'spark-G': { mod: hitSpark, opts: { palette: VIOLET, height: 14 }, dur: 0.5 },
  'spark-A': { mod: hitSpark, opts: { palette: ACID, height: 14 }, dur: 0.5 },
  'implode': { mod: implosion, dur: 1.65 },
  'soul-L': { mod: soulRise, opts: { palette: AMBER, height: 36 }, dur: 1.8 },
  'soul-G': { mod: soulRise, opts: { palette: VIOLET, height: 36 }, dur: 1.8 },
  'soul-N': { mod: soulRise, opts: { palette: ASH, height: 36 }, dur: 1.8 },
  'strike': { mod: strike, dur: 1.4 },
  'splash': { mod: splash, dur: 1.4 },
  'darkblast': { mod: darkBlast, dur: 2.2 },
};

interface Frame { c: HTMLCanvasElement; dx: number; dy: number }
interface Baked { frames: (Frame | null)[] }
interface Live { b: Baked; x: number; y: number; z: number; t: number; s: number; flip: boolean }

function bake(d: Def): Baked {
  const meta = d.mod.meta, [w, h] = meta.size, [ox, oy] = meta.origin;
  const fx = createFx(d.mod, { ...d.opts, x: ox, y: oy });
  const fr = createFrame(w, h), img = new ImageData(w, h), px = img.data;
  const n = Math.ceil(d.dur * FPS), frames: (Frame | null)[] = [];
  const fadeAt = Math.min(meta.duration, d.dur) - 0.3;
  for (let i = 0; i < n; i++) {
    if (i / FPS >= fadeAt) fx.stop();
    clearFrame(fr); fx.draw(fr); composite(fr, px, null);
    let x0 = w, y0 = h, x1 = -1, y1 = -1;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (px[(y * w + x) * 4 + 3] > 0) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
    if (x1 < 0) frames.push(null);
    else {
      const c = document.createElement('canvas'); c.width = x1 - x0 + 1; c.height = y1 - y0 + 1;
      c.getContext('2d')!.putImageData(img, -x0, -y0, x0, y0, c.width, c.height);
      frames.push({ c, dx: x0 - ox, dy: y0 - oy });
    }
    fx.update(1 / FPS);
  }
  return { frames };
}

export class PixelFx {
  enabled = localStorage.getItem('lf_pixelfx') !== 'off';
  scale = 1; // effect pixels per world pixel at zoom 1
  private baked: Record<string, Baked> = {};
  private live: Live[] = [];
  private seen = new WeakSet<object>();

  toggle() { this.enabled = !this.enabled; localStorage.setItem('lf_pixelfx', this.enabled ? 'on' : 'off'); if (!this.enabled) this.live.length = 0; return this.enabled; }
  get(key: string) { return this.baked[key] ||= bake(DEFS[key]); }
  /** Bake everything up front so the first explosion of a match doesn't hitch. */
  warm() { for (const k in DEFS) this.get(k); }
  spawn(key: string, x: number, y: number, z = 0, s = 1, flip = Math.random() < 0.5) { this.live.push({ b: this.get(key), x, y, z, t: 0, s, flip }); }

  /** Which game fx kinds this replaces (their vector drawing is skipped, glows stay). */
  handles(f: any) { return this.enabled && (f.kind === 'boom' || f.kind === 'spark' || f.kind === 'implode' || f.kind === 'death' || f.kind === 'splash' || f.kind === 'bolt'); }

  /** Start a pixel effect for each game fx we haven't seen yet. */
  sync(fx: any[]) {
    if (!this.enabled) return;
    for (const f of fx) {
      if (f.t < 0 || this.seen.has(f)) continue;
      this.seen.add(f);
      switch (f.kind) {
        case 'boom': this.spawn(f.r >= 1.6 ? 'boom-m' : 'boom-s', f.x, f.y, f.z || 0, 1); break;
        case 'spark': this.spawn(f.c === '#7dffb0' ? 'spark-A' : f.c === '#c49bff' ? 'spark-G' : 'spark-L', f.x, f.y, (f.z || 0) + 0.25, 0.8); break;
        case 'implode': this.spawn('implode', f.x, f.y, 0, Math.max(0.3, Math.min(0.8, f.r / 8))); break;
        case 'death': this.spawn(f.c === 'L' ? 'soul-L' : f.c === 'G' ? 'soul-G' : 'soul-N', f.x, f.y, f.z || 0, 0.6); break;
        case 'splash': this.spawn('splash', f.x, f.y, 0, Math.max(0.5, Math.min(1.2, f.r / 3))); break;
        case 'bolt': this.spawn('strike', f.x, f.y, 0, 1.2, false); break;
        case 'collapse': if (f.c === 'G') this.spawn('darkblast', f.x, f.y, 0, Math.max(0.35, Math.min(0.7, f.r / 6)), false); break;
      }
    }
  }

  draw(c: CanvasRenderingContext2D, dt: number, toScreen: (x: number, y: number, z: number) => number[], zoom: number) {
    if (!this.enabled || !this.live.length) return;
    const smooth = c.imageSmoothingEnabled; c.imageSmoothingEnabled = false;
    for (let i = this.live.length - 1; i >= 0; i--) {
      const l = this.live[i], idx = Math.floor(l.t * FPS); l.t += dt;
      if (idx >= l.b.frames.length) { this.live.splice(i, 1); continue; }
      const f = l.b.frames[idx]; if (!f) continue;
      const [px, py] = toScreen(l.x, l.y, l.z), k = zoom * this.scale * l.s;
      c.imageSmoothingEnabled = k < 0.95; // shrinking crisp pixels aliases badly
      const w = f.c.width * k, h = f.c.height * k, y = py + f.dy * k;
      if (l.flip) { c.save(); c.translate(px, 0); c.scale(-1, 1); c.drawImage(f.c, f.dx * k, y, w, h); c.restore(); }
      else c.drawImage(f.c, px + f.dx * k, y, w, h);
    }
    c.imageSmoothingEnabled = smooth;
  }
}
export const pixelFx = new PixelFx();
