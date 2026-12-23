// Runs inside the page, after the take-two engine, creatures, Watch code and CUR are loaded (see bake.mjs).
window.NOMOD = true; // HQ III without the two side modules; the game draws modules itself
const SCW = 480;
function mkS(W, night) {
  const S = { W, night, lamps: [], em: [], eyes: [], ruins: [], pools: [] };
  return S;
}
// colour kept: no night, only ink, hatching and rim light. The game lays its own darkness over the sprite.
function render(S, K_, drawFn, boilN) {
  K = K_; boil = boilN % 5; nz = 0;
  const w = Math.round(S.W * K), h = Math.round(H * K), c = cv(w, h);
  S.F = c; S.T = cv(w, h); S.L = cv(Math.ceil(w / 4), Math.ceil(h / 4)); S.D = cv(S.L.width, S.L.height);
  const f = c.getContext('2d'); f.setTransform(K, 0, 0, K, 0, 0); S.em = []; S.lamps = []; S.eyes = [];
  drawFn(f, S);
  lightMaps(S); shadeLayer(S);
  const g = c.getContext('2d'); g.setTransform(K, 0, 0, K, 0, 0); g.globalAlpha = 1;
  const g0 = glow; glow = () => 0; // halos are the game's job; bake only the flame shapes
  for (const e of S.em) { if (e[0] === 'fire') { flame(g, e[1], e[2] - 8, .9, 1, S.now || 0, 1.3); continue; } const kind = e[0]; if (kind === 'flame' || kind === 'flash' || kind === 'smoke' || kind === 'fn' && S.keepFn || kind === 'glow' && (e[3] || 0) < 70) EM[kind](g, e, S.now || 0); }
  glow = g0; return c;
}
function bbox(c) {
  const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let x0 = 1e9, y0 = 1e9, x1 = -1, y1 = -1;
  for (let y = 0; y < c.height; y++) for (let x = 0; x < c.width; x++) if (d[(y * c.width + x) * 4 + 3] > 10) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  return x1 < 0 ? [0, 0, 1, 1] : [x0, y0, x1 + 1, y1 + 1];
}
function pack(frames, AW) {
  let X = 0, Y = 0, rowH = 0; const pos = [];
  for (const f of frames) { if (X + f.w + 2 > AW) { X = 0; Y += rowH + 2; rowH = 0; } pos.push([X, Y]); X += f.w + 2; rowH = Math.max(rowH, f.h); }
  const atlas = cv(AW, Y + rowH + 2), ag = atlas.getContext('2d');
  frames.forEach((f, i) => ag.drawImage(f.crop, pos[i][0], pos[i][1]));
  return { atlas, pos };
}
function cropOf(c, ax_, ay_, extra) {
  const [x0, y0, x1, y1] = bbox(c), w = x1 - x0, h = y1 - y0, crop = cv(w, h); crop.getContext('2d').drawImage(c, x0, y0, w, h, 0, 0, w, h);
  return { crop, w, h, ax: ax_ - x0, ay: ay_ - y0, ...extra };
}
const UNIT_PICKS = ['capA', 'wmA', 'wmC', 'hmA', 'hmB', 'lbA', 'lbB', 'lbC', 'wdA', 'wdB', 'inA', 'inB', 'alA', 'arB', 'scA'];
const ADUR = { capA: 1.9, wmA: 1.3, wmC: 1.3, hmA: 1.5, hmB: 2.3, lbA: 2.0, lbB: 1.8, lbC: 1.8, wdA: 1.5, wdB: 1.4, inA: 1.7, inB: 1.5, alA: 1.5, arB: 2.4, scA: 1.8 };
const findU = id => { for (const [, , , L] of ROSTER) for (const U of L) if (U.id === id) return U; };
window.pickA = findU;
function bakeUnits() {
  const KU = 0.65, FX = 190, frames = [], clips = {}, NI = 6, NA = 12;
  UNIT_PICKS.forEach((id, ui) => {
    const U = findU(id); clips[id + 'i'] = []; clips[id + 'a'] = [];
    const one = (t, a, n) => {
      const S = mkS(SCW, 0); S.now = t;
      const c = render(S, KU, (f, S) => { const st = { t, a, f: null }; S.tgt = [FX + (U.reach || 90) + 20, G - 24]; const r = drawUnit(f, U, FX, st, S, { s: 1 }); S._chest = r.chest; if (U.fx) U.fx(S, st, r.P, S.tgt); }, n);
      frames.push(cropOf(c, FX * KU, (G + 6) * KU, {})); return frames.length - 1;
    };
    for (let i = 0; i < NI; i++) clips[id + 'i'].push(one(1.1 + i * .3 + ui * .37, null, i));
    for (let i = 0; i < NA; i++) clips[id + 'a'].push(one(2 + i * .1, i / (NA - 1) * ADUR[id], i));
  });
  const { atlas, pos } = pack(frames, 2048);
  const meta = frames.map((f, i) => ({ x: pos[i][0], y: pos[i][1], w: f.w, h: f.h, ax: Math.round(f.ax * 10) / 10, ay: Math.round(f.ay * 10) / 10 }));
  return { atlas: atlas.toDataURL('image/webp', .8), meta, clips, K: KU };
}
const B_LIST = [ // [clip key, draw fn(g, t, S), frames]
  ...[1, 2, 3].map(l => ['beacon' + l, (g, t, S) => CUR.find(b => b.id === 'hq' + l).draw(g, t, S), 8, 1.1]),
  ...[1, 2, 3].map(l => ['cottage' + l, (g, t, S) => cottage(g, t, S, 240, l), 1]),
  ...[1, 2, 3].map(l => ['watchtower' + l, (g, t, S) => wtower(g, t, S, 240, l, { U: findU('hmA'), per: 7, at: 99 }), 1]),
  ...[1, 2, 3].map(l => ['lamppost' + l, (g, t, S) => lpost(g, t, S, 240, l), 1]),
  ...['barracks', 'lodge', 'stables', 'infirmary', 'cistern', 'farm', 'lumbercamp', 'rendery', 'mine', 'tavern', 'chapel', 'hearthhall', 'dockyard', 'aerie', 'bfoundry', 'sunforge'].map(id => [id, (g, t, S) => CUR.find(b => b.id === id).draw(g, t, S), 1]),
];
function bakeBlds() {
  const KB = 0.75, frames = [], clips = {}, order = [];
  for (const [key, fn, n] of B_LIST) {
    clips[key] = [];
    for (let i = 0; i < n; i++) {
      const S = mkS(SCW, 0); const t = 2 + i * (6.28 / n / .7), b = CUR.find(b => b.id === key);
      const c = render(S, KB, (f, S) => { if (b && b.back) S.back0 = b.back; fn(f, t, S); }, i); S.now = t;
      frames.push(cropOf(c, 240 * KB, (G + 6) * KB, {})); clips[key].push(frames.length - 1);
    }
  }
  const { atlas, pos } = pack(frames, 2048);
  const meta = frames.map((f, i) => ({ x: pos[i][0], y: pos[i][1], w: f.w, h: f.h, ax: Math.round(f.ax * 10) / 10, ay: Math.round(f.ay * 10) / 10 }));
  return { atlas: atlas.toDataURL('image/webp', .85), meta, clips, K: KB };
}
window.__bake = () => ({ units: bakeUnits(), blds: bakeBlds() });
