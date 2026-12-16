// Drowned Choir: the Gloam as deep-sea horrors (isopods, eels, anglers, hermit crabs, jellies)
// lit only by teal lures. Everything is drawn in "concept" coordinates (0..200, feet at y=180),
// the same space as the concept art, then scaled into the game.
import type { Ent } from './game';

const C = {
  hide: '#152a40',   // body
  hide2: '#28506e',  // fins, shell plates, legs
  rim: 'rgba(110,220,230,0.38)',
  lure: '#3ff0d8',
  lureHi: '#c8fff6',
  violet: '#7a5cff',
  bone: '#c9d6d0',
  pit: '#020407',
};

const cache = new Map<string, Path2D>();
function P(d: string) { let p = cache.get(d); if (!p) { p = new Path2D(d); if (cache.size > 4000) cache.clear(); cache.set(d, p); } return p; }
function fill(c: CanvasRenderingContext2D, d: string, col: string) { c.fillStyle = col; c.fill(P(d)); }
function stroke(c: CanvasRenderingContext2D, d: string, col: string, w: number, cap: CanvasLineCap = 'round') { c.strokeStyle = col; c.lineWidth = w; c.lineCap = cap; c.stroke(P(d)); }
function dot(c: CanvasRenderingContext2D, x: number, y: number, r: number, col: string) { c.fillStyle = col; c.beginPath(); c.arc(x, y, Math.max(0.1, r), 0, Math.PI * 2); c.fill(); }
function ell(c: CanvasRenderingContext2D, x: number, y: number, rx: number, ry: number, col: string, rim = false) { c.fillStyle = col; c.beginPath(); c.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2); c.fill(); if (rim) { c.strokeStyle = C.rim; c.lineWidth = 3; c.stroke(); } }
function rimP(c: CanvasRenderingContext2D, d: string) { c.strokeStyle = C.rim; c.lineWidth = 3; c.stroke(P(d)); }
// a lure: soft halo plus a bright core
function lure(c: CanvasRenderingContext2D, x: number, y: number, r: number, t: number, col = C.lure) {
  const k = 0.85 + 0.15 * Math.sin(t * 4);
  const g = c.createRadialGradient(x, y, 0, x, y, r * 4);
  g.addColorStop(0, 'rgba(63,240,216,0.55)'); g.addColorStop(1, 'rgba(63,240,216,0)');
  c.fillStyle = g; c.beginPath(); c.arc(x, y, r * 4, 0, Math.PI * 2); c.fill();
  dot(c, x, y, r * k, col); dot(c, x - r * 0.3, y - r * 0.3, r * 0.4, C.lureHi);
}
const sin = Math.sin;
const n = (v: number) => Math.round(v * 10) / 10; // keep path strings cacheable-ish

// ======================================================================= units
const UNIT_SCALE: Record<string, number> = {
  worker: 0.2, porter: 0.22, infantry: 0.22, archer: 0.22, knight: 0.27, bearer: 0.3, hero: 0.27,
  siege: 0.27, colossus: 0.42, boat: 0.26, bigship: 0.42, kite: 0.22, flyer: 0.26, airship: 0.5,
};

