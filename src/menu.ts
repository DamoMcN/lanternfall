// Menus: the minimal title screen, Skirmish setup with map previews, and Settings.
import { generateMap, N, setMapSize, MAP_SIZES, T_WATER, T_SHALLOW, T_BRIDGE, T_ROCK, T_SAND, T_MARSH, T_DIRT, LAYOUTS } from './map';

export const SETTINGS = { sound: true, voice: true, gfx: 'full' as 'full' | 'light' | 'basic', style: 'ink' as 'ink' | 'classic' };
try { Object.assign(SETTINGS, JSON.parse(localStorage.getItem('lf.settings') || '{}')); } catch { }
function save() { try { localStorage.setItem('lf.settings', JSON.stringify(SETTINGS)); } catch { } }

const MAP_DESC: Record<string, string> = {
  random: 'One of the five layouts, picked when the night begins.',
  strait: 'A single channel splits the land. Hold the crossings or take to the water.',
  rivers: 'Two rivers cut the land into four. Every crossing is a bridge or a ford, so armies funnel through them.',
  lakes: 'Scattered lakes break up the ground into winding paths and quiet shores.',
  isles: 'Broken islands in a dark sea. Ships and fliers decide this one.',
  highlands: 'Dry ground and rock ridges. Little water, long marches, fire spreads fast.',
};
const SIDE_DESC: Record<string, string> = {
  L: 'Keepers of the last lamps. Burn oil to push back the night and build only in your light. Your folk wither in the dark. Hero: the Watch Captain. You face the Candle Saints (a red-and-bone stand-in for now), while the swarm and the Taken crawl out of caves and pits in the dark.',
  G: 'What the dark has claimed. Build only in your darkness, heal in shadow and burn in strong light. Hero: Mother Murk.',
};

const $ = (id: string) => document.getElementById(id)!;
function go(screen: string) { document.querySelectorAll('#menu .scr').forEach(s => s.classList.toggle('on', s.id === 'm-' + screen)); }

function drawMap(cv: HTMLCanvasElement, seed: number, layout: string) {
  const c = cv.getContext('2d')!; const S = cv.width;
  if (layout === 'random') { c.fillStyle = '#120d18'; c.fillRect(0, 0, S, S); c.fillStyle = '#4a3d5a'; c.font = `${S * 0.4}px Georgia`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('?', S / 2, S / 2); return; }
  const m = generateMap(seed, layout, ((window as any).__lw?.menuState?.size === 'small' ? 1 : (window as any).__lw?.menuState?.ais || 1) + 1); const img = c.createImageData(N, N);
  for (let i = 0; i < N * N; i++) {
    const t = m.terrain[i]; let col = m.trees[i] > 0 ? [24, 38, 26] : [38, 50, 30];
    if (t === T_WATER) col = [18, 52, 64]; else if (t === T_SHALLOW) col = [30, 72, 82]; else if (t === T_BRIDGE) col = [120, 90, 60];
    else if (t === T_ROCK) col = [70, 70, 76]; else if (t === T_SAND) col = [110, 96, 66]; else if (t === T_MARSH) col = [34, 52, 46]; else if (t === T_DIRT) col = [72, 60, 40];
    img.data.set([col[0], col[1], col[2], 255], i * 4);
  }
  const tmp = document.createElement('canvas'); tmp.width = tmp.height = N; tmp.getContext('2d')!.putImageData(img, 0, 0);
  c.imageSmoothingEnabled = true; c.drawImage(tmp, 0, 0, S, S);
  const k = S / N; const cols = ['#ffb060', '#c9d0dc', '#e08080', '#a0d0a0'];
  m.starts.forEach((p, j) => { c.fillStyle = j ? 'rgba(200,210,230,.25)' : 'rgba(255,170,80,.3)'; c.beginPath(); c.arc(p.x * k, p.y * k, S * 0.09, 0, 7); c.fill(); c.fillStyle = cols[j]; c.beginPath(); c.arc(p.x * k, p.y * k, S * 0.035, 0, 7); c.fill(); });
}

/** Builds the map tiles and wires the screens. `seed` and `layout` live in the #seed input and #layout select, which main.ts reads. */
export function setupScreens(onSettings: () => void) {
  document.querySelectorAll<HTMLElement>('#menu [data-go]').forEach(el => el.addEventListener('click', () => { if (!el.classList.contains('soon')) go(el.dataset.go!); }));
  $('m-quit').onclick = () => { window.close(); };
  // side description follows the picked side
  const side = () => { const on = document.querySelector<HTMLElement>('#m-skirmish [data-faction].on'); $('side-desc').textContent = SIDE_DESC[on?.dataset.faction || 'L']; };
  document.querySelectorAll('#m-skirmish [data-faction]').forEach(el => el.addEventListener('click', side)); side();
  // maps
  const seedIn = $('seed') as HTMLInputElement, sel = $('layout') as HTMLSelectElement, grid = $('mapgrid');
  const keys = ['random', ...Object.keys(LAYOUTS)];
  grid.innerHTML = keys.map(k => `<a data-map="${k}"><canvas width="128" height="128"></canvas><span>${k === 'random' ? 'Random' : LAYOUTS[k]}</span></a>`).join('');
  const pick = (k: string) => {
    sel.value = k; grid.querySelectorAll<HTMLElement>('[data-map]').forEach(a => a.classList.toggle('on', a.dataset.map === k));
    $('mp-name').textContent = k === 'random' ? 'Random' : LAYOUTS[k]; $('mp-desc').textContent = MAP_DESC[k];
    drawMap($('mapprev') as HTMLCanvasElement, parseInt(seedIn.value) || 1, k);
  };
  const redraw = () => { grid.querySelectorAll<HTMLElement>('[data-map]').forEach(a => drawMap(a.querySelector('canvas')!, parseInt(seedIn.value) || 1, a.dataset.map!)); pick(sel.value); };
  grid.querySelectorAll<HTMLElement>('[data-map]').forEach(a => a.onclick = () => pick(a.dataset.map!));
  document.querySelectorAll<HTMLElement>('[data-size]').forEach(el => el.onclick = () => { ((window as any).__lw.menuState).size = el.dataset.size; setMapSize(MAP_SIZES[el.dataset.size!]); document.querySelectorAll('[data-size]').forEach(e => e.classList.toggle('on', e === el)); redraw(); });
  seedIn.addEventListener('change', redraw); $('reseed').addEventListener('click', () => setTimeout(redraw));
  // draw the tiles the first time the skirmish screen opens, so the title screen shows at once
  let drawn = false; document.querySelector('#m-main [data-go=skirmish]')!.addEventListener('click', () => { if (!drawn) { drawn = true; redraw(); } });
  // settings
  const paint = () => document.querySelectorAll<HTMLElement>('#m-settings [data-set], #pausemenu [data-set]').forEach(a => { const [k, v] = a.dataset.set!.split('='); a.classList.toggle('on', String((SETTINGS as any)[k]) === v); });
  document.querySelectorAll<HTMLElement>('#m-settings [data-set], #pausemenu [data-set]').forEach(a => a.onclick = () => { const [k, v] = a.dataset.set!.split('='); (SETTINGS as any)[k] = v === 'true' ? true : v === 'false' ? false : v; save(); paint(); onSettings(); });
  paint();
}

