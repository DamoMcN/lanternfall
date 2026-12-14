import { chromium } from 'playwright';
const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
const page = await browser.newPage({ viewport: { width: 1400, height: 860 } });
page.on('pageerror', e => console.log('PAGEERR ' + e.message + '\n' + e.stack));
await page.goto('file:///home/user/lw/dist/index.html');
const fac = process.argv[2] || 'L';
await page.evaluate((f) => { window.__lw.menuState.faction = f; window.__lw.menuState.seed = 7; }, fac);
await page.click('#start'); await page.waitForTimeout(400);
const E = (fn, a) => page.evaluate(fn, a);
const scr = (x, y) => E(([x, y]) => window.__lw.R.cam.toScreen(x, y), [x, y]);
await E(() => { const g = window.__lw.game; g.players[0].res.t = 5000; g.players[0].res.o = 5000; });
// select all workers by box
const ws = await E(() => { const g = window.__lw.game, R = window.__lw.R; return g.list.filter(e => e.owner === 0 && e.u?.worker).map(e => R.cam.toScreen(e.x, e.y)); });
await page.mouse.move(Math.min(...ws.map(p=>p[0])) - 25, Math.min(...ws.map(p=>p[1])) - 45); await page.mouse.down(); await page.mouse.move(Math.max(...ws.map(p=>p[0])) + 25, Math.max(...ws.map(p=>p[1])) + 25, { steps: 4 }); await page.mouse.up();
// find a tree near base and right click it
const tree = await E(() => { const g = window.__lw.game; const s = g.starts[0]; const t = g.findNearestTree(s.x, s.y, 15, undefined, 0); return [t % 128 + 0.5, Math.floor(t / 128) + 0.5]; });
let p = await scr(tree[0], tree[1]); await page.mouse.click(p[0], p[1], { button: 'right' });
await page.waitForTimeout(200);
console.log('orders after tree click', await E(() => window.__lw.game.list.filter(e => e.owner === 0 && e.u?.worker).map(e => e.order.type).join(',')));
// place barracks at valid spot
const spot = await E(() => { const g = window.__lw.game; const s = g.starts[0]; for (let r = 4; r < 12; r++) for (let a = 0; a < 24; a++) { const tx = Math.floor(s.x + Math.cos(a / 24 * 6.28) * r) - 1, ty = Math.floor(s.y + Math.sin(a / 24 * 6.28) * r) - 1; if (g.canPlace(0, 'barracks', tx, ty).ok) return [tx + 1.5, ty + 1.5]; } return null; });
console.log('spot', spot);
await page.keyboard.press('e'); p = await scr(spot[0], spot[1]); await page.mouse.move(p[0], p[1], { steps: 2 }); await page.waitForTimeout(100); await page.mouse.click(p[0], p[1]);
await page.waitForTimeout(200);
console.log('bldgs', await E(() => window.__lw.game.list.filter(e => e.kind === 'bldg' && e.owner === 0).map(b => b.key).join(',')));
// fast-forward 60s
await E(() => { const g = window.__lw.game; for (let i = 0; i < 1800; i++) g.update(1/30); });
console.log('after 60s bldgs', await E(() => window.__lw.game.list.filter(e => e.kind === 'bldg' && e.owner === 0).map(b => b.key + (b.built ? '✓' : Math.floor(b.progress*100)+'%')).join(',')), 'gathered', await E(() => window.__lw.game.players[0].stats.gathered|0));
// select barracks, train 3 via hotkeys
const bpos = await E(() => { const g = window.__lw.game, R = window.__lw.R; const b = g.list.find(e => e.key === 'barracks' || e.key === 'den'); R.selection = new Set([b.id]); return 1; });
await page.waitForTimeout(400);
await page.keyboard.press('q'); await page.keyboard.press('w'); await page.keyboard.press('w');
console.log('barracks queue', await E(() => { const g = window.__lw.game; const b = g.list.find(e => e.key === 'barracks' || e.key === 'den'); return b.prod.map(q => q.key).join(','); }));
// HQ: hero + tier
await E(() => { const g = window.__lw.game, R = window.__lw.R; const b = g.list.find(e => e.b?.role === 'hq' && e.owner === 0); R.selection = new Set([b.id]); });
await page.waitForTimeout(400);
await page.keyboard.press('w'); await page.keyboard.press('e');
console.log('hq queue', await E(() => { const g = window.__lw.game; const b = g.list.find(e => e.b?.role === 'hq' && e.owner === 0); return b.prod.map(q => q.key).join(','); }));
await E(() => { const g = window.__lw.game; for (let i = 0; i < 30 * 60; i++) g.update(1/30); });
console.log('tier', await E(() => window.__lw.game.players[0].tier), 'hero', await E(() => !!window.__lw.game.get(window.__lw.game.players[0].heroId)));
// hero ability via F + click
await E(() => { const g = window.__lw.game, R = window.__lw.R; const h = g.get(g.players[0].heroId); R.selection = new Set([h.id]); R.cam.centerOn(h.x, h.y); });
await page.waitForTimeout(400);
await page.keyboard.press('f'); await page.mouse.click(700, 400);
console.log('heroCd', await E(() => window.__lw.game.players[0].heroCd.toFixed(1)), 'zones', await E(() => window.__lw.game.zones.map(z => z.kind).join(',')));
// super: spawn built sunforge, charge, fire
await E(() => { const g = window.__lw.game, R = window.__lw.R; const s = g.starts[0]; const key = g.players[0].faction === 'L' ? 'sunforge' : 'maw'; const b = g.placeBuilding(0, key, s.x - 10, s.y + 6, true); b.charge = 180; R.selection = new Set([b.id]); });
await page.waitForTimeout(400);
await page.keyboard.press('f'); await page.mouse.click(800, 300);
console.log('zones after super', await E(() => window.__lw.game.zones.map(z => z.kind).join(',')));
await page.waitForTimeout(1500);
await page.screenshot({ path: '/tmp/flow.png' });
await browser.close();
