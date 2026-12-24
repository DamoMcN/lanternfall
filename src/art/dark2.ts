// The rest of the dark roster (NOT spawned anywhere yet): Mauler B/C, Crawler C, Smotherer, Colossus A/B/C, Imitator.
// Same approach as dark.ts: pre-baked frames (src/art/darkatlas2.ts), white pinprick eyes, ink-melt death via dark.ts drawInkMelt(..., true).
import { DARK2_ATLAS, DARK2_CLIPS, DARK2_FRAMES, DARK2_K } from './darkatlas2';

const img = new Image(); let ready = false; img.onload = () => { ready = true; }; img.src = DARK2_ATLAS;
export const ATL2 = { img, frames: DARK2_FRAMES, K: DARK2_K, ready: () => ready };

/** unit key -> [clip id, draw scale, ground lift]. Colossus picks A/B/C from e.cvar (default: by id). */
const MAP: Record<string, [string, number, number]> = {
  maulerb: ['mb', 0.17, 0], maulerc: ['mc', 0.25, 0], crawlerc: ['cc', 0.17, 0], smotherer: ['sm', 0.3, 34],
};
const COLOSSUS = ['ca', 'cb', 'cr'];
export const DARK2_KEYS = new Set([...Object.keys(MAP), 'colossus', 'imitator']);

interface DS2 { lunge: number; lastT: number; fr: number; sc: number; flip: number; a2: boolean; ds: 1 }
const state = (e: any): DS2 => e.ds || (e.ds = { lunge: -9, lastT: 0, fr: -1, sc: 1, flip: 1, a2: true });
const clip = (n: string, i: number) => { const a = DARK2_CLIPS[n]; return a[Math.max(0, Math.min(a.length - 1, Math.floor(i)))]; };

function eye(c: CanvasRenderingContext2D, x: number, y: number, r: number, a: number) {
  const q = c.createRadialGradient(x, y, 0, x, y, r * 4.5); q.addColorStop(0, 'rgba(228,236,255,.55)'); q.addColorStop(1, 'rgba(228,236,255,0)');
  const ga = c.globalAlpha; c.globalAlpha = ga * a; c.fillStyle = q; c.beginPath(); c.arc(x, y, r * 4.5, 0, 6.2832); c.fill();
  c.fillStyle = '#fbf6e4'; c.beginPath(); c.ellipse(x, y, r, r * 1.15, 0, 0, 6.2832); c.fill(); c.globalAlpha = ga;
}

/** Draw in local coords (feet at origin, facing right). Returns false if this key is not a baked dark2 creature or the atlas is not ready. */
export function drawDark2(c: CanvasRenderingContext2D, key: string, t: number, e: any, now: number): boolean {
  if (!ready) return false;
  let id: string, sc: number, lift: number;
  if (key === 'colossus') { id = COLOSSUS[(e.cvar ?? e.id) % 3]; sc = 1.0; lift = 0; } else { const m = MAP[key]; if (!m) return false; [id, sc, lift] = m; }
  const st = state(e); st.sc = sc; st.lastT = now; if ((e.atkAnim || 0) > 0) st.lunge = now;
  const sl = now - st.lunge, n = DARK2_CLIPS[id + 'idle'].length;
  const fi = sl < 1.0 ? clip(id + 'atk', sl / 1.0 * (n - 0.01)) : clip(id + 'idle', Math.abs(((t * 5) % (2 * n - 2)) - (n - 1)) * 1);
  const [x, y, w, h, ax, ay, eyes, fk] = DARK2_FRAMES[fi]; const s = sc / fk;
  c.save(); c.translate(0, -lift); c.scale(-s, s); c.drawImage(img, x, y, w, h, -ax, -ay, w, h);
  for (const [ex, ey, er, ea] of eyes) eye(c, ex - ax, ey - ay, er, ea); c.restore();
  st.fr = fi; return true;
}
