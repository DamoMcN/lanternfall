// The dark roster, take two (Mauler A, Crawler A, Crawler B): draws pre-baked ink frames and the ink-melt death.
// Frames come from src/art/darkatlas.ts (made by tools/bake-dark from the take-two drawings). All eyes are white pinpricks.
import { DARK_ATLAS, DARK_CLIPS, DARK_FRAMES, DARK_K } from './darkatlas';
import { ATL2 } from './dark2';

const img = new Image(); let ready = false; img.onload = () => { ready = true; }; img.src = DARK_ATLAS;
export const darkReady = () => ready;
const clip = (n: string, i: number) => { const a = DARK_CLIPS[n]; return a[Math.max(0, Math.min(a.length - 1, Math.floor(i)))]; };
const pingpong = (n: number, i: number) => { const p = Math.floor(i) % (2 * n - 2 || 1); return p < n ? p : 2 * n - 2 - p; };

/** Draw scales (atlas K is 0.6, so on-screen px per atlas px = sc / 0.6). Were 0.3 each (Mauler 114 px wide, ~4x a Watch unit); now Mauler ~57 px, Crawler ~58 px wide at zoom 1. */
const MAULER_SC = 0.15, CRAWLER_SC = 0.2;

/** Per-unit render state kept on the entity. */
interface DS { idleT: number; seen: number; rise: number; lunge: number; lastT: number; fr: number; sc: number; flip: number }
export const darkState = (e: any): DS => e.ds || (e.ds = { idleT: 0, seen: 0, rise: 0, lunge: -9, lastT: 0, fr: -1, sc: 1, flip: 1 });

function blitFrame(c: CanvasRenderingContext2D, fi: number, sc: number, alpha = 1, eyeA = 1) {
  const [x, y, w, h, ax, ay, eyes] = DARK_FRAMES[fi]; const s = sc / DARK_K;
  c.save(); c.scale(-s, s); // frames face left, local space faces right
  c.globalAlpha = alpha; c.drawImage(img, x, y, w, h, -ax, -ay, w, h);
  if (eyeA > 0.02) for (const [ex, ey, er, ea] of eyes) eye(c, ex - ax, ey - ay, er, ea * eyeA * alpha);
  c.restore();
}
function eye(c: CanvasRenderingContext2D, x: number, y: number, r: number, a: number) {
  const q = c.createRadialGradient(x, y, 0, x, y, r * 4.5); q.addColorStop(0, 'rgba(228,236,255,.55)'); q.addColorStop(1, 'rgba(228,236,255,0)');
  const ga = c.globalAlpha; c.globalAlpha = ga * a; c.fillStyle = q; c.beginPath(); c.arc(x, y, r * 4.5, 0, 6.2832); c.fill();
  c.fillStyle = '#fbf6e4'; c.beginPath(); c.ellipse(x, y, r, r * 1.15, 0, 0, 6.2832); c.fill(); c.globalAlpha = ga;
}

/** Draw a dark unit in local coords (feet at origin, facing right). Returns false until the atlas has loaded. */
export function drawDark(c: CanvasRenderingContext2D, key: string, t: number, e: any, now: number): boolean {
  if (!ready) return false;
  const st = darkState(e), dt = Math.min(0.1, Math.max(0, now - (st.lastT || now))); st.lastT = now;
  const atk = (e.atkAnim || 0) > 0, mov = !!e.moving;
  if (atk) st.lunge = now;
  if (key === 'hollow') { // Mauler A: lies as a puddle until something wakes it, rises, lunges
    const sc = MAULER_SC; st.sc = sc;
    if (mov || atk || e.hp < e.maxhp) st.idleT = 0; else st.idleT += dt;
    const hidden = st.idleT > 4; st.rise = hidden ? Math.max(0, st.rise - dt * 2.2) : Math.min(1, st.rise + dt * 2.2);
    let fi: number;
    const sl = now - st.lunge;
    if (sl < 0.28) fi = clip('mlunge', sl / 0.28 * 11.99);
    else if (sl < 0.9) fi = clip('mrecover', (sl - 0.28) / 0.62 * 9.99);
    else if (st.rise < 1) fi = st.rise > 0.02 ? clip('mrise', st.rise * 5.99) : clip('mpuddle', (t * 3) % 4);
    else fi = clip('midle', pingpong(DARK_CLIPS.midle.length, t * 6));
    blitFrame(c, fi, sc, 1, st.rise); st.fr = fi; return true;
  }
  // Crawler: a flat crack in the ground while it waits (A), long-armed hauling walk once it moves (B)
  const sc = CRAWLER_SC; st.sc = sc;
  if (mov || atk) st.idleT = 0; else st.idleT += dt;
  const hid = st.idleT > 2; st.rise = hid ? Math.max(0, st.rise - dt * 3) : Math.min(1, st.rise + dt * 4);
  const wf = clip('cwalk', (t * 9 + e.id * 7) % DARK_CLIPS.cwalk.length);
  if (st.rise < 1) { // flat crack: the standing crack frame squashed onto the ground
    c.save(); c.scale(1, 0.32); blitFrame(c, clip('khide', 0), sc * 1.5, 1 - st.rise, 0); c.restore();
  }
  if (st.rise > 0.02) { c.save(); if (atk) c.translate(5, 0); blitFrame(c, wf, sc, Math.min(1, st.rise * 1.4), st.rise); c.restore(); }
  st.fr = wf; return true;
}

/** Ink death: the body loses its shape, every column of ink runs into the ground, the eyes hang in the air and leave. d = seconds since death. */
export function drawInkMelt(c: CanvasRenderingContext2D, fi: number, sc: number, d: number, a2 = false) {
  const A: any = a2 ? ATL2 : { img, frames: DARK_FRAMES, K: DARK_K, ready: () => ready };
  if (!A.ready() || fi < 0) return; const img_ = A.img;
  const [x, y, w, h, ax, ay, eyes, fk] = A.frames[fi]; const s = sc / (fk || A.K), cw = 3;
  const pr = Math.min(1, d / 0.5) * (1 - Math.min(1, Math.max(0, (d - 1.6) / 1.2))); // puddle spreads then dries up
  if (pr > 0.01) { c.fillStyle = '#060405'; c.beginPath(); c.ellipse(0, 2, w * s * 0.42 * pr, (w * s * 0.06 + 3) * pr, 0, 0, 6.2832); c.fill(); }
  c.save(); c.scale(-s, s);
  for (let X = 0; X < w; X += cw) {
    const n = Math.abs(Math.sin(X * 12.9898 + fi) * 0.5) * 0.4 + Math.abs(Math.sin(X * 0.21)) * 0.2, k = Math.max(0, d - n * 0.6), dy = k * k * 160 / s * s;
    if (dy > h + 30) continue;
    c.globalAlpha = Math.max(0, 1 - k * 0.6); c.drawImage(img_, x + X, y, Math.min(cw, w - X), h, -ax + X, -ay + dy * 0.4, Math.min(cw, w - X) + 0.4, h * (1 + k * 0.5));
  }
  c.restore();
  const w2 = Math.min(1, Math.max(0, (d - 0.5) / 2.4)), fade = 1 - Math.min(1, Math.max(0, (d - 1.8) / 1.2));
  if (fade > 0) { c.save(); c.scale(-s, s); c.globalAlpha = 1; for (const [ex, ey, er] of eyes.length ? eyes : [[w / 2, h * 0.4, 2, 1]]) eye(c, ex - ax + w2 * 40, ey - ay - w2 * 18, er, fade); c.restore(); }
}
