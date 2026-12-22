// Hand-inked cliff faces for the ground mesh. One atlas holds every look: 3 materials (stone, earth, chalk) x 3 light levels
// (shade, mid, lit) x 2 variants. Each cell is a face seen from the front, lip at the top, foot at the bottom, and it wraps
// sideways so neighbouring tiles join without a seam. The graphics layer maps a cell onto each cliff tile of the mesh.
export const CELL = 128, COLS = 6, ROWS = 3;

function rng(seed: number) { let s = seed >>> 0 || 1; return () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; }; }

/** Run fn at three horizontal offsets so a shape that crosses the side edge reappears on the other side. */
function wrap(c: CanvasRenderingContext2D, fn: () => void) { for (const dx of [-CELL, 0, CELL]) { c.save(); c.translate(dx, 0); fn(); c.restore(); } }

function wobble(c: CanvasRenderingContext2D, pts: number[][], r: () => number, amt = 1.2) {
  c.beginPath(); pts.forEach((p, i) => { const x = p[0] + (r() - 0.5) * amt, y = p[1] + (r() - 0.5) * amt; i ? c.lineTo(x, y) : c.moveTo(x, y); }); c.closePath();
}

const INK = 'rgba(16,12,9,0.86)';

function stone(c: CanvasRenderingContext2D, r: () => number) {
  const g = c.createLinearGradient(0, 0, 0, CELL); g.addColorStop(0, '#8d8c98'); g.addColorStop(0.55, '#6a6975'); g.addColorStop(1, '#3d3c48'); c.fillStyle = g; c.fillRect(0, 0, CELL, CELL);
  let y = 3;
  while (y < CELL - 6) {
    const h = 22 + r() * 14; let x = -20 + r() * 20;
    while (x < CELL + 20) {
      const w = 28 + r() * 36, hh = Math.min(h, CELL - y);
      const lt = 0.88 + r() * 0.24;
      wrap(c, () => {
        wobble(c, [[x, y + 1], [x + w * 0.5, y - 1.5 + r()], [x + w, y + 1], [x + w + 1, y + hh * 0.5], [x + w, y + hh], [x + w * 0.5, y + hh + 1], [x, y + hh], [x - 1, y + hh * 0.5]], r, 1.6);
        c.fillStyle = `rgba(${(190 * lt) | 0},${(188 * lt) | 0},${(205 * lt) | 0},0.2)`; c.fill();
        c.lineWidth = 2; c.strokeStyle = INK; c.stroke();
        // bevel on the top edge, hatching on the shaded lower right
        c.strokeStyle = 'rgba(225,224,236,0.55)'; c.lineWidth = 1.4; c.beginPath(); c.moveTo(x + 3, y + 3); c.lineTo(x + w * 0.55, y + 2); c.stroke();
        c.strokeStyle = 'rgba(16,12,9,0.5)'; c.lineWidth = 1;
        for (let k = 0; k < 5; k++) { const hx = x + w * (0.45 + k * 0.1), hy = y + hh - 3 - k * 2; c.beginPath(); c.moveTo(hx, hy); c.lineTo(hx + 5, hy - 6); c.stroke(); }
      });
      x += w + 1.5;
    }
    y += h + 1.5;
  }
  c.strokeStyle = 'rgba(16,12,9,0.7)'; c.lineWidth = 1.3;
  for (let k = 0; k < 4; k++) { const x = r() * CELL, y0 = 10 + r() * 60; wrap(c, () => { c.beginPath(); c.moveTo(x, y0); c.lineTo(x + (r() - 0.5) * 6, y0 + 12); c.lineTo(x + (r() - 0.5) * 8, y0 + 26); c.stroke(); }); }
  c.fillStyle = '#5f8f3a'; for (let k = 0; k < 6; k++) { const x = r() * CELL, y0 = 4 + r() * 90; wrap(c, () => { c.beginPath(); c.moveTo(x, y0); c.lineTo(x + 2, y0 - 6); c.lineTo(x + 4, y0); c.lineTo(x + 7, y0 - 4); c.lineTo(x + 8, y0 + 1); c.closePath(); c.fill(); }); }
}

