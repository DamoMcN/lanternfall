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
  if (o.hat) { c.save(); c.clip(); c.beginPath(); c.rect(o.hat[0], o.hat[1], o.hat[2] - o.hat[0], o.hat[3] - o.hat[1]); c.clip(); hatch(c, o.hat[0], o.hat[1], o.hat[2], o.hat[3], o.hat[4]); c.restore(); }
  if (o.hi) { c.save(); c.clip(); c.fillStyle = o.hi.c; c.globalAlpha = o.hi.a; c.beginPath(); c.ellipse(o.hi.x, o.hi.y, o.hi.rx, o.hi.ry, -0.5, 0, 7); c.fill(); c.restore(); }
  wob(c, pts, r, 1.2); c.strokeStyle = K; c.lineWidth = o.lw ?? 2.6; c.lineJoin = 'round'; c.stroke();
}
function shade(c: Ctx, x: number, y: number, rx: number, ry: number) { c.fillStyle = 'rgba(10,8,4,0.32)'; c.beginPath(); c.ellipse(x, y, rx, ry, 0, 0, 7); c.fill(); }

/** An inked tree at the origin (its foot). kind 0 pine, 1 short broad pine, 2 round oak. Hatching only on the shaded right side. */
export function drawPine(c: Ctx, kind: number, burning: boolean) {
  const r = rng(11 + kind * 7);
  if (kind === 2) { drawOak(c, r, burning); return; }
  const s = kind === 1 ? 0.9 : 1.0, tiers = kind === 1 ? 2 : 3, wide = kind === 1 ? 1.2 : 1;
  c.save(); c.scale(s, s); shade(c, 2, 2, 20, 6.5);
  shape(c, [[-3.5, 0], [-3, -16], [3.5, -16], [4, 0]], burning ? '#2a1c12' : '#6b4a2e', r, { lw: 2.4 });
  for (let k = 0; k < tiers; k++) {
    const w = (22 - k * 4.5) * wide, bot = -12 - k * 18, top = bot - 28;
    const fill = burning ? (k % 2 ? '#5a3a1a' : '#3a2a1a') : k % 2 ? '#58a84a' : '#479a3f';
    shape(c, [[0, top], [w * 0.92, bot - 2], [w * 0.55, bot + 3], [-w * 0.55, bot + 3], [-w * 0.92, bot - 2]], fill, r,
      { hat: [w * 0.1, top + 6, w, bot + 3, 6], hi: burning ? undefined : { x: -w * 0.4, y: bot - 10, rx: w * 0.4, ry: 11, c: '#cdf09a', a: 0.3 } });
  }
  c.restore();
}
function drawOak(c: Ctx, r: () => number, burning: boolean) {
  c.save(); c.scale(0.7, 0.7); shade(c, 3, 2, 22, 7);
  shape(c, [[-4, 0], [-3, -22], [3, -24], [5, 0]], burning ? '#2a1c12' : '#7a5535', r, { lw: 2.6 });
  const crowns: [number, number, number, number][] = [[-12, -34, 15, 13], [11, -36, 14, 12], [0, -48, 17, 14], [0, -30, 19, 12]];
  crowns.forEach((q, i) => {
    const pts: P[] = []; for (let k = 0; k < 9; k++) { const a = k / 9 * Math.PI * 2, f = 1 + (r() - 0.5) * 0.24; pts.push([q[0] + Math.cos(a) * q[2] * f, q[1] + Math.sin(a) * q[3] * f]); }
    shape(c, pts, burning ? '#4a3220' : i % 2 ? '#5aa84a' : '#4a9a42', r, { lw: 3, hat: i === 3 ? [0, -36, 22, -18, 6] : undefined, hi: burning ? undefined : { x: q[0] - 4, y: q[1] - 4, rx: q[2] * 0.55, ry: q[3] * 0.45, c: '#c8ef8e', a: 0.3 } });
  });
  c.restore();
}
