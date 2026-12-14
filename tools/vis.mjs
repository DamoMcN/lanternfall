import { chromium } from 'playwright';
const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
const page = await browser.newPage({ viewport: { width: 1400, height: 860 } });
page.on('pageerror', e => console.log('PAGEERR ' + e.message + '\n' + e.stack));
await page.goto('file:///home/user/lw/dist/index.html');
const fac = process.argv[2] || 'L', mins = +(process.argv[3] || 8);
await page.evaluate((f) => { window.__lw.menuState.faction = f; window.__lw.menuState.seed = 7; window.__lw.menuState.mut = {}; }, fac);
await page.click('#start');
await page.waitForTimeout(300);
const info = await page.evaluate((mins) => {
  const lw = window.__lw; lw.setRunning(false); const g = lw.game; const ai0 = new lw.AI(g, 0); const ai1 = lw.ai;
  for (let step = 0; step < mins * 60 * 30; step++) { g.update(1/30); ai0.update(1/30); ai1.update(1/30); if (g.winner >= 0) break; }
  g.explored.fill(1);
  lw.setRunning(true);
  // find biggest fight: unit of p0 with most enemies near
  let best = null, bv = 0;
  for (const e of g.list) if (!e.dead && e.kind === 'unit' && e.owner === 0 && !e.u.worker) { let v = 0; g.near(e.x, e.y, 8, o => { if (o.owner === 1) v++; }); if (v > bv) { bv = v; best = e; } }
  const s = g.starts[0];
  window.__spots = { fight: best ? [best.x, best.y] : null, base: [s.x + 2, s.y + 2], ebase: [g.starts[1].x, g.starts[1].y] };
  return JSON.stringify(window.__spots) + ' time ' + g.time.toFixed(0) + ' event ' + (g.event?.kind || '-');
}, mins);
console.log(info);
for (const k of ['base', 'fight', 'ebase']) {
  const ok = await page.evaluate((k) => { const p = window.__spots[k]; if (!p) return false; window.__lw.R.cam.centerOn(p[0], p[1]); const g = window.__lw.game; g.computeVis(); return true; }, k);
  if (!ok) continue;
  await page.waitForTimeout(400);
  await page.screenshot({ path: `/tmp/v_${k}.png` });
}
await browser.close();
