// Lanternfall — entry point, UI and input
import { LAYOUTS } from './map';
import { setupScreens, SETTINGS, startMist } from './menu';
import { Game, Ent, Mutators, isP, FLOW_WINDOW } from './game';
import { Renderer, unitPic, bldgPic, portraitCount } from './render';
import { AI } from './ai';
import { Sound } from './audio';
import { UNITS, BLDGS, BUILD_LIST, RES_NAMES, TIER_NAMES, TIER_COST, Faction, SUPER_CHARGE, PAL, BLDG_UPGS, RESEARCH } from './data';
import { CATS } from './behaviour';
import { initOutliner, updateOutliner, outlNoteAttack, outlState, outlRestore } from './outliner';
import { N, setMapSize, MAP_SIZES } from './map';
import { SLOTS, AUTOSAVE, AUTOSAVE_SECS, SaveMeta, SaveInfo, apply, encode, capture, writeSave, listSaves, readSave, deleteSave } from './save';

const GAME_VERSION = 'v0.5.7'; // bump with each release; stored in saves for reference

const $ = (id: string) => document.getElementById(id)!;
const sound = new Sound();
let game: Game, R: Renderer, ai: AI, ais: AI[] = [];
let speed = 1, paused = false, running = false;
let lastAlert: { x: number; y: number } | null = null, lastAttackMsg = -99;
let amoveMode = false, patrolMode = false;
// double right-click = attack-move; the cursor flashes red to confirm
let lastRight = { t: 0, x: 0, y: 0 }, redCursorT = 0;
const RED_CURSOR = `url("data:image/svg+xml,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32"><g stroke="#ff3b2f" stroke-width="2.5" fill="none"><circle cx="16" cy="16" r="9"/><path d="M16 2v8M16 22v8M2 16h8M22 16h8"/></g></svg>')}") 16 16, crosshair`;
const groups: Record<string, number[]> = {};
const keys = new Set<string>();
let mouse = { x: 0, y: 0, inside: false };
let lastGroupKey = { k: '', t: 0 };
let tipIdx = 0, slowmo = 0;
const TIPS: [number, string, string][] = [
  [6, 'Drag a box around your workers, then right-click a forest or a glowing seep to gather.', 'both'],
  [30, 'Select a worker to see the build menu. Lamp Posts push your light outward, and you can only build inside your light.', 'L'],
  [30, 'Select a worker to see the build menu. Gloomspires push your darkness outward, and you can only build inside it.', 'G'],
  [70, 'Your folk slowly lose health in darkness. Kitelights and Brazier Knights carry light with them.', 'L'],
  [70, 'Your creatures burn in strong light but heal and hit harder in the dark. Murkmoths smother light.', 'G'],
  [110, 'Train your hero from your hall. Press F with the hero selected to use their ability.', 'both'],
  [130, 'Lantern Porters carry light into the dark. Select soldiers and right-click a Porter: they follow it in a ring and stay in its light.', 'L'],
  [130, 'Gloom Carriers carry darkness into the light. Select creatures and right-click a Carrier: they follow it and stay in its shadow.', 'G'],
  [175, 'Ships can form up too: select warships and right-click a Lantern Skiff so they sail inside its light.', 'L'],
  [175, 'Sea beasts can form up too: select them and right-click an Eelrider so they swim inside its darkness.', 'G'],
  [150, 'Press B to open the Behaviour tab and choose what your units do on their own: chasing, fleeing, repairing, formations.', 'both'],
  [160, 'Yellow markers on the minimap are lighthouses, shrines and treasure caches worth capturing.', 'both'],
  [190, 'Wildfire spreading? Select a flier (best) or your hero and press G, then drag a firebreak line that fire cannot cross.', 'both'],
  [200, 'Buildings can be levelled up (L), given their own upgrades (K) and, at your barracks or den, research army-wide upgrades (X, C, V).', 'both'],
  [220, 'Advance tiers at your hall to unlock siege, heavy units and, at tier 3, your superweapon.', 'both'],
];
function tips() { const f = game.players[game.human].faction; while (tipIdx < TIPS.length && game.time >= TIPS[tipIdx][0]) { const t = TIPS[tipIdx++]; if (t[2] === 'both' || t[2] === f) { announce('Tip: ' + t[1], false, 'tip'); break; } } }

// ======================================================================= menu
const menuState = { faction: 'L' as Faction, difficulty: 'normal', mut: {} as Mutators, seed: Math.floor(Math.random() * 99999), layout: 'random', size: 'large', ais: 1, teams: false };
function applySettings() { sound.setMuted(!SETTINGS.sound); sound.voiceOn = SETTINGS.voice; const m = document.getElementById('btn-mute'); if (m) m.textContent = sound.muted ? '🔇' : '🔊'; }
function setupMenu() {
  setupScreens(applySettings); applySettings(); startMist($('mistcv') as HTMLCanvasElement, () => $('menu').style.display !== 'none');
  document.querySelectorAll<HTMLElement>('[data-faction]').forEach(el => el.onclick = () => { menuState.faction = el.dataset.faction as Faction; document.querySelectorAll('[data-faction]').forEach(e => e.classList.toggle('on', e === el)); sound.init(); sound.play('ui_select'); });
  document.querySelectorAll<HTMLElement>('[data-diff]').forEach(el => el.onclick = () => { menuState.difficulty = el.dataset.diff!; document.querySelectorAll('[data-diff]').forEach(e => e.classList.toggle('on', e === el)); sound.init(); sound.play('ui'); });
  document.querySelectorAll<HTMLElement>('[data-ais]').forEach(el => el.onclick = () => { menuState.ais = +el.dataset.ais!; $('seed').dispatchEvent(new Event('change')); document.querySelectorAll('[data-ais]').forEach(e => e.classList.toggle('on', e === el)); sound.init(); sound.play('ui'); });
  document.querySelectorAll<HTMLElement>('[data-teams]').forEach(el => el.onclick = () => { menuState.teams = el.dataset.teams === '1'; document.querySelectorAll('[data-teams]').forEach(e => e.classList.toggle('on', e === el)); sound.init(); sound.play('ui'); });
  document.querySelectorAll<HTMLElement>('[data-mut]').forEach(el => el.onclick = () => { const k = el.dataset.mut! as keyof Mutators; (menuState.mut as any)[k] = !menuState.mut[k]; el.classList.toggle('on', !!menuState.mut[k]); sound.init(); sound.play('ui'); });
  ($('seed') as HTMLInputElement).value = String(menuState.seed);
  $('start').onclick = () => { sound.init(); menuState.seed = parseInt(($('seed') as HTMLInputElement).value) || 1; menuState.layout = ($('layout') as HTMLSelectElement).value; startGame(); };
  ($('reseed') as HTMLElement).onclick = () => { ($('seed') as HTMLInputElement).value = String(Math.floor(Math.random() * 99999)); };
  const heroIcons = () => { $('lp-icon').innerHTML = `<img src="${unitPic('wick', 'L', 96)}">`; $('gl-icon').innerHTML = `<img src="${unitPic('murk', 'G', 96)}">`; };
  heroIcons(); setTimeout(heroIcons, 500); setTimeout(heroIcons, 1500); // the concept art loads a moment after the menu
}

// ---- Sandbox (test mode): spawn any unit for either side, reveal the map, pause the enemy
let sbSpawn = '', sbSide = 0, setupSandboxDraw = () => {};
function setupSandbox() {
  const el = $('sandbox'); sbSpawn = ''; sbSide = 0;
  document.body.classList.toggle('sandbox', !!game.mut.sandbox);
  if (!game.mut.sandbox) { el.hidden = true; return; }
  el.hidden = false;
  const side = (o: number) => o === 2 ? 'N' : game.players[o].faction;
  const draw = () => {
    const f = side(sbSide);
    const list = Object.values(UNITS).filter(u => u.faction === f || (sbSide === 2 && u.faction === 'N'));
    el.innerHTML = `<h4>Sandbox</h4>
      <div class="row">${[0, 1, 2].map(o => `<button data-side="${o}" class="${o === sbSide ? 'on' : ''}">${o === 0 ? 'Mine' : o === 1 ? 'Enemy' : 'Neutral'}</button>`).join('')}</div>
      <div class="hint">Pick a unit, then click the map to spawn it. Shift-click spawns 5. Right-click or Esc stops.</div>
      <div class="row">${list.map(u => `<button data-u="${u.key}" class="${u.key === sbSpawn ? 'on' : ''}">${u.name.split(',')[0]}</button>`).join('')}</div>
      <h4>Tools</h4>
      <div class="row"><button data-t="reveal" class="${game.reveal ? 'on' : ''}">Reveal map</button><button data-t="ai" class="${ai.off ? 'on' : ''}">Pause enemy AI</button>
      <button data-t="kill">Kill selected</button><button data-t="heal">Heal selected</button><button data-t="tier">Max tier</button></div>
      <div class="hint">Your training, building, upgrades and research finish instantly; resources never run out; no supply limit.</div>`;
  };
  el.onclick = (ev) => {
    const b = (ev.target as HTMLElement).closest('button') as HTMLElement | null; if (!b) return;
    if (b.dataset.side) { sbSide = +b.dataset.side; sbSpawn = ''; }
    else if (b.dataset.u) sbSpawn = sbSpawn === b.dataset.u ? '' : b.dataset.u;
    else if (b.dataset.t === 'reveal') { game.reveal = !game.reveal; if (!game.reveal) game.computeVis(); }
    else if (b.dataset.t === 'ai') { const off = !ai.off; for (const a of ais) a.off = off; }
    else if (b.dataset.t === 'kill') { for (const id of R.selection) { const e = game.get(id); if (e) game.damage(e, 1e9, 'magic', -1, 0, true); } }
    else if (b.dataset.t === 'heal') { for (const id of R.selection) { const e = game.get(id); if (e) e.hp = e.maxHp; } }
    else if (b.dataset.t === 'tier') { const p = game.players[game.human]; while (p.tier < 3) { p.tier++; game.onEvent('tier', { owner: game.human, tier: p.tier }); } refreshCard(true); }
    draw();
  };
  setupSandboxDraw = draw; draw();
}
// the graphics card layer failed to start: say so, since the canvas fallback shows the map flat (no hills or cliff walls)
window.addEventListener('lw-nogpu', () => announce('Your browser could not start WebGL, so hills and cliffs are drawn flat. Try updating your graphics drivers or browser.', false, 'tip warn'));
function startGame(load?: { info: SaveInfo; state: any }) {
  if (load) { const m = load.info.meta; Object.assign(menuState, { seed: m.seed, layout: m.layout, size: m.size, ais: m.ais, teams: m.teams, difficulty: m.difficulty, mut: m.mut }); }
  $('menu').style.display = 'none'; $('end').style.display = 'none'; $('hud').style.display = 'block';
  menuState.faction = 'L';
  setMapSize(MAP_SIZES[menuState.size] || 384);
  game = new Game({ seed: menuState.seed, faction: menuState.faction, difficulty: menuState.difficulty, mutators: menuState.mut, layout: menuState.layout, ais: menuState.size === 'small' ? 1 : menuState.ais, teams: menuState.teams && menuState.size !== 'small' && menuState.ais === 3 });
  ais = game.pids.filter(q => q !== game.human).map(q => new AI(game, q)); ai = ais[0];
  if (load) apply(game, ais, load.state); // before the renderer, which reads the ground and trees when it is built
  R = new Renderer($('game') as HTMLCanvasElement, game, $('mini') as HTMLCanvasElement);
  if (!load) loadRules(); $('behav').style.display = 'none'; closeAllBWins();
  const s = game.starts[0]; R.cam.centerOn(s.x + 2, s.y + 2);
  sound.faction = menuState.faction; sound.mood = 'calm';
  game.onEvent = onGameEvent;
  initOutliner({ game, select: l => selectEnts(l, false), jump: (x, y) => R.cam.centerOn(x, y), squads: squadRowsNow });
  setupSandbox();
  speed = menuState.mut.turbo ? 1.5 : 1; nextAuto = game.time + AUTOSAVE_SECS; paused = false; $('pausebanner').style.display = 'none'; $('pausemenu').style.display = 'none'; $('btn-pause').textContent = '⏸'; running = true; tipIdx = 0; slowmo = 0;
  resize(); refreshCard();
  const f = menuState.faction;
  if (load) restoreView(load.info.meta);
  else { announce(f === 'L' ? 'Light the lanterns. Hold back the dark.' : 'Smother the light. The night is ours.', true);
  announce('Map: ' + (LAYOUTS[game.layout] || game.layout) + ' · seed ' + menuState.seed, false, 'tip'); }
  document.body.dataset.faction = f;
}

