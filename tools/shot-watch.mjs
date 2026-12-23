// Screenshots of the take-two Watch art in game: units, then every building. Usage: node tools/shot-watch.mjs [dist/index.html] [outprefix]
import { createRequire } from 'module';
const { chromium } = createRequire(import.meta.url)('playwright');
const file = process.argv[2] || 'dist/index.html', pre = process.argv[3] || '/tmp/ww';
const b = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium', args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await b.newPage({ viewport: { width: 1400, height: 860 } });
page.on('pageerror', e => console.log('PAGEERR ' + e.message));
page.on('console', m => { if (m.type() === 'error') console.log('CONSOLE ' + m.text()); });
await page.goto('file://' + (file.startsWith('/') ? file : process.cwd() + '/' + file));
await page.evaluate(() => { window.__lw.menuState.faction = 'L'; window.__lw.menuState.seed = 7; });
await page.evaluate(() => document.getElementById('start').click()); await page.waitForTimeout(800);
const shot = async (n, w = 700) => { await page.waitForTimeout(w); await page.screenshot({ path: `${pre}_${n}.png` }); };
const info = await page.evaluate(() => { const g = window.__lw.game, R = window.__lw.R; g.explored.fill(1); const h = g.list.find(e => e.key === 'beacon' && e.owner === 0); window.__hq = [h.x, h.y]; return [h.x, h.y]; });
console.log('hq', info);
await page.evaluate(() => { // clear a test lawn: no trees, rocks or water in a block around the HQ
  const g = window.__lw.game, [hx, hy] = window.__hq, N = Math.sqrt(g.terrain.length);
  for (let y = Math.floor(hy) - 30; y < hy + 30; y++) for (let x = Math.floor(hx) - 40; x < hx + 40; x++) { const i = y * N + x; if (x < 0 || y < 0 || x >= N || y >= N) continue; if (!g.occ[i]) { g.terrain[i] = 0; g.trees[i] = 0; } }
  g.list.forEach(e => { if (e.kind !== 'unit' && e.kind !== 'bldg' && Math.abs(e.x - hx) < 42 && Math.abs(e.y - hy) < 32) e.dead = true; });
});
await page.evaluate(() => {
  const g = window.__lw.game, R = window.__lw.R, [hx, hy] = window.__hq; const x = hx + 2, y = hy + 8; R.cam.centerOn(x, y);
  const keys = ['wickling', 'lampguard', 'warden', 'witchbreaker', 'scout', 'glassbow', 'lensbow', 'arbalester', 'pitchthrower', 'medic', 'porter', 'wickrunner', 'hearthporter', 'lightbearer', 'lighthold', 'lampfather', 'brazier', 'sunmortar', 'wick'];
  keys.forEach((k, i) => g.spawnUnit(0, k, x - 5 + (i % 7) * 1.6, y - 2 + Math.floor(i / 7) * 2.2));
  g.computeLight(); g.computeVis(); for (let i = 0; i < 5; i++) g.update(1 / 30);
});
await shot('units');
await page.evaluate(() => { const R = window.__lw.R; R.cam.zoom = 2.6; R.cam.centerOn(window.__hq[0] + 3, window.__hq[1] + 8); });
await shot('units_zoom');
await page.evaluate(() => { const g = window.__lw.game; g.list.filter(e => e.kind === 'unit' && e.owner === 0 && !e.u.worker).forEach(e => e.atkAnim = 1); });
await shot('units_attack', 250);
const groups = [
  ['hq', [['beacon', 1], ['beacon', 2], ['beacon', 3]], 8, 1.0],
  ['small', [['cottage', 1], ['cottage', 2], ['cottage', 3], ['watchtower', 1], ['watchtower', 2], ['watchtower', 3], ['lamppost', 1], ['lamppost', 2], ['lamppost', 3]], 4, 1.15],
  ['mil', [['barracks'], ['lodge'], ['stables'], ['infirmary'], ['cistern']], 5, 1.15],
  ['eco', [['farm'], ['lumbercamp'], ['rendery'], ['mine'], ['tavern']], 5, 1.15],
  ['civic', [['chapel'], ['hearthhall'], ['dockyard'], ['aerie'], ['foundry'], ['sunforge']], 5, 1.0],
];
await page.evaluate(() => { const g = window.__lw.game; g.list.filter(e => e.kind === 'unit' && e.owner === 0).forEach(e => e.dead = true); });
let row = 0;
for (const [name, items, step, zoom] of groups) {
  await page.evaluate(([items, step, zoom, row]) => {
    const g = window.__lw.game, R = window.__lw.R, [hx, hy] = window.__hq; const by = Math.round(hy) - 24 + row * 9, bx = Math.round(hx) - 36;
    items.forEach(([k, lv], i) => { const e = g.placeBuilding(0, k, bx + i * step, by, true); if (lv) e.level = lv; });
    g.computeLight(); g.computeVis(); for (let j = 0; j < 3; j++) g.update(1 / 30);
    R.cam.zoom = zoom; R.cam.centerOn(bx + items.length * step / 2, by + 2);
  }, [items, step, zoom, row]);
  await shot('b_' + name, 1500); row += 1;
}
await b.close();