function earth(c: CanvasRenderingContext2D, r: () => number) {
  const g = c.createLinearGradient(0, 0, 0, CELL); g.addColorStop(0, '#9c6e3e'); g.addColorStop(0.6, '#7a5230'); g.addColorStop(1, '#4a301c'); c.fillStyle = g; c.fillRect(0, 0, CELL, CELL);
  // wavy strata bands, each with an ink line and a lighter lower lip
  let y = 14;
  while (y < CELL - 4) {
    const ph = r() * 6.28, amp = 1.5 + r() * 2.5, tone = r() < 0.5 ? 'rgba(210,160,100,0.18)' : 'rgba(40,22,10,0.16)';
    const path = (dy: number) => { c.beginPath(); for (let x = -2; x <= CELL + 2; x += 4) { const yy = y + dy + Math.sin(x / CELL * 6.28 * 2 + ph) * amp; x === -2 ? c.moveTo(x, yy) : c.lineTo(x, yy); } };
    path(0); c.lineTo(CELL + 2, CELL); c.lineTo(-2, CELL); c.closePath(); c.fillStyle = tone; c.fill();
    path(0); c.strokeStyle = 'rgba(30,17,8,0.8)'; c.lineWidth = 1.8; c.stroke();
    path(2.2); c.strokeStyle = 'rgba(230,185,120,0.35)'; c.lineWidth = 1; c.stroke();
    y += 16 + r() * 12;
  }
  // pebbles and roots
  for (let k = 0; k < 9; k++) { const x = r() * CELL, y0 = 12 + r() * 100, rx = 2.5 + r() * 4, ry = rx * (0.6 + r() * 0.3); wrap(c, () => { c.beginPath(); c.ellipse(x, y0, rx, ry, 0, 0, 6.28); c.fillStyle = 'rgba(190,160,120,0.85)'; c.fill(); c.strokeStyle = INK; c.lineWidth = 1.4; c.stroke(); c.fillStyle = 'rgba(255,240,210,0.5)'; c.fillRect(x - rx * 0.5, y0 - ry * 0.5, rx * 0.6, 1.2); }); }
  c.strokeStyle = '#2a1a0c'; c.lineCap = 'round';
  for (let k = 0; k < 5; k++) { const x = r() * CELL, len = 28 + r() * 50, sway = (r() - 0.5) * 22; wrap(c, () => { c.lineWidth = 2.4; c.beginPath(); c.moveTo(x, 0); c.quadraticCurveTo(x + sway, len * 0.5, x + sway * 0.6, len); c.stroke(); c.lineWidth = 1.2; c.beginPath(); c.moveTo(x + sway * 0.4, len * 0.45); c.lineTo(x + sway * 0.4 + 9, len * 0.7); c.moveTo(x + sway * 0.45, len * 0.3); c.lineTo(x + sway * 0.45 - 8, len * 0.55); c.stroke(); }); }
  // grass overhang
  c.fillStyle = '#6fa33a'; c.fillRect(0, 0, CELL, 5); c.strokeStyle = INK; c.lineWidth = 1.2; c.beginPath(); c.moveTo(0, 5.5); for (let x = 0; x <= CELL; x += 5) c.lineTo(x, 5.5 + ((x * 7) % 5) * 0.9); c.stroke();
}