// ======================================================================= events / announcer
function announce(text: string, speak = false, cls = '') {
  const el = document.createElement('div'); el.className = 'msg ' + cls; el.textContent = text;
  $('msgs').prepend(el); const life = cls === 'tip' ? 11000 : 5000; setTimeout(() => el.classList.add('fade'), life); setTimeout(() => el.remove(), life + 1500);
  while ($('msgs').children.length > 6) $('msgs').lastChild!.remove();
  if (speak) sound.speak(text);
}
function banner(title: string, sub: string, col: string) {
  const b = $('banner'); b.innerHTML = `<div class="bt" style="color:${col}">${title}</div><div class="bs">${sub}</div>`; b.classList.remove('show'); void b.offsetWidth; b.classList.add('show');
}
function onGameEvent(type: string, d: any) {
  const me = game.human; const myF = game.players[me].faction;
  const inView = (x: number, y: number) => { const [sx, sy] = R.cam.toScreen(x, y); return sx > -100 && sy > -100 && sx < R.cam.W + 100 && sy < R.cam.H + 100; };
  switch (type) {
    case 'sfx': if (!d.x || inView(d.x, d.y)) { sound.play(d.name, 1 / Math.max(1, R.cam.zoom < 0.7 ? 2 : 1)); if (d.name === 'hit' || d.name.startsWith('shot')) sound.battle = Math.min(1, sound.battle + 0.05); } break;
    case 'treefell': R.dirtyTex.add(d); break;
    case 'error': announce(d, false, 'err'); sound.play('error'); break;
    case 'built': announce(BLDGS[d.key].name + ' complete'); sound.play('built'); break;
    case 'trained': sound.play('trained'); break;
    case 'attacked':
      if (game.time - lastAttackMsg > 15) { lastAttackMsg = game.time; announce(d.worker ? 'Our workers are under attack!' : d.bldg ? 'Our base is under attack!' : 'Our forces are engaged!', true, 'warn'); sound.play('alarm'); R.pings.push({ x: d.x, y: d.y, t: 0, c: '#f44' }); }
      lastAlert = { x: d.x, y: d.y }; sound.battle = 1; outlNoteAttack(d.x, d.y); break;
    case 'bldglost': announce(BLDGS[d.key].name + ' destroyed', false, 'warn'); break;
    case 'tier': if (d.owner === me) { const n = TIER_NAMES[myF][d.tier]; banner('Tier ' + d.tier + ': ' + n, 'New units and buildings unlocked', PAL[myF].light); sound.play('horn'); sound.speak('We have advanced to the ' + n + ' age.'); refreshCard(); } else announce('The enemy has advanced to tier ' + d.tier, false, 'warn'); break;
    case 'eventwarn': { const t: any = { eclipse: 'The moon is turning red...', storm: 'Thunder rumbles on the horizon...', aurora: 'The sky begins to shimmer...', fog: 'A cold fog rolls in...', starfall: 'Stars begin to fall from the sky...' }; announce(t[d.kind], true, 'event'); break; }
    case 'eventstart': {
      const sub: any = { eclipse: 'The swarm pours out of every hole. Light shrinks and the dark bites harder. Three minutes until it sets.', storm: 'Lightning strikes at random and sets forests alight. Rain douses fires.', aurora: 'Light swells. Lamplighters fight harder. The Gloam burn.', fog: 'Vision is cut short for everyone.', starfall: 'Meteors rain down. Where they land, shards of star-oil can be harvested.' };
      banner(d.name.toUpperCase(), sub[d.kind], d.kind === 'eclipse' ? '#ff4040' : d.kind === 'aurora' ? '#80ffc0' : d.kind === 'starfall' ? '#ffc070' : '#b0c0e0');
      sound.mood = d.kind; sound.play(d.kind === 'storm' ? 'thunder' : 'horn'); sound.speak(d.name); break;
    }
    case 'eventend': sound.mood = 'calm'; announce(d.name + ' has passed.'); break;
    case 'leviathanwarn': announce('The sea churns... something ancient stirs beneath the strait.', true, 'event'); break;
    case 'leviathan': banner('THE LEVIATHAN RISES', 'A sea god hunts the strait. Slay it for a vast bounty.', '#66e0ff'); sound.play('roar'); sound.speak('The Leviathan has risen!'); R.pings.push({ x: d.x, y: d.y, t: 0, c: '#6ef' }); lastAlert = d; break;
    case 'leviathan_slain': banner('LEVIATHAN SLAIN', d.owner === me ? 'Its hoard is yours: +600 / +1000' : 'The enemy claims its hoard', '#66e0ff'); sound.play('win'); break;
    case 'objcap': { const name = d.obj.objKind === 'lighthouse' ? 'Lighthouse' : 'Ember Shrine'; announce((d.owner === me ? name + ' captured! ' : 'The enemy captured a ' + name + '. ') + (d.obj.objKind === 'lighthouse' ? '' : '(+15% damage to holder)'), true, d.owner === me ? 'good' : 'warn'); sound.play(d.owner === me ? 'relic' : 'alarm'); break; }
    case 'objlost': if (d.owner === me) announce('We are losing a ' + d.obj.objKind + '!', false, 'warn'); break;
    case 'relic': if (d.owner === me) { announce(d.msg, true, 'good'); sound.play('relic'); } else announce('The enemy plundered a treasure.', false, 'warn'); break;
    case 'superready': if (d.owner === me) { announce(BLDGS[d.key].name + ' is ready. Press F with it selected.', true, 'good'); refreshCard(); } break;
    case 'enemysuper': banner('WARNING', 'Enemy superweapon detected: ' + BLDGS[d.key].name, '#ff5050'); sound.play('alarm'); sound.speak('Warning. Enemy superweapon detected.'); break;
    case 'super': if (d.owner !== me) { banner(d.kind === 'lance' ? 'SUNFORGE LANCE INBOUND' : 'THE ABYSS OPENS', 'Enemy superweapon launched!', '#ff5050'); sound.speak('Enemy superweapon launched!'); R.pings.push({ x: d.x, y: d.y, t: 0, c: '#f44' }); lastAlert = d; } else sound.play('horn'); break;
    case 'herodied': announce(d.owner === me ? 'Your hero has fallen! Revive at your hall in 60s.' : 'The enemy hero has fallen!', true, d.owner === me ? 'warn' : 'good'); break;
    case 'heroready': if (d.owner === me) { announce(UNITS[d.key].name + ' has arrived!', true, 'good'); } else announce('The enemy hero takes the field.', false, 'warn'); break;
    case 'ability': if (d.owner !== me) announce(d.kind === 'flare' ? 'Solar Flare!' : 'Mother Murk swallows the light!', false, 'warn'); break;
    case 'bearerdown': if (d.owner === me) { announce('A bearer has fallen! Its ' + d.n + ' followers ' + (d.rule === 'join' ? 'look for another bearer.' : d.rule === 'hold' ? 'hold position.' : 'run for the nearest light.'), true, 'warn'); R.pings.push({ x: d.x, y: d.y, t: 0, c: '#fc6' }); lastAlert = { x: d.x, y: d.y }; } break;
    case 'improved': if (d.owner === me) { const k: string = d.key; const nm = k === 'lvl' ? BLDGS[d.bkey].name + ' reached a new level' : k.startsWith('upg:') ? ((BLDG_UPGS[d.bkey] || []).find(u => u.key === k.slice(4))?.name || 'Upgrade') + ' complete' : 'Research complete: ' + (RESEARCH.find(r => r.key === k.slice(4))!.names[myF][game.players[me].research[k.slice(4) as 'atk'] - 1]); announce(nm, false, 'good'); sound.play('built'); refreshCard(true); } break;
    case 'snatchwarn': if (d.owner === me) { R.pings.push({ x: d.x, y: d.y, t: 0, c: '#f22' }); if (inView(d.x, d.y)) sound.play('error'); } break;
    case 'snatched': if (d.owner === me) { announce(UNITS[d.key].name + (d.died ? ' was taken by the dark.' : ' was dragged into the dark and clawed free.'), d.died, 'warn'); lastAlert = { x: d.x, y: d.y }; } break;
    case 'smotherer': if (d.owner === me || game.isAlly(me, d.owner)) { announce('Something is drinking the light...', true, 'warn'); R.pings.push({ x: d.x, y: d.y, t: 0, c: '#3ff0d8' }); } break;
    case 'snuffed': if (d.owner === me) announce('A light has gone out.', true, 'warn'); break;
    case 'swarmraid': if (d.owner !== undefined && d.owner !== me && !game.isAlly(me, d.owner)) break; // a raid on someone else's town: no ping (it would show where their buildings are)
      announce('Something is crawling out of the dark...', true, 'warn'); sound.play('alarm'); R.pings.push({ x: d.x, y: d.y, t: 0, c: '#3ff0d8' }); lastAlert = { x: d.x, y: d.y }; break;
    case 'watcherspot': if (d.owner === me && inView(d.x, d.y) && game.vis[game.tileOf(d.x, d.y)]) { announce('Something very tall is standing at the edge of the light.', false, 'warn'); sound.play('creak'); } break;
    case 'watcherreport': if (d.owner === me) { announce('The Watcher saw you. The dark knows where your weak lamp is.', true, 'warn'); sound.play('creak'); R.pings.push({ x: d.x, y: d.y, t: 0, c: '#3ff0d8' }); lastAlert = { x: d.x, y: d.y }; } break;
    case 'swarmrise': announce('The holes are opening!', true, 'warn'); break;
    case 'swarmrecall': announce('The Blood Moon sets. The swarm crawls back underground.', false, 'event'); break;
    case 'tallone': banner('THE TALL ONE', 'Something has climbed out of the deepest pit. Kill it to seal the pit for good.', '#e8e6e0'); sound.play('roar'); R.pings.push({ x: d.x, y: d.y, t: 0, c: '#fff' }); lastAlert = d; break;
    case 'pitsealed': announce('The deep pit is sealed.', true, 'good'); break;
    case 'meteors': announce('Meteors streak across the sky!', false, 'event'); break;
    case 'wave': if (game.difficulty !== 'hard') { announce('An enemy war party is on the move!', true, 'warn'); sound.play('horn'); } break;
    case 'hqlost': if (d.owner === me) { banner('YOUR LAST HQ HAS FALLEN', 'Finish a new one within ' + d.secs + 's or the match is lost', '#ff5050'); sound.play('alarm'); sound.speak('Our last headquarters has fallen. Build a new one!'); } else announce('The enemy has lost their last HQ. Hunt them down before they rebuild!', true, 'good'); break;
    case 'hqrestored': if (d.owner === me) announce('New HQ finished. You are back in the fight.', true, 'good'); else announce('The enemy has finished a new HQ.', false, 'warn'); break;
    case 'gameover': { slowmo = 3; const lost = [...game.list].reverse().find(e => e.kind === 'bldg' && e.dead && e.owner !== d.winner && game.isEnemy(d.winner, e.owner)); if (lost) R.cam.centerOn(lost.x, lost.y); } setTimeout(() => endGame(d.winner === me), 4000); sound.play(d.winner === me ? 'win' : 'lose'); sound.speak(d.winner === me ? 'Victory!' : 'Defeat.'); break;
  }
}