/** Draws a Gloam unit at the local origin (feet), facing right. Returns false for unknown shapes. */
export function drawGloam(c: CanvasRenderingContext2D, shape: string, t: number, atk: number, walk: number, e: Ent): boolean {
  const s = UNIT_SCALE[shape]; if (!s) return false;
  c.save(); c.scale(s, s); c.translate(-100, -180); c.lineJoin = 'round';
  const moving = !!e.moving;
  switch (shape) {
    case 'worker': { // Scuttler: a deep-sea isopod with a tiny lure
      for (let i = 0; i < 5; i++) { const x = 70 + i * 15, k = (i % 2 ? 1 : -1) * walk * 5; stroke(c, `M${x} 160 l${n(-6 + k)} 20 M${x} 160 l${n(6 + k)} 20`, C.hide2, 4); }
      ell(c, 100, 152, 44, 24, C.hide, true);
      for (const x of [78, 92, 106, 120]) stroke(c, `M${x} 130 q4 22 0 44`, C.hide2, 3);
      const sw = n(sin(t * 3) * 4);
      stroke(c, `M140 146 q18 -30 ${6 + sw} -44`, C.hide2, 3);
      lure(c, 146 + sw, 102, 5, t);
      dot(c, 138, 150, 3, C.lure); dot(c, 130, 152, 3, C.lure);
      if (atk) fill(c, `M142 158 l16 ${n(-6 + sin(t * 20) * 5)} l-10 10z`, C.bone);
      break;
    }
    case 'porter': { // Gloom Carrier: a scuttler hauling a swollen sac of ink
      for (let i = 0; i < 4; i++) { const x = 74 + i * 16, k = (i % 2 ? 1 : -1) * walk * 5; stroke(c, `M${x} 162 l${n(-6 + k)} 18 M${x} 162 l${n(6 + k)} 18`, C.hide2, 4); }
      ell(c, 100, 156, 40, 20, C.hide, true);
      const p = 1 + 0.08 * sin(t * 3);
      const g = c.createRadialGradient(92, 104, 4, 92, 104, 44 * p);
      g.addColorStop(0, '#000'); g.addColorStop(0.75, '#05080f'); g.addColorStop(1, 'rgba(0,0,0,0)');
      c.fillStyle = g; c.beginPath(); c.arc(92, 104, 44 * p, 0, Math.PI * 2); c.fill();
      c.strokeStyle = C.violet; c.lineWidth = 2.5; c.beginPath(); c.arc(92, 104, 32 * p, 0, Math.PI * 2); c.stroke();
      stroke(c, 'M80 140 q4 -8 2 -12 M104 140 q-4 -8 -2 -12', C.hide2, 3);
      dot(c, 134, 154, 3, C.lure);
      lure(c, 140, 134 + sin(t * 3) * 2, 4, t);
      break;
    }
    case 'infantry': { // Eel Wraith: a ribbon eel with a bone jaw
      const w = n(sin(t * 4) * 8);
      const body = `M96 180 C${60 + w} 160 ${140 - w} 140 100 110 C${70 + w} 88 ${120 - w} 70 104 44`;
      stroke(c, body, C.rim, 26); stroke(c, body, C.hide, 22); stroke(c, body, C.hide2, 5);
      fill(c, `M112 120 l26 ${-10 + w} -14 20z M86 150 l-26 ${4 - w} 18 12z`, C.hide2);
      fill(c, 'M98 42 l22 -6 -10 14z', C.bone);
      if (atk) fill(c, `M98 46 l24 ${n(8 + sin(t * 25) * 4)} -14 -2z`, C.bone);
      dot(c, 110, 46, 3, C.lure);
      stroke(c, 'M104 40 q-6 -20 10 -26', C.hide2, 2);
      lure(c, 115, 14, 4, t);
      break;
    }
    case 'archer': { // Angler: a fat anglerfish on stubby fins (drawn mirrored: the lure leads)
      c.translate(200, 0); c.scale(-1, 1);
      const k = walk * 4;
      stroke(c, `M80 168 l${n(-6 + k)} 14 M120 168 l${n(6 - k)} 14`, C.hide2, 6);
      ell(c, 96, 130, 54, 44, C.hide, true);
      fill(c, 'M60 118 q40 50 92 6 q-46 18 -92 -6z', atk ? '#0a3a36' : C.pit);
      c.fillStyle = C.bone; for (let i = 0; i < 7; i++) { c.beginPath(); const x = 68 + i * 12, y = 124 + sin(i) * 4; c.moveTo(x, y); c.lineTo(x + 5, y + 12); c.lineTo(x + 10, y); c.fill(); }
      const sw = n(sin(t * 2.5) * 5);
      stroke(c, `M60 104 q-30 -20 ${-14 + sw} -56`, C.hide2, 3);
      lure(c, 46 + sw, 48, 6, t);
      dot(c, 112, 104, 6, C.lure); dot(c, 112, 104, 2, '#000');
      fill(c, `M146 120 l20 ${n(-16 + sin(t * 5) * 4)} 0 30z`, C.hide2);
      break;
    }
    case 'knight': { // Shellback: a hermit-crab hulk
      const k = walk * 6;
      stroke(c, `M70 182 l${n(8 + k)} -30 M130 182 l${n(-8 - k)} -30`, C.hide2, 9);
      const shell = 'M40 140 C30 70 110 40 150 80 C170 100 160 150 130 158 L60 160 Z';
      fill(c, shell, C.hide2); rimP(c, shell);
      for (let i = 0; i < 4; i++) stroke(c, `M${60 + i * 22} 150 Q${80 + i * 12} ${90 - i * 4} ${120 + i * 6} 70`, C.hide, 3);
      ell(c, 96, 150, 40, 20, C.hide);
      const cx = atk ? n(6 + sin(t * 25) * 4) : 0;
      c.save(); c.translate(cx, 0);
      fill(c, 'M130 150 q40 -6 40 24 q-16 -4 -22 -16 q-4 14 -20 10z', C.hide); stroke(c, 'M130 150 q40 -6 40 24 q-16 -4 -22 -16 q-4 14 -20 10z', C.hide2, 2);
      c.restore();
      dot(c, 84, 142, 4, C.lure); dot(c, 98, 140, 4, C.lure);
      c.globalAlpha = 0.5; lure(c, 91, 141, 3, t); c.globalAlpha = 1;
      break;
    }
    case 'bearer': { // Inkbearer: a jellyfish-headed priest carrying an orb of ink
      for (let i = 0; i < 5; i++) { const sw = sin(t * 3 + i) * 6 + (moving ? walk * 4 : 0); stroke(c, `M${80 + i * 10} 120 q${n((i - 2) * 8 + sw)} 30 ${n((i - 2) * 4 + sw * 0.5)} 60`, C.hide2, 4); }
      const bell = 'M60 118 C60 60 140 60 140 118 Z';
      fill(c, bell, C.hide); stroke(c, bell, C.hide2, 3);
      stroke(c, 'M72 112 q28 -40 56 0', 'rgba(63,240,216,0.6)', 1.5);
      dot(c, 92, 100, 3, C.lure); dot(c, 108, 100, 3, C.lure);
      stroke(c, 'M140 120 L150 30', C.bone, 4);
      const p = 1 + 0.12 * sin(t * 3);
      const g = c.createRadialGradient(152, 26, 0, 152, 26, 34 * p);
      g.addColorStop(0, '#000'); g.addColorStop(0.55, 'rgba(0,0,0,0.85)'); g.addColorStop(1, 'rgba(0,0,0,0)');
      c.fillStyle = g; c.beginPath(); c.arc(152, 26, 34 * p, 0, Math.PI * 2); c.fill();
      c.strokeStyle = C.violet; c.lineWidth = 2.5; c.beginPath(); c.arc(152, 26, 18 * p, 0, Math.PI * 2); c.stroke();
      break;
    }
    case 'hero': { // Mother Murk, the Siren: a crown of lures
      const body = 'M100 180 C40 170 60 110 78 96 L122 96 C140 110 160 170 100 180 Z';
      fill(c, body, C.hide); rimP(c, body);
      fill(c, 'M78 96 C60 60 140 60 122 96', C.hide2); ell(c, 100, 74, 18, 22, C.hide2);
      for (let i = -3; i <= 3; i++) {
        const sw = n(sin(t * 2 + i) * 4);
        stroke(c, `M${100 + i * 6} 54 q${i * 10} -26 ${i * 18 + sw} -28`, C.hide, 4);
        lure(c, 100 + i * 24 + sw, 26 + Math.abs(i) * 2, atk ? 5 : 3.5, t + i);
      }
      dot(c, 93, 74, 3, C.lure); dot(c, 107, 74, 3, C.lure);
      const a = n(sin(t * 1.5) * 8);
      stroke(c, `M70 130 q-30 ${10 + a} -40 40 M130 130 q30 ${10 - a} 40 40`, C.hide2, 5);
      break;
    }
    case 'siege': { // Bone Catapult: a bone-backed crab with a barnacle mortar
      for (let i = 0; i < 6; i++) { const x = 62 + i * 15, k = (i % 2 ? 1 : -1) * walk * 5; stroke(c, `M${x} 158 l${n(-8 + k)} 22`, C.hide2, 5); }
      ell(c, 100, 150, 52, 22, C.hide, true);
      const rec = atk ? 6 : 0;
      const tube = `M84 ${140 + rec} L106 ${136 + rec} L140 ${86 + rec} L122 ${78 + rec} Z`;
      fill(c, tube, C.bone); stroke(c, tube, '#8a9a96', 2);
      for (let i = 0; i < 4; i++) dot(c, 100 + i * 8, 128 - i * 12 + rec, 3, '#8a9a96');
      ell(c, 131, 82 + rec, 11, 6, C.pit);
      if (atk) lure(c, 131, 80, 6, t);
      stroke(c, 'M146 146 q6 -16 2 -22 M156 150 q10 -14 6 -22', C.hide2, 3);
      dot(c, 148, 124, 3.5, C.lure); dot(c, 162, 128, 3.5, C.lure);
      fill(c, 'M150 160 q22 -8 26 8 q-12 -2 -16 4z', C.hide2);
      break;
    }
    case 'colossus': { // Mawlord: a walking abyssal angler, all jaw
      const k = walk * 8;
      stroke(c, `M72 150 L${n(62 + k)} 182 M126 150 L${n(136 - k)} 182`, C.hide2, 14);
      const body = 'M30 110 C30 50 90 40 130 56 C170 70 178 110 170 130 C150 168 60 172 40 150 C32 140 30 126 30 110 Z';
      fill(c, body, C.hide); rimP(c, body);
      const op = atk ? 22 : 8 + sin(t * 2) * 4;
      fill(c, `M112 112 Q150 ${n(100 - op)} 178 ${n(104 - op * 0.6)} L178 ${n(122 + op * 0.6)} Q150 ${n(140 + op)} 112 128 Z`, C.pit);
      c.fillStyle = C.bone;
      for (let i = 0; i < 6; i++) { const x = 120 + i * 9; const yt = 108 - op * (0.4 + i * 0.1), yb = 132 + op * (0.4 + i * 0.1) - 8; c.beginPath(); c.moveTo(x, yt); c.lineTo(x + 3, yt + 10); c.lineTo(x + 6, yt); c.fill(); c.beginPath(); c.moveTo(x, yb + 8); c.lineTo(x + 3, yb - 2); c.lineTo(x + 6, yb + 8); c.fill(); }
      for (let i = 0; i < 5; i++) stroke(c, `M${50 + i * 16} 70 Q${44 + i * 16} 110 ${54 + i * 14} 150`, C.hide2, 3);
      for (let i = 0; i < 6; i++) dot(c, 52 + i * 14, 132 + sin(i * 1.7) * 6, 2.5, C.lure);
      dot(c, 140, 84, 7, C.lure); dot(c, 141, 84, 2.5, '#000');
      const sw = n(sin(t * 2) * 8);
      stroke(c, `M110 54 Q120 ${10 + sw} ${170 + sw} 20`, C.hide2, 4);
      lure(c, 170 + sw, 26, 8, t);
      fill(c, `M30 100 L${n(6 + sin(t * 3) * 4)} 84 L14 112 Z`, C.hide2);
      break;
    }
    case 'boat': { // Eelrider: a sea serpent breaking the surface; its lure leads the fleet
      const w = n(sin(t * 3) * 6);
      stroke(c, `M30 178 Q50 ${146 + w} 72 176`, C.hide, 16);
      stroke(c, `M30 178 Q50 ${146 + w} 72 176`, C.hide2, 3);
      stroke(c, `M88 178 Q104 ${150 - w} 118 170 Q132 150 140 122`, C.hide, 18);
      fill(c, `M96 166 l6 -18 l8 14z M48 160 l6 ${-16 - w} l8 14z`, C.hide2);
      ell(c, 148, 114, 18, 11, C.hide, true);
      fill(c, `M150 118 l24 ${atk ? 10 : 2} l-22 4z`, C.bone);
      dot(c, 152, 108, 3, C.lure);
      stroke(c, 'M144 104 q-6 -20 10 -30', C.hide2, 2.5);
      lure(c, 154, 74, 5, t);
      c.strokeStyle = 'rgba(120,220,230,0.35)'; c.lineWidth = 2; c.beginPath(); c.ellipse(100, 180, 80, 8, 0, 0, Math.PI * 2); c.stroke();
      break;
    }
    case 'bigship': { // Drowned Hulk: a hermit crab in a giant drifting spiral shell
      c.strokeStyle = 'rgba(120,220,230,0.35)'; c.lineWidth = 3; c.beginPath(); c.ellipse(100, 178, 96, 12, 0, 0, Math.PI * 2); c.stroke();
      const shell = 'M24 170 C10 110 40 60 96 58 C150 56 176 100 166 140 C160 164 140 176 110 178 Z';
      fill(c, shell, C.hide2); rimP(c, shell);
      stroke(c, 'M96 150 C70 150 60 120 80 104 C100 90 128 104 122 128 C118 142 100 140 98 128', C.hide, 6);
      for (let i = 0; i < 5; i++) stroke(c, `M${40 + i * 24} 168 Q${56 + i * 20} 110 ${86 + i * 10} 62`, C.hide, 2.5);
      for (let i = 0; i < 4; i++) { const pulse = 0.6 + 0.4 * sin(t * 2 + i); c.globalAlpha = pulse; dot(c, 48 + i * 26, 150 - (i % 2) * 14, 5, C.lure); c.globalAlpha = 1; }
      const cl = atk ? 8 : 0;
      fill(c, `M160 150 q30 -10 ${34 + cl} 12 q-16 -2 -20 -10 q-2 12 -18 8z`, C.hide);
      stroke(c, 'M164 136 q6 -20 0 -30 M174 140 q12 -20 6 -32', C.hide2, 3);
      dot(c, 164, 106, 4, C.lure); dot(c, 180, 108, 4, C.lure);
      fill(c, 'M80 58 l10 -26 l10 24z M110 58 l12 -20 l6 22z', C.bone);
      break;
    }
    case 'kite': { // Murkmoth: a drifting jellyfish with a teal core
      const p = 1 + 0.1 * sin(t * 4);
      for (let i = 0; i < 6; i++) { const sw = sin(t * 3 + i) * 8; stroke(c, `M${74 + i * 10} 104 q${n(sw)} 30 ${n(sw * 0.4 + (i - 2.5) * 4)} 66`, C.hide2, 3); }
      c.save(); c.translate(100, 104); c.scale(p, 1 / p);
      fill(c, 'M-40 0 C-40 -56 40 -56 40 0 Q20 8 0 2 Q-20 8 -40 0 Z', 'rgba(30,70,100,0.9)'); rimP(c, 'M-40 0 C-40 -56 40 -56 40 0 Q20 8 0 2 Q-20 8 -40 0 Z');
      c.restore();
      lure(c, 100, 84, 7, t);
      break;
    }
    case 'flyer': { // Wraithwing: a ghost eel that swims through the air on fin-wings
      const fl = n(sin(t * 5) * 22);
      const body = 'M30 130 C60 106 100 146 150 112';
      stroke(c, body, C.rim, 18); stroke(c, body, C.hide, 14);
      fill(c, `M96 124 Q80 ${70 + fl} 50 ${76 + fl} Q70 110 92 128 Z`, 'rgba(40,80,110,0.92)');
      fill(c, `M112 118 Q110 ${60 - fl * 0.6} 86 ${58 - fl * 0.6} Q96 96 108 122 Z`, C.hide2);
      fill(c, 'M30 130 l-22 -12 l6 22z', C.hide2);
      ell(c, 156, 108, 14, 9, C.hide);
      fill(c, `M158 112 l20 ${atk ? 10 : 2} l-18 4z`, C.bone);
      dot(c, 160, 104, 3, C.lure);
      stroke(c, 'M152 100 q-4 -16 8 -24', C.hide2, 2);
      lure(c, 160, 76, 4, t);
      break;
    }
    case 'airship': { // Umbral Ray: a vast manta gliding over the battlefield
      const fl = n(sin(t * 2) * 16);
      fill(c, `M132 104 Q104 ${44 + fl} 34 ${58 + fl} Q78 92 110 108 Z`, C.hide2);
      ell(c, 112, 108, 54, 18, C.hide, true);
      fill(c, `M132 112 Q104 ${150 - fl} 40 ${148 - fl} Q80 124 110 110 Z`, 'rgba(24,50,74,0.95)');
      stroke(c, `M60 110 Q30 ${112 + fl * 0.5} 0 124`, C.hide2, 3);
      fill(c, 'M160 100 l16 -14 l-4 16z M160 116 l16 12 l-6 -16z', C.hide2);
      for (let i = 0; i < 6; i++) { c.globalAlpha = 0.6 + 0.4 * sin(t * 3 + i); dot(c, 80 + i * 12, 102 + (i % 2) * 6, 3, C.lure); c.globalAlpha = 1; }
      dot(c, 156, 104, 3.5, C.lure); dot(c, 156, 113, 3.5, C.lure);
      if (atk) lure(c, 172, 108, 6, t);
      break;
    }
  }
  c.restore();
  return true;
}