function chalk(c: CanvasRenderingContext2D, r: () => number) {
  const g = c.createLinearGradient(0, 0, 0, CELL); g.addColorStop(0, '#efe8d0'); g.addColorStop(0.6, '#cfc7ac'); g.addColorStop(1, '#948c7a'); c.fillStyle = g; c.fillRect(0, 0, CELL, CELL);
  let y = 10;
  while (y < CELL - 4) {
    const ph = r() * 6.28, amp = 1 + r() * 2;
    c.beginPath(); for (let x = -2; x <= CELL + 2; x += 4) { const yy = y + Math.sin(x / CELL * 6.28 + ph) * amp; x === -2 ? c.moveTo(x, yy) : c.lineTo(x, yy); } c.strokeStyle = 'rgba(70,62,48,0.7)'; c.lineWidth = 1.5; c.stroke();
    y += 14 + r() * 14;
  }
  // flint nodules: dark, glassy, ink-outlined
  for (let k = 0; k < 11; k++) { const x = r() * CELL, y0 = 8 + r() * 108, rx = 3 + r() * 5, ry = 1.8 + r() * 2.4; wrap(c, () => { c.beginPath(); c.ellipse(x, y0, rx, ry, (r() - 0.5) * 0.3, 0, 6.28); c.fillStyle = '#30343c'; c.fill(); c.strokeStyle = INK; c.lineWidth = 1.3; c.stroke(); c.fillStyle = 'rgba(190,205,225,0.6)'; c.fillRect(x - rx * 0.5, y0 - ry * 0.55, rx * 0.7, 1.1); }); }
  // vertical weathering streaks and hatching
  c.strokeStyle = 'rgba(90,80,62,0.35)'; c.lineWidth = 1;
  for (let k = 0; k < 16; k++) { const x = r() * CELL, y0 = r() * 70, len = 12 + r() * 38; wrap(c, () => { c.beginPath(); c.moveTo(x, y0); c.lineTo(x + (r() - 0.5) * 3, y0 + len); c.stroke(); }); }
  c.strokeStyle = 'rgba(60,52,40,0.4)'; for (let k = 0; k < 22; k++) { const x = r() * CELL, y0 = 20 + r() * 100; wrap(c, () => { c.beginPath(); c.moveTo(x, y0); c.lineTo(x + 5, y0 - 5); c.stroke(); }); }
  c.fillStyle = '#7fa14a'; for (let k = 0; k < 5; k++) { const x = r() * CELL, y0 = 6 + r() * 100; wrap(c, () => { c.fillRect(x, y0, 4 + r() * 4, 1.8); }); }
}

/** Draw the whole atlas. Row = material (0 stone, 1 earth, 2 chalk); column = light level * 2 + variant. */
export function makeCliffAtlas(): HTMLCanvasElement {
  const cv = document.createElement('canvas'); cv.width = CELL * COLS; cv.height = CELL * ROWS; const c = cv.getContext('2d')!;
  for (let row = 0; row < ROWS; row++) for (let col = 0; col < COLS; col++) {
    const level = col >> 1, variant = col & 1, r = rng(row * 977 + variant * 31 + 5);
    c.save(); c.translate(col * CELL, row * CELL); c.beginPath(); c.rect(0, 0, CELL, CELL); c.clip();
    (row === 0 ? stone : row === 1 ? earth : chalk)(c, r);
    // light: shade side darker and cooler, lit side warmer
    c.fillStyle = level === 0 ? 'rgba(12,10,28,0.42)' : level === 1 ? 'rgba(12,10,20,0.14)' : 'rgba(255,236,190,0.10)'; c.fillRect(0, 0, CELL, CELL);
    // bright lip at the top, dark foot with scree at the bottom, so the face reads as a drop
    const lip = c.createLinearGradient(0, 0, 0, 12); lip.addColorStop(0, 'rgba(255,250,215,0.75)'); lip.addColorStop(1, 'rgba(255,250,215,0)'); c.fillStyle = lip; c.fillRect(0, 0, CELL, 12);
    c.strokeStyle = INK; c.lineWidth = 2; c.beginPath(); c.moveTo(0, 0.5); c.lineTo(CELL, 0.5); c.stroke();
    const foot = c.createLinearGradient(0, CELL - 22, 0, CELL); foot.addColorStop(0, 'rgba(8,6,6,0)'); foot.addColorStop(1, 'rgba(8,6,6,0.65)'); c.fillStyle = foot; c.fillRect(0, CELL - 22, CELL, 22);
    c.restore();
  }
  return cv;
}
