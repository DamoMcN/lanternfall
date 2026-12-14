import { chromium } from 'playwright';
const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
const page = await browser.newPage({ viewport: { width: 1400, height: 860 } });
page.on('pageerror', e => console.log('PAGEERR ' + e.message + '\n' + e.stack));
await page.goto('file:///home/user/lw/dist/index.html');
await page.evaluate(() => { window.__lw.menuState.faction = 'L'; window.__lw.menuState.seed = 7; });
await page.click('#start'); await page.waitForTimeout(300);
async function scene(name, fn, wait = 600) {
  await page.evaluate(fn); await page.waitForTimeout(wait); await page.screenshot({ path: `/tmp/fx_${name}.png` });
}
await scene('army', () => { const g = window.__lw.game, R = window.__lw.R; g.explored.fill(1);
  const x = 50, y = 40; R.cam.centerOn(x, y);
  for (const [k, n] of [['lampguard', 4], ['glassbow', 3], ['brazier', 2], ['sunmortar', 1], ['colossus', 1], ['wick', 1], ['kitelight', 1], ['flarewing', 2], ['dawnbringer', 1]]) for (let i = 0; i < n; i++) g.spawnUnit(0, k, x - 3 + Math.random() * 4, y - 2 + Math.random() * 4);
  for (const [k, n] of [['shade', 4], ['spitter', 3], ['brute', 2], ['catapult', 1], ['mawlord', 1], ['murk', 1], ['moth', 1], ['wraith', 2], ['umbral', 1]]) for (let i = 0; i < n; i++) g.spawnUnit(1, k, x + 3 + Math.random() * 4, y - 2 + Math.random() * 4);
  for (let i = 0; i < 40; i++) g.update(1/30); g.computeVis(); });
await scene('battle', () => { const g = window.__lw.game; for (let i = 0; i < 90; i++) g.update(1/30); g.computeVis(); });
await scene('lance', () => { const g = window.__lw.game; g.zones.push({ kind: 'lance', x: 54, y: 40, r: 5, t: 3.2, life: 9, owner: 0, delay: 3, tick: 0 }); g.zones.push({ kind: 'vortex', x: 46, y: 44, r: 6.5, t: 3, life: 11, owner: 1, delay: 2, tick: 0 }); g.igniteNear(44, 34, 3); for (let i = 0; i < 20; i++) g.update(1/30); }, 300);
await scene('storm', () => { const g = window.__lw.game; g.event = { name: 'Thunderstorm', kind: 'storm', t: 10, life: 70 }; g.fx.push({ kind: 'bolt', x: 50, y: 38, t: 0, life: 0.35 }); }, 100);
await scene('eclipse', () => { const g = window.__lw.game; g.event = { name: 'Blood Eclipse', kind: 'eclipse', t: 10, life: 60 }; g.computeLight(); }, 300);
await scene('aurora', () => { const g = window.__lw.game; g.event = { name: 'Aurora', kind: 'aurora', t: 10, life: 60 }; g.computeLight(); }, 300);
await scene('leviathan', () => { const g = window.__lw.game, R = window.__lw.R; g.event = null; let best=-1,bd=1e9; for (let i=0;i<128*128;i++) if (g.terrain[i]===2){const x=i%128,y=(i/128)|0;const d=Math.hypot(x-64,y-64);if(d<bd&&d>8){bd=d;best=i;}} const x=best%128+0.5,y=((best/128)|0)+0.5; g.spawnUnit(2,'leviathan',x,y); g.spawnUnit(0,'skiff',x+3,y+1); g.spawnUnit(1,'eelrider',x-2,y+3); g.spawnUnit(0,'ironclad',x+4,y-2); g.spawnUnit(1,'hulk',x-4,y-2); R.cam.centerOn(x,y); g.computeLight(); g.computeVis(); for (let i=0;i<30;i++) g.update(1/30); }, 500);
await scene('lighthouse', () => { const g = window.__lw.game, R = window.__lw.R; const lh = g.list.find(e => e.objKind === 'lighthouse'); lh.capOwner = 0; lh.capture = 1; R.cam.centerOn(lh.x, lh.y); g.computeLight(); g.computeVis(); }, 500);
await browser.close();
