import { chromium } from 'playwright';
const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
const page = await browser.newPage({ viewport: { width: 1400, height: 860 } });
page.on('pageerror', e => console.log('PAGEERR ' + e.message + '\n' + e.stack));
await page.goto('file:///home/user/lw/dist/index.html');
await page.evaluate(() => { window.__lw.menuState.faction = 'L'; window.__lw.menuState.seed = 7; });
await page.click('#start'); await page.waitForTimeout(500);
// find screen positions of workers
const pos = await page.evaluate(() => { const g = window.__lw.game, R = window.__lw.R; return g.list.filter(e => e.owner === 0 && e.u?.worker).map(e => R.cam.toScreen(e.x, e.y)); });
const xs = pos.map(p => p[0]), ys = pos.map(p => p[1]);
await page.mouse.move(Math.min(...xs) - 20, Math.min(...ys) - 40); await page.mouse.down();
await page.mouse.move(Math.max(...xs) + 20, Math.max(...ys) + 20, { steps: 5 }); await page.mouse.up();
await page.waitForTimeout(400);
await page.screenshot({ path: '/tmp/u1.png' });
await page.keyboard.press('w'); // cottage
await page.mouse.move(560, 560, { steps: 3 }); await page.waitForTimeout(300);
await page.screenshot({ path: '/tmp/u2.png' });
await page.mouse.click(560, 560); await page.waitForTimeout(300);
const r = await page.evaluate(() => { const g = window.__lw.game; return g.list.filter(e => e.kind === 'bldg' && e.owner === 0).map(b => b.key + ':' + b.built).join(','); });
console.log('buildings', r);
// select HQ and train
const hq = await page.evaluate(() => { const g = window.__lw.game, R = window.__lw.R; const b = g.list.find(e => e.key === 'beacon'); return R.cam.toScreen(b.x, b.y); });
await page.mouse.click(hq[0], hq[1] - 20); await page.waitForTimeout(400);
await page.keyboard.press('q'); await page.keyboard.press('q'); await page.waitForTimeout(400);
await page.screenshot({ path: '/tmp/u3.png' });
const q = await page.evaluate(() => { const g = window.__lw.game; const b = g.list.find(e => e.key === 'beacon'); return JSON.stringify(b.prod) + ' sel ' + [...window.__lw.R.selection].join(','); });
console.log('queue', q);
await browser.close();
