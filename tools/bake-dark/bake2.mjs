import { createRequire } from 'module';
import fs from 'fs';
const { chromium } = createRequire(import.meta.url)('playwright');
const b = await chromium.launch();
const p = await b.newPage();
p.on('pageerror', e => console.log('PAGEERR', e.message));
p.on('console', m => console.log('LOG', m.text()));
await p.setContent('<html><body></body></html>');
await p.addScriptTag({ content: fs.readFileSync('engine.js', 'utf8') + '\n' + fs.readFileSync('creatures.js', 'utf8') + '\n' + fs.readFileSync('refinements.js', 'utf8') + '\nwindow.__x={CR,haul,finish,cv,G,W,H,setBoil:v=>{boil=v},resetNz:()=>{nz=0}};' });
const out = await p.evaluate(() => {
  const { CR, haul, finish, cv, G, W, H, setBoil, resetNz } = window.__x;
  const K = 0.3, frames = [], clips = {};
  const rng = (a, b, n) => Array.from({ length: n }, (_, i) => a + (b - a) * i / (n - 1));
  const S0 = { lamp: [300, 40], rimx: 2.1, rimy: .5 };
  function grab(name, us, fn, KK = K, PS = 1) {
    clips[name] = [];
    us.forEach((u, idx) => {
      const c = cv(Math.round(W * KK), Math.round(H * KK)), tmp = cv(c.width, c.height), g = c.getContext('2d');
      g.setTransform(KK, 0, 0, KK, 0, 0); g.fillStyle = '#060405'; setBoil(idx % 5); resetNz();
      const E = []; let sh; if (PS !== 1) { g.save(); g.translate(320, G); g.scale(PS, PS); g.translate(-320, -G); sh = fn(g, u, E); g.restore(); const mx = x => 320 + (x - 320) * PS, my = y => G + (y - G) * PS; E.forEach(e => { e[0] = mx(e[0]); e[1] = my(e[1]); e[2] *= PS; }); sh = sh.map(q => [mx(q[0]), q[1] * PS, q[2] === undefined ? undefined : my(q[2])]); } else sh = fn(g, u, E);
      const S = { ...S0, _rim: null }; finish(S, c, tmp, KK, .55);
      const d = g.getImageData(0, 0, c.width, c.height).data; let x0 = 1e9, y0 = 1e9, x1 = -1, y1 = -1;
      for (let y = 0; y < c.height; y++) for (let x = 0; x < c.width; x++) if (d[(y * c.width + x) * 4 + 3] > 8) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
      if (x1 < 0) { x0 = 0; y0 = 0; x1 = 1; y1 = 1; }
      const w = x1 - x0 + 1, h = y1 - y0 + 1, crop = cv(w, h); crop.getContext('2d').drawImage(c, x0, y0, w, h, 0, 0, w, h);
      const s = Array.isArray(sh[0]) ? sh[0] : sh;
      const ax = (s[0]) * KK - x0, ay = (s[2] ?? G + 2) * KK - y0; // anchor = feet
      frames.push({ crop, w, h, ax, ay, eyes: E.map(e => [e[0] * KK - x0, e[1] * KK - y0, e[2] * KK, e[3] ?? 1]), k: KK });
      clips[name].push(frames.length - 1);
    });
  }
  const win = (a, b, n) => rng(a, b, n);
  const defs = { mb: ['dredge', 6], mc: ['hinge', 5.1], cc: ['hoop', 2.4], sm: ['smother2', 4.2], ca: ['gather', 6.6], cb: ['village2', 3], cr: ['arch2', 4.5] };
  for (const [nm, [ck, atk]] of Object.entries(defs)) {
    const S = CR[ck], d = (g, u, E) => S.draw(g, u, E);
    const nf = ['gather','village2','arch2'].includes(ck) ? 12 : 8;
    const idle = ck === 'hoop' ? win(6.5, 8.3, nf) : win(Math.max(.2, atk - 3.6), atk - .8, nf);
    const big = ['gather','village2','arch2'].includes(ck), kk = big ? .9 : K, ps = big ? .5 : 1;
    grab(nm + 'idle', idle, d, kk, ps); grab(nm + 'atk', win(atk - .6, atk + 1.6, nf), d, kk, ps);
  }
  // pack
  let X = 0, Y = 0, rowH = 0; const AW = 2048; const pos = [];
  for (const f of frames) { if (X + f.w + 2 > AW) { X = 0; Y += rowH + 2; rowH = 0; } pos.push([X, Y]); X += f.w + 2; rowH = Math.max(rowH, f.h); }
  const AH = Y + rowH + 2, atlas = cv(AW, AH), ag = atlas.getContext('2d');
  frames.forEach((f, i) => ag.drawImage(f.crop, pos[i][0], pos[i][1]));
  const meta = frames.map((f, i) => ({ x: pos[i][0], y: pos[i][1], w: f.w, h: f.h, ax: Math.round(f.ax * 10) / 10, ay: Math.round(f.ay * 10) / 10, e: f.eyes.map(e => e.map(v => Math.round(v * 10) / 10)), k: f.k }));
  return { atlas: atlas.toDataURL('image/webp', .7), meta, clips, K, AH };
});
fs.writeFileSync('atlas2.webp', Buffer.from(out.atlas.split(',')[1], 'base64'));
fs.writeFileSync('atlas2.json', JSON.stringify({ K: out.K, frames: out.meta, clips: out.clips }));
console.log('frames', out.meta.length, 'atlas h', out.AH, 'bytes', fs.statSync('atlas2.webp').size);
console.log(Object.fromEntries(Object.entries(out.clips).map(([k, v]) => [k, v.length])));
await b.close();
