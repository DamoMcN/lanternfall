import { chromium } from 'playwright';
const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
const page = await browser.newPage({ viewport: { width: 1400, height: 860 } });
const errs = []; page.on('pageerror', e => { errs.push(e.message); console.log('PAGEERR ' + e.message); });
await page.goto('file:///home/user/lw/dist/index.html');
await page.evaluate(() => { window.__lw.menuState.faction = 'L'; window.__lw.menuState.seed = 7; });
await page.click('#start'); await page.waitForTimeout(500);
// find a dense forest patch near the human start, put a kite there
const setup = await page.evaluate(() => {
  const g = window.__lw.game, R = window.__lw.R, N = 128; const s = g.starts[0];
  let best = null, bs = 0;
  for (let y = 8; y < N - 8; y++) for (let x = 8; x < N - 8; x++) { if (Math.hypot(x - s.x, y - s.y) > 30) continue; let c = 0; for (let dy = -4; dy <= 4; dy++) for (let dx = -4; dx <= 4; dx++) if (g.trees[(y + dy) * N + x + dx] > 0) c++; if (c > bs) { bs = c; best = [x, y]; } }
  const k = g.spawnUnit(0, 'kitelight', best[0] + 0.5, best[1] + 0.5);
  R.selection.clear(); R.selection.add(k.id); R.cam.centerOn(best[0], best[1]);
  return { best, bs, kid: k.id };
});
console.log('forest', setup);
await page.waitForTimeout(300);
await page.keyboard.press('g'); await page.waitForTimeout(200);
const [bx, by] = setup.best;
// vertical (in world) line at x = bx+1 from by-7 to by+7
const p0 = await page.evaluate(([x, y]) => window.__lw.R.cam.toScreen(x, y), [bx + 1.5, by - 6.5]);
const p1 = await page.evaluate(([x, y]) => window.__lw.R.cam.toScreen(x, y), [bx + 1.5, by + 7.5]);
await page.mouse.move(p0[0], p0[1]); await page.mouse.down();
await page.mouse.move(p1[0], p1[1], { steps: 8 }); await page.waitForTimeout(200);
await page.screenshot({ path: '/tmp/fb1.png' });
await page.mouse.up(); await page.waitForTimeout(300);
const r = await page.evaluate(() => { const g = window.__lw.game; const k = g.list.find(e => e.key === 'kitelight' && e.owner === 0); return { tiles: g.fbTiles.size, cd: k.fbCd, targeting: window.__lw.R.targeting }; });
console.log('after drag', r);
// ignite west of line and run sim forward
const res = await page.evaluate(([bx, by]) => {
  const g = window.__lw.game, N = 128; g.mut.wildfire = true;
  const before = new Map(); for (let y = by - 5; y <= by + 5; y++) for (let x = bx + 2; x < bx + 8; x++) before.set(y * N + x, g.burnt[y * N + x]);
  for (let y = by - 5; y <= by + 5; y++) { const i = y * N + bx - 1; if (g.trees[i] > 0) { g.fire[i] = 1; g.burning.add(i); } }
  let crossed = 0, westBurnt = 0;
  for (let s = 0; s < 30 * 90; s++) { g.step ? g.step(1 / 30) : g.update(1 / 30); }
  for (let y = by - 5; y <= by + 5; y++) for (let x = bx + 2; x < bx + 8; x++) { const i = y * N + x; if (g.fire[i] > 0 || g.burnt[i] !== before.get(i)) crossed++; }
  for (let y = by - 5; y <= by + 5; y++) for (let x = bx - 6; x <= bx; x++) { const i = y * N + x; if (g.fire[i] > 0 || g.burnt?.[i]) westBurnt++; }
  let map=''; for (let y = by - 12; y <= by + 12; y++) { for (let x = bx - 8; x <= bx + 10; x++) { const i=y*N+x; map += g.firebreak[i]>0?'#':(g.burnt[i]===1&&!(before.has(i)&&before.get(i)===1)?'x':(g.trees[i]>0?'T':'.')); } map+='\n'; }
  return { map, lineTiles: [...g.fbTiles].map(i=>[i%N,(i/N)|0]).join(' '), crossed, westBurnt, fbtiles: g.fbTiles.size, burning: g.burning.size, hasStep: !!g.step, hasBurnt: !!g.burnt };
}, setup.best);
console.log('fire test', res);
await page.screenshot({ path: '/tmp/fb2.png' });
console.log('errors', errs.length);
await browser.close();
