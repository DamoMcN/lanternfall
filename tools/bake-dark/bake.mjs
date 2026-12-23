import { createRequire } from 'module';
import fs from 'fs';
const { chromium } = createRequire(import.meta.url)('playwright');
const b = await chromium.launch();
const p = await b.newPage();
p.on('pageerror', e => console.log('PAGEERR', e.message));
p.on('console', m => console.log('LOG', m.text()));
await p.setContent('<html><body></body></html>');
await p.addScriptTag({ content: fs.readFileSync('engine.js', 'utf8') + '\n' + fs.readFileSync('creatures.js', 'utf8') + '\nwindow.__x={CR,haul,finish,cv,G,W,H,setBoil:v=>{boil=v},resetNz:()=>{nz=0}};' });
const out = await p.evaluate(() => {
  const { CR, haul, finish, cv, G, W, H, setBoil, resetNz } = window.__x;
  const K = 0.6, frames = [], clips = {};
  const rng = (a, b, n) => Array.from({ length: n }, (_, i) => a + (b - a) * i / (n - 1));
  const S0 = { lamp: [300, 40], rimx: 2.1, rimy: .5 };
  function grab(name, us, fn) {
    clips[name] = [];
    us.forEach((u, idx) => {
      const c = cv(Math.round(W * K), Math.round(H * K)), tmp = cv(c.width, c.height), g = c.getContext('2d');
      g.setTransform(K, 0, 0, K, 0, 0); g.fillStyle = '#060405'; setBoil(idx % 5); resetNz();
      const E = []; const sh = fn(g, u, E);
      const S = { ...S0, _rim: null }; finish(S, c, tmp, K, .55);
      const d = g.getImageData(0, 0, c.width, c.height).data; let x0 = 1e9, y0 = 1e9, x1 = -1, y1 = -1;
      for (let y = 0; y < c.height; y++) for (let x = 0; x < c.width; x++) if (d[(y * c.width + x) * 4 + 3] > 8) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
      if (x1 < 0) { x0 = 0; y0 = 0; x1 = 1; y1 = 1; }
      const w = x1 - x0 + 1, h = y1 - y0 + 1, crop = cv(w, h); crop.getContext('2d').drawImage(c, x0, y0, w, h, 0, 0, w, h);
      const s = Array.isArray(sh[0]) ? sh[0] : sh;
      const ax = (s[0]) * K - x0, ay = (s[2] ?? G + 2) * K - y0; // anchor = feet
      frames.push({ crop, w, h, ax, ay, eyes: E.map(e => [e[0] * K - x0, e[1] * K - y0, e[2] * K, e[3] ?? 1]) });
      clips[name].push(frames.length - 1);
    });
  }
  // Mauler A (rootjaw)
  const RJ = CR.rootjaw; const rd = (g, u, E) => RJ.draw(g, u, E);
  grab('mpuddle', rng(1, 3.6, 4), rd); grab('mrise', rng(4.1, 4.6, 6), rd); grab('midle', rng(4.7, 5.3, 7), rd);
  grab('mpre', rng(5.4, 6.2, 8), rd); grab('mlunge', rng(6.25, 6.9, 12), rd); grab('mrecover', rng(7.0, 8.4, 10), rd);
  // Crawler B (haul)
  grab('cwalk', rng(0, 4.5 - 4.5 / 36, 36), (g, u, E) => haul(g, u, E, 640, G, 1, 0));
  // Crawler A (crack)
  const CK = CR.crack; const ckd = (g, u, E) => { const r = CK.draw(g, u, E); return r; };
  grab('khide', [1.0], ckd); grab('kemerge', rng(2.0, 4.3, 14), ckd); grab('kcrawl', rng(4.3, 7.0, 16), ckd);
  // pack
  let X = 0, Y = 0, rowH = 0; const AW = 2048; const pos = [];
  for (const f of frames) { if (X + f.w + 2 > AW) { X = 0; Y += rowH + 2; rowH = 0; } pos.push([X, Y]); X += f.w + 2; rowH = Math.max(rowH, f.h); }
  const AH = Y + rowH + 2, atlas = cv(AW, AH), ag = atlas.getContext('2d');
  frames.forEach((f, i) => ag.drawImage(f.crop, pos[i][0], pos[i][1]));
  const meta = frames.map((f, i) => ({ x: pos[i][0], y: pos[i][1], w: f.w, h: f.h, ax: Math.round(f.ax * 10) / 10, ay: Math.round(f.ay * 10) / 10, e: f.eyes.map(e => e.map(v => Math.round(v * 10) / 10)) }));
  return { atlas: atlas.toDataURL('image/webp', .8), meta, clips, K, AH };
});
fs.writeFileSync('atlas.webp', Buffer.from(out.atlas.split(',')[1], 'base64'));
fs.writeFileSync('atlas.json', JSON.stringify({ K: out.K, frames: out.meta, clips: out.clips }));
console.log('frames', out.meta.length, 'atlas h', out.AH, 'bytes', fs.statSync('atlas.webp').size);
console.log(Object.fromEntries(Object.entries(out.clips).map(([k, v]) => [k, v.length])));
await b.close();
