// Menus: the minimal title screen, Skirmish setup with map previews, and Settings.
import { generateMap, N, T_WATER, T_SHALLOW, T_BRIDGE, T_ROCK, T_SAND, T_MARSH, T_DIRT, LAYOUTS } from './map';

export const SETTINGS = { sound: true, voice: true, gfx: 'full' as 'full' | 'light' | 'basic' };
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
  L: 'Keepers of the last lamps. Burn oil to push back the night and build only in your light. Your folk wither in the dark. Hero: Lady Wick.',
  G: 'What the dark has claimed. Build only in your darkness, heal in shadow and burn in strong light. Hero: Mother Murk.',
};

const $ = (id: string) => document.getElementById(id)!;
function go(screen: string) { document.querySelectorAll('#menu .scr').forEach(s => s.classList.toggle('on', s.id === 'm-' + screen)); }

function drawMap(cv: HTMLCanvasElement, seed: number, layout: string) {
  const c = cv.getContext('2d')!; const S = cv.width;
  if (layout === 'random') { c.fillStyle = '#120d18'; c.fillRect(0, 0, S, S); c.fillStyle = '#4a3d5a'; c.font = `${S * 0.4}px Georgia`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('?', S / 2, S / 2); return; }
  const m = generateMap(seed, layout); const img = c.createImageData(N, N);
  for (let i = 0; i < N * N; i++) {
    const t = m.terrain[i]; let col = m.trees[i] > 0 ? [24, 38, 26] : [38, 50, 30];
    if (t === T_WATER) col = [18, 52, 64]; else if (t === T_SHALLOW) col = [30, 72, 82]; else if (t === T_BRIDGE) col = [120, 90, 60];
    else if (t === T_ROCK) col = [70, 70, 76]; else if (t === T_SAND) col = [110, 96, 66]; else if (t === T_MARSH) col = [34, 52, 46]; else if (t === T_DIRT) col = [72, 60, 40];
    img.data.set([col[0], col[1], col[2], 255], i * 4);
  }
  const tmp = document.createElement('canvas'); tmp.width = tmp.height = N; tmp.getContext('2d')!.putImageData(img, 0, 0);
  c.imageSmoothingEnabled = true; c.drawImage(tmp, 0, 0, S, S);
  const k = S / N; const cols = ['#ffb060', '#c9d0dc'];
  m.starts.slice(0, 2).forEach((p, j) => { c.fillStyle = j ? 'rgba(200,210,230,.25)' : 'rgba(255,170,80,.3)'; c.beginPath(); c.arc(p.x * k, p.y * k, S * 0.09, 0, 7); c.fill(); c.fillStyle = cols[j]; c.beginPath(); c.arc(p.x * k, p.y * k, S * 0.035, 0, 7); c.fill(); });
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
  seedIn.addEventListener('change', redraw); $('reseed').addEventListener('click', () => setTimeout(redraw));
  // draw the tiles the first time the skirmish screen opens, so the title screen shows at once
  let drawn = false; document.querySelector('#m-main [data-go=skirmish]')!.addEventListener('click', () => { if (!drawn) { drawn = true; redraw(); } });
  // settings
  const paint = () => document.querySelectorAll<HTMLElement>('#m-settings [data-set]').forEach(a => { const [k, v] = a.dataset.set!.split('='); a.classList.toggle('on', String((SETTINGS as any)[k]) === v); });
  document.querySelectorAll<HTMLElement>('#m-settings [data-set]').forEach(a => a.onclick = () => { const [k, v] = a.dataset.set!.split('='); (SETTINGS as any)[k] = v === 'true' ? true : v === 'false' ? false : v; save(); paint(); onSettings(); });
  paint();
}
