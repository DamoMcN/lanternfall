// The Watch, take two, in game: pre-baked frames of the redrawn units and buildings (src/art/watchunits.ts, watchblds.ts, made by tools/bake-watch).
// Art swap only. Units face RIGHT in local space. Buildings are rendered into the same 280x280 concept box the old sprites use, so every caller keeps working.
import { WU_ATLAS, WU_CLIPS, WU_FRAMES, WU_K } from './watchunits';
import { WB_ATLAS, WB_CLIPS, WB_FRAMES, WB_K } from './watchblds';

const load = (src: string) => { const i = new Image(); const o = { img: i, ok: false }; i.onload = () => { o.ok = true; }; i.src = src; return o; };
const UA = load(WU_ATLAS), BA = load(WB_ATLAS);

/** unit key -> [roster pick, size multiplier] (Damon's picks; units with no pick keep the old art) */
export const WATCH_UNITS: Record<string, [string, number]> = {
  wickling: ['scA', 1], medic: ['inB', 1], lampguard: ['wmA', 1], warden: ['wdB', 1], witchbreaker: ['wdA', 1.08], scout: ['wmC', 1],
  glassbow: ['hmA', 1], lensbow: ['hmB', 1], arbalester: ['inA', 1], pitchthrower: ['alA', 1], brazier: ['wdA', 1.2], sunmortar: ['arB', 1.15],
  porter: ['lbB', 1], hearthporter: ['lbB', 1.1], wickrunner: ['lbA', 1], lightbearer: ['lbA', 1.05], lighthold: ['lbC', 1.1], lampfather: ['lbC', 1.25], wick: ['capA', 1.12],
};
const BLD_CLIP: Record<string, string> = { aerie: 'aerie', foundry: 'bfoundry' };
const LEVELLED = new Set(['beacon', 'cottage', 'watchtower', 'lamppost']);
export const hasWatchUnit = (key: string) => !!WATCH_UNITS[key];
export const hasWatchBldg = (key: string) => !!(LEVELLED.has(key) ? WB_CLIPS[key + '1'] : WB_CLIPS[BLD_CLIP[key] || key]);

const fcache = new Map<string, HTMLCanvasElement>();
function slice(kind: 'u' | 'b', i: number): HTMLCanvasElement | null {
  const A = kind === 'u' ? UA : BA; if (!A.ok) return null; const id = kind + i; let c = fcache.get(id); if (c) return c;
  const [x, y, w, h] = (kind === 'u' ? WU_FRAMES : WB_FRAMES)[i]; c = document.createElement('canvas'); c.width = w; c.height = h;
  c.getContext('2d')!.drawImage(A.img, x, y, w, h, 0, 0, w, h); fcache.set(id, c); return c;
}
interface WS { start: number; }
const clipIdx = (pick: string, kind: 'i' | 'a', n: number) => { const a = WU_CLIPS[pick + kind]; return a[Math.max(0, Math.min(a.length - 1, Math.floor(n)))]; };

/** The frame for a unit right now: { cv, ax, ay (anchor px), s (size multiplier) } or null while the atlas loads. Frame px are at bake scale WU_K. */
export function watchUnitFrame(e: any, now: number): { cv: HTMLCanvasElement; ax: number; ay: number; s: number } | null {
  const m = WATCH_UNITS[e.key]; if (!m || !UA.ok) return null; const pick = m[0];
  const st: WS = e.wa || (e.wa = { start: -9 });
  if ((e.atkAnim || 0) > 0 && now - st.start > 1.5) st.start = now;
  const sl = now - st.start; let fi: number;
  if (sl < 1.2) fi = clipIdx(pick, 'a', sl / 1.2 * 11.99);
  else { const n = WU_CLIPS[pick + 'i'].length, r = e.moving ? 11 : 4, p = Math.floor(now * r + (e.id || 0) * 3) % (2 * n - 2); fi = clipIdx(pick, 'i', p < n ? p : 2 * n - 2 - p); }
  const cv = slice('u', fi); if (!cv) return null; const f = WU_FRAMES[fi];
  return { cv, ax: f[4], ay: f[5], s: m[1] };
}
export const WATCH_UNIT_PX = 0.6; // screen px per frame px at zoom 1 (frames baked at 0.65; person ~ 50 px tall)
export const WATCH_BEACON_FRAMES = 8;

/** A square sprite in the old concept layout (feet at (100,180) of a 280 box starting at (-40,-70)), so existing callers can blit/texture it unchanged. */
const scache = new Map<string, HTMLCanvasElement | null>();
export function watchSprite(key: string, lvl: number, px: number, mods = ''): HTMLCanvasElement | null {
  let pick: string | undefined, fi: number, m: number;
  if (WATCH_UNITS[key]) { if (!UA.ok) return null; pick = WATCH_UNITS[key][0]; fi = clipIdx(pick, 'i', 0); m = 1.9 * WATCH_UNITS[key][1]; }
  else {
    if (!BA.ok) return null; const L = LEVELLED.has(key) ? Math.max(1, Math.min(3, lvl)) : 0; const ck = L ? key + L : (BLD_CLIP[key] || key); const cl = WB_CLIPS[ck]; if (!cl) return null;
    const fm = /f(\d+)/.exec(mods); fi = cl[(fm ? +fm[1] : 0) % cl.length]; m = 0;
  }
  const id = (pick ? 'u' : 'b') + fi + ':' + px + ':' + m; if (scache.has(id)) return scache.get(id)!;
  const src = slice(pick ? 'u' : 'b', fi); if (!src) return null; const F = (pick ? WU_FRAMES : WB_FRAMES)[fi];
  if (!pick) m = Math.min(190 / F[2], 235 / F[3]); // fit the building into the box the old art filled
  const ppc = px / 280, c = document.createElement('canvas'); c.width = c.height = px; const g = c.getContext('2d')!; g.imageSmoothingQuality = 'high';
  g.drawImage(src, 140 * ppc - F[4] * m * ppc, 250 * ppc - F[5] * m * ppc, F[2] * m * ppc, F[3] * m * ppc);
  scache.set(id, c); return c;
}
