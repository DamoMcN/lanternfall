// Concept-art sprites: the Last Watch and the Taken are drawn from the same SVG concept drawings
// as the roster sheets, rasterised once into canvases and blitted. Concept space: 200x200, feet at (100,180).
// @ts-ignore
import { WATCH, WATCH_PAL, WATCH_DEFS } from './art/watch.js';
// @ts-ignore
import { TAKEN, TAKEN_PAL, TAKEN_DEFS } from './art/taken.js';
// @ts-ignore
import { INK_L, INK_G, INK_DEFS } from './art/ink.js';
import { SETTINGS } from './menu';

const VB = { x: -40, y: -70, w: 280, h: 280 }; // margin around the 200x200 concept box (lanterns and heads poke out)
const UNIT_KEYS: Record<string, string> = { shroudbearer: 'bearer', murk: 'hero' };
const BLDG_KEYS: Record<string, string> = { gloomspire: 'spireL' };
const LEVELLED = new Set(['lamppost', 'watchtower', 'spireL', 'lurker']);
const DIM_G = new Set(['heart', 'spire', 'spireL', 'den', 'broodpod', 'rotcache', 'grotto', 'roost', 'ossuary', 'lurker', 'maw']);
const cache = new Map<string, HTMLCanvasElement | null>();

// test build: the Candle Saints are drawn as the Watch in wax-red and bone until they get their own art
const SAINTS_PAL = { ...WATCH_PAL, bg: '#080606', g1: '#100c0b', g2: '#1a1312', b: '#241918', b2: '#4a1c1a', gl: '#ffd9a0', ac: '#7e1a16', bo: '#e6dccb', mt: '#4e4440' };
function artFor(f: string, key: string): any {
  if (SETTINGS.style === 'ink' && f !== 'S') { // Ink & Ember: hand-inked drawings where they exist
    const ink: any = f === 'L' ? INK_L : INK_G; const k = (f === 'G' ? (UNIT_KEYS[key] || BLDG_KEYS[key]) : null) || key;
    if (ink[k]) return { fn: ink[k], k, pal: f === 'L' ? WATCH_PAL : TAKEN_PAL, defs: INK_DEFS, K: 'I', ink: true };
  }
  if (f === 'S') { const a = artFor('L', key); return a && { ...a, pal: SAINTS_PAL }; }
  const set: any = f === 'L' ? WATCH : TAKEN;
  const k = (f === 'G' ? (UNIT_KEYS[key] || BLDG_KEYS[key]) : null) || key;
  return set[k] ? { fn: set[k], k, pal: f === 'L' ? WATCH_PAL : TAKEN_PAL, defs: f === 'L' ? WATCH_DEFS : TAKEN_DEFS, K: f === 'L' ? 'A' : 'B' } : null;
}
export function hasArt(f: string, key: string) { return (f === 'L' || f === 'G' || f === 'S') && !!artFor(f, key); }

/** Returns the rasterised sprite, or null while it is still loading (callers fall back to their old drawing). */
export function sprite(f: string, key: string, lvl = 1, px = 200, mods = ''): HTMLCanvasElement | null {
  const a = artFor(f, key); if (!a) return null;
  const L = LEVELLED.has(a.k) || (a.ink && a.k === 'beacon') ? Math.max(1, Math.min(3, lvl)) : 1;
  if (!a.ink) mods = '';
  const id = f + ':' + a.k + ':' + L + ':' + px + ':' + (a.ink ? 'i' : '') + mods;
  if (cache.has(id)) return cache.get(id)!;
  cache.set(id, null);
  const body = a.fn(a.pal, a.K, L, mods);
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${VB.x} ${VB.y} ${VB.w} ${VB.h}" width="${px}" height="${px}"><defs>${a.defs}</defs>${body}</svg>`;
  const img = new Image();
  img.onload = () => { const cv = document.createElement('canvas'); cv.width = cv.height = px; const cx = cv.getContext('2d')!; if (f === 'G' && DIM_G.has(a.k)) cx.filter = 'brightness(0.72) saturate(0.8)'; if (f === 'S') cx.filter = 'hue-rotate(-10deg) saturate(0.85)'; cx.drawImage(img, 0, 0, px, px); cache.set(id, cv); };
  img.onerror = () => cache.delete(id);
  img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
  return null;
}
/** Draws a sprite with concept point (100,180) at the current origin, `s` screen px per concept unit. */
export function blit(c: CanvasRenderingContext2D, spr: HTMLCanvasElement, s: number, clipFrac = 1) {
  const x = (VB.x - 100) * s, y = (VB.y - 180) * s, w = VB.w * s, h = VB.h * s;
  if (clipFrac >= 1) { c.drawImage(spr, x, y, w, h); return; }
  // under construction: reveal from the ground up
  const vis = Math.max(0.05, clipFrac), top = (180 - VB.y) * (1 - vis); // concept units hidden from the top
  const sy = top / VB.h * spr.height;
  c.drawImage(spr, 0, sy, spr.width, spr.height - sy, x, y + top * s, w, h - top * s);
}
export const UNIT_SCALE: Record<string, number> = {
  worker: 0.2, porter: 0.22, infantry: 0.22, archer: 0.22, knight: 0.27, bearer: 0.3, hero: 0.27,
  siege: 0.27, colossus: 0.42, boat: 0.26, bigship: 0.42, kite: 0.22, flyer: 0.26, airship: 0.5,
};
/** Warm the cache so the first frames already have art. */
export function preload() {
  for (const k of Object.keys(WATCH)) for (const l of [1, 2, 3]) { sprite('L', k, l, 200); }
  for (const k of Object.keys(TAKEN)) for (const l of [1, 2, 3]) { sprite('G', k, l, 200); }
}
