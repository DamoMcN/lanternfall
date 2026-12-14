import { chromium } from 'playwright';
const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
const page = await browser.newPage({ viewport: { width: 1600, height: 900 } });
await page.goto('file:///home/user/lw/dist/index.html');
await page.evaluate(() => { window.__lw.menuState.faction = 'L'; window.__lw.menuState.seed = 7; });
await page.click('#start'); await page.waitForTimeout(300);
const r = await page.evaluate(() => { const lw = window.__lw, g = lw.game, R = lw.R; lw.setRunning(false); const a0 = new lw.AI(g, 0);
  for (let i = 0; i < 10 * 60 * 30; i++) { g.update(1/30); a0.update(1/30); lw.ai.update(1/30); }
  g.explored.fill(1);
  const out = [];
  for (const z of [1, 0.5]) { R.cam.zoom = z; const s = g.starts[0]; R.cam.centerOn(s.x + 4, s.y + 4); const t0 = performance.now(); for (let k = 0; k < 20; k++) R.draw(1/60); out.push('zoom ' + z + ': ' + ((performance.now() - t0) / 20).toFixed(1) + 'ms/frame'); }
  return out.join(' | ') + ' ents ' + g.list.length; });
console.log(r); await browser.close();
