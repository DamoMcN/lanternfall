import { chromium } from 'playwright';
const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
const page = await browser.newPage();
page.on('pageerror', e => console.log('PAGEERR ' + e.message));
await page.goto('file:///home/user/lw/dist/index.html');
await page.click('#start'); await page.waitForTimeout(300);
for (const diag of [false, true]) {
const r = await page.evaluate((diag) => {
  const g = window.__lw.game, N = 128; g.mut.wildfire = true; window.__lw.setRunning?.(false);
  // synthetic forest block 60..80 x 60..80
  for (let y = 50; y < 90; y++) for (let x = 50; x < 90; x++) { const i = y * N + x; g.trees[i] = 0; g.fire[i] = 0; g.burning.delete(i); }
  for (let y = 60; y < 80; y++) for (let x = 60; x < 80; x++) { const i = y * N + x; g.trees[i] = 100; g.burnt[i] = 0; }
  // line: straight x=70 or diagonal from (60,60)->(79,79) via fbLine
  const tiles = diag ? g.fbLine(58, 58.5, 81, 81.5, 60) : g.fbLine(70.5, 58.5, 70.5, 81.5, 30);
  for (const i of tiles) { g.firebreak[i] = 180; g.fbTiles.add(i); }
  // ignite one side
  const ig = diag ? [65 * N + 75] : [70 * N + 62];
  for (const i of ig) { g.fire[i] = 1; g.burning.add(i); }
  for (let s = 0; s < 30 * 150; s++) g.updateFire ? g.updateFire(1 / 30) : 0;
  let a = 0, b = 0;
  for (let y = 60; y < 80; y++) for (let x = 60; x < 80; x++) { const i = y * N + x; if (g.firebreak[i] > 0) continue; const burned = g.trees[i] < 100; const side = diag ? (x > y) : (x < 70); if (burned) side ? a++ : b++; }
  for (const i of tiles) { g.firebreak[i] = 0; g.fbTiles.delete(i); }
  return { igniteSideBurned: a, otherSideBurned: b, hasUF: !!g.updateFire };
}, diag);
console.log(diag ? 'diagonal' : 'straight', r);
}
await browser.close();
