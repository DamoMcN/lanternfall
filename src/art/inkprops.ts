// Ink & Ember trees and rocks (2026-12-22): wobbly ink outline, flat colour, a little hatching. Drawn once per variant into a
// cached sprite by Renderer.drawTree / drawRock. Mockup: project files visuals/trees-rocks-ground.html.
type Ctx = CanvasRenderingContext2D;
const K = '#15100c';
function rng(s: number) { return () => ((s = Math.imul(s ^ (s >>> 15), s | 1), s ^= s + Math.imul(s ^ (s >>> 7), s | 61), ((s ^ (s >>> 14)) >>> 0) / 4294967296)); }
type P = [number, number];
function wob(c: Ctx, pts: P[], r: () => number, amt = 1.6) {
  c.beginPath(); const n = pts.length;
  for (let i = 0; i < n; i++) {
    const a = pts[i], b = pts[(i + 1) % n], steps = Math.max(2, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / 9));
    for (let s = 0; s < steps; s++) { const t = s / steps, x = a[0] + (b[0] - a[0]) * t + (r() - 0.5) * amt * 2, y = a[1] + (b[1] - a[1]) * t + (r() - 0.5) * amt * 2; if (i === 0 && s === 0) c.moveTo(x, y); else c.lineTo(x, y); }
  }
  c.closePath();
}
function hatch(c: Ctx, x0: number, y0: number, x1: number, y1: number, gap: number) {
  c.save(); c.strokeStyle = K; c.globalAlpha = 0.7; c.lineWidth = 1.3; const L = Math.hypot(x1 - x0, y1 - y0) * 1.5;
  c.translate((x0 + x1) / 2, (y0 + y1) / 2); c.rotate(0.66); for (let x = -L; x < L; x += gap) { c.beginPath(); c.moveTo(x, -L); c.lineTo(x, L); c.stroke(); } c.restore();
}
interface Opt { lw?: number; hat?: [number, number, number, number, number]; hi?: { x: number; y: number; rx: number; ry: number; c: string; a: number } }
function shape(c: Ctx, pts: P[], fill: string, r: () => number, o: Opt = {}) {
  wob(c, pts, r); c.fillStyle = fill; c.fill();
  if (o.hat) { c.save(); c.clip(); hatch(c, o.hat[0], o.hat[1], o.hat[2], o.hat[3], o.hat[4]); c.restore(); }
  if (o.hi) { c.save(); c.clip(); c.fillStyle = o.hi.c; c.globalAlpha = o.hi.a; c.beginPath(); c.ellipse(o.hi.x, o.hi.y, o.hi.rx, o.hi.ry, -0.5, 0, 7); c.fill(); c.restore(); }
  wob(c, pts, r, 1.2); c.strokeStyle = K; c.lineWidth = o.lw ?? 2.6; c.lineJoin = 'round'; c.stroke();
}
function shade(c: Ctx, x: number, y: number, rx: number, ry: number) { c.fillStyle = 'rgba(10,8,4,0.32)'; c.beginPath(); c.ellipse(x, y, rx, ry, 0, 0, 7); c.fill(); }

/** An inked pine at the origin (its foot). kind 0 normal, 1 short and broad, 2 tall and slim. */
export function drawPine(c: Ctx, kind: number, burning: boolean) {
  const r = rng(11 + kind * 7), s = [0.66, 0.6, 0.72][kind], tiers = kind === 1 ? 2 : kind === 2 ? 4 : 3;
  c.save(); c.scale(s, s); shade(c, 2, 2, 17, 5.5);
  shape(c, [[-3, 0], [-2.5, -16], [3, -16], [3.5, 0]], burning ? '#2a1c12' : '#6b4a2e', r, { lw: 2.4 });
  const wide = kind === 1 ? 1.15 : kind === 2 ? 0.82 : 1, step = kind === 2 ? 14 : 17;
  for (let k = 0; k < tiers; k++) {
    const w = (19 - k * (kind === 2 ? 3 : 4.5)) * wide, bot = -12 - k * step, top = bot - 26;
    const fill = burning ? (k % 2 ? '#5a3a1a' : '#3a2a1a') : k % 2 ? '#4f9a45' : '#3f8a3d';
    shape(c, [[0, top], [w * 0.9, bot - 2], [w * 0.5, bot + 3], [-w * 0.5, bot + 3], [-w * 0.9, bot - 2]], fill, r,
      { hat: [0, top, w, bot, 5], hi: burning ? undefined : { x: -w * 0.35, y: bot - 10, rx: w * 0.35, ry: 10, c: '#bfe58a', a: 0.28 } });
  }
  c.restore();
}

/** Flat grey boulders at the origin: one or two, chosen by the tile's deco number. */
export function drawBoulders(c: Ctx, d: number) {
  const r = rng(d * 13 + 5), n = 1 + (d % 2);
  for (let k = 0; k < n; k++) {
    const ox = n === 1 ? 0 : (k ? 18 : -16), oy = n === 1 ? 0 : (k ? 4 : -2), s = (n === 1 ? 0.85 : k ? 0.55 : 0.75) * (0.9 + ((d >> k) % 3) * 0.08);
    c.save(); c.translate(ox, oy); c.scale(s, s); shade(c, 3, 3, 27, 7);
    shape(c, [[-24, 2], [-22, -14], [-12, -26], [4, -30], [18, -24], [26, -8], [24, 3], [8, 7], [-12, 7]], k ? '#838a99' : '#8d93a2', r,
      { hat: [-4, -6, 28, 8, 5], hi: { x: -8, y: -20, rx: 12, ry: 7, c: '#dfe4ee', a: 0.3 } });
    c.strokeStyle = K; c.lineWidth = 1.4; c.beginPath(); c.moveTo(-6, -26); c.lineTo(-10, -14); c.lineTo(-4, -8); c.stroke();
    c.restore();
  }
}
