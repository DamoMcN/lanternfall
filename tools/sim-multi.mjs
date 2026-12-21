// Headless AI-vs-AI match with several AIs. Usage: node tools/sim-multi.mjs <ais 1-3> <minutes> [difficulty] [teams 0|1] [size] [seed]
// Player 0 (you) is driven by an AI too. Needs dist/index.html (node build.mjs) and Playwright's chromium.
import { chromium } from 'playwright';
import { fileURLToPath } from 'url';
const html = fileURLToPath(new URL('../dist/index.html', import.meta.url));
const [ais = 3, mins = 10, diff = 'normal', teams = 0, size = 'medium', seed = 7] = process.argv.slice(2).map((v, i) => i === 2 || i === 4 ? v : +v);
const browser = await chromium.launch({ executablePath: process.env.CHROME || undefined, args: ['--no-sandbox', '--use-gl=swiftshader'] });
const page = await browser.newPage({ viewport: { width: 1400, height: 860 } });
const errs = [];
page.on('pageerror', e => errs.push('PAGEERR ' + e.message + '\n' + e.stack));
page.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
await page.goto('file://' + html);
await page.evaluate(([a, t, d, sz, sd]) => { const m = window.__lw.menuState; m.ais = a; m.teams = !!t; m.difficulty = d; m.size = sz; m.seed = sd; m.mut = {}; }, [ais, teams, diff, size, seed]);
await page.evaluate(() => document.getElementById('start').click());
await page.waitForTimeout(300);
const out = await page.evaluate(async ([mins]) => {
  const lw = window.__lw; lw.setRunning(false); const g = lw.game; const all = [new lw.AI(g, 0), ...lw.ais];
  const log = [`pids ${g.pids} teams ${g.pids.map(p => g.players[p].team)} starts ${g.pids.map(p => g.starts[p].x + ',' + g.starts[p].y).join(' | ')}`];
  const ev = []; const old = g.onEvent; g.onEvent = (t, d) => { if (t === 'eliminated' || t === 'gameover') ev.push(`${(g.time / 60).toFixed(1)}m ${t} ${JSON.stringify(d)}`); old(t, d); };
  for (let step = 0; step < mins * 60 * 30; step++) {
    g.update(1 / 30); for (const a of all) a.update(1 / 30);
    if (step % (30 * 120) === 0) log.push((g.time / 60).toFixed(0) + 'm ' + g.pids.map(p => { const us = g.list.filter(e => !e.dead && e.owner === p && e.kind === 'unit'); const bs = g.list.filter(e => !e.dead && e.owner === p && e.kind === 'bldg'); return `P${p}${g.players[p].alive ? '' : 'x'} u${us.length} b${bs.length} k${g.players[p].stats.kills} f${all.find(a => a.me === p)?.focus}`; }).join('  '));
    if (g.winner >= 0) { log.push('WINNER ' + g.winner + ' at ' + (g.time / 60).toFixed(1) + 'm'); break; }
  }
  return log.concat(ev).join('\n');
}, [mins]);
console.log(out);
console.log(errs.slice(0, 10).join('\n') || 'no errors');
await browser.close();
