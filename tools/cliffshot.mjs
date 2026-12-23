// Screenshots of cliff edges for art checks: node tools/cliffshot.mjs <outPrefix> [seed] [count] [camera turn 0-3] [dim]
// SPOTS="x,y;x,y" picks the spots by hand (to shoot the same places on two builds). Lights each spot with lamp posts so the face is seen in colour, plus one unlit (dim, explored) view.
import { chromium } from 'playwright';
const out = process.argv[2] || '/tmp/cliff', seed = +(process.argv[3] || 7), count = +(process.argv[4] || 4), rot = +(process.argv[5] || 0), dim = process.argv[6] === 'dim';
const browser = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium', args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage({ viewport: { width: 1200, height: 760 } });
const errs = []; page.on('pageerror', e => errs.push('PAGEERR ' + e.message));
await page.goto('file://' + process.cwd() + '/dist/index.html');
await page.waitForTimeout(400);
await page.evaluate((s) => { const lw = window.__lw; lw.menuState.seed = s; lw.startGame(); lw.setRunning(false); lw.game.reveal = true; lw.game.vis.fill(1); lw.game.explored.fill(1); document.getElementById('hud').style.display = 'none'; document.getElementById('msgs').style.display = 'none'; }, seed);
await page.waitForFunction(() => window.__lw.R.gpu, null, { timeout: 20000 }).catch(() => errs.push('no gpu'));
const spots = process.env.SPOTS ? process.env.SPOTS.split(';').map(t => { const [x, y] = t.split(',').map(Number); return { x, y }; }) : await page.evaluate((count) => {
  const lw = window.__lw, g = lw.game, N = Math.sqrt(g.cliffMask.length), s = g.starts[0];
  const c = []; for (let i = 0; i < N * N; i++) if (g.cliffMask[i]) { const x = i % N, y = (i / N) | 0, d = Math.hypot(x - s.x, y - s.y); c.push({ x, y, d }); }
  c.sort((a, b) => a.d - b.d); const pick = [];
  for (const p of c) { if (pick.length >= count) break; if (pick.some(q => Math.hypot(q.x - p.x, q.y - p.y) < 25)) continue; pick.push(p); }
  return pick;
}, count);
for (const [k, p] of spots.entries()) {
  await page.evaluate(({ p, lit, rot }) => {
    const lw = window.__lw, g = lw.game, N = Math.sqrt(g.cliffMask.length);
    if (lit && !g._lit?.[p.x + ',' + p.y]) { (g._lit ||= {})[p.x + ',' + p.y] = 1;
      for (const [ox, oy] of [[-5, -5], [5, 5], [-5, 5], [5, -5], [0, 0]]) { let x = p.x + ox, y = p.y + oy; for (let r = 0; r < 4 && g.cliffMask[y * N + x]; r++) { x++; y--; } try { g.placeBuilding(0, 'lamppost', x, y, true); } catch (e) {} }
      g.computeLight?.(); }
    lw.R.cam.zoom = 1; lw.R.cam.rot = rot; for (let s = 0; s < 40; s++) lw.R.cam.step(1); lw.R.cam.centerOn(p.x, p.y); lw.R.lastLightT = -1; lw.R.draw?.(0.016);
  }, { p, lit: !dim, rot });
  await page.waitForTimeout(700);
  await page.screenshot({ path: `${out}-${k}.png` });
}
console.log(JSON.stringify(spots), errs.join('\n') || 'no errors');
await browser.close();