// ======================================================================= buildings
export interface GBOpts { t: number; lv: number; up: (k: string) => boolean; charge: number; built: boolean; }

/** Draws a Gloam building centred on its footprint. `w` is the footprint size in tiles, `z` the camera zoom. */
export function drawGloamBldg(c: CanvasRenderingContext2D, key: string, cx: number, cy: number, w: number, z: number, prog: number, o: GBOpts) {
  const sc = w * 0.3 * z; const grow = 0.3 + 0.7 * prog;
  c.save(); c.translate(cx, cy); c.scale(sc, sc * 0.9 * grow); c.translate(-100, -170); c.lineJoin = 'round';
  const t = o.t;
  // wet base of silt every building sits on
  ell(c, 100, 168, 86, 16, 'rgba(6,14,24,0.85)');
  switch (key) {
    case 'heart': { // Pearl Heart: an enormous clam, ribbed, with the pearl pulsing inside
      const shell = 'M20 168 Q100 30 180 168 Z';
      fill(c, shell, C.hide); rimP(c, shell);
      for (let i = 0; i < 7; i++) stroke(c, `M100 168 L${28 + i * 24} 168 Q${40 + i * 20} ${110 - Math.abs(i - 3) * 8} 100 60`, C.hide2, 2.5);
      fill(c, 'M60 160 Q100 70 140 160', C.pit);
      const beat = 1 + 0.1 * Math.max(0, sin(t * 3));
      lure(c, 100, 130, 10 * beat, t, '#e8fffa');
      dot(c, 100, 130, 16 * beat, C.bone); dot(c, 95, 125, 5, '#fff');
      if (o.up('ballistae')) { c.fillStyle = C.bone; for (let i = 0; i < 7; i++) { const a = Math.PI + (i + 0.5) / 7 * Math.PI; const x = 100 + Math.cos(a) * 72, y = 160 + Math.sin(a) * 96; c.beginPath(); c.moveTo(x - 4, y + 4); c.lineTo(x + Math.cos(a) * 18, y + Math.sin(a) * 18); c.lineTo(x + 4, y + 4); c.fill(); } }
      break;
    }
    case 'den': { // Brood Clam: a long half-open clam hatching eel wraiths
      fill(c, 'M24 160 Q100 190 176 160 Q170 150 100 150 Q30 150 24 160z', C.hide2);
      const lid = `M30 150 Q100 ${n(40 + sin(t * 0.8) * 6)} 170 150 Q100 130 30 150z`;
      fill(c, lid, C.hide); rimP(c, lid);
      for (let i = 0; i < 6; i++) stroke(c, `M${44 + i * 22} 148 Q${70 + i * 10} 100 100 ${n(70 + sin(t * 0.8) * 4)}`, C.hide2, 2.5);
      for (let i = 0; i < 4; i++) { c.globalAlpha = 0.6 + 0.4 * sin(t * 2 + i); dot(c, 62 + i * 24, 156, 4, C.lure); c.globalAlpha = 1; }
      if (o.up('drill')) { fill(c, 'M150 172 Q176 150 196 170 Q174 178 150 172z', C.hide2); dot(c, 174, 168, 3, C.lure); }
      break;
    }
    case 'broodpod': { // Brood Pod: translucent egg sacs on a coral stump
      fill(c, 'M50 168 Q60 130 100 126 Q140 130 150 168 Z', C.hide2);
      const eggs = o.up('hearth') ? 5 : 3;
      for (let i = 0; i < eggs; i++) {
        const x = 100 + (i - (eggs - 1) / 2) * 30, y = 112 - (i % 2) * 22, p = 1 + 0.05 * sin(t * 2 + i);
        ell(c, x, y, 18 * p, 26 * p, 'rgba(30,70,96,0.92)', true);
        c.globalAlpha = 0.55 + 0.35 * sin(t * 2 + i); dot(c, x, y + 4, 6, C.lure); c.globalAlpha = 1;
        stroke(c, `M${x} ${y + 26} L${100 + (i - 1) * 8} 150`, C.hide, 3);
      }
      break;
    }
    case 'rotcache': { // Rot Cache: a giant oyster that swallows what the workers bring
      fill(c, 'M26 166 Q100 196 174 166 Q160 130 100 128 Q40 130 26 166z', C.hide2);
      const top = 'M30 140 Q60 60 150 84 Q170 100 170 140 Q100 116 30 140z';
      fill(c, top, C.hide); rimP(c, top);
      for (let i = 0; i < 5; i++) stroke(c, `M${46 + i * 26} 136 Q${70 + i * 18} 100 ${96 + i * 12} 80`, C.hide2, 2.5);
      ell(c, 100, 148, 56, 12, C.pit);
      dot(c, 84, 148, 7, C.bone); dot(c, 112, 150, 5, C.bone);
      if (o.up('refinery')) for (let i = 0; i < 4; i++) { const ph = (t * 0.5 + i / 4) % 1; c.globalAlpha = 0.7 * (1 - ph); dot(c, 80 + i * 14, 140 - ph * 90, 4, C.lure); c.globalAlpha = 1; }
      break;
    }
    case 'grotto': { // Sunken Grotto: a rock arch hung with glowing kelp
      const arch = 'M20 168 Q24 60 100 50 Q176 60 180 168 L140 168 Q138 100 100 98 Q62 100 60 168 Z';
      fill(c, arch, C.hide); rimP(c, arch);
      fill(c, 'M60 168 Q62 100 100 98 Q138 100 140 168 Z', C.pit);
      for (let i = 0; i < 5; i++) { const x = 40 + i * 30, sw = n(sin(t * 1.5 + i) * 8); stroke(c, `M${x} ${i % 2 ? 60 : 70} q${sw} 30 ${-sw} 60`, C.hide2, 4); dot(c, x - sw, (i % 2 ? 120 : 130), 3, C.lure); }
      ell(c, 100, 164, 36 + (o.up('drydock') ? 14 : 0), 7, o.up('drydock') ? 'rgba(63,240,216,0.5)' : 'rgba(63,240,216,0.22)');
      break;
    }
    case 'roost': { // Moth Roost: a tall coral tree that jellies drift around
      stroke(c, 'M100 168 Q92 110 104 40', C.hide, 16);
      stroke(c, 'M100 130 Q70 110 60 80 M102 96 Q130 80 140 54 M104 60 Q86 44 80 24', C.hide2, 7);
      for (const [x, y] of [[60, 80], [140, 54], [80, 24], [104, 40]] as const) lure(c, x, y, 4, t + x);
      const jellies = o.up('winches') ? 4 : 2;
      for (let i = 0; i < jellies; i++) { const a = t * 0.8 + i * (Math.PI * 2 / jellies); const x = 100 + Math.cos(a) * 70, y = 70 + Math.sin(a * 2) * 14; fill(c, `M${n(x - 10)} ${n(y)} C${n(x - 10)} ${n(y - 14)} ${n(x + 10)} ${n(y - 14)} ${n(x + 10)} ${n(y)} Z`, 'rgba(40,90,120,0.9)'); stroke(c, `M${n(x - 6)} ${n(y)} l0 12 M${n(x)} ${n(y)} l0 14 M${n(x + 6)} ${n(y)} l0 12`, C.hide2, 1.5); dot(c, x, y - 4, 2.5, C.lure); }
      break;
    }
    case 'ossuary': { // Ossuary: a whale's skeleton, re-grown into a nursery for siege beasts
      stroke(c, 'M20 150 Q100 70 186 140', C.bone, 8);
      for (let i = 0; i < 7; i++) { const x = 40 + i * 20, y = 120 - Math.sin((i + 1) / 8 * Math.PI) * 26; stroke(c, `M${x} ${n(y)} Q${x - 18} ${n(y + 30)} ${x - 6} 166 M${x} ${n(y)} Q${x + 14} ${n(y + 36)} ${x + 10} 166`, C.bone, 4); }
      fill(c, 'M180 140 Q200 120 196 156 Q186 166 172 160 Z', C.bone); dot(c, 186, 146, 4, C.pit);
      if (o.up('bellows')) for (let i = 0; i < 3; i++) { c.globalAlpha = 0.6 + 0.3 * sin(t * 2 + i); ell(c, 70 + i * 34, 140, 10, 14, 'rgba(63,240,216,0.55)'); c.globalAlpha = 1; }
      dot(c, 100, 150, 5, C.lure);
      break;
    }
    case 'maw': { // Abyssal Maw: a ring of teeth around a drowning whirlpool
      const ch = o.charge / 180;
      fill(c, 'M10 168 Q20 96 100 90 Q180 96 190 168 Z', C.hide); rimP(c, 'M10 168 Q20 96 100 90 Q180 96 190 168 Z');
      ell(c, 100, 140, 70, 26, C.pit);
      for (let i = 0; i < 3; i++) { c.strokeStyle = `rgba(${i ? 122 : 63},${i ? 92 : 240},${i ? 255 : 216},${0.35 + ch * 0.5})`; c.lineWidth = 3; c.beginPath(); c.ellipse(100, 140, 60 - i * 18, 22 - i * 6, t * (1 + ch * 2) + i, 0.2, Math.PI * 1.4); c.stroke(); }
      c.fillStyle = C.bone; for (let i = 0; i < 14; i++) { const a = i / 14 * Math.PI * 2; const x = 100 + Math.cos(a) * 70, y = 140 + Math.sin(a) * 26; c.beginPath(); c.moveTo(x - 4, y); c.lineTo(100 + Math.cos(a) * 54, 140 + Math.sin(a) * 18 - 6); c.lineTo(x + 4, y); c.fill(); }
      for (let i = 0; i < 4; i++) { const sw = n(sin(t * 1.4 + i) * 10); stroke(c, `M${30 + i * 46} 120 q${sw} -40 ${-sw + (i - 1.5) * 10} -70`, C.hide2, 6); lure(c, 30 + i * 46 + (i - 1.5) * 10, 50, 3 + ch * 3, t + i); }
      if (o.up('capacitor')) for (let i = 0; i < 3; i++) { const a = t * 2 + i * 2.1; lure(c, 100 + Math.cos(a) * 80, 80 + Math.sin(a) * 10, 4, t); }
      break;
    }
    default: { // anything new: a generic coral mound
      fill(c, 'M30 168 Q100 60 170 168 Z', C.hide); rimP(c, 'M30 168 Q100 60 170 168 Z'); lure(c, 100, 110, 5, t);
    }
  }
  // level: barnacle crust (II) and a ring of pearls (III)
  if (o.built && o.lv >= 2) {
    c.fillStyle = C.bone; for (let i = 0; i < 6; i++) { const x = 30 + i * 28; c.beginPath(); c.moveTo(x - 6, 170); c.lineTo(x, 152 - (i % 2) * 6); c.lineTo(x + 6, 170); c.fill(); }
    if (o.lv >= 3) for (let i = 0; i < 5; i++) dot(c, 44 + i * 28, 176, 4, '#e8fffa');
  }
  c.restore();
}

