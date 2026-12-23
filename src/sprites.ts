// Concept-art sprites: the Last Watch and the Taken are drawn from the same SVG concept drawings
// as the roster sheets, rasterised once into canvases and blitted. Concept space: 200x200, feet at (100,180).
// @ts-ignore
import { WATCH, WATCH_PAL, WATCH_DEFS } from './art/watch.js';
// @ts-ignore
import { TAKEN, TAKEN_PAL, TAKEN_DEFS } from './art/taken.js';
// @ts-ignore
import { INK_L, INK_G, INK_DEFS } from './art/ink.js';
import { SETTINGS } from './menu';
import { watchSprite, hasWatchUnit, hasWatchBldg } from './art/watchart';

const VB = { x: -40, y: -70, w: 280, h: 280 }; // margin around the 200x200 concept box (lanterns and heads poke out)
const UNIT_KEYS: Record<string, string> = { shroudbearer: 'bearer', murk: 'hero' };
const BLDG_KEYS: Record<string, string> = { gloomspire: 'spireL' };
const LEVELLED = new Set(['lamppost', 'watchtower', 'cottage', 'spireL', 'lurker']); // cottage: hovel, two-family house, communal longhouse (ink art only; classic art ignores the level)
const DIM_G = new Set(['heart', 'spire', 'spireL', 'den', 'broodpod', 'rotcache', 'grotto', 'roost', 'ossuary', 'lurker', 'maw']);
const cache = new Map<string, HTMLCanvasElement | null>();

// test build: the Candle Saints are drawn as the Watch in wax-red and bone until they get their own art
const SAINTS_PAL = { ...WATCH_PAL, bg: '#080606', g1: '#100c0b', g2: '#1a1312', b: '#241918', b2: '#4a1c1a', gl: '#ffd9a0', ac: '#7e1a16', bo: '#e6dccb', mt: '#4e4440' };
// Ink & Ember palettes for drawings that are inked automatically (outline, wobble, hatching on the shadow side)
const INKW_PAL = { ...WATCH_PAL, b: '#3a2e24', b2: '#7a5636', mt: '#7a7e86', ac: '#b8452c', bo: '#e6d9b8', gl: '#f2a541' };
const INKT_PAL = { ...TAKEN_PAL, b: '#121010', b2: '#26221f' };
const INKS_PAL = { ...INKW_PAL, b: '#3a2a26', b2: '#8a2a22', ac: '#e6dccb', bo: '#efe6d4', mt: '#8a7a70', gl: '#ffd9a0' };
const AUTO_DEFS = `<filter id="sil"><feComponentTransfer in="SourceAlpha"><feFuncA type="discrete" tableValues="0 0 0 1 1"/></feComponentTransfer><feColorMatrix values="0 0 0 0 1  0 0 0 0 1  0 0 0 0 1  0 0 0 1 0"/></filter>`
  + `<filter id="inkAuto" x="-10%" y="-10%" width="120%" height="120%"><feComponentTransfer in="SourceAlpha" result="th"><feFuncA type="discrete" tableValues="0 0 0 1 1"/></feComponentTransfer><feMorphology in="th" operator="dilate" radius="1.7" result="dil"/><feFlood flood-color="#15100c"/><feComposite in2="dil" operator="in" result="ol"/><feMerge result="m"><feMergeNode in="ol"/><feMergeNode in="SourceGraphic"/></feMerge><feTurbulence type="fractalNoise" baseFrequency="0.045" numOctaves="2" seed="4" result="n"/><feDisplacementMap in="m" in2="n" scale="3.2" xChannelSelector="R" yChannelSelector="G"/></filter>`
  + `<filter id="inkAutoT" x="-10%" y="-10%" width="120%" height="120%"><feTurbulence type="turbulence" baseFrequency="0.09" numOctaves="2" seed="9" result="n"/><feDisplacementMap in="SourceGraphic" in2="n" scale="4.5" xChannelSelector="R" yChannelSelector="G"/></filter>`
  + `<style>.ik [fill]:not([stroke]):not([fill^="url"]):not([fill="none"]):not(circle){stroke:#15100c;stroke-width:1.6;stroke-linejoin:round}</style>`;
