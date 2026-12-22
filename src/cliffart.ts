// Calm cliff faces for the ground mesh. One atlas holds every look: 3 materials (stone, earth, chalk) x 3 light levels
// (shade, mid, lit) x 2 variants. Each cell is a face seen from the front, lip at the top, foot at the bottom, and it wraps
// sideways so neighbouring tiles join without a seam. The graphics layer maps a cell onto each cliff tile of the mesh.
export const CELL = 128, COLS = 6, ROWS = 3;

function rng(seed: number) { let s = seed >>> 0 || 1; return () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; }; }

/** Flat colour, two soft layer lines, nothing else: the calm look. base = [light, dark] colour of the material. */
function flat(c: CanvasRenderingContext2D, r: () => number, top: string, bot: string, line: string) {
  const g = c.createLinearGradient(0, 0, 0, CELL); g.addColorStop(0, top); g.addColorStop(1, bot); c.fillStyle = g; c.fillRect(0, 0, CELL, CELL);
  c.strokeStyle = line; c.lineWidth = 2; c.lineCap = 'round';
  for (const y0 of [CELL * (0.38 + r() * 0.06), CELL * (0.68 + r() * 0.06)]) { const ph = r() * 6.28; c.beginPath(); for (let x = -2; x <= CELL + 2; x += 4) { const yy = y0 + Math.sin(x / CELL * 6.28 + ph) * 1.6; x === -2 ? c.moveTo(x, yy) : c.lineTo(x, yy); } c.stroke(); }
}
function stone(c: CanvasRenderingContext2D, r: () => number) { flat(c, r, '#7d7c88', '#5a5965', 'rgba(24,20,28,0.35)'); }
function earth(c: CanvasRenderingContext2D, r: () => number) { flat(c, r, '#8c6238', '#6a4627', 'rgba(36,20,8,0.35)'); }
function chalk(c: CanvasRenderingContext2D, r: () => number) { flat(c, r, '#e2dac0', '#bdb398', 'rgba(70,60,44,0.3)'); }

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
    const lip = c.createLinearGradient(0, 0, 0, 9); lip.addColorStop(0, 'rgba(255,250,215,0.5)'); lip.addColorStop(1, 'rgba(255,250,215,0)'); c.fillStyle = lip; c.fillRect(0, 0, CELL, 9);
    c.strokeStyle = 'rgba(16,12,9,0.6)'; c.lineWidth = 2; c.beginPath(); c.moveTo(0, 0.5); c.lineTo(CELL, 0.5); c.stroke();
    const foot = c.createLinearGradient(0, CELL - 22, 0, CELL); foot.addColorStop(0, 'rgba(8,6,6,0)'); foot.addColorStop(1, 'rgba(8,6,6,0.45)'); c.fillStyle = foot; c.fillRect(0, CELL - 22, CELL, 22);
    c.restore();
  }
  return cv;
}