/** 1x1 Gloam towers and spires. Returns the height of the lure above the ground, in screen px. */
export function drawGloamSmall(c: CanvasRenderingContext2D, key: string, px: number, py: number, z: number, prog: number, t: number, up: (k: string) => boolean): number {
  const tower = key === 'lurker';
  const sc = (tower ? 0.58 : 0.33) * z; const grow = 0.3 + 0.7 * prog;
  c.save(); c.translate(px, py); c.scale(sc, sc * grow); c.translate(-100, -180); c.lineJoin = 'round';
  ell(c, 100, 178, 30, 7, 'rgba(6,14,24,0.85)');
  let ly = 14;
  if (tower) { // Lurker Spine: a coral spine topped by an angler's head
    const sw = n(sin(t * 1.2) * 4);
    const spine = `M82 180 Q90 110 ${96 + sw} 50 L${106 + sw} 50 Q112 110 118 180 Z`;
    fill(c, spine, C.hide); rimP(c, spine);
    for (let i = 0; i < 6; i++) { const y = 160 - i * 20, s2 = i % 2 ? 1 : -1; stroke(c, `M${100 + s2 * 8} ${y} l${s2 * 16} -10`, C.bone, 3); }
    ell(c, 102 + sw, 46, 20, 16, C.hide, true);
    fill(c, `M110 50 Q124 ${44} 126 54 Q118 60 108 56 Z`, C.pit);
    dot(c, 108 + sw, 40, 3, C.lure);
    const big = up('lens'); ly = 4;
    stroke(c, `M${96 + sw} 32 q-10 -16 ${4 + sw} -26`, C.hide2, 3);
    if (prog >= 1) lure(c, 100 + sw * 2, ly + 2, big ? 7 : 5, t);
    if (up('scope')) { stroke(c, `M${110 + sw} 34 q14 -10 20 -24`, C.hide2, 3); if (prog >= 1) lure(c, 130 + sw, 12, 4, t + 1); }
  } else { // Lure Spire: a thin coral spire with branches and one lure
    const sp = 'M84 180 Q92 100 100 40 Q110 100 118 180 Z';
    fill(c, sp, C.hide); rimP(c, sp);
    stroke(c, 'M96 140 l-22 -18 M104 110 l22 -16 M98 80 l-16 -14', C.hide2, 5);
    const sw = n(sin(t) * 4);
    stroke(c, `M100 42 q14 -14 ${4 + sw} -28`, C.hide2, 3);
    if (prog >= 1) lure(c, 104 + sw, 14, up('greatlamp') ? 9 : 6, t);
  }
  c.restore();
  return (180 - ly) * sc * grow;
}
