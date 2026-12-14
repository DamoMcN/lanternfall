import { chromium } from 'playwright';
const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
const page = await browser.newPage();
page.on('pageerror', e => console.log('PAGEERR ' + e.message));
await page.goto('file:///home/user/lw/dist/index.html');
for (const d of ['easy', 'normal', 'hard']) {
  await page.evaluate((d) => { window.__lw.menuState.faction = 'L'; window.__lw.menuState.seed = 7; window.__lw.menuState.difficulty = d; window.__lw.menuState.mut = {}; window.__lw.startGame(); }, d);
  const r = await page.evaluate(() => { const lw = window.__lw, g = lw.game; lw.setRunning(false); let first = -1;
    for (let i = 0; i < 40 * 60 * 30; i++) { g.update(1/30); lw.ai.update(1/30); if (first < 0 && g.players[0].stats.lost > 0) first = g.time; if (g.winner >= 0) break; }
    return `first loss ${(first/60).toFixed(1)}m, end ${(g.time/60).toFixed(1)}m winner ${g.winner}`; });
  console.log(d, r);
}
await browser.close();
