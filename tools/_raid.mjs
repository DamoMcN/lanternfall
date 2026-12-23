import { chromium } from 'playwright';
const [ais, mins, diff, teams, size, seed] = process.argv.slice(2).map((v, i) => i === 2 || i === 4 ? v : +v);
const browser = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium', args: ['--no-sandbox'] });
const page = await browser.newPage({ viewport: { width: 1400, height: 860 } }); const errs = [];
page.on('pageerror', e => errs.push('PAGEERR ' + e.message));
await page.goto('file:///home/user/lanternfall/dist/index.html?canvas');
await page.evaluate(([a, t, d, sz, sd]) => { const m = window.__lw.menuState; m.ais = a; m.teams = !!t; m.difficulty = d; m.size = sz; m.seed = sd; m.mut = {}; }, [ais, teams, diff, size, seed]);
await page.evaluate(() => document.getElementById('start').click()); await page.waitForTimeout(300);
const out = await page.evaluate(async ([mins]) => {
  const lw = window.__lw; lw.setRunning(false); const g = lw.game; const all = [new lw.AI(g, 0), ...lw.ais]; const D = g.dark; const log = []; const per = {};
  const N = Math.round(Math.sqrt(g.terrain.length)); let pings = 0; const pp = lw.R.pings; const op = pp.push.bind(pp); pp.push = (...a) => { if (a[0].c === '#3ff0d8') pings++; return op(...a); };
  const lab = () => g.regions('ground');
  const old = g.onEvent; g.onEvent = (t, d) => { old(t, d); if (t === 'swarmraid' && D.pending) { const r = D.pending[D.pending.length - 1]; const ii = Math.floor(r.sy) * N + Math.floor(r.sx);
      per[d.owner] = (per[d.owner] || 0) + 1;
      log.push(`${(g.time / 60).toFixed(1)}m raid P${d.owner} n=${r.n} thr=${D.threat().toFixed(2)} heat=${D.heat.toFixed(2)} light=${g.eff[ii].toFixed(2)} humanVis=${g.vis[ii]} pinged=${pings} pending=${D.pending.length} swarm=${D.swarmCount()}`); pings = 0; }
    if (t === 'eliminated') log.push((g.time / 60).toFixed(1) + 'm eliminated ' + d.owner); if (t === 'swarmrise') log.push((g.time / 60).toFixed(1) + 'm BLOOD MOON'); if (t === 'watcherspot' || t === 'watcherreport') log.push((g.time / 60).toFixed(1) + 'm ' + t + ' P' + d.owner + ' pinged=' + pings + ' swarm=' + D.swarmCount()); if (t === 'watcherreport') pings = 0; };
  const sp = D.spawnRaid ? D.spawnRaid.bind(D) : null; if (sp) D.spawnRaid = r => { const c0 = D.swarmCount(); sp(r); const got = D.swarmCount() - c0; if (got < r.n * 0.7) log.push(`   arrival P${r.owner}: only ${got} of ${r.n} spawned (swarm ${D.swarmCount()}/360)`); };
  let mx = 0;
  for (let step = 0; step < mins * 60 * 30; step++) { g.update(1 / 30); for (const a of all) a.update(1 / 30); if (step % 300 === 0) { mx = Math.max(mx, D.swarmCount()); if (g.watchers) for (const w of g.watchers.list) { const e = g.get(w.id); w._mx = Math.max(w._mx || 0, g.time - (w._t0 ??= g.time)); } } if (g.winner >= 0) { log.push('WINNER ' + g.winner + ' ' + (g.time / 60).toFixed(1)); break; } }
  log.push('raids per player: ' + JSON.stringify(per) + ' max swarm ' + mx + ' | end ' + (g.time / 60).toFixed(1) + 'm ' + g.pids.map(p => 'P' + p + (g.players[p].alive ? '' : 'x') + ' b' + g.list.filter(e => !e.dead && e.owner === p && e.kind === 'bldg').length).join(' '));
  return log.join('\n');
}, [mins]);
console.log(out); console.log(errs.slice(0, 5).join('\n') || 'no errors'); await browser.close();