// ======================================================================= HUD
function fmtTime(t: number) { const m = Math.floor(t / 60), s = Math.floor(t % 60); return m + ':' + String(s).padStart(2, '0'); }
function updateHud() {
  const p = game.players[game.human]; const f = p.faction; const rn = RES_NAMES[f];
  const cap = game.storeCap[game.human], sb = !!game.mut.sandbox; const fmt = (v: number) => Math.floor(v) + (sb ? '' : ' / ' + cap);
  $('r-t').textContent = rn[0] + ' ' + fmt(p.res.t); $('r-t').style.color = !sb && p.res.t >= cap ? '#ff9a7a' : '';
  $('r-o').textContent = rn[1] + ' ' + fmt(p.res.o); $('r-o').style.color = !sb && p.res.o >= cap ? '#ff9a7a' : '';
  $('r-m').textContent = 'Metal ' + fmt(p.res.m); $('r-m').style.color = !sb && p.res.m >= cap ? '#ff9a7a' : ''; ($('r-m').parentElement as HTMLElement).style.display = p.faction === 'L' ? '' : 'none'; // the Gloam have no lines yet
  const fe = $('r-f'); fe.textContent = 'Food ' + Math.floor(p.food) + ' (' + (p.foodRate >= 0 ? '+' : '') + p.foodRate.toFixed(1) + '/s) · Mood ' + Math.round(p.mood); (fe.parentElement as HTMLElement).style.display = p.faction === 'L' ? '' : 'none'; fe.style.color = p.food <= 0 ? '#ff7a6a' : p.mood < 40 ? '#ffb347' : '';
  $('r-s').textContent = 'Supply ' + p.supply + '/' + p.cap;
  $('r-s').classList.toggle('full', p.supply >= p.cap);
  $('r-tier').textContent = 'Tier ' + p.tier + ' · ' + TIER_NAMES[f][p.tier];
  $('clock').textContent = fmtTime(game.time) + (speed !== 1 ? ' ×' + speed : '') + (paused ? ' ⏸' : '') + (game.dark ? ' · ' + game.dark.mood(game.human) : '');
  if (p.hqGrace >= 0) { $('event').textContent = 'NEW HQ NEEDED ' + Math.ceil(p.hqGrace) + 's'; $('event').className = 'ev-eclipse'; } else { const ev = game.event; $('event').textContent = ev ? ev.name + ' ' + Math.ceil(ev.life - ev.t) + 's' : game.leviathanSpawned ? '' : 'Leviathan wakes ' + fmtTime(Math.max(0, 900 - game.time));
  $('event').className = ev ? 'ev-' + ev.kind : ''; }
  const hero = game.get(p.heroId);
  updateSquads(); updateOutliner();
  updateIdle(); updateResTip();
}
// ------------------------------------------------------------ resource hover (income and upkeep breakdown)
let resHover = '';
function resTipHtml(k: string): string {
  const p = game.players[game.human], nm: Record<string, string> = { t: RES_NAMES[p.faction][0], o: RES_NAMES[p.faction][1], m: 'Metal', f: 'Food' };
  const sg = (v: number) => (v >= 0 ? '+' : '−') + Math.abs(v).toFixed(Math.abs(v) < 0.1 && v !== 0 ? 2 : 1) + '/s';
  const line = (label: string, v: number) => `<div class="rl ${v >= 0 ? 'up' : 'dn'}"><span>${label}</span><b>${sg(v)}</b></div>`;
  let lines: [string, number][], net: number, foot = '';
  if (k === 'f') {
    const b = game.foodBreakdown(game.human);
    lines = [[`Farms ×${b.farmN}`, b.farms], [`Workers ×${b.workerN} eat`, b.workers], [`Soldiers and others ×${b.soldierN} eat`, b.soldiers], [`Townsfolk ×${b.folkN} eat`, b.folk]];
    net = p.foodRate; foot = p.food <= 0 ? 'Out of food: people are starving.' : net < 0 ? 'Runs out in ' + Math.ceil(p.food / -net) + 's at this rate.' : '';
  } else {
    lines = []; for (const f of game.flow.values()) if (f.res === k) lines.push([f.label, f.rate]);
    net = lines.reduce((a, l) => a + l[1], 0); foot = 'Average of the last ' + FLOW_WINDOW + 's.';
  }
  lines = lines.filter(l => Math.abs(l[1]) >= 0.005 || k === 'f').sort((a, b) => b[1] - a[1]);
  const cap = game.storeCap[game.human], stock = k === 'f' ? Math.floor(p.food) : Math.floor((p.res as any)[k]) + ' / ' + cap;
  return `<h4><span>${nm[k]}</span><span>${stock}</span></h4>` + (lines.map(l => line(l[0], l[1])).join('') || '<div class="rl"><span>Nothing coming in or going out</span></div>') + `<div class="rl net ${net >= 0 ? 'up' : 'dn'}"><span>Net</span><b>${sg(net)}</b></div>` + (foot ? `<div class="rfoot">${foot}</div>` : '');
}
function updateResTip() {
  const tip = $('restip'); if (!resHover) { tip.style.display = 'none'; return; }
  const anchor = $('r-' + resHover).parentElement as HTMLElement, r = anchor.getBoundingClientRect();
  tip.innerHTML = resTipHtml(resHover); tip.style.display = 'block'; tip.style.left = Math.max(8, r.left) + 'px'; tip.style.top = r.bottom + 6 + 'px';
}
function bindResTip() {
  for (const k of ['t', 'o', 'm', 'f']) { const el = $('r-' + k).parentElement as HTMLElement; if ((el as any)._tip) continue; (el as any)._tip = true; el.addEventListener('mouseenter', () => { resHover = k; updateResTip(); }); el.addEventListener('mouseleave', () => { resHover = ''; updateResTip(); }); }
}
// ------------------------------------------------------------ idle workers (circle under the squads)
let idleOpen = false, idleSig = '';
const idleWorkers = () => game.list.filter(e => !e.dead && e.kind === 'unit' && e.owner === game.human && e.u?.worker && e.order!.type === 'idle' && !e.down && !e.carriedBy && !e.inInfirmary).sort((a, b) => (a.san ?? 100) - (b.san ?? 100));
function updateIdle() {
  const el = $('idlebtn'), ws = idleWorkers(), sq = $('squads');
  el.style.display = ws.length ? 'block' : 'none'; if (!ws.length) { idleOpen = false; idleSig = ''; idleCur = -1; return; }
  const top = Math.min(sq.getBoundingClientRect().bottom + 14, innerHeight - 330); // sits under the squad column
  if (el.style.top !== top + 'px') el.style.top = top + 'px';
  const sig = ws.length + '|' + idleOpen + '|' + ws.map(w => w.id + ':' + Math.round((w.san ?? 100) / 5)).join(',');
  if (sig === idleSig) return; idleSig = sig;
  const row = (w: Ent) => { const sn = Math.round(w.san ?? 100); return `<div class="irow" data-id="${w.id}"><span class="inm">${w.name || w.u!.name}</span><span class="isan"><i style="width:${sn}%;background:${sn < 15 ? '#d44' : sn < 35 ? '#d84' : sn < 60 ? '#cb5' : '#7c5'}"></i></span></div>`; };
  el.innerHTML = `<div class="icirc" title="Idle workers">${ws.length}<small>idle</small></div>` + (idleOpen ? `<div class="ilist"><h4><span>Idle workers · ${ws.length}</span><span class="ibtn" data-all="1">Select all</span></h4>${ws.slice(0, 30).map(row).join('')}<div class="ihint">Click selects · right-click goes there</div></div>` : '');
}
let idleCur = -1; // id of the idle worker the circle last jumped to
/** right-click on the circle: jump to a random idle worker, then the next one on each further click (by id, wrapping) */
function idleCycle() {
  const ws = idleWorkers().sort((a, b) => a.id - b.id); if (!ws.length) return;
  const w = idleCur < 0 ? ws[Math.floor(Math.random() * ws.length)] : ws.find(x => x.id > idleCur) || ws[0];
  idleCur = w.id; R.cam.centerOn(w.x, w.y);
}
function bindIdle() {
  const el = $('idlebtn'); if ((el as any)._bound) return; (el as any)._bound = true;
  for (const ev of ['mousedown', 'mouseup', 'dblclick']) el.addEventListener(ev, e => e.stopPropagation());
  el.addEventListener('contextmenu', e => { e.preventDefault(); e.stopPropagation(); if ((e.target as HTMLElement).closest('.icirc')) { idleCycle(); return; } const r = (e.target as HTMLElement).closest('.irow') as HTMLElement | null, w = r && game.get(+r.dataset.id!); if (w) R.cam.centerOn(w.x, w.y); });
  el.addEventListener('click', e => {
    e.stopPropagation(); const t = e.target as HTMLElement;
    if (t.closest('.icirc')) { idleOpen = !idleOpen; idleSig = ''; updateIdle(); return; }
    if (t.closest('[data-all]')) { selectEnts(idleWorkers(), false); return; }
    const r = t.closest('.irow') as HTMLElement | null, w = r && game.get(+r.dataset.id!); if (w) selectEnts([w], false);
  });
}
// ------------------------------------------------------------ squad panel
// One square per squad (a bearer and the units with it) in a column at the top left, the hero's square first.
// Army units with no bearer share one "Loose units" square at the bottom. Clicking a square selects that squad and opens
// it to the right; the arrows on each unit move it to the squad above or below.
interface SquadRow { leader: Ent | null; units: Ent[]; hero?: boolean }
let squadOpen = -2; // leader id of the open row (-1 = the loose row, -2 = none)
let squadSig = '', squadRows: SquadRow[] = [], squadLastClick = { id: -3, t: 0 };
function squadRowsNow(): SquadRow[] {
  const p = game.players[game.human];
  const mine = game.list.filter(e => !e.dead && e.kind === 'unit' && e.owner === game.human && !e.u!.worker);
  const leaderOf = new Map<number, number>();
  for (const e of mine) {
    if (e.order!.type === 'follow') leaderOf.set(e.id, e.order!.target!);
    else if (e.squad && e.squad !== e.id) leaderOf.set(e.id, e.squad);
  }
  const byLeader = new Map<number, Ent[]>();
  for (const e of mine) { const l = leaderOf.get(e.id); if (l === undefined) continue; const L = game.get(l); if (!L || L.dead || L.owner !== game.human || leaderOf.has(L.id)) continue; let a = byLeader.get(l); if (!a) byLeader.set(l, a = []); a.push(e); }
  const rows: SquadRow[] = [];
  const hero = game.get(p.heroId);
  const inSquad = new Set<number>();
  if ((hero && !hero.dead) || p.heroDeadT > 0) { // the hero's square sits at the bottom, also while it waits to return
    rows.push({ leader: hero && !hero.dead ? hero : null, units: hero ? byLeader.get(hero.id) || [] : [], hero: true });
    if (hero) inSquad.add(hero.id); for (const a of rows[0].units) inSquad.add(a.id);
  }
  for (const [l, a] of [...byLeader].sort((x, y) => x[0] - y[0])) { if (hero && l === hero.id) continue; const L = game.get(l)!; rows.push({ leader: L, units: a }); inSquad.add(l); for (const u of a) inSquad.add(u.id); }
  const loose = mine.filter(e => !inSquad.has(e.id));
  if (mine.length) rows.push({ leader: null, units: loose }); // always there, so a unit can be sent out of its squad
  return rows;
}
const rowKey = (r: SquadRow) => r.hero ? (r.leader ? r.leader.id : -4) : r.leader ? r.leader.id : -1;
function updateSquads() {
  const p = game.players[game.human], f = p.faction;
  const rows = squadRowsNow();
  if (!rows.some(r => rowKey(r) === squadOpen)) squadOpen = -2;
  const pct = (e: Ent) => Math.round(e.hp / e.maxHp * 10);
  const sig = rows.map(r => rowKey(r) + ':' + (r.leader ? r.leader.id + '.' + pct(r.leader) + (r.leader.fmode || '') + (R.selection.has(r.leader.id) ? 's' : '') : '') + '/' + r.units.map(u => u.id + '.' + pct(u) + (R.selection.has(u.id) ? 's' : '')).join(',')).join('|') + '#' + squadOpen + '#' + portraitCount + '#' + Math.ceil(p.heroCd) + '#' + Math.ceil(p.heroDeadT) + f;
  if (sig === squadSig) return; squadSig = sig; squadRows = rows;
  const hb = (e: Ent) => `<div class="hb"><div style="width:${e.hp / e.maxHp * 100}%"></div></div>`;
  const html: string[] = [];
  rows.forEach((r, i) => {
    const key = rowKey(r), all = (r.leader ? [r.leader] : []).concat(r.units), open = key === squadOpen && all.length > 0;
    const sel = all.length > 0 && all.every(u => R.selection.has(u.id));
    let sq: string;
    if (!r.hero && !r.leader && !r.units.length) sq = `<div class="sq empty" title="Loose units: army units with no bearer">–</div>`;
    else if (r.hero && !r.leader) sq = `<div class="sq dead" title="Your hero returns soon">${p.heroDeadT > 0 ? Math.ceil(p.heroDeadT) + 's' : ''}</div>`;
    else {
      const icon = r.leader ? r.leader.key! : r.units[0].key!;
      const avg = all.reduce((a, u) => a + u.hp / u.maxHp, 0) / all.length;
      const mode = r.leader && r.units.length ? `<span class="md ${r.leader.fmode === 'engage' ? 'eng' : 'hold'}">${r.leader.fmode === 'engage' ? '⚔' : f === 'L' ? '☀' : '☾'}</span>` : '';
      const hk = r.hero ? (p.heroCd > 0 ? `<span class="cd">${Math.ceil(p.heroCd)}</span>` : '<span class="hk">F</span>') : '';
      const name = r.leader ? (r.hero ? r.leader.u!.name.split(',')[0] : r.leader.u!.name + "'s squad") : 'Loose units';
      sq = `<div class="sq${sel ? ' act' : ''}${open ? ' open' : ''}" data-row="${i}" title="${name}: click to select and open, double-click to jump"><img src="${unitPic(icon, f, 46)}">${hk}${mode}<span class="n">${all.length}</span><div class="hb"><div style="width:${avg * 100}%"></div></div></div>`;
    }
    let tray = '';
    if (open) {
      const shown = all.slice(0, 14);
      tray = '<div class="tray">' + shown.map(u => {
        const lead = u === r.leader;
        const into = (j: number) => !lead && j >= 0 && j < rows.length && (u.u!.solo ? !rows[j].leader : !rows[j].hero || !!(rows[j].leader?.u!.bearer || rows[j].leader?.officer)); // solo units (scouts) never join; a hero that can't lead takes no units
        const up = into(i - 1), dn = into(i + 1);
        return `<div class="ch${lead ? ' lead' : ''}${R.selection.has(u.id) ? ' act' : ''}" data-u="${u.id}" title="${u.u!.name}${lead ? ' (leads this squad)' : ''}"><img src="${unitPic(u.key!, f, 38)}">${hb(u)}${up ? `<span class="ar up" data-mv="${u.id}" data-to="${i - 1}">▲</span>` : ''}${dn ? `<span class="ar dn" data-mv="${u.id}" data-to="${i + 1}">▼</span>` : ''}</div>`;
      }).join('') + (all.length > shown.length ? `<div class="more">+${all.length - shown.length}</div>` : '') + '</div>';
    }
    html.push(`<div class="srow">${sq}${tray}</div>`);
  });
  $('squads').innerHTML = html.join('');
}
function squadClick(ev: MouseEvent) {
  ev.stopPropagation(); if (ev.button !== 0) return;
  const t = ev.target as HTMLElement;
  const mv = t.closest('[data-mv]') as HTMLElement | null;
  if (mv) { moveToSquad(+mv.dataset.mv!, squadRows[+mv.dataset.to!]); return; }
  const ch = t.closest('[data-u]') as HTMLElement | null;
  if (ch) { const u = game.get(+ch.dataset.u!); if (u) selectEnts([u], ev.shiftKey); squadSig = ''; updateSquads(); return; }
  const sq = t.closest('[data-row]') as HTMLElement | null; if (!sq) return;
  const r = squadRows[+sq.dataset.row!]; if (!r) return;
  const all = (r.leader ? [r.leader] : []).concat(r.units); if (!all.length) return;
  const key = rowKey(r), now = performance.now();
  if (squadLastClick.id === key && now - squadLastClick.t < 350) { const c = r.leader || all[0]; R.cam.centerOn(c.x, c.y); squadLastClick.t = 0; return; }
  squadLastClick = { id: key, t: now };
  selectEnts(all, ev.shiftKey);
  squadOpen = squadOpen === key ? -2 : key;
  squadSig = ''; updateSquads();
}
function moveToSquad(id: number, to: SquadRow | undefined) {
  const u = game.get(id); if (!u || !to) return;
  u.squad = undefined;
  if (!to.leader) { // into the loose units: leave the bearer and stand still
    game.setOrder(u, { type: 'idle' });
    announce(u.u!.name + ' leaves the squad'); sound.play('ui_move');
  } else if (game.cmdFollow([id], to.leader.id) === 0) { announce(u.u!.name + " can't join that squad" + ((u.u!.domain === 'sea') !== (to.leader.u!.domain === 'sea') ? ' (ships and land units stay apart)' : ''), false, 'err'); sound.play('error'); return; }
  else { R.pings.push({ x: to.leader.x, y: to.leader.y, t: 0, c: '#ffe08a' }); sound.play('ui_move'); }
  game.formationTick(); squadSig = ''; updateSquads();
}
let cardSig = '';
function selected(): Ent[] { return [...R.selection].map(id => game.get(id)).filter(Boolean) as Ent[]; }
interface Btn { key: string; label: string; icon?: string; tip: string; act: () => void; dis?: boolean; cost?: { t: number; o: number }; prog?: number }
type Cost2 = { t: number; o: number; m?: number };
/** Cost text for a tooltip: each resource you lack (and Pop when the supply cap is full) is wrapped in a red span. `sup` = supply the item needs. */
function costHtml(p: any, c: Cost2, sup = 0, pending = 0): string {
  const rn = RES_NAMES[p.faction as Faction]; const bad = (x: string, no: boolean) => no ? `<span class=miss>${x}</span>` : x;
  const parts = [bad(`${c.t} ${rn[0]}`, p.res.t < c.t)];
  if (c.o) parts.push(bad(`${c.o} ${rn[1]}`, p.res.o < c.o));
  if (c.m) parts.push(bad(`${c.m} Metal`, p.res.m < c.m));
  if (sup) parts.push(bad(`${sup} Pop`, !game.mut.sandbox && p.supply + pending + sup > p.cap));
  return parts.join(' · ');
}
/** Supply already promised by every queued unit of the human player. */
function pendingSupply(): number { return game.list.reduce((s, e) => s + (!e.dead && e.kind === 'bldg' && e.owner === game.human ? e.prod!.reduce((a, q) => a + (UNITS[q.key]?.supply || 0), 0) : 0), 0); }
type CardTab = 'orders' | 'eco' | 'mil' | 'def' | 'sup' | 'train';
const TAB_NAMES: Record<CardTab, string> = { orders: 'Orders', eco: 'Economy', mil: 'Military', def: 'Defence', sup: 'Support', train: 'Train' };
const ROLE_TAB: Record<string, CardTab> = { storage: 'eco', dropoff: 'eco', supply: 'eco', farm: 'eco', gather: 'eco', prod: 'mil', stable: 'mil', dock: 'mil', air: 'mil', siege: 'mil', tower: 'def', light: 'def', super: 'def' };
let cardTab: CardTab = 'orders'; let tabCtx = '';
/** Which tabs the command card offers for the current selection. Training from anywhere is always there. */
function cardTabs(): CardTab[] {
  const sel = selected().filter(e => e.owner === game.human); const units = sel.filter(e => e.kind === 'unit');
  const t: CardTab[] = [];
  if (units.length) t.push('orders');
  if (units.some(u => u.u!.worker)) t.push('eco', 'mil', 'def', 'sup');
  if (!sel.length || units.length) t.push('train');
  return t;
}
function syncTab() {
  const tabs = cardTabs(); if (!tabs.length) { cardTab = 'orders'; tabCtx = ''; return; }
  const ctx = tabs.join(); if (ctx !== tabCtx) { cardTab = tabs[0]; tabCtx = ctx; }
  if (!tabs.includes(cardTab)) cardTab = tabs[0];
}
/** Train a unit at the producer with the shortest queue, without selecting the building. */
function trainAnywhere(k: string) {
  const prods = game.list.filter(e => !e.dead && e.kind === 'bldg' && e.owner === game.human && e.built && e.b!.trains?.includes(k));
  if (!prods.length) return; prods.sort((a, b) => a.prod!.length - b.prod!.length); game.train(prods[0].id, k);
}
function cardButtons(): Btn[] {
  const sel = selected().filter(e => e.owner === game.human);
  syncTab();
  if (!sel.length && cardTab !== 'train') return [];
  const p = game.players[game.human]; const f = p.faction; const rn = RES_NAMES[f];
  const out: Btn[] = [];
  const units = sel.filter(e => e.kind === 'unit');
  const costStr = (c: Cost2, sup = 0) => costHtml(p, c, sup, sup ? pendingSupply() : 0);
  if (cardTab === 'train') {
    const keys = 'WRTYUIOZPNMXVC'; const seen = new Set<string>();
    for (const b of game.list) {
      if (b.dead || b.kind !== 'bldg' || b.owner !== game.human || !b.built) continue;
      for (const k of b.b!.trains || []) {
        if (k.startsWith('tier') || seen.has(k) || !UNITS[k]) continue; seen.add(k);
        const u = UNITS[k]; const locked = u.tier > p.tier; const n = game.list.filter(e => !e.dead && e.kind === 'bldg' && e.owner === game.human && e.built && e.b!.trains?.includes(k)).length;
        const vsTxt = u.attack ? `<br><i>${u.attack.type}</i> attack · ${u.armor} armour · ${u.domain}` : `<br>${u.armor} armour · ${u.domain}`;
        out.push({ key: keys[out.length] || '', label: u.name.split(',')[0], tip: `<b>${u.name}</b> — ${costStr(u.cost, u.supply)}<br>${u.desc}${vsTxt}<br>Trained at your ${b.b!.name}${n > 1 ? ' with the shortest queue (' + n + ' built)' : ''}.${locked ? `<br><span class=lock>Requires tier ${u.tier}</span>` : ''}`, cost: u.cost, dis: locked || !game.afford(p, u.cost), icon: 'u:' + k, act: () => trainAnywhere(k) });
      }
    }
    return out;
  }
  if (units.length && cardTab === 'orders') {
    out.push({ key: 'A', label: 'Attack', tip: 'Attack-move: fight anything on the way [A]', act: () => { amoveMode = true; patrolMode = false; } });
    out.push({ key: 'S', label: 'Stop', tip: 'Stop [S]', act: () => game.cmdStop(units.map(u => u.id)) });
    out.push({ key: 'H', label: 'Hold', tip: 'Hold position [H]', act: () => game.cmdHold(units.map(u => u.id)) });
    out.push({ key: 'P', label: 'Patrol', tip: 'Patrol between here and a point [P]', act: () => { patrolMode = true; amoveMode = false; } });
    if (units.some(u => !u.u!.worker)) out.push({ key: 'C', label: 'Explore', tip: '<b>Explore</b> [C]<br>Drag a box on the map: the unit scouts unexplored ground inside it and never goes past its border. Click without dragging to explore anywhere.', act: () => { R.targeting = 'explore'; R.fbStart = null; amoveMode = patrolMode = false; } });
    const upKey = units.find(u => u.u!.upTo)?.key; const upg = upKey ? units.filter(u => u.key === upKey) : []; // one kind at a time, so the price is exact
    if (upg.length) {
      const info = game.canUpgradeUnit(upg[0]); const ok = upg.filter(u => game.canUpgradeUnit(u).ok); const to = UNITS[upg[0].u!.upTo!]; const c = upg[0].u!.upCost!;
      const total: Cost2 = { t: c.t * ok.length, o: c.o * ok.length, m: (c.m || 0) * ok.length };
      out.push({ key: 'T', label: 'Upgrade: ' + to.name + (ok.length > 1 ? ' ×' + ok.length : ''), tip: `<b>Upgrade to ${to.name}</b> — ${costStr(c)} each${ok.length > 1 ? `<br>${ok.length} units: ${costStr(total)}` : ''}<br>${to.desc}<br>They keep their name and rank.${!info.ok && info.why ? `<br><span class=lock>${info.why}</span>` : ''}`, dis: !ok.length || !game.afford(p, total), cost: total, act: () => { game.upgradeUnits(ok.map(u => u.id)); refreshCard(true); } });
    }
    const hero = units.find(u => u.u!.hero);
    if (hero) out.push({ key: 'F', label: hero.u!.ability === 'flare' ? 'Flare' : 'Swallow', tip: hero.u!.desc + (p.heroCd > 0 ? ` (ready in ${Math.ceil(p.heroCd)}s)` : ''), dis: p.heroCd > 0, act: () => { R.targeting = hero.u!.ability!; }, prog: p.heroCd > 0 ? 1 - p.heroCd / 50 : undefined });
    const throwers = units.filter(u => u.u!.attack?.proj === 'flask');
    if (throwers.length) out.push({ key: 'B', label: 'Burn', tip: `<b>Burn</b> (${throwers.length > 1 ? throwers.length + ' Pitchthrowers' : 'Pitchthrower'})<br>Click a spot: they walk into range and hurl a flask of burning pitch. Lights trees, timber buildings and anyone standing there. Fire spreads, and burns your own trees and towns too.`, act: () => { R.targeting = 'burn'; R.fbStart = null; amoveMode = patrolMode = false; } });
    const fbs = units.filter(u => game.fbSpec(u));
    if (fbs.length) {
      const best = fbs.reduce((a, b) => ((a.fbCd || 0) <= (b.fbCd || 0) ? a : b)); const sp = game.fbSpec(best)!; const cd = Math.max(0, best.fbCd || 0);
      out.push({ key: 'G', label: 'Firebreak', tip: `<b>Firebreak</b> (${best.u!.name})<br>Click and drag to lay a line of cold water-light up to ${sp.len} tiles long. Fire can't spread across it for 3 minutes.<br>Fliers lay longer lines and recharge faster (${sp.cd}s).${cd > 0 ? `<br>Ready in ${Math.ceil(cd)}s` : ''}`, dis: cd > 0, prog: cd > 0 ? 1 - cd / sp.cd : undefined, act: () => { R.targeting = 'firebreak'; R.fbStart = null; amoveMode = patrolMode = false; } });
    }
    // bearers & formations
    const bearers = units.filter(u => u.u!.bearer || u.officer), shielders = bearers.filter(u => u.u!.ability === 'shield');
    const nonLeaders = units.filter(u => !u.u!.solo && !((u.u!.bearer || u.officer) && (u.nFollow || 0) > 0));
    if (nonLeaders.length && !(units.length === 1 && bearers.length === 1)) out.push({ key: 'J', label: 'Follow', tip: '<b>Follow a bearer</b><br>Click one of your bearers: these units ring up inside its light and move with it. Shortcut: right-click the bearer.', act: () => { R.targeting = 'follow'; amoveMode = patrolMode = false; } });
    const lamps = units.filter(u => game.hasLantern(u));
    if (lamps.length) {
      const cur = lamps.every(u => (u.lmode || 'open') === (lamps[0].lmode || 'open')) ? (lamps[0].lmode || 'open') : 'mixed';
      const next = cur === 'open' ? 'hooded' : cur === 'hooded' ? 'out' : 'open';
      out.push({ key: 'K', label: 'Lantern: ' + (cur === 'mixed' ? 'Mixed' : cur[0].toUpperCase() + cur.slice(1)), tip: `<b>Lantern: ${cur}</b><br>Open: full light, seen from afar as a glow. Hooded: a small light and a faint glow. Out: no light, hidden in the dark, but the dark drains health and snatchers hunt you. In the dark you are only spotted within 3 tiles, or for a few seconds after attacking. [K] cycles.`, act: () => { game.setLantern(lamps.map(u => u.id), next as any); refreshCard(true); } });
    }
    const officers = units.filter(u => u.officer);
    if (officers.length) {
      const cd = Math.max(0, Math.min(...officers.map(o => o.rallyCd || 0)));
      out.push({ key: 'R', label: 'Rally', tip: `<b>Rally</b><br>An officer steadies the squad: morale back to 70 and runners nearby return. 45s cooldown.${cd > 0 ? `<br>Ready in ${Math.ceil(cd)}s` : ''}`, dis: cd > 0, prog: cd > 0 ? 1 - cd / 45 : undefined, act: () => { if (game.cmdRally(officers.map(o => o.id))) refreshCard(true); } });
    }
    if (shielders.length) {
      const best = shielders.reduce((a, b) => ((a.shieldCd || 0) <= (b.shieldCd || 0) ? a : b)); const cd = Math.max(0, best.shieldCd || 0);
      out.push({ key: 'D', label: f === 'L' ? 'Aegis' : 'Carapace', tip: `<b>${f === 'L' ? 'Aegis' : 'Carapace'}</b><br>A dome around the bearer for 6s: everyone of yours inside takes 80% less damage. 40s cooldown.${cd > 0 ? `<br>Ready in ${Math.ceil(cd)}s` : ''}`, dis: cd > 0, prog: cd > 0 ? 1 - cd / 40 : undefined, act: () => { const r = shielders.filter(s => !(s.shieldCd! > 0)); for (const s of r) game.castShield(s); if (r.length) refreshCard(true); } });
    }
    if (bearers.length) {
      const engage = bearers.every(b => (b.fmode || game.players[game.human].rules.bearers.fmode) === 'engage');
      const lt = f === 'L' ? 'light' : 'darkness';
      out.push({ key: 'M', label: engage ? 'Engage' : f === 'L' ? 'Hold Light' : 'Hold Dark', tip: `<b>Formation mode: ${modeName(engage ? 'engage' : 'hold')}</b><br>${engage ? `Followers chase enemies a little way out of the ${lt}, then come back.` : `Followers only fight from inside the ${lt}, so the ${f === 'L' ? 'dark' : 'light'} can't hurt them.`}<br>Click to switch.`, act: () => { game.setFormationMode(bearers.map(b => b.id), engage ? 'hold' : 'engage'); refreshCard(true); } });
      if (bearers.some(b => (b.nFollow || 0) > 0)) out.push({ key: 'U', label: 'Release', tip: 'Release all followers of the selected bearers.', act: () => { for (const b of bearers) game.cmdRelease(b.id); refreshCard(true); } });
    }
  }
  if (units.length && cardTab !== 'orders' && units.some(u => u.u!.worker)) {
    const keysList = 'WRTYUIOZPNMXVC'; let n = 0;
    BUILD_LIST[f].forEach(k => {
      const b = BLDGS[k]; if ((ROLE_TAB[b.role] || 'sup') !== cardTab) return;
      const locked = b.tier > p.tier;
      out.push({ key: keysList[n++] || '', label: b.name, tip: `<b>${b.name}</b> — ${costStr(b.cost)}<br>${b.desc}${locked ? `<br><span class=lock>Requires tier ${b.tier}</span>` : ''}`, dis: locked || !game.afford(p, b.cost), cost: b.cost, icon: 'b:' + k, act: () => { if (locked) return; R.placing = { key: k, tx: 0, ty: 0, ok: false }; } });
    });
  }
  // a selected building's buttons live in its own window (bldgButtons)
  return out;
}
/** Buttons for one of your buildings, split into the Train tab (units, superweapon) and the Upgrades tab. */
function bldgButtons(b: Ent): { train: Btn[]; upg: Btn[] } {
  const p = game.players[game.human]; const f = p.faction; const rn = RES_NAMES[f];
  const costStr = (c: Cost2, sup = 0) => costHtml(p, c, sup, sup ? pendingSupply() : 0);
  const train: Btn[] = [], upg: Btn[] = [];
  if (!b.built) { train.push({ key: 'X', label: 'Cancel', tip: 'Cancel construction (75% refund)', act: () => game.cancelBuilding(b.id) }); return { train, upg }; }
  const keysList = 'WRTYUIOZPNMXVC';
  (b.b!.trains || []).forEach((k, i) => {
    if (k.startsWith('tier')) {
      const need = k === 'tier2' ? 1 : 2; if (p.tier !== need) return; const c = TIER_COST[k];
      upg.push({ key: keysList[i], label: 'Level ' + ['', 'I', 'II', 'III'][need + 1] + ': ' + TIER_NAMES[f][need + 1], tip: `<b>Raise the HQ to level ${['', 'I', 'II', 'III'][need + 1]} (${TIER_NAMES[f][need + 1]})</b> — ${costStr(c)}<br>Unlocks new buildings and stronger barracks lines. The HQ's level is your tier.`, cost: c, dis: !game.afford(p, c) || b.prod!.some(q => q.key.startsWith('tier')), icon: 'tier', act: () => { game.train(b.id, k); refreshCard(true); } });
      return;
    }
    const u = UNITS[k]; const locked = u.tier > p.tier;
    const vsTxt = u.attack ? `<br><i>${u.attack.type}</i> attack · ${u.armor} armour · ${u.domain}` : `<br>${u.armor} armour · ${u.domain}`;
    train.push({ key: keysList[i], label: u.name.split(',')[0], tip: `<b>${u.name}</b> — ${costStr(u.cost, u.supply)}<br>${u.desc}${vsTxt}${locked ? `<br><span class=lock>Requires tier ${u.tier}</span>` : ''}`, cost: u.cost, dis: locked || !game.afford(p, u.cost), icon: 'u:' + k, act: () => { game.train(b.id, k); } });
  });
  const imp = (key: string, hk: string, icon: string, desc: string) => {
    const info = game.improveInfo(b, key); if (!info) return;
    if (!info.ok && (info.why === 'Already done' || info.why === 'Already level III' || info.why === 'Fully researched')) return;
    const q = b.prod!.find(x => x.key === key);
    upg.push({ key: hk, label: info.name, icon, cost: info.cost, tip: `<b>${info.name}</b> — ${costStr(info.cost)} · ${info.time}s<br>${desc}${!info.ok ? `<br><span class=lock>${info.why}</span>` : ''}`, dis: !info.ok || !game.afford(p, info.cost), prog: q ? q.t / q.total : undefined, act: () => { game.train(b.id, key); refreshCard(true); } });
  };
  imp('lvl', 'L', 'lvl', `Raise this ${b.b!.name} to the next level: +25% health, +15% ${f === 'L' ? 'light' : 'darkness'} radius, +20% production speed${b.b!.attack ? ', +20% damage, +0.5 range' : ''}.`);
  (BLDG_UPGS[b.key] || []).forEach((u, i) => imp('upg:' + u.key, 'KJG'[i] || '', 'upg', u.desc));
  if (b.b!.role === 'prod') RESEARCH.forEach((r, i) => imp('res:' + r.key, 'XCV'[i], 'res', r.desc + ` (army-wide, level ${game.players[game.human].research[r.key] + 1} of ${r.max})`));
  if (b.b!.super) train.unshift({ key: 'F', label: 'FIRE', tip: `<b>${b.b!.name}</b><br>${b.charge! >= SUPER_CHARGE ? 'Ready! Click a target.' : 'Charging: ' + Math.floor(b.charge! / SUPER_CHARGE * 100) + '%'}`, dis: b.charge! < SUPER_CHARGE, prog: b.charge! / SUPER_CHARGE, act: () => { R.targeting = b.b!.super!; } });
  return { train, upg };
}
function refreshCard(force = false) {
  if (!R) return;
  const btns = cardButtons(); const p = game.players[game.human]; const tabs = cardTabs();
  const sig = cardTab + tabs.join() + '>' + btns.map(b => b.key + b.label + (b.dis ? 1 : 0) + (b.prog !== undefined ? Math.floor(b.prog * 20) : '')).join('|') + p.tier + '#' + portraitCount + btns.map(b => (b.tip.match(/<span class=miss>[^<]*/g) || []).join('')).join('');
  if (sig === cardSig && !force) return; cardSig = sig;
  const card = $('card'); card.innerHTML = '';
  const f = p.faction;
  if (tabs.length > 1 || (tabs.length === 1 && tabs[0] === 'train')) {
    const bar = document.createElement('div'); bar.className = 'ctabs';
    for (const t of tabs) { const tb = document.createElement('button'); tb.className = 'ctab' + (t === cardTab ? ' on' : ''); tb.textContent = TAB_NAMES[t]; tb.onclick = ev => { ev.stopPropagation(); cardTab = t; sound.play('ui'); refreshCard(true); }; bar.appendChild(tb); }
    card.appendChild(bar);
  }
  for (const b of btns) card.appendChild(makeBtn(b, f));
  checkSelWindow();
}
/** One command button (the card's and the building windows' share this look and behaviour). */
function makeBtn(b: Btn, f: Faction, after?: () => void): HTMLElement {
  const el = document.createElement('button'); el.className = 'cb' + (b.dis ? ' dis' : '');
  let icon = '';
  if (b.icon?.startsWith('u:')) icon = `<img src="${unitPic(b.icon.slice(2), f, 44)}">`;
  else if (b.icon?.startsWith('b:')) icon = `<div class="bico">${bldgImg(b.icon.slice(2), f, 40)}</div>`;
  else icon = `<div class="bico">${({ Attack: '⚔', Stop: '■', Hold: '⛨', Patrol: '⇄', Explore: '⌖', Flare: '☀', Swallow: '☾', FIRE: '☄', Cancel: '✕', Follow: '⚑', Aegis: '◎', Carapace: '◎', Engage: '⚔', 'Hold Light': '☼', 'Hold Dark': '☾', Release: '⤧' } as any)[b.label] || ({ tier: '⬆', lvl: '★', upg: '⚒', res: '⚗' } as any)[b.icon || ''] || '•'}</div>`;
  el.innerHTML = `${icon}<span class="hk">${b.key}</span><span class="lb">${b.label}</span>${b.prog !== undefined ? `<div class="pg" style="height:${(1 - Math.min(1, b.prog)) * 100}%"></div>` : ''}`;
  el.onclick = (ev) => { ev.stopPropagation(); pressBtn(b); after?.(); };
  el.onmouseenter = () => { const t = $('tip'); t.innerHTML = b.tip; t.style.display = 'block'; const w = el.closest('.bwin'); if (w) placeTipBy(w as HTMLElement, el); };
  el.onmouseleave = () => { const t = $('tip'); t.style.display = 'none'; t.style.left = t.style.top = t.style.right = t.style.bottom = ''; };
  (el as any)._key = b.key; (el as any)._act = b;
  return el;
}
function pressBtn(b: Btn) { if (!b.dis || b.label === 'FIRE') { b.act(); sound.play('ui'); } else sound.play('error'); }
function placeTipBy(win: HTMLElement, btn: HTMLElement) {
  const t = $('tip'), wr = win.getBoundingClientRect(), br = btn.getBoundingClientRect();
  const tw = t.offsetWidth || 340, th = t.offsetHeight || 80;
  const left = wr.left - tw - 10 > 0 ? wr.left - tw - 10 : Math.min(window.innerWidth - tw - 6, wr.right + 10);
  t.style.right = 'auto'; t.style.bottom = 'auto'; t.style.left = left + 'px'; t.style.top = Math.max(6, Math.min(window.innerHeight - th - 6, br.top)) + 'px';
}

// ================================================================ building windows
// Each building you click opens its own floating window (Damon picked layout B, 2026-12-20):
// one fixed card, right of centre: selecting another building swaps it, Esc or a non-building selection closes it.
type BTab = 'train' | 'upg' | 'info';
interface BWin { id: number; el: HTMLElement; min: boolean; tab: BTab; sig: string; hsig: string; qsig: string; btns: Btn[] }
const bwins = new Map<number, BWin>();
let lastSelKey = '';
const uiZoom = () => parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--ui')) || 1;
/** The window on top that isn't minimised: hotkeys go to it. */
function topBWin(): BWin | null {
  const els = Array.from($('wins').children) as HTMLElement[];
  for (let i = els.length - 1; i >= 0; i--) { const w = [...bwins.values()].find(x => x.el === els[i]); if (w && !w.min) return w; }
  return null;
}
/** Clicking one of your buildings opens (or brings back) its window. */
function checkSelWindow() {
  const key = [...R.selection].join(); if (key === lastSelKey) return; lastSelKey = key;
  const s = selected(); if (s.length && s.every(e => e.kind === 'bldg' && e.owner === game.human)) openBWin(s[0].id); else if (bwins.size) { closeAllBWins(); lastSelKey = key; }
}
function focusBWin(w: BWin) { const box = $('wins'); if (box.lastElementChild !== w.el) box.appendChild(w.el); updateTray(); }
function openBWin(id: number) {
  const e = game.get(id); if (!e || e.dead) return;
  for (const o of [...bwins.values()]) if (o.id !== id) closeBWin(o); // one card at a time
  let w = bwins.get(id);
  if (!w) {
    const el = document.createElement('div'); el.className = 'bwin';
    el.innerHTML = `<div class="bw-bar"><span class="bw-t"></span><button class="bw-btn bw-x" title="Close (Esc)">✕</button></div><div class="bw-head"></div><div class="bw-tabs"></div><div class="bw-body"></div><div class="bw-q"></div>`;
    $('wins').appendChild(el);
    const nw: BWin = { id, el, min: false, tab: 'train', sig: '', hsig: '', qsig: '', btns: [] }; w = nw;
    bwins.set(id, nw);
    const bar = el.querySelector('.bw-bar') as HTMLElement;
    bar.addEventListener('dblclick', ev => { if ((ev.target as HTMLElement).closest('button')) return; const b = game.get(id); if (b) R.cam.centerOn(b.x, b.y); });
    (el.querySelector('.bw-x') as HTMLElement).onclick = ev => { ev.stopPropagation(); closeBWin(nw); sound.play('ui'); };
    el.addEventListener('mousedown', () => focusBWin(nw));
    el.addEventListener('wheel', ev => ev.stopPropagation());
    el.addEventListener('contextmenu', ev => ev.preventDefault());
    const bb = bldgButtons(e); if (!bb.train.length && bb.upg.length) nw.tab = 'upg'; else if (!bb.train.length) nw.tab = 'info';
  }
  w.min = false; focusBWin(w); renderBWin(w, true); updateTray();
}
function closeBWin(w: BWin) {
  w.el.remove(); bwins.delete(w.id); updateTray();
  const t = $('tip'); t.style.display = 'none';
  if (R.selection.size === 1 && R.selection.has(w.id)) { R.selection.clear(); refreshCard(true); }
}
function renderBWin(w: BWin, force = false) {
  const e = game.get(w.id);
  if (!e || e.dead || e.owner !== game.human) { closeBWin(w); return; }
  w.el.classList.toggle('min', w.min); if (w.min) return;
  const p = game.players[game.human]; const f = p.faction; const b = e.b!; const lvl = ['', 'I', 'II', 'III'][e.level || 1];
  w.el.classList.toggle('sel', R.selection.has(w.id));
  // header: picture, health, add-ons
  const addons = [...(b.role === 'hq' && f === 'L' ? [(e.upgs || []).includes('annex') ? 'Common Room' : 'Common Room (built in)'] : []), ...(e.upgs || []).map(k => (BLDG_UPGS[e.key] || []).find(u => u.key === k)?.name)].filter(Boolean).join(' · ');
  const hsig = (bldgPic(e.key!, f, 64, e.level || 1) ? 'a' : 'g') + b.name + lvl + Math.ceil(e.hp) + '/' + Math.ceil(e.maxHp) + addons + (e.built ? '' : Math.floor(e.progress! * 100));
  if (force || hsig !== w.hsig) {
    w.hsig = hsig; (w.el.querySelector('.bw-t') as HTMLElement).textContent = b.name + ' ' + lvl;
    const hp = e.hp / e.maxHp;
    (w.el.querySelector('.bw-head') as HTMLElement).innerHTML = `<div class="bigico">${bldgImg(e.key!, f, 64, e.level || 1)}</div><div class="bw-hi"><div class="nm">${b.name} <span class=rank>${lvl}</span></div>${addons ? `<div class="st">${addons}</div>` : ''}<div class="bw-hp"><div style="width:${hp * 100}%;background:${hp > 0.5 ? '#9ccf6a' : hp > 0.25 ? '#e8b04a' : '#e0583a'}"></div></div><div class="st">${Math.ceil(e.hp)} / ${Math.ceil(e.maxHp)}${!e.built ? ' · building ' + Math.floor(e.progress! * 100) + '%' : ''}</div></div>`;
  }
  // tabs and buttons
  const bb = bldgButtons(e); w.btns = [...bb.train, ...bb.upg];
  const tabs: [BTab, string][] = [];
  if (bb.train.length) tabs.push(['train', bb.train.some(x => x.icon?.startsWith('u:')) ? 'Train' : 'Command']);
  if (bb.upg.length) tabs.push(['upg', 'Upgrades']);
  tabs.push(['info', 'Info']);
  if (!tabs.some(t => t[0] === w.tab)) w.tab = tabs[0][0];
  const list = w.tab === 'train' ? bb.train : w.tab === 'upg' ? bb.upg : [];
  const sig = w.tab + tabs.map(t => t[0]).join() + '>' + list.map(x => x.key + x.label + (x.dis ? 1 : 0) + (x.prog !== undefined ? Math.floor(x.prog * 20) : '')).join('|') + p.tier + '#' + portraitCount + list.map(b => (b.tip.match(/<span class=miss>[^<]*/g) || []).join('')).join('');
  if (force || sig !== w.sig) {
    w.sig = sig;
    const tb = w.el.querySelector('.bw-tabs') as HTMLElement; tb.innerHTML = '';
    for (const [t, name] of tabs) { const x = document.createElement('button'); x.className = 'ctab' + (t === w.tab ? ' on' : ''); x.textContent = name; x.onclick = ev => { ev.stopPropagation(); w.tab = t; sound.play('ui'); renderBWin(w, true); }; tb.appendChild(x); }
    const body = w.el.querySelector('.bw-body') as HTMLElement; body.innerHTML = '';
    body.classList.toggle('grid', w.tab !== 'info');
    if (w.tab === 'info') body.innerHTML = `<div class="ds">${b.desc}</div>${b.trains ? '<div class="st">Right-click the ground while it is selected to set its rally point.</div>' : ''}<div class="st">Double-click this title bar to jump to it.</div>`;
    else for (const x of list) body.appendChild(makeBtn(x, f, () => renderBWin(w, true)));
  }
  // production queue (click to cancel, drag to reorder)
  if (qDrag) return;
  const qsig = e.prod!.map(it => it.key + Math.floor(it.t / it.total * 30)).join();
  if (force || qsig !== w.qsig) {
    w.qsig = qsig;
    (w.el.querySelector('.bw-q') as HTMLElement).innerHTML = e.prod!.length ? '<div class="queue">' + e.prod!.map((it, i) => `<div class="qi" data-i="${i}" data-b="${e.id}" title="Click to cancel · drag to reorder">${it.key.startsWith('tier') ? '⬆' : it.key === 'lvl' ? '★' : it.key.startsWith('upg:') ? '⚒' : it.key.startsWith('res:') ? '⚗' : `<img src="${unitPic(it.key, f, 32)}">`}${i === 0 ? `<div class="qp" style="width:${it.t / it.total * 100}%"></div>` : ''}</div>`).join('') + '</div>' : '';
  }
}
function updateBWins() { for (const w of [...bwins.values()]) renderBWin(w); }
function updateTray() { /* no tray any more: one fixed card */ }
function closeAllBWins() { for (const w of [...bwins.values()]) { w.el.remove(); bwins.delete(w.id); } lastSelKey = ''; updateTray(); }
/** Building picture: concept art/** Building picture: concept art when it has loaded, a glyph otherwise. */
function bldgImg(k: string, f: string, size: number, lvl = 1) { const src = bldgPic(k, f, size, lvl); return src ? `<img src="${src}" style="width:${size}px;height:${size}px">` : bldgGlyph(k); }
function bldgGlyph(k: string) { const m: any = { hq: '🏰', light: '🏮', supply: '⌂', dropoff: '⛁', gather: '⚒', prod: '⚔', dock: '⚓', air: '🪁', siege: '⚙', tower: '♜', super: '☄' }; const r = BLDGS[k].role; return m[r] || '▣'; }
// production queue: click an item to cancel it (refund), drag it onto another slot to reorder
let qDrag: { b: number; i: number; x: number; y: number; moved: boolean; el: HTMLElement } | null = null;
function setupQueueDrag() {
  document.addEventListener('mousedown', ev => {
    const qi = (ev.target as HTMLElement).closest('#selinfo .qi, .bwin .qi') as HTMLElement | null; if (!qi || ev.button !== 0) return;
    ev.preventDefault(); qDrag = { b: +qi.dataset.b!, i: +qi.dataset.i!, x: ev.clientX, y: ev.clientY, moved: false, el: qi };
  });
  window.addEventListener('mousemove', ev => {
    if (!qDrag) return;
    if (!qDrag.moved && Math.hypot(ev.clientX - qDrag.x, ev.clientY - qDrag.y) > 6) { qDrag.moved = true; qDrag.el.classList.add('drag'); }
    if (qDrag.moved) {
      qDrag.el.style.transform = `translate(${ev.clientX - qDrag.x}px, 0)`;
      document.querySelectorAll('.qi').forEach(q => q.classList.remove('drop'));
      const over = (document.elementFromPoint(ev.clientX, ev.clientY) as HTMLElement | null)?.closest('.qi') as HTMLElement | null;
      if (over && over !== qDrag.el && over.dataset.b === qDrag.el.dataset.b) over.classList.add('drop');
    }
  });
  window.addEventListener('mouseup', ev => {
    if (!qDrag) return; const d = qDrag; qDrag = null;
    if (!d.moved) { game.cancelTrain(d.b, d.i); sound.play('ui'); }
    else {
      d.el.style.visibility = 'hidden'; const over = (document.elementFromPoint(ev.clientX, ev.clientY) as HTMLElement | null)?.closest('.qi') as HTMLElement | null;
      if (over && +over.dataset.b! === d.b) { game.moveTrain(d.b, d.i, +over.dataset.i!); sound.play('ui'); }
    }
    updateSelPanel(); const bw = bwins.get(d.b); if (bw) renderBWin(bw, true);
  });
}
function updateSelPanel() {
  if (qDrag) return; // don't rebuild under a drag
  const sel = selected(); const el = $('selinfo'); const prevH = el.dataset.h; el.dataset.h = '';
  // your buildings show in their own windows; the bottom panel is only for units and things you inspect
  el.style.display = !sel.length || sel.every(e => e.kind === 'bldg' && e.owner === game.human) ? 'none' : '';
  if (!sel.length) { el.innerHTML = '<div class="hint">Left-click or drag to select. Right-click to command.<br>Build only inside your ' + (game.players[game.human].faction === 'L' ? 'light' : 'darkness') + '.</div>'; return; }
  if (sel.length === 1) {
    const e0 = sel[0]; const own = e0.owner === game.human; const f = isP(e0.owner) ? game.players[e0.owner].faction : 'N';
    // an enemy building out of sight shows as you last saw it, not its live state
    const e = e0.kind === 'bldg' && e0.seen && game.fogged(e0) && !game.vis[game.tileOf(e0.x, e0.y)] ? { ...e0, ...e0.seen, prod: [] } as Ent : e0;
    if (e.kind === 'unit') {
      const u = e.u!; const a = u.attack;
      const html = `<div class="single"><img src="${unitPic(e.key!, f, 72)}"><div><div class="nm">${e.name ? e.name + ' · ' : ''}${e.officer ? 'Officer ' : ''}${u.name}${e.rank ? ' <span class=rank>' + '★'.repeat(e.rank) + '</span>' : ''}</div>${own && e.name ? '<div class="st"><button id="renameBtn">Rename</button>' + (game.canPromote(e) ? ' <button id="promoteBtn">Promote to officer</button>' : (e.officer ? ' Leads a squad: right-click it with units selected' : ((e.rank || 0) >= 1 && game.canPromote({ ...e, rank: 3 } as any) ? ' Rank ' + e.rank + '/3 to promote' : ''))) + '</div>' : ''}
      <div class="hp">${Math.ceil(e.hp)} / ${Math.ceil(e.maxHp)}</div>
      ${e.down ? `<div class="st enemy">Down${e.inInfirmary ? ' · being treated' : e.carriedBy ? ' · being carried' : ' · ' + Math.ceil(e.downT || 0) + 's left'}</div>` : ''}${own && e.san !== undefined ? `<div class="st">Sanity ${Math.round(e.san)}${e.brokeT! > 0 ? ' · ' + (e.brokeKind === 'freeze' ? 'frozen' : e.brokeKind === 'wander' ? 'wandering' : 'fleeing') : e.san < 25 ? ' · fraying' : ''}${(e.traits || []).length ? ' · ' + e.traits!.map(t => t === 'fearsDark' ? 'fears the dark' : t).join(', ') : ''}</div>` : ''}${own && game.hasLantern(e) ? `<div class="st">Lantern ${e.lmode || 'open'}</div>` : ''}${own && e.morale !== undefined ? `<div class="st">Morale ${Math.round(game.moraleOf(e))}${e.routT! > 0 ? ' · routing' : game.moraleOf(e) < 25 ? ' · shaken' : ''}</div>` : ''}
      <div class="st">${a ? `${a.type} ${a.dmg}${a.splash ? ' splash' : ''} · range ${a.range}` : 'no attack'} · ${u.armor} armour · ${u.domain}</div>
      <div class="ds">${u.desc}</div>${own && u.bearer ? `<div class="st">Formation: ${e.nFollow || 0} following · ${modeName(e.fmode || game.players[game.human].rules.bearers.fmode)}</div>` : ''}${own && e.order!.type === 'follow' ? `<div class="st">Following ${game.get(e.order!.target)?.u?.name || 'a bearer'}</div>` : ''}${e.carry ? `<div class="st">Carrying ${e.carry} ${e.carryType === 'm' ? 'Metal' : RES_NAMES[f as Faction][e.carryType === 't' ? 0 : 1]}</div>` : ''}${!own ? '<div class="st enemy">' + (e.owner === 2 ? 'Neutral' : 'Enemy') + '</div>' : ''}</div></div>`;
      if (prevH !== html) el.innerHTML = html; el.dataset.h = html;
      const rb = document.getElementById('renameBtn'); if (rb) rb.onclick = () => { const n = window.prompt('Name this person', e.name || ''); if (n) { game.renameUnit(e.id, n); updateSelPanel(); } };
      const pb = document.getElementById('promoteBtn'); if (pb) pb.onclick = () => { if (game.promote(e.id)) updateSelPanel(); };
    } else if (e.kind === 'bldg') {
      const b = e.b!;
      let q = '';
      if (own && e.prod!.length) q = '<div class="queue">' + e.prod!.map((it, i) => `<div class="qi" data-i="${i}" data-b="${e.id}" title="Click to cancel · drag to reorder">${it.key.startsWith('tier') ? '⬆' : it.key === 'lvl' ? '★' : it.key.startsWith('upg:') ? '⚒' : it.key.startsWith('res:') ? '⚗' : `<img src="${unitPic(it.key, f, 32)}">`}${i === 0 ? `<div class="qp" style="width:${it.t / it.total * 100}%"></div>` : ''}</div>`).join('') + '</div>';
      el.innerHTML = `<div class="single"><div class="bigico">${bldgImg(e.key!, game.players[e.owner]?.faction || f, 72, e.level || 1)}</div><div><div class="nm">${b.name} <span class=rank>${['', 'I', 'II', 'III'][e.level || 1]}</span></div>${(e.upgs || []).length || (b.role === 'hq' && f === 'L') ? `<div class="st">${[...(b.role === 'hq' && f === 'L' ? [(e.upgs || []).includes('annex') ? 'Common Room' : 'Common Room (built in)'] : []), ...e.upgs!.map(k => (BLDG_UPGS[e.key] || []).find(u => u.key === k)?.name)].join(' · ')}</div>` : ''}<div class="hp">${Math.ceil(e.hp)} / ${Math.ceil(e.maxHp)}${!e.built ? ' · building ' + Math.floor(e.progress! * 100) + '%' : ''}</div><div class="ds">${b.desc}</div>${b.trains && own ? '<div class="st">Right-click to set rally point</div>' : ''}${q}</div></div>`;
    } else if (e.kind === 'res') el.innerHTML = `<div class="single"><div class="bigico">${e.data?.star ? '✦' : e.key === 'ore' ? '⬡' : '◉'}</div><div><div class="nm">${e.data?.star ? 'Starfall Shard' : e.key === 'ore' ? 'Metal Vein' : RES_NAMES[game.players[game.human].faction][1] + ' Seep'}</div><div class="hp">${Math.floor(e.amount!)} left</div></div></div>`;
    else if (e.kind === 'obj') { const nm: any = { lighthouse: ['Ancient Lighthouse', 'Capture with soldiers (not workers or flyers). Floods a huge area with your light or darkness, grants vision and +1.5 oil/s.'], shrine: ['Ember Shrine', 'Capture with soldiers: +15% damage for all your units while held.'], cache: ['Relic Cache', 'Slay its Hollow guardians, then touch it with any ground unit for a random treasure.'], wreck: ['Sunken Wreck', 'Sail a ship over it to salvage treasure.'] }; const n = nm[e.objKind!]; el.innerHTML = `<div class="single"><div class="bigico">${({ lighthouse: '🗼', shrine: '🔥', cache: '🎁', wreck: '⚓' } as any)[e.objKind!]}</div><div><div class="nm">${n[0]}</div><div class="st">${e.capOwner! >= 0 ? (e.capOwner === game.human ? 'Held by you' : 'Held by the enemy') : ''}</div><div class="ds">${n[1]}</div></div></div>`; }
    return;
  }
  // multi
  const counts: Record<string, Ent[]> = {}; for (const e of sel) (counts[e.key] ||= []).push(e);
  el.innerHTML = '<div class="multi">' + Object.entries(counts).map(([k, es]) => { const f = game.players[es[0].owner]?.faction || 'L'; const hp = es.reduce((s, e) => s + e.hp / e.maxHp, 0) / es.length; return `<div class="mi" data-k="${k}">${UNITS[k] ? `<img src="${unitPic(k, f, 40)}">` : bldgImg(k, f, 40)}<span>${es.length}</span><div class="hb"><div style="width:${hp * 100}%"></div></div></div>`; }).join('') + '</div>';
  el.querySelectorAll<HTMLElement>('.mi').forEach(m => m.onclick = () => { R.selection = new Set(counts[m.dataset.k!].map(e => e.id)); refreshCard(true); });
}

// ======================================================================= input
function pickAt(sx: number, sy: number): Ent | null {
  let best: Ent | null = null, bd = 1e9;
  for (const e of game.list) {
    if (e.dead) continue; const ti = game.tileOf(e.x, e.y);
    if (e.kind === 'unit') {
      if (e.owner !== game.human && (!game.vis[ti] || e.hid)) continue;
      const air = e.u!.domain === 'air';
      const [px, py] = R.cam.toScreen(e.x, e.y); const cy = py - (air ? 48 : 0) * R.cam.zoom - e.u!.size * 30 * R.cam.zoom;
      const r = Math.max(14, e.u!.size * 40) * R.cam.zoom; const d = Math.hypot(sx - px, sy - cy);
      if (d < r && d < bd) { bd = d; best = e; }
    } else if (e.kind === 'bldg' || e.kind === 'res' || e.kind === 'obj') {
      if (!game.explored[ti]) continue;
      if (e.kind === 'bldg' && game.fogged(e) && !game.vis[ti] && !e.seen) continue; // never seen: nothing there to click
      const [wx, wy] = R.cam.toWorld(sx, sy);
      const s = e.kind === 'bldg' ? e.size! : e.objKind === 'lighthouse' ? 2 : 1.2;
      const x0 = e.kind === 'bldg' ? e.tx! : e.x - s / 2, y0 = e.kind === 'bldg' ? e.ty! : e.y - s / 2;
      // also accept clicks on the building body above its footprint
      const [px, py] = R.cam.toScreen(e.x, e.y);
      const inFoot = wx >= x0 && wx <= x0 + s && wy >= y0 && wy <= y0 + s;
      const inBody = Math.abs(sx - px) < s * 22 * R.cam.zoom && sy < py && sy > py - (s * 24 + 30) * R.cam.zoom;
      if ((inFoot || inBody) && bd > 50) { bd = 50; best = e; }
    }
  }
  return best;
}
function selectEnts(list: Ent[], add: boolean) {
  if (!add) R.selection.clear();
  for (const e of list) R.selection.add(e.id);
  if (list.length) { const e = list[0]; if (e.owner === game.human) sound.play('ui_select'); }
  refreshCard(true);
}
function boxSelect(x0: number, y0: number, x1: number, y1: number, add: boolean) {
  const [ax, bx] = [Math.min(x0, x1), Math.max(x0, x1)], [ay, by] = [Math.min(y0, y1), Math.max(y0, y1)];
  const hits = game.list.filter(e => !e.dead && e.kind === 'unit' && e.owner === game.human && (() => { const [px, py] = R.cam.toScreen(e.x, e.y, e.u!.domain === 'air' ? 1.2 : 0); return px >= ax && px <= bx && py - 10 >= ay - 20 && py - 10 <= by; })());
  const army = hits.filter(e => !e.u!.worker);
  selectEnts(army.length ? army : hits, add);
}
function rightClick(sx: number, sy: number, shift: boolean) {
  const [wx, wy] = R.cam.toWorld(sx, sy);
  if (R.placing) { R.placing = null; return; }
  if (R.targeting) { R.targeting = null; return; }
  if (amoveMode || patrolMode) { amoveMode = patrolMode = false; return; }
  const now = performance.now(), dbl = now - lastRight.t < 350 && Math.hypot(sx - lastRight.x, sy - lastRight.y) < 24;
  lastRight = { t: dbl ? 0 : now, x: sx, y: sy };
  const tgt = pickAt(sx, sy);
  if (dbl && !(tgt && game.isEnemy(game.human, tgt.owner))) {
    const ids = selected().filter(u => u.kind === 'unit' && u.owner === game.human && !u.u!.worker).map(u => u.id);
    if (ids.length) { game.cmdMoveSquads(ids, wx, wy, true, shift); R.pings.push({ x: wx, y: wy, t: 0, c: '#f43' }); R.pings.push({ x: wx, y: wy, t: -0.12, c: '#f43' }); redCursorT = 0.5; sound.play('ui_attack'); return; }
  }
  commandAt(wx, wy, tgt, shift);
}
function commandAt(wx: number, wy: number, tgt: Ent | null, shift: boolean) {
  const sel = selected().filter(e => e.owner === game.human);
  if (!sel.length) return;
  const units = sel.filter(e => e.kind === 'unit'), ids = units.map(u => u.id);
  if (!units.length) { for (const b of sel) if (b.kind === 'bldg') game.setRally(b.id, wx, wy); R.pings.push({ x: wx, y: wy, t: 0, c: '#8f8' }); sound.play('ui_move'); return; }
  const workers = units.filter(u => u.u!.worker), others = units.filter(u => !u.u!.worker);
  const ti = game.tileOf(wx, wy);
  if (tgt && game.isEnemy(game.human, tgt.owner) && (tgt.kind === 'unit' || tgt.kind === 'bldg')) { game.cmdAttack(ids, tgt.id, shift); R.pings.push({ x: tgt.x, y: tgt.y, t: 0, c: '#f55' }); sound.play('ui_attack'); return; }
  if (tgt && tgt.kind === 'unit' && tgt.owner === game.human && (tgt.u!.bearer || tgt.officer) && ids.some(id => id !== tgt.id)) { joinFormation(ids, tgt, shift); return; }
  if (workers.length) {
    if (tgt && tgt.kind === 'res') { game.cmdGather(workers.map(w => w.id), tgt.id, 0, shift); R.pings.push({ x: tgt.x, y: tgt.y, t: 0, c: tgt.key === 'ore' ? '#b8c2d8' : '#3be8b0' }); }
    else if (game.inMap(wx, wy) && game.trees[ti] > 0) { game.cmdGather(workers.map(w => w.id), 0, ti, shift); R.pings.push({ x: wx, y: wy, t: 0, c: '#c96' }); }
    else if (tgt && tgt.kind === 'bldg' && tgt.owner === game.human && (!tgt.built || tgt.hp < tgt.maxHp)) game.cmdRepair(workers.map(w => w.id), tgt.id, shift);
    else if (tgt && tgt.kind === 'bldg' && tgt.owner === game.human && tgt.b!.dropoff) { for (const w of workers) { if (w.carry) game.setOrder(w, { type: 'return' }, shift); else game.cmdMove([w.id], wx, wy, false, shift); } }
    else game.cmdMove(workers.map(w => w.id), wx, wy, false, shift);
  }
  if (others.length) { game.cmdMoveSquads(others.map(u => u.id), wx, wy, false, shift); }
  if (!tgt || tgt.kind !== 'res') R.pings.push({ x: wx, y: wy, t: 0, c: '#8f8' });
  if (!tgt) unreachableHint(units, wx, wy);
  sound.play('ui_move');
}
let unreachT = 0;
/** Tell the player when the spot they clicked can't be reached, and show where the units will stop instead. */
function unreachableHint(units: Ent[], wx: number, wy: number) {
  const u = units.find(e => e.u!.domain !== 'air'); if (!u) return;
  const p = game.reachablePoint(u, wx, wy); if (!p.moved) return;
  R.pings.push({ x: p.x, y: p.y, t: -0.1, c: '#c9b48a' });
  if (performance.now() - unreachT > 4000) { unreachT = performance.now(); announce("Can't reach there, going as close as they can", false, 'warn'); }
}
function modeName(m: string | undefined) { return m === 'engage' ? 'Engage' : game.players[game.human].faction === 'L' ? 'Hold the Light' : 'Hold the Dark'; }
function joinFormation(ids: number[], leader: Ent, queued = false) {
  const n = game.cmdFollow(ids, leader.id, queued);
  if (n) { R.pings.push({ x: leader.x, y: leader.y, t: 0, c: '#ffe08a' }); sound.play('ui_move'); announce(n + (n === 1 ? ' unit follows ' : ' units follow ') + leader.u!.name + ' (' + modeName(leader.fmode) + ')'); }
  else { announce('No units could join that formation', false, 'err'); sound.play('error'); }
}
let drag: { x: number; y: number; on: boolean } | null = null, mid: { x: number; y: number; cx: number; cy: number } | null = null;
let lastClick = { t: 0, id: 0 };
function setupInput() {
  const cv = $('game') as HTMLCanvasElement;
  cv.addEventListener('contextmenu', e => e.preventDefault());
  cv.addEventListener('mousedown', e => {
    sound.init(); if (!running) return;
    if (e.button === 1) { mid = { x: e.clientX, y: e.clientY, cx: R.cam.x, cy: R.cam.y }; e.preventDefault(); return; }
    if (e.button === 2 && sbSpawn) { sbSpawn = ''; setupSandboxDraw(); return; }
    if (e.button === 2) { if (R.targeting) { R.targeting = null; R.fbStart = null; return; } rightClick(e.clientX, e.clientY, e.shiftKey); return; }
    const [wx, wy] = R.cam.toWorld(e.clientX, e.clientY);
    if (sbSpawn && game.mut.sandbox) { const n = e.shiftKey ? 5 : 1; for (let i = 0; i < n; i++) game.spawnUnit(sbSide, sbSpawn, wx + (i % 3) * 0.5, wy + Math.floor(i / 3) * 0.5); sound.play('trained'); return; }
    if (R.placing) {
      const p = R.placing; const ws = selected().filter(u => u.u?.worker).map(u => u.id);
      if (p.ok && game.cmdBuild(ws, p.key, p.tx, p.ty, e.shiftKey)) { if (!e.shiftKey) R.placing = null; refreshCard(true); } else if (!p.ok) { announce(game.canPlace(game.human, p.key, p.tx, p.ty).why || 'Cannot build there', false, 'err'); sound.play('error'); }
      return;
    }
    if (R.targeting === 'firebreak' || R.targeting === 'explore') { R.fbStart = [wx, wy]; return; }
    if (R.targeting === 'follow') {
      const t = pickAt(e.clientX, e.clientY);
      if (t && t.kind === 'unit' && t.owner === game.human && (t.u!.bearer || t.officer)) joinFormation(selected().filter(u => u.kind === 'unit' && u.owner === game.human).map(u => u.id), t, e.shiftKey);
      else { announce('Click one of your bearers (Watch Captain, Lantern Porter, Lightbearer, Gloom Carrier, Shroudbearer)', false, 'err'); sound.play('error'); }
      R.targeting = null; refreshCard(true); return;
    }
    if (R.targeting === 'burn') { game.cmdBurn(selected().filter(u => u.kind === 'unit').map(u => u.id), wx, wy, e.shiftKey); R.pings.push({ x: wx, y: wy, t: 0, c: '#f84' }); sound.play('ui_attack'); if (!e.shiftKey) R.targeting = null; refreshCard(true); return; }
    if (R.targeting) {
      const t = R.targeting; const sel = selected();
      if (t === 'flare' || t === 'swallow') { const h = sel.find(u => u.u?.hero); if (h) game.useAbility(h.id, wx, wy); }
      else { const b = sel.find(u => u.b?.super); if (b) game.fireSuper(b.id, wx, wy); }
      R.targeting = null; refreshCard(true); return;
    }
    if (amoveMode || patrolMode) {
      const ids = selected().filter(u => u.kind === 'unit' && u.owner === game.human).map(u => u.id);
      const tgt = pickAt(e.clientX, e.clientY);
      if (amoveMode) { if (tgt && game.isEnemy(game.human, tgt.owner) && tgt.kind !== 'res' && tgt.kind !== 'obj') game.cmdAttack(ids, tgt.id, e.shiftKey); else game.cmdMoveSquads(ids, wx, wy, true, e.shiftKey); R.pings.push({ x: wx, y: wy, t: 0, c: '#f84' }); sound.play('ui_attack'); }
      else { game.cmdPatrol(ids, wx, wy, e.shiftKey); R.pings.push({ x: wx, y: wy, t: 0, c: '#8cf' }); }
      if (!e.shiftKey) amoveMode = patrolMode = false; return;
    }
    drag = { x: e.clientX, y: e.clientY, on: false };
  });
  window.addEventListener('mousemove', e => {
    mouse.x = e.clientX; mouse.y = e.clientY; mouse.inside = true;
    if (!running) return;
    if (mid) { R.cam.x = mid.cx - (e.clientX - mid.x) / R.cam.zoom; R.cam.y = mid.cy - (e.clientY - mid.y) / R.cam.zoom; return; }
    if (drag) { if (Math.hypot(e.clientX - drag.x, e.clientY - drag.y) > 6) drag.on = true; if (drag.on) R.dragBox = [drag.x, drag.y, e.clientX, e.clientY]; }
  });
  window.addEventListener('mouseup', e => {
    if (e.button === 1) { mid = null; return; }
    if (R && R.targeting === 'explore' && R.fbStart && e.button === 0 && running) {
      const [wx, wy] = R.cam.toWorld(e.clientX, e.clientY); const [sx, sy] = R.fbStart; R.fbStart = null; R.targeting = null;
      const box = Math.abs(wx - sx) < 1.5 && Math.abs(wy - sy) < 1.5 ? [0, 0, N, N] : [sx, sy, wx, wy];
      game.cmdExplore(selected().filter(u => u.owner === game.human && u.kind === 'unit').map(u => u.id), box); sound.play('ui'); refreshCard(true); return;
    }
    if (R && R.targeting === 'firebreak' && R.fbStart && e.button === 0 && running) {
      const [wx, wy] = R.cam.toWorld(e.clientX, e.clientY); const [sx, sy] = R.fbStart; R.fbStart = null;
      const mx = (sx + wx) / 2, my = (sy + wy) / 2;
      const cands = selected().filter(u => u.owner === game.human && game.fbSpec(u) && !(u.fbCd! > 0)).sort((a, b) => (game.fbSpec(b)!.len - game.fbSpec(a)!.len) || (Math.hypot(a.x - mx, a.y - my) - Math.hypot(b.x - mx, b.y - my)));
      const u = cands.find(c => Math.hypot(c.x - mx, c.y - my) <= game.fbSpec(c)!.reach) || cands[0];
      if (u && game.cmdFirebreak(u.id, sx, sy, wx, wy)) { R.targeting = null; refreshCard(true); } else if (!u) { announce('Firebreak recharging', false, 'err'); sound.play('error'); }
      return;
    }
    if (!drag || !running) return;
    if (drag.on) boxSelect(drag.x, drag.y, e.clientX, e.clientY, e.shiftKey);
    else {
      const t = pickAt(e.clientX, e.clientY);
      const now = performance.now();
      if (t && t.kind === 'unit' && t.owner === game.human && lastClick.id === t.id && now - lastClick.t < 350) {
        // double click: select all of type on screen
        const same = game.list.filter(o => !o.dead && o.owner === game.human && o.key === t.key && (() => { const [px, py] = R.cam.toScreen(o.x, o.y); return px > 0 && py > 0 && px < R.cam.W && py < R.cam.H; })());
        selectEnts(same, false);
      } else if (t) selectEnts([t], e.shiftKey && t.owner === game.human);
      else if (!e.shiftKey) { R.selection.clear(); refreshCard(true); }
      lastClick = { t: now, id: t?.id || 0 };
    }
    drag = null; R.dragBox = null;
  });
  document.addEventListener('mouseleave', () => mouse.inside = false);
  cv.addEventListener('wheel', e => {
    if (!running) return; e.preventDefault();
    const [wx, wy] = R.cam.toWorld(e.clientX, e.clientY);
    R.cam.zoom = Math.max(0.3, Math.min(1.8, R.cam.zoom * (e.deltaY < 0 ? 1.12 : 1 / 1.12)));
    const [nx, ny] = R.cam.toWorld(e.clientX, e.clientY);
    const [au, av] = R.cam.rotate(wx, wy), [bu, bv] = R.cam.rotate(nx, ny);
    R.cam.x += ((au - bu) - (av - bv)) * 32; R.cam.y += ((au - bu) + (av - bv)) * 16;
  }, { passive: false });
  // minimap
  const mini = $('mini') as HTMLCanvasElement; let miniDrag = false;
  const miniGo = (e: MouseEvent) => { const r = mini.getBoundingClientRect(); const [x, y] = R.miniToWorld((e.clientX - r.left) * mini.width / r.width, (e.clientY - r.top) * mini.height / r.height); return [x, y]; };
  mini.addEventListener('contextmenu', e => e.preventDefault());
  mini.addEventListener('mousedown', e => { if (!running) return; const [x, y] = miniGo(e); if (e.button === 2) { commandAt(x, y, null, e.shiftKey); return; } miniDrag = true; R.cam.centerOn(x, y); });
  window.addEventListener('mousemove', e => { if (miniDrag) { const [x, y] = miniGo(e); R.cam.centerOn(x, y); } });
  window.addEventListener('mouseup', () => miniDrag = false);
  window.addEventListener('keyup', e => { if (e.key === 'Shift' && R) R.shiftHeld = false; });
  window.addEventListener('blur', () => { if (R) R.shiftHeld = false; });
  window.addEventListener('keydown', e => {
    if (e.key === 'Shift' && R) R.shiftHeld = true;
    if (!running) return;
    const k = e.key.length === 1 ? e.key.toUpperCase() : e.key;
    keys.add(e.key);
    if (pmOpen()) { if (e.key === 'Escape') { e.preventDefault(); closePauseMenu(); } return; }
    if (e.key === 'Escape' && $('behav').style.display === 'block') { toggleBehaviour(); return; }
    if (e.key === 'Escape' && sbSpawn) { sbSpawn = ''; setupSandboxDraw(); return; }
    if (e.key === 'Escape') { if (R.placing || R.targeting || amoveMode || patrolMode) { R.placing = null; R.targeting = null; R.fbStart = null; amoveMode = patrolMode = false; } else if ($('help').style.display === 'block') $('help').style.display = 'none'; else if (topBWin() && selected().every(x => x.kind === 'bldg' && x.owner === game.human)) closeBWin(topBWin()!); else if (R.selection.size) { R.selection.clear(); refreshCard(true); } else openPauseMenu(); return; }
    if (e.key === 'F10' || e.key === 'Pause' || (k === 'P' && e.ctrlKey)) { e.preventDefault(); togglePause(); return; }
    if (k === ' ') { e.preventDefault(); if (lastAlert) R.cam.centerOn(lastAlert.x, lastAlert.y); return; }
    if ((k === 'Q' || k === 'E') && !e.ctrlKey && !e.metaKey && !e.altKey) { R.cam.turn(k === 'E' ? 1 : -1); e.preventDefault(); return; }
    if (e.key === 'Home') { const s = game.starts[game.human]; R.cam.centerOn(s.x, s.y); return; }
    if (e.key === 'F1' || k === '`') { e.preventDefault(); const h = game.get(game.players[game.human].heroId); if (h) { selectEnts([h], false); R.cam.centerOn(h.x, h.y); } return; }
    if (e.key === 'F2') { e.preventDefault(); selectEnts(game.list.filter(u => !u.dead && u.kind === 'unit' && u.owner === game.human && !u.u!.worker), false); return; }
    if (k === '.') { const idle = game.list.filter(u => !u.dead && u.owner === game.human && u.u?.worker && u.order!.type === 'idle'); if (idle.length) { const w = idle[(Math.random() * idle.length) | 0]; selectEnts([w], false); R.cam.centerOn(w.x, w.y); } return; }
    if (/^[0-9]$/.test(k)) {
      if (e.ctrlKey || e.metaKey) { e.preventDefault(); groups[k] = [...R.selection]; announce('Group ' + k + ' set'); return; }
      const g = (groups[k] || []).map(id => game.get(id)).filter(Boolean) as Ent[];
      if (g.length) { selectEnts(g, e.shiftKey); const now = performance.now(); if (lastGroupKey.k === k && now - lastGroupKey.t < 400) R.cam.centerOn(g[0].x, g[0].y); lastGroupKey = { k, t: now }; }
      return;
    }
    // B opens Behaviour, except when the command card has a B button (Burn, with Pitchthrowers selected)
    if (k === 'B' && !e.ctrlKey && !(Array.from($('card').children) as any[]).some(el => el._key === 'B')) { toggleBehaviour(); return; }
    // command card hotkeys
    for (const el of Array.from($('card').children) as any[]) if (el._key === k && !e.ctrlKey) { el.click(); e.preventDefault(); return; }
    // building window hotkeys: only while no units are selected, so unit keys never train by surprise
    const fw = selected().some(x => x.kind === 'unit' && x.owner === game.human) ? null : topBWin(); const fb = fw && !e.ctrlKey ? fw.btns.find(x => x.key === k) : undefined;
    if (fw && fb) { pressBtn(fb); renderBWin(fw, true); e.preventDefault(); return; }
    if (k === 'B') { /* build menu is always shown for workers */ }
  });
  window.addEventListener('keyup', e => keys.delete(e.key));
  window.addEventListener('resize', resize);
  $('btn-pause').onclick = () => { if (pmOpen()) closePauseMenu(); else openPauseMenu(); };
  $('pm-resume').onclick = closePauseMenu;
  $('pm-settings').onclick = () => { $('pm-main').style.display = 'none'; $('pm-set').style.display = 'block'; };
  $('pm-setback').onclick = () => { $('pm-set').style.display = 'none'; $('pm-main').style.display = 'block'; };
  const pmShow = (id: string) => { for (const k of ['pm-main', 'pm-set', 'pm-confirm', 'pm-saves']) $(k).style.display = k === id ? 'block' : 'none'; };
  const pmSlots = (mode: 'save' | 'load') => { $('pm-sv-h').textContent = mode === 'save' ? 'SAVE GAME' : 'LOAD GAME'; pmShow('pm-saves'); renderSlots($('pm-sv-list'), mode); };
  $('pm-save').onclick = () => pmSlots('save'); $('pm-load').onclick = () => pmSlots('load'); $('pm-sv-back').onclick = () => pmShow('pm-main');
  $('m-loadbtn').addEventListener('click', () => renderSlots($('ml-list'), 'load'));
  $('pm-quit').onclick = () => { $('pm-main').style.display = 'none'; $('pm-confirm').style.display = 'block'; };
  $('pm-no').onclick = () => { $('pm-confirm').style.display = 'none'; $('pm-main').style.display = 'block'; };
  $('pm-yes').onclick = () => { $('pausemenu').style.display = 'none'; paused = false; $('pausebanner').style.display = 'none'; $('btn-pause').textContent = '⏸'; running = false; $('hud').style.display = 'none'; $('menu').style.display = 'flex'; };
  $('btn-speed').onclick = () => { speed = speed === 1 ? 1.5 : speed === 1.5 ? 2 : speed === 2 ? 0.5 : 1; $('btn-speed').textContent = '×' + speed; };
  $('btn-mute').onclick = () => { sound.setMuted(!sound.muted); $('btn-mute').textContent = sound.muted ? '🔇' : '🔊'; };
  $('btn-voice').onclick = () => { sound.voiceOn = !sound.voiceOn; $('btn-voice').style.opacity = sound.voiceOn ? '1' : '0.4'; };
  $('btn-behav').onclick = () => { if (running) toggleBehaviour(); };
  $('btn-help').onclick = () => { $('help').style.display = $('help').style.display === 'block' ? 'none' : 'block'; };
  $('help').onclick = () => $('help').style.display = 'none';
  $('btn-quit').onclick = () => { if (running && game.winner < 0) { game.players[game.human].alive = false; game.winner = 1; endGame(false); } };
  $('squads').addEventListener('mousedown', squadClick);
  setupQueueDrag();
  $('squads').addEventListener('contextmenu', e => e.preventDefault());
  bindIdle(); bindResTip();
  $('again').onclick = () => { $('end').style.display = 'none'; $('menu').style.display = 'flex'; $('hud').style.display = 'none'; running = false; };
}
function toggleBehaviour() {
  const el = $('behav'); const open = el.style.display !== 'block';
  if (open) renderBehaviour();
  el.style.display = open ? 'block' : 'none'; sound.play('ui');
}
function renderBehaviour() {
  const rules = game.players[game.human].rules; const el = $('behav');
  el.innerHTML = `<div class="bh-head"><h2>Behaviour</h2><span>What your units decide on their own. Changes apply at once. [B] to close.</span><button id="bh-close">✕</button></div><div class="bh-grid">` +
    CATS.map(c => `<div class="bh-cat"><h3>${c.name}</h3><div class="bh-who">${c.who}</div>` + c.rules.map(r => `<label title="${r.help.replace(/"/g, '&quot;')}"><span>${r.label}</span><select data-c="${c.key}" data-r="${r.key}">${r.opts.map(([v, l]) => `<option value="${v}"${rules[c.key][r.key] === v ? ' selected' : ''}>${l}</option>`).join('')}</select><small>${r.help}</small></label>`).join('') + `</div>`).join('') +
    `</div><div class="bh-foot"><button id="bh-reset">Reset to defaults</button></div>`;
  el.querySelectorAll<HTMLSelectElement>('select').forEach(s => s.onchange = () => { (rules as any)[s.dataset.c!][s.dataset.r!] = s.value; sound.play('ui'); saveRules(); });
  $('bh-close').onclick = toggleBehaviour;
  $('bh-reset').onclick = () => { for (const c of CATS) for (const r of c.rules) (rules as any)[c.key][r.key] = r.def; saveRules(); renderBehaviour(); };
}
function saveRules() { try { localStorage.setItem('lanternfall.rules', JSON.stringify(game.players[game.human].rules)); } catch { /* storage blocked */ } }
// ======================================================================= save and load
let nextAuto = 0, saveBusy = false;
function gatherMeta(): SaveMeta {
  const c = R.cam;
  return { seed: menuState.seed, layout: menuState.layout, size: menuState.size, mapN: N, ais: menuState.ais, teams: menuState.teams, difficulty: menuState.difficulty, mut: { ...menuState.mut },
    cam: { x: c.x, y: c.y, zoom: c.zoom, rot: c.rot }, speed, tipIdx, groups: JSON.parse(JSON.stringify(groups)), outl: outlState() };
}
function restoreView(m: SaveMeta) {
  const c = R.cam; c.x = m.cam.x; c.y = m.cam.y; c.zoom = m.cam.zoom; c.rot = m.cam.rot; c.ang = c.rot * Math.PI / 2; c.co = Math.cos(c.ang); c.si = Math.sin(c.ang); c.clamp();
  speed = m.speed; tipIdx = m.tipIdx; for (const k of Object.keys(groups)) delete groups[k]; Object.assign(groups, m.groups); outlRestore(m.outl);
  announce('Game loaded', false, 'tip');
}
async function saveTo(slot: string, quiet = false): Promise<boolean> {
  if (!running || saveBusy || game.winner >= 0) return false;
  saveBusy = true;
  try { await writeSave(slot, game, ais, gatherMeta(), GAME_VERSION); if (!quiet) announce('Game saved', false, 'tip'); return true; }
  catch (err) { console.warn('save failed', err); announce('Could not save the game', false, 'err'); return false; }
  finally { saveBusy = false; }
}
async function loadFrom(slot: string) {
  try {
    const r = await readSave(slot); if (!r) return;
    sound.init(); startGame(r);
  } catch (err) { console.warn('load failed', err); announce('Could not load that save', false, 'err'); }
}
const slotName = (s: string) => s === AUTOSAVE ? 'Autosave' : 'Slot ' + s.replace('slot', '');
const fmtDate = (t: number) => new Date(t).toLocaleString([], { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
/** Fills a list element with one row per slot. mode 'save' shows Save buttons; 'load' shows Load. */
async function renderSlots(el: HTMLElement, mode: 'save' | 'load', msg?: string) {
  let saves: Record<string, SaveInfo> = {};
  try { saves = await listSaves(); } catch { el.innerHTML = '<p>Saving is not available here.</p>'; return; }
  const slots = mode === 'save' ? SLOTS : [AUTOSAVE, ...SLOTS];
  el.innerHTML = slots.map(s => {
    const i = saves[s];
    const info = i ? `<b>${slotName(s)}</b><i>${fmtDate(i.saved)} · ${fmtTime(i.time)} in · ${i.meta.difficulty} · seed ${i.meta.seed}${i.version !== GAME_VERSION ? ` · <span style="color:#d9a04a">saved in ${i.version}</span>` : ''}</i>` : `<b>${slotName(s)}</b><i>Empty</i>`;
    const old = !!i && i.version !== GAME_VERSION;
    const act = mode === 'save' ? `<a class="sb" data-act="save" data-slot="${s}">${i ? 'Overwrite' : 'Save'}</a>` : i ? `<a class="sb" data-act="load" data-slot="${s}"${old ? ' data-old="' + i.version + '"' : ''}>Load</a>` : '';
    return `<div class="sv${i ? '' : ' empty'}"><span class="si">${info}</span>${act}${i && s !== AUTOSAVE ? `<a class="sx" data-act="del" data-slot="${s}" title="Delete">✕</a>` : ''}</div>`;
  }).join('') + `<div class="svmsg">${msg || ''}</div>`;
  el.querySelectorAll<HTMLElement>('[data-act]').forEach(a => a.onclick = async () => {
    const slot = a.dataset.slot!, act = a.dataset.act;
    if (act === 'save') { const ok = await saveTo(slot, true); renderSlots(el, mode, ok ? 'Saved.' : 'Could not save.'); }
    else if (act === 'load') {
      // a save from another build may not match this one (map generation or game data can change): warn once, then let them try
      if (a.dataset.old && !a.dataset.armed) { a.dataset.armed = '1'; a.textContent = 'Load anyway'; (el.querySelector('.svmsg') as HTMLElement).textContent = `This save is from ${a.dataset.old}, you are on ${GAME_VERSION}. It may load wrongly or fail. Click again to try.`; return; }
      loadFrom(slot);
    }
    else if (act === 'del') { await deleteSave(slot); renderSlots(el, mode); }
  });
}
function loadRules() {
  try { const s = localStorage.getItem('lanternfall.rules'); if (!s) return; const saved = JSON.parse(s); const rules = game.players[game.human].rules as any;
    for (const c of CATS) for (const r of c.rules) { const v = saved?.[c.key]?.[r.key]; if (r.opts.some(o => o[0] === v)) rules[c.key][r.key] = v; } } catch { /* ignore */ }
}
let pmWasPaused = false;
function pmOpen() { return $('pausemenu').style.display === 'flex'; }
function openPauseMenu() { if (!running || game.winner >= 0) return; pmWasPaused = paused; paused = true; $('btn-pause').textContent = '▶'; $('pm-main').style.display = 'block'; $('pm-set').style.display = 'none'; $('pm-confirm').style.display = 'none'; $('pm-saves').style.display = 'none'; $('pausemenu').style.display = 'flex'; }
function closePauseMenu() { $('pausemenu').style.display = 'none'; paused = pmWasPaused; $('btn-pause').textContent = paused ? '▶' : '⏸'; }
function togglePause() { paused = !paused; $('btn-pause').textContent = paused ? '▶' : '⏸'; $('pausebanner').style.display = paused ? 'block' : 'none'; }
function resize() { document.documentElement.style.setProperty('--ui', String(Math.max(0.55, Math.min(1, window.innerHeight / 780, window.innerWidth / 1280)).toFixed(2))); const cv = $('game') as HTMLCanvasElement; cv.width = window.innerWidth; cv.height = window.innerHeight; if (R) { R.cam.W = cv.width; R.cam.H = cv.height; } }

// ======================================================================= end screen
function endGame(win: boolean) {
  running = false;
  $('end').style.display = 'flex';
  $('end-title').textContent = win ? 'VICTORY' : 'DEFEAT';
  $('end-title').style.color = win ? '#ffd27a' : '#ff6060';
  const me = game.players[game.human], them = game.players[game.pids.filter(q => game.isEnemy(game.human, q)).sort((x, y) => game.players[y].stats.army.length - game.players[x].stats.army.length || game.players[y].stats.kills - game.players[x].stats.kills)[0] ?? 1];
  const row = (n: string, a: any, b: any) => `<tr><td>${n}</td><td>${a}</td><td>${b}</td></tr>`;
  $('end-stats').innerHTML = `<table><tr><th></th><th>You</th><th>Enemy</th></tr>${row('Time', fmtTime(game.time), '')}${row('Units trained', me.stats.trained, them.stats.trained)}${row('Kills', me.stats.kills, them.stats.kills)}${row('Losses', me.stats.lost, them.stats.lost)}${row('Buildings', me.stats.built, them.stats.built)}${row('Resources gathered', Math.floor(me.stats.gathered), Math.floor(them.stats.gathered))}</table>`;
  const cv = $('chart') as HTMLCanvasElement; const c = cv.getContext('2d')!; c.clearRect(0, 0, cv.width, cv.height);
  const a = me.stats.army, b = them.stats.army; const mx = Math.max(1, ...a, ...b); const n = Math.max(a.length, b.length, 2);
  c.strokeStyle = '#333'; for (let i = 0; i < 4; i++) { c.beginPath(); c.moveTo(0, i * cv.height / 4); c.lineTo(cv.width, i * cv.height / 4); c.stroke(); }
  const line = (arr: number[], col: string) => { c.strokeStyle = col; c.lineWidth = 2.5; c.beginPath(); arr.forEach((v, i) => { const x = i / (n - 1) * cv.width, y = cv.height - v / mx * (cv.height - 10) - 5; i ? c.lineTo(x, y) : c.moveTo(x, y); }); c.stroke(); };
  line(a, PAL[me.faction].team); line(b, PAL[them.faction].team);
  c.fillStyle = '#aaa'; c.font = '12px sans-serif'; c.fillText('Army value over time', 8, 16);
}

// ======================================================================= loop
let last = performance.now(), acc = 0, cardT = 0;
function frame(now: number) {
  const dt = Math.min(0.1, (now - last) / 1000); last = now;
  if (running && game) {
    // camera pan
    const pan = 900 * dt / R.cam.zoom;
    if (keys.has('ArrowLeft')) R.cam.x -= pan; if (keys.has('ArrowRight')) R.cam.x += pan; if (keys.has('ArrowUp')) R.cam.y -= pan; if (keys.has('ArrowDown')) R.cam.y += pan;
    if (mouse.inside && !drag && document.hasFocus()) { const m = 6; if (mouse.x < m) R.cam.x -= pan; if (mouse.x > R.cam.W - m) R.cam.x += pan; if (mouse.y < m) R.cam.y -= pan; if (mouse.y > R.cam.H - m) R.cam.y += pan; }
    R.cam.clamp();
    if (!paused) {
      if (slowmo > 0) slowmo -= dt;
      acc += dt * speed * (slowmo > 0 ? 0.3 : 1); const step = 1 / 30; let n = 0;
      while (acc >= step && n < 8) { for (const e of game.list) if (e.kind === 'unit') { e.px = e.x; e.py = e.y; } game.update(step); for (const a of ais) a.update(step); acc -= step; n++; }
      if (game.winner >= 0) game.updateFx(0);
      else if (game.time >= nextAuto) { nextAuto = game.time + AUTOSAVE_SECS; saveTo(AUTOSAVE, true); }
      if (n >= 8) acc = 0;
    }
    // placement preview
    const [wx, wy] = R.cam.toWorld(mouse.x, mouse.y); R.mouseWorld = [wx, wy];
    if (R.targeting === 'firebreak') { const fb = selected().filter(u => u.owner === game.human && game.fbSpec(u)).sort((a, b) => ((a.fbCd || 0) > 0 ? 1 : 0) - ((b.fbCd || 0) > 0 ? 1 : 0) || game.fbSpec(b)!.len - game.fbSpec(a)!.len)[0]; if (!fb) { R.targeting = null; R.fbStart = null; R.fbInfo = null; } else { const sp = game.fbSpec(fb)!; R.fbInfo = { len: sp.len, reach: sp.reach, x: fb.x, y: fb.y }; } }
    if (R.placing) { const b = BLDGS[R.placing.key]; R.placing.tx = Math.floor(wx - b.size / 2 + 0.5); R.placing.ty = Math.floor(wy - b.size / 2 + 0.5); R.placing.ok = game.canPlace(game.human, R.placing.key, R.placing.tx, R.placing.ty).ok && game.afford(game.players[game.human], b.cost); }
    R.hover = pickAt(mouse.x, mouse.y);
    if (redCursorT > 0) redCursorT -= 1 / 60;
    $('game').style.cursor = redCursorT > 0 ? RED_CURSOR : R.placing || R.targeting ? 'crosshair' : amoveMode || patrolMode ? 'crosshair' : R.hover && game.isEnemy(game.human, R.hover.owner) && R.hover.kind !== 'obj' && R.hover.kind !== 'res' ? 'pointer' : 'default';
    for (const id of [...R.selection]) if (!game.get(id)) R.selection.delete(id);
    // the game moves units 30 times a second; draw them part-way between their last two spots so motion is smooth at any frame rate
    const lerp = paused ? 1 : Math.min(1, acc / (1 / 30)), real: [Ent, number, number][] = [];
    for (const e of game.list) if (e.kind === 'unit' && !e.dead && e.px !== undefined && Math.abs(e.x - e.px) + Math.abs(e.y - e.py!) < 1.5) { real.push([e, e.x, e.y]); e.x = e.px + (e.x - e.px) * lerp; e.y = e.py! + (e.y - e.py!) * lerp; }
    try { R.draw(dt); } finally { for (const [e, x, y] of real) { e.x = x; e.y = y; } }
    cardT -= dt; if (cardT <= 0) { cardT = 0.25; updateHud(); refreshCard(); updateSelPanel(); updateBWins(); tips(); }
    $('modehint').textContent = R.placing ? 'Placing ' + BLDGS[R.placing.key].name + ' · Shift to place several · Right-click to cancel' : R.targeting === 'firebreak' ? 'Firebreak: click and drag a line · Right-click to cancel' : R.targeting === 'burn' ? 'Burn: click a spot to hurl pitch (Shift keeps the order mode on) · Right-click to cancel' : R.targeting === 'follow' ? 'Follow: click one of your bearers · Right-click to cancel' : R.targeting === 'explore' ? 'Explore: drag a box for the border, or click to explore anywhere · Right-click to cancel' : R.targeting ? 'Choose a target · Right-click to cancel' : amoveMode ? 'Attack-move: click a destination' : patrolMode ? 'Patrol: click a point' : '';
  }
  requestAnimationFrame(frame);
}

setupMenu(); setupInput(); resize(); requestAnimationFrame(frame);
(window as any).__lw = { unitPic, get game() { return game; }, get R() { return R; }, get ai() { return ai; }, get ais() { return ais; }, AI, startGame, menuState, sound, setRunning: (v: boolean) => running = v, saveTo, loadFrom, listSaves, snap: () => encode(capture(game, ais)) };
void N;
