// Rock texture for the vertical cliff walls (cliffwall.ts, gpu.ts wallGeom): drawn upright, in the Ink & Ember style, so the wall
// reads as a real rock face instead of the ground picture stretched down it. One canvas holds ROCK_MAT materials x ROCK_SHADES light
// levels as horizontal strips; each strip repeats left to right along a wall, top of the strip = top of the wall.
export const ROCK_W = 512, ROCK_STRIP = 96, ROCK_MAT = 3, ROCK_SHADES = 4;
/** base colours: stone (high hills), earth bluff, chalk (low ground) */
const BASE: [number, number, number][] = [[84, 82, 84], [92, 80, 70], [150, 146, 134]];

export function makeRockWall(): HTMLCanvasElement {
  const cv = document.createElement('canvas'); cv.width = ROCK_W; cv.height = ROCK_STRIP * ROCK_MAT * ROCK_SHADES;
  const c = cv.getContext('2d')!;
  let sd = 1234567; const rnd = () => ((sd = (Math.imul(sd, 1103515245) + 12345) >>> 0) / 4294967296);
  // one shared layout so every material and light level lines up: an irregular grid of broken rock blocks (jittered corners,
  // rows of uneven height, wrapping left to right), plus a few long cracks
  const GX = 11, GY = 4, P: [number, number][][] = [];
  const rowY = [0, 0.22 + rnd() * 0.08, 0.5 + rnd() * 0.1, 0.76 + rnd() * 0.08, 1];
  for (let j = 0; j <= GY; j++) { const row: [number, number][] = []; for (let i = 0; i < GX; i++) row.push([(i + (j && j < GY ? (rnd() - 0.5) * 0.7 : 0) + (j % 2) * 0.5) / GX, rowY[j] + (j && j < GY ? (rnd() - 0.5) * 0.12 : 0)]); P.push(row); }
  const tones = Array.from({ length: GX * GY }, () => rnd());
  const cracks = Array.from({ length: 14 }, () => ({ x: rnd() * ROCK_W, y: rnd() * 0.4, len: 0.3 + rnd() * 0.5, lean: (rnd() - 0.5) * 14 }));
  for (let m = 0; m < ROCK_MAT; m++) for (let s = 0; s < ROCK_SHADES; s++) {
    const y0 = (m * ROCK_SHADES + s) * ROCK_STRIP, H = ROCK_STRIP, lit = 0.62 + 0.18 * s; // shade 0 = facing away from the light
    const [br, bg, bb] = BASE[m];
    const col = (k: number, a = 1) => `rgba(${Math.round(br * k * lit)},${Math.round(bg * k * lit)},${Math.round(bb * k * lit)},${a})`;
    // body: lit near the top, deepening towards the foot
    const gr = c.createLinearGradient(0, y0, 0, y0 + H); gr.addColorStop(0, col(1.18)); gr.addColorStop(0.25, col(1.0)); gr.addColorStop(1, col(0.48));
    c.fillStyle = gr; c.fillRect(0, y0, ROCK_W, H);
    c.save(); c.beginPath(); c.rect(0, y0, ROCK_W, H); c.clip();
    // rock blocks: each a slightly different tone, its top and left edges lit, an ink line on its lower and right edges
    for (let j = 0; j < GY; j++) for (let i = 0; i < GX; i++) for (const ox of [-ROCK_W, 0, ROCK_W]) {
      const a = P[j][i], b = P[j][(i + 1) % GX], d = P[j + 1][i], e = P[j + 1][(i + 1) % GX];
      const X = (p: [number, number], wrap: boolean) => (p[0] + (wrap ? 1 : 0)) * ROCK_W + ox, Y = (p: [number, number]) => y0 + p[1] * H;
      const wb = i + 1 >= GX, ax = X(a, false), bx = X(b, wb), dx = X(d, false), ex = X(e, wb);
      c.beginPath(); c.moveTo(ax, Y(a)); c.lineTo(bx, Y(b)); c.lineTo(ex, Y(e)); c.lineTo(dx, Y(d)); c.closePath();
      c.fillStyle = col(0.8 + tones[j * GX + i] * 0.42, 0.55); c.fill();
      c.lineWidth = 2; c.strokeStyle = col(1.45, 0.55); c.beginPath(); c.moveTo(dx + 1, Y(d) - 1); c.lineTo(ax + 1, Y(a) + 1); c.lineTo(bx - 1, Y(b) + 1); c.stroke();
      c.lineWidth = 1.6; c.strokeStyle = 'rgba(16,12,10,0.75)'; c.beginPath(); c.moveTo(bx, Y(b)); c.lineTo(ex, Y(e)); c.lineTo(dx, Y(d)); c.stroke();
    }
    // a few long cracks
    c.strokeStyle = 'rgba(16,12,10,0.55)'; c.lineWidth = 1.2; c.lineCap = 'round';
    for (const k of cracks) for (const xx of [k.x, k.x - ROCK_W, k.x + ROCK_W]) { c.beginPath(); c.moveTo(xx, y0 + k.y * H); c.lineTo(xx + k.lean * 0.4, y0 + (k.y + k.len * 0.5) * H); c.lineTo(xx + k.lean, y0 + Math.min(1, k.y + k.len) * H); c.stroke(); }
    // grain
    for (let i = 0; i < 1400; i++) { const x = rnd() * ROCK_W, y = y0 + rnd() * H; c.fillStyle = rnd() < 0.5 ? 'rgba(16,12,10,0.25)' : col(1.4, 0.25); c.fillRect(x, y, 1.5, 1.5); }
    // a grassy lip at the very top, and the foot sinking into shadow
    c.fillStyle = 'rgba(70,96,40,0.55)'; for (let x = 0; x < ROCK_W; x += 3) { const h = 2 + ((x * 7919) % 5); c.fillRect(x, y0, 3, h); }
    const fg = c.createLinearGradient(0, y0 + H * 0.8, 0, y0 + H); fg.addColorStop(0, 'rgba(14,10,8,0)'); fg.addColorStop(1, 'rgba(14,10,8,0.55)'); c.fillStyle = fg; c.fillRect(0, y0 + H * 0.8, ROCK_W, H * 0.2);
    c.restore();
  }
  return cv;
}
