import { chromium } from 'playwright';
const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
const page = await browser.newPage({ viewport: { width: 1400, height: 860 } });
page.on('pageerror', e => console.log('PAGEERR ' + e.message + '\n' + e.stack));
await page.goto('file:///home/user/lw/dist/index.html');
await page.evaluate(() => { window.__lw.menuState.faction = 'L'; window.__lw.menuState.seed = 7; window.__lw.menuState.mut = {}; });
await page.click('#start');
await page.waitForTimeout(300);
const out = await page.evaluate((process_mins) => {
  const lw = window.__lw; lw.setRunning(false); const g = lw.game; const ai0 = new lw.AI(g, 0); const ai1 = lw.ai;
  const log = [];
  for (let step = 0; step < (+process_mins) * 60 * 30; step++) {
    g.update(1/30); ai0.update(1/30); ai1.update(1/30);
    if (step % (30 * 60) === 0 && g.time > 300) {
      for (const p of [0,1]) {
        const ws = g.list.filter(e => !e.dead && e.owner === p && e.u?.worker);
        const st = {}; for (const w of ws) { const k = w.order.type + (w.order.target ? 'S' : w.order.tile ? 'T' : '') + (w.path && w.path.length ? '+p' : ''); st[k] = (st[k]||0)+1; }
        const seeps = g.list.filter(r=>!r.dead&&r.kind==='res').length; const hq=g.list.find(b=>!b.dead&&b.owner===p&&b.b?.role==='hq'); const ss = hq? lw.ai.nearestSafeSeep.call({g, p: g.players[p]}, hq):null;
        log.push(`seeps ${seeps} near ${ss?Math.hypot(ss.x-hq.x,ss.y-hq.y).toFixed(0):'none'} ${(g.time/60).toFixed(1)} P${p} gathered ${g.players[p].stats.gathered|0} res ${g.players[p].res.t|0}/${g.players[p].res.o|0} ${JSON.stringify(st)} carry ${ws.map(w=>w.carry||0).join(',')}`);
      }
    }
  }
  return log.join('\n');
}, 12);
console.log(out);
await browser.close();
