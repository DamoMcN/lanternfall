import { chromium } from 'playwright';
const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
const page = await browser.newPage({ viewport: { width: 1400, height: 860 } });
const errs = [];
page.on('pageerror', e => errs.push('PAGEERR ' + e.message + '\n' + e.stack));
page.on('console', m => { if (m.type() === 'error' || m.text().startsWith('SIM')) errs.push(m.type()+': ' + m.text()); });
await page.goto('file:///home/user/lw/dist/index.html');
const fac = process.argv[2] || 'L', mins = +(process.argv[3] || 10), diff = process.argv[4] || 'normal';
await page.evaluate(([f, d]) => { window.__lw.menuState.faction = f; window.__lw.menuState.seed = 7; window.__lw.menuState.difficulty = d; window.__lw.menuState.mut = { meteors: true }; }, [fac, diff]);
await page.click('#start');
await page.waitForTimeout(300);
const out = await page.evaluate(async ([mins]) => {
  const lw = window.__lw; lw.setRunning(false); const g = lw.game; const ai0 = new lw.AI(g, 0); const ai1 = lw.ai;
  const log = []; const t0 = performance.now(); let slow = 0;
  for (let step = 0; step < mins * 60 * 30; step++) {
    const a = performance.now();
    g.update(1/30); ai0.update(1/30); ai1.update(1/30);
    const d = performance.now() - a; if (d > slow) slow = d;
    if (step % (30 * 60) === 0) {
      const s = p => { const us = g.list.filter(e => !e.dead && e.owner === p && e.kind === 'unit'); const bs = g.list.filter(e => !e.dead && e.owner === p && e.kind === 'bldg'); return `P${p}(${g.players[p].faction}) t${g.players[p].tier} res ${g.players[p].res.t|0}/${g.players[p].res.o|0} sup ${g.players[p].supply}/${g.players[p].cap} units ${us.length} [${[...new Set(us.map(u=>u.key))].map(k=>k+':'+us.filter(u=>u.key===k).length).join(',')}] bldgs ${bs.length} [${[...new Set(bs.map(u=>u.key))].join(',')}] kills ${g.players[p].stats.kills}`; };
      log.push(`${(g.time/60).toFixed(1)}m ${s(0)}\n      ${s(1)}  burning ${g.burning.size} ents ${g.list.length} slowest ${slow.toFixed(1)}ms`); slow = 0;
    }
    if (g.winner >= 0) { log.push('WINNER ' + g.winner + ' at ' + (g.time/60).toFixed(1)); break; }
  }
  log.push('wall ' + ((performance.now() - t0)/1000).toFixed(1) + 's');
  lw.setRunning(true);
  return log.join('\n');
}, [mins]);
console.log(out);
await page.waitForTimeout(500);
await page.screenshot({ path: '/tmp/s_sim.png' });
console.log(errs.slice(0, 10).join('\n') || 'no errors');
await browser.close();
