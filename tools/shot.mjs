import { chromium } from 'playwright';
const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox','--autoplay-policy=no-user-gesture-required'] });
const page = await browser.newPage({ viewport: { width: 1400, height: 860 } });
const errs = [];
page.on('pageerror', e => errs.push('PAGEERR ' + e.message + '\n' + e.stack));
page.on('console', m => { if (m.type() === 'error') errs.push('CONSOLE ' + m.text()); });
await page.goto('file:///home/user/lw/dist/index.html');
await page.waitForTimeout(500);
await page.screenshot({ path: '/tmp/s_menu.png' });
const fac = process.argv[2] || 'L';
await page.evaluate((f) => { window.__lw.menuState.faction = f; window.__lw.menuState.seed = 7; }, fac);
await page.click('#start');
await page.waitForTimeout(1500);
await page.screenshot({ path: '/tmp/s_game.png' });
// fast-forward simulation
const simSecs = +(process.argv[3] || 0);
if (simSecs) {
  const res = await page.evaluate((secs) => {
    const lw = window.__lw; const g = lw.game; const t0 = performance.now();
    // simulate AI for both sides
    return { ok: true };
  }, simSecs);
}
console.log(errs.join('\n') || 'no errors');
await browser.close();