// ---- title-screen background: ground mist with lamp light shafts (mockup C), drawn on the graphics card
const MIST_FRAG = `precision highp float;
uniform vec2 R; uniform float T;
float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){float v=0.,a=.5;for(int i=0;i<6;i++){v+=a*n(p);p=p*2.02+vec2(11.3,7.1);a*=.5;}return v;}
float warp(vec2 p,float t,float k){vec2 q=vec2(fbm(p+vec2(0.,t*.05)),fbm(p+vec2(5.2,1.3)-t*.04));vec2 r=vec2(fbm(p+k*q+vec2(1.7,9.2)+t*.03),fbm(p+k*q+vec2(8.3,2.8)-t*.035));return fbm(p+k*r);}
vec3 lamp(vec2 uv,vec2 c,float s,vec3 col){float d=length((uv-c)*vec2(R.x/R.y,1.));return col*(s/(d*d*90.+s*1.2));}
void main(){
  vec2 uv=gl_FragCoord.xy/R; vec2 p=uv*vec2(R.x/R.y,1.); float t=T;
  vec3 sky=mix(vec3(.012,.008,.02),vec3(.05,.03,.07),smoothstep(1.,.3,length(uv-vec2(.62,.36))));
  vec2 L1=vec2(.62,.42),L2=vec2(.72,.39),L3=vec2(.28,.37); float fl=.9+.1*sin(t*7.)*sin(t*3.1);
  vec3 lights=lamp(uv,L1,.06*fl,vec3(1.,.66,.3))+lamp(uv,L2,.03*fl,vec3(1.,.62,.28))+lamp(uv,L3,.02,vec3(.55,.9,.85));
  float ground=smoothstep(.62,.12,uv.y); float d=warp(p*vec2(1.2,3.)+vec2(t*.045,0.),t,3.);
  float m=ground*smoothstep(.25,.85,d)*1.2;
  vec3 col=mix(sky,mix(vec3(.14,.11,.2),vec3(.3,.24,.38),d),clamp(m,0.,1.));
  vec2 dir=L1-uv; float acc=0.;
  for(int i=0;i<24;i++){vec2 s=uv+dir*(float(i)/24.);acc+=smoothstep(.62,.12,s.y)*smoothstep(.3,.85,warp(s*vec2(R.x/R.y,1.)*vec2(1.2,3.)+vec2(t*.045,0.),t,3.));}
  acc/=24.; float fall=1./(1.+length(dir*vec2(R.x/R.y,1.))*6.);
  col+=vec3(1.,.62,.3)*acc*fall*.9*fl+lights*(.6+.9*m);
  col+=(h(gl_FragCoord.xy+fract(t)*100.)-.5)*.02;
  gl_FragColor=vec4(col,1.);
}`;
export function startMist(cv: HTMLCanvasElement, visible: () => boolean) {
  const gl = cv.getContext('webgl'); if (!gl) return;
  const sh = (t: number, s: string) => { const o = gl.createShader(t)!; gl.shaderSource(o, s); gl.compileShader(o); return o; };
  const pr = gl.createProgram()!; gl.attachShader(pr, sh(gl.VERTEX_SHADER, 'attribute vec2 a;void main(){gl_Position=vec4(a,0,1);}')); gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, MIST_FRAG)); gl.linkProgram(pr); gl.useProgram(pr);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const a = gl.getAttribLocation(pr, 'a'); gl.enableVertexAttribArray(a); gl.vertexAttribPointer(a, 2, gl.FLOAT, false, 0, 0);
  const uR = gl.getUniformLocation(pr, 'R'), uT = gl.getUniformLocation(pr, 'T');
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches, t0 = performance.now();
  const frame = () => {
    requestAnimationFrame(frame);
    if (!visible()) return; // stop drawing while a game is running
    const s = Math.min(1, 1280 / innerWidth), w = Math.round(innerWidth * s), h = Math.round(innerHeight * s);
    if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; gl.viewport(0, 0, w, h); }
    gl.uniform2f(uR, w, h); gl.uniform1f(uT, still ? 20 : (performance.now() - t0) / 1000 + 20); gl.drawArrays(gl.TRIANGLES, 0, 3);
  };
  frame();
}