/** Wraps a classic concept drawing so it reads as Ink & Ember. */
function autoInk(body: string, taken: boolean) {
  if (taken) return `<g filter="url(#inkAutoT)">${body}</g>`;
  return `<defs><mask id="silm" maskUnits="userSpaceOnUse" x="${VB.x}" y="${VB.y}" width="${VB.w}" height="${VB.h}"><g filter="url(#sil)">${body}</g></mask></defs>`
    + `<g filter="url(#inkAuto)"><g class="ik">${body}</g><g mask="url(#silm)"><rect x="104" y="${VB.y}" width="${VB.x + VB.w - 104}" height="${VB.h}" fill="url(#hatch)" opacity=".55"/></g></g>`;
}
// level 2 and 3 forms reuse the base unit's drawing unless they have their own (ink mode has hand art for all eight)
const UP_ART: Record<string, string> = { warden: 'lampguard', witchbreaker: 'lampguard', lensbow: 'glassbow', arbalester: 'glassbow', wickrunner: 'porter', hearthporter: 'porter', lighthold: 'lightbearer', lampfather: 'lightbearer', medic: 'wickling' };
function artFor(f: string, key: string): any {
  if (f !== 'G' && UP_ART[key] && !(SETTINGS.style === 'ink' && (INK_L as any)[key])) key = UP_ART[key]; // hand-inked level 2/3 forms win over the fallback
  if (SETTINGS.style === 'ink') { // Ink & Ember: hand-inked drawings where they exist, the classic ones inked automatically otherwise
    const ink: any = f === 'L' ? INK_L : f === 'G' ? INK_G : {}; const k = (f === 'G' ? (UNIT_KEYS[key] || BLDG_KEYS[key]) : null) || key;
    if (ink[k]) return { fn: ink[k], k, pal: f === 'L' ? WATCH_PAL : TAKEN_PAL, defs: INK_DEFS, K: 'I', ink: true };
    const set: any = f === 'G' ? TAKEN : WATCH;
    if (set[k]) { const fn = set[k], pal = f === 'G' ? INKT_PAL : f === 'S' ? INKS_PAL : INKW_PAL, K = f === 'G' ? 'B' : 'A';
      return { fn: (c: any, _k: string, l: number) => autoInk(fn(pal, K, l), f === 'G'), k, pal, defs: (f === 'G' ? TAKEN_DEFS : WATCH_DEFS) + INK_DEFS + AUTO_DEFS, K, auto: true }; }
  }
  if (f === 'S') { const a = artFor('L', key); return a && { ...a, pal: SAINTS_PAL }; }
  const set: any = f === 'L' ? WATCH : TAKEN;
  const k = (f === 'G' ? (UNIT_KEYS[key] || BLDG_KEYS[key]) : null) || key;
  return set[k] ? { fn: set[k], k, pal: f === 'L' ? WATCH_PAL : TAKEN_PAL, defs: f === 'L' ? WATCH_DEFS : TAKEN_DEFS, K: f === 'L' ? 'A' : 'B' } : null;
}
export function hasArt(f: string, key: string) { if ((f === 'L' || f === 'S') && (hasWatchUnit(key) || hasWatchBldg(key))) return true;
  return (f === 'L' || f === 'G' || f === 'S') && !!artFor(f, key); }

/** Returns the rasterised sprite, or null while it is still loading (callers fall back to their old drawing). */
export function sprite(f: string, key: string, lvl = 1, px = 200, mods = ''): HTMLCanvasElement | null {
  if ((f === 'L' || f === 'S') && (hasWatchUnit(key) || hasWatchBldg(key))) return watchSprite(key, lvl, px, mods); // take-two Watch art (trial)
  const a = artFor(f, key); if (!a) return null;
  const L = LEVELLED.has(a.k) || (a.ink && a.k === 'beacon') ? Math.max(1, Math.min(3, lvl)) : 1;
  if (!a.ink) mods = '';
  const id = f + ':' + a.k + ':' + L + ':' + px + ':' + (a.ink ? 'i' : a.auto ? 'a' : '') + mods;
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
