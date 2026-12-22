// Calm cliff faces for the ground mesh. One atlas holds every look: 3 materials (stone, earth, chalk) x 3 light levels
// (shade, mid, lit) x 2 variants. Each cell is a face seen from the front, lip at the top, foot at the bottom, and it wraps
// sideways so neighbouring tiles join without a seam. The graphics layer maps a cell onto each cliff tile of the mesh.
export const CELL = 128, COLS = 1, ROWS = 3;

function rng(seed: number) { let s = seed >>> 0 || 1; return () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; }; }

/** One row per material (0 stone, 1 earth, 2 chalk). Across: how much light the face gets, shade (left) to lit (right).
 *  Down: from the lip at the top to the foot at the bottom. The graphics layer picks both per VERTEX, so the colour flows
 *  smoothly along a whole cliff and over every tile joint: one face, not a row of separate planks. */
const MATS: { shade: string; lit: string; lip: string }[] = [
  { shade: '#4a4955', lit: '#8a8995', lip: 'rgba(240,238,255,0.55)' },
  { shade: '#5a3a20', lit: '#9a6c3e', lip: 'rgba(255,230,170,0.5)' },
  { shade: '#a39a82', lit: '#ece4ca', lip: 'rgba(255,255,235,0.6)' },
];
export function makeCliffAtlas(): HTMLCanvasElement {
  const cv = document.createElement('canvas'); cv.width = CELL * COLS; cv.height = CELL * ROWS; const c = cv.getContext('2d')!;
  for (let row = 0; row < ROWS; row++) {
    const m = MATS[row]; c.save(); c.translate(0, row * CELL); c.beginPath(); c.rect(0, 0, CELL, CELL); c.clip();
    const g = c.createLinearGradient(0, 0, CELL, 0); g.addColorStop(0, m.shade); g.addColorStop(1, m.lit); c.fillStyle = g; c.fillRect(0, 0, CELL, CELL);
    const lip = c.createLinearGradient(0, 0, 0, CELL * 0.16); lip.addColorStop(0, m.lip); lip.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = lip; c.fillRect(0, 0, CELL, CELL * 0.16);
    const foot = c.createLinearGradient(0, CELL * 0.62, 0, CELL); foot.addColorStop(0, 'rgba(10,8,8,0)'); foot.addColorStop(1, 'rgba(10,8,8,0.5)'); c.fillStyle = foot; c.fillRect(0, CELL * 0.62, CELL, CELL * 0.38);
    c.restore();
  }
  return cv;
}
