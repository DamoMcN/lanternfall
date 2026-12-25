// Save/load round trip: play a few minutes, save, load, and check the loaded match is identical and keeps running.
import { chromium } from 'playwright';
const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
const page = await browser.newPage({ viewport: { width: 1400, height: 860 } });
const errs = [];
page.on('pageerror', e => errs.push('PAGEERR ' + e.message + '\n' + e.stack));
page.on('console', m => { if (m.type() === 'error') errs.push('console: ' + m.text()); });
await page.goto('file://' + process.cwd() + '/dist/index.html');
const mins = +(process.argv[2] || 4);
await page.evaluate(() => { const m = window.__lw.menuState; m.seed = 7; m.mut = { meteors: true }; m.ais = 3; });
await page.evaluate(() => window.__lw.startGame()); await page.waitForTimeout(300);
const before = await page.evaluate(async (mins) => {
  const lw = window.__lw; lw.setRunning(false); const g = lw.game; const ai0 = new lw.AI(g, 0);
  for (let i = 0; i < mins * 60 * 30; i++) { g.update(1 / 30); ai0.update(1 / 30); for (const a of lw.ais) a.update(1 / 30); }
  lw.setRunning(true);
  const ok = await lw.saveTo('slot1');
  return { ok, time: g.time, ents: g.list.length, snapLen: lw.snap().length };
}, mins);
console.log('saved', before);
await page.waitForTimeout(200);
const info = await page.evaluate(async () => { const l = await window.__lw.listSaves(); return Object.values(l).map(x => ({ slot: x.slot, kb: Math.round(x.bytes / 1024), time: x.time })); });
console.log('slots', JSON.stringify(info));
// compare the live state to the loaded state
const same = await page.evaluate(async () => {
  const lw = window.__lw; lw.setRunning(false);
  const a = lw.snap(); await lw.loadFrom('slot1'); lw.setRunning(false);
  const b = lw.snap();
  let diff = -1; if (a !== b) { for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) { diff = i; break; } }
  return { equal: a === b, la: a.length, lb: b.length, diff, ctx: diff >= 0 ? [a.slice(diff - 80, diff + 80), b.slice(diff - 80, diff + 80)] : null, time: lw.game.time };
});
console.log('roundtrip', JSON.stringify(same));
const after = await page.evaluate(() => {
  const lw = window.__lw; const g = lw.game; const t0 = g.time;
  for (let i = 0; i < 120 * 30; i++) { g.update(1 / 30); for (const a of lw.ais) a.update(1 / 30); }
  lw.setRunning(true);
  return { ran: g.time - t0, ents: g.list.length, ais: lw.ais.length };
});
console.log('after 120s', JSON.stringify(after));
await page.waitForTimeout(1500);
await page.screenshot({ path: '/tmp/s_save.png' });
console.log(errs.slice(0, 10).join('\n') || 'no errors');
await browser.close();
