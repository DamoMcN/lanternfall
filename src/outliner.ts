// Outliner (right side): an icon rail with badges; clicking an icon opens that list in a flyout beside it.
// Sections: towns, squads, needs attention, production, heroes and officers, alerts, known towns.
// Left click selects, right click jumps the camera there. Town names can be changed (double-click).
import type { Game, Ent, Job, CrewKey } from './game';
import { isP, CREW_KEYS } from './game';
import { UNITS, BLDGS } from './data';

export interface OutlCtx {
  game: Game;
  select(list: Ent[]): void;
  jump(x: number, y: number): void;
  squads(): { leader: Ent | null; units: Ent[]; hero?: boolean }[];
}
type Sec = 'towns' | 'workers' | 'squads' | 'attn' | 'prod' | 'heroes' | 'alerts' | 'enemy';
const SECS: { k: Sec; ic: string; name: string }[] = [
  { k: 'towns', ic: '⌂', name: 'Towns' }, { k: 'workers', ic: '⛏', name: 'Workers' }, { k: 'squads', ic: '⚔', name: 'Squads' }, { k: 'attn', ic: '☾', name: 'Needs attention' },
  { k: 'prod', ic: '⚒', name: 'Production' }, { k: 'heroes', ic: '★', name: 'Heroes & officers' }, { k: 'alerts', ic: '!', name: 'Alerts' }, { k: 'enemy', ic: '☠', name: 'Known towns' }];
export const OUTL = { sanLow: 35, sanUrgent: 15, attackedSecs: 20, townR: 25, tickSecs: 0.25 }; // tuning numbers
const NAMES = ['Ashgate', 'Cinderwatch', 'Tallow Rest', 'Lanternhold', 'Emberfall', 'Wickham', 'Gloamwick', 'Hollowmere', 'Candlecross', 'Saltmarrow'];

let holdUntil = 0; // a click freezes redraws briefly so a double-click lands on the same row
let ctx: OutlCtx, root: HTMLElement, open: Sec | null = 'towns', sig = '', lastT = -1, editing = false;
const expanded = new Set<number>(); // towns whose building list is open
const townNames = new Map<number, string>(), attackedAt = new Map<number, number>(), known = new Map<number, { x: number; y: number; name: string; t: number; owner?: number }>();
const esc = (s: string) => s.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]!));
const bar = (f: number, c = '') => `<div class="ob ${c}"><i style="width:${Math.max(0, Math.min(1, f)) * 100}%"></i></div>`;
const row = (data: string, ic: string, name: string, sub: string, extra = '', b = '') => `<div class="orow" ${data}><span class="oic">${ic}</span><span class="onm"><span class="on1">${name}</span><div class="osub">${sub}</div>${b}</span>${extra}</div>`;
/** How a known town relates to you. Today a town is an Enemy, or an Ally in Teams; Unknown / Neutral / Friendly slot in here later. */
function relation(g: Game, owner: number): { label: string; cls: string; ic: string } { return owner >= 0 && g.isAlly(g.human, owner) ? { label: 'Ally', cls: 'a', ic: '♜' } : { label: 'Enemy', cls: 'r', ic: '☠' }; }
const tag = (t: string, c: string) => `<span class="otag ${c}">${t}</span>`;

function townName(b: Ent) { let n = townNames.get(b.id); if (!n) { n = NAMES[townNames.size % NAMES.length] + (townNames.size >= NAMES.length ? ' ' + (1 + Math.floor(townNames.size / NAMES.length)) : ''); townNames.set(b.id, n); } return n; }
const ROMAN = ['', 'I', 'II', 'III'];
function myTowns(): Ent[] { return ctx.game.list.filter(e => !e.dead && e.kind === 'bldg' && e.built && e.owner === ctx.game.human && e.b!.role === 'hq'); }
function nearestTown(towns: Ent[], x: number, y: number): Ent | null { let best: Ent | null = null, bd = OUTL.townR * 2; for (const t of towns) { const d = Math.hypot(t.x - x, t.y - y); if (d < bd) { bd = d; best = t; } } return best; }
/** Called from the 'attacked' game event: remembers which town is being hit (for the attack tag and the alert). */
export function outlNoteAttack(x: number, y: number) { if (!ctx) return; const t = nearestTown(myTowns(), x, y); if (t) attackedAt.set(t.id, ctx.game.time); }
const underAttack = (t: Ent) => ctx.game.time - (attackedAt.get(t.id) ?? -999) < OUTL.attackedSecs;

interface Data { html: Record<Sec, string>; n: Record<Sec, number>; hot: Record<Sec, number> }
function gather(): Data {
  const g = ctx.game, p = g.players[g.human], towns = myTowns();
  const html = {} as Record<Sec, string>, n = {} as Record<Sec, number>, hot = {} as Record<Sec, number>;
  const mine = g.list.filter(e => !e.dead && e.owner === g.human);
  // towns: an HQ and its area
  const folk = mine.filter(e => e.kind === 'unit' && !e.u!.hero);
  const blds = mine.filter(e => e.kind === 'bldg');
  html.towns = towns.map(t => {
    const ppl = folk.filter(u => nearestTown(towns, u.x, u.y) === t && Math.hypot(u.x - t.x, u.y - t.y) <= OUTL.townR).length;
    const mineB = blds.filter(b => nearestTown(towns, b.x, b.y) === t && Math.hypot(b.x - t.x, b.y - t.y) <= OUTL.townR);
    const open = expanded.has(t.id);
    let kids = '';
    if (open) { // group by building type: one line per type, with a count
      const grp = new Map<string, Ent[]>(); for (const b of mineB) { const a = grp.get(b.b!.name); if (a) a.push(b); else grp.set(b.b!.name, [b]); }
      kids = '<div class="okids">' + [...grp].map(([nm, a]) => { const built = a.filter(b => b.built), busy = a.some(b => b.prod && b.prod.length), hurt = a.some(b => b.hp < b.maxHp * 0.5);
        const st = built.length < a.length ? 'building' : busy ? 'working' : hurt ? 'damaged' : ''; const b0 = a[0];
        return `<div class="orow okid" data-b="${b0.id}" data-g="${a.map(b => b.id).join(',')}"><span class="onm"><span class="on1">${esc(nm)}${a.length > 1 ? ' ×' + a.length : ''}${st ? `<span class="osub"> · ${st}</span>` : ''}</span></span></div>`; }).join('') + '</div>';
    }
    return `<div class="otw">` + row(`data-t="${t.id}"`, `<span class="ocar" data-exp="${t.id}">${open ? '▾' : '▸'}</span>`, `<span class="tn" data-ren="${t.id}">${esc(townName(t))}</span>`, `HQ ${ROMAN[t.level || 1] || t.level} · ${ppl} people · ${mineB.length} bldgs`, underAttack(t) ? tag('attack', 'r') : '') + kids + '</div>';
  }).join('') || '<div class="oemp">No town standing.</div>';
  n.towns = towns.length; hot.towns = towns.filter(underAttack).length;
  // workers: job crews (how many on each job) and a per-worker job pin
  const wk = folk.filter(e => e.u!.worker), cr = g.crews[g.human], jobs: [CrewKey, string][] = [['t', 'Timber'], ['o', 'Oil'], ...(p.faction === 'L' ? [['m', 'Metal'] as [CrewKey, string]] : []), ['rep', 'Repair']];
  const optJ = (cur: string) => ([['', 'Auto (crews)'], ...jobs, ['least', 'Least stockpiled'], ['free', 'No automation']] as [string, string][]).map(([v, l]) => `<option value="${v}"${cur === v ? ' selected' : ''}>${l}</option>`).join('');
  const nowOf = (e: Ent) => { const t = e.order!.type; if (t === 'idle') return 'Idle'; if (t === 'build') return 'Building'; if (t === 'gather' || t === 'return') { const r = e.order!.target ? g.get(e.order!.target) : undefined; return r ? (r.key === 'ore' ? 'Metal' : 'Oil') : 'Timber'; } return 'Busy'; };
  const crewHtml = jobs.map(([k, nm]) => { const have = wk.filter(e => g.crewOf(e) === k).length, want = cr[k];
    return `<div class="ocrew"><span class="ocn">${nm}</span><span class="ostep" data-cs="${k}" data-d="-1">−</span><b>${want}</b><span class="ostep" data-cs="${k}" data-d="1">+</span>${bar(want ? have / want : 1, want && have < want ? '' : 'g')}<span class="ocnt">${have}/${want}</span></div>`; }).join('');
  const idleN = wk.filter(e => e.order!.type === 'idle').length;
  html.workers = wk.length ? `<div class="ocrews"><div class="ocap">Crews: how many on each job</div>${crewHtml}<div class="ocrest">Everyone else: <select data-rest="1"><option value="forest"${cr.rest === 'forest' ? ' selected' : ''}>Nearest forest</option><option value="least"${cr.rest === 'least' ? ' selected' : ''}>Least stockpiled</option></select></div><div class="ocap">${idleN} idle now</div></div>`
    + wk.slice().sort((a, b) => (a.order!.type === 'idle' ? 0 : 1) - (b.order!.type === 'idle' ? 0 : 1) || (a.san ?? 100) - (b.san ?? 100)).slice(0, 60).map(e => { const sn = Math.round(e.san ?? 100);
      return `<div class="orow owk" data-u="${e.id}"><span class="onm"><span class="on1">${esc(e.name || e.u!.name)}</span><div class="osub">${nowOf(e)}</div>${bar(sn / 100, sn < OUTL.sanUrgent ? 'r' : sn < OUTL.sanLow ? 'a' : 'g')}</span><select data-job="${e.id}">${optJ(e.job || '')}</select></div>`; }).join('')
    : '<div class="oemp">No workers.</div>';
  n.workers = idleN; hot.workers = 0;
  // squads
  const sq = ctx.squads().filter(r => r.leader || r.units.length);
  html.squads = sq.map((r, i) => {
    const all = (r.leader ? [r.leader] : []).concat(r.units), hp = all.reduce((a, u) => a + u.hp / u.maxHp, 0) / all.length;
    const nm = r.leader ? (r.hero ? r.leader.u!.name.split(',')[0] : (r.leader.name || r.leader.u!.name) + "'s squad") : 'Loose units';
    return row(`data-s="${i}"`, '⚔', esc(nm), `${all.length} unit${all.length === 1 ? '' : 's'}`, '', bar(hp, 'g'));
  }).join('') || '<div class="oemp">No squads yet.</div>';
  n.squads = sq.length; hot.squads = 0;
  // needs attention: low sanity, wounded waiting, cut off in the dark
  const at: { e: Ent; why: string; lvl: string; w: number }[] = [];
  for (const e of folk) {
    if (e.down && !e.carriedBy && !e.inInfirmary) at.push({ e, why: 'Wounded, waiting for a medic', lvl: 'a', w: 2 });
    else if (!e.down && !e.inInfirmary && !e.carriedBy) {
      if (e.san !== undefined && e.san < OUTL.sanLow) at.push({ e, why: 'Sanity ' + Math.round(e.san) + '%', lvl: e.san < OUTL.sanUrgent ? 'r' : 'a', w: e.san < OUTL.sanUrgent ? 0 : 3 });
      else if (p.faction === 'L' && !e.u!.solo && !e.moving && g.eff[g.tileOf(e.x, e.y)] < 0.25) at.push({ e, why: 'Cut off in the dark', lvl: 'v', w: 1 });
    }
  }
  at.sort((a, b) => a.w - b.w || (a.e.san ?? 100) - (b.e.san ?? 100));
  html.attn = at.slice(0, 40).map(a => row(`data-u="${a.e.id}"`, '☾', esc(a.e.name || a.e.u!.name), a.why, tag(a.lvl === 'r' ? 'urgent' : a.lvl === 'v' ? 'lost' : 'low', a.lvl))).join('') || '<div class="oemp">Everyone is fine.</div>';
  n.attn = at.length; hot.attn = at.filter(a => a.lvl === 'r').length;
  // production: everything training, researching or upgrading
  const pr = mine.filter(e => e.kind === 'bldg' && e.built && e.prod && e.prod.length);
  html.prod = pr.map(b => { const q = b.prod![0], more = b.prod!.length - 1; const nm = q.key === 'lvl' ? 'Level up' : UNITS[q.key]?.name || q.key.replace(/^(up|rs):?/, ''); return row(`data-b="${b.id}"`, '⚒', esc(b.b!.name), esc(nm) + (more > 0 ? ' +' + more : ''), '', bar(q.total ? q.t / q.total : 0)); }).join('') || '<div class="oemp">Nothing in production.</div>';
  n.prod = pr.length; hot.prod = 0;
  // heroes and officers with cooldowns
  const hero = g.get(p.heroId), offs = mine.filter(e => e.kind === 'unit' && e.officer && !e.u!.hero);
  const hr: string[] = [];
  if (hero && !hero.dead) hr.push(row(`data-u="${hero.id}"`, '★', esc(hero.u!.name.split(',')[0]), p.heroCd > 0 ? 'Ability ready in ' + Math.ceil(p.heroCd) + 's' : 'Ability ready'));
  else if (p.heroDeadT > 0) hr.push(row('', '★', 'Your hero', 'Returns in ' + Math.ceil(p.heroDeadT) + 's'));
  for (const o of offs.slice(0, 12)) hr.push(row(`data-u="${o.id}"`, '★', esc(o.name || o.u!.name), 'Rally ' + ((o.rallyCd || 0) > 0 ? 'in ' + Math.ceil(o.rallyCd!) + 's' : 'ready')));
  html.heroes = hr.join('') || '<div class="oemp">No heroes or officers.</div>';
  n.heroes = hr.length; hot.heroes = 0;
  // alerts
  const al: string[] = [];
  for (const t of towns) if (underAttack(t)) al.push(row(`data-t="${t.id}"`, '!', esc(townName(t)) + ' under attack', '', '', '').replace('class="orow"', 'class="orow ar"'));
  const cap = g.storeCap[g.human];
  if (!g.mut.sandbox) for (const [k, nm] of [['t', 'Timber'], ['o', 'Oil'], ['m', 'Metal']] as const) { if (k === 'm' && p.faction !== 'L') continue; if ((p.res as any)[k] >= cap) al.push(row('', '!', nm + ' storage full', 'Spend it or build a Storehouse', '').replace('class="orow"', 'class="orow aa"')); }
  if (p.faction === 'L' && p.food <= 0) al.push(row('', '!', 'Out of food', 'People are starving', '').replace('class="orow"', 'class="orow ar"'));
  if (p.supply >= p.cap) al.push(row('', '!', 'Supply full', p.supply + '/' + p.cap, '').replace('class="orow"', 'class="orow aa"'));
  html.alerts = al.join('') || '<div class="oemp">All quiet.</div>';
  n.alerts = al.length; hot.alerts = al.length;
  // known towns: other players' HQs you have actually seen (or spotted by their beacon from afar). Remembered where you last saw them, so one built, moved or
  // destroyed out of sight changes nothing here until you look again (no free intel). Each row is tagged Enemy or Ally.
  for (const e of g.list) if (e.kind === 'bldg' && e.b!.role === 'hq' && !e.dead && isP(e.owner) && e.owner !== g.human) {
    if (g.vis[g.tileOf(e.x, e.y)]) known.set(e.id, { x: e.x, y: e.y, name: e.b!.name, t: g.time, owner: e.owner });
    else if (e.seen && !known.has(e.id)) known.set(e.id, { x: e.x, y: e.y, name: e.b!.name, t: g.time, owner: e.owner }); // beacon sighting
  }
  for (const [id, k] of known) { const e = g.get(id); if (g.vis[g.tileOf(k.x, k.y)] && (!e || e.dead)) known.delete(id); }
  const en = [...known.entries()];
  html.enemy = en.map(([id, k]) => { const now = k.t === g.time; const o = k.owner ?? g.get(id)?.owner ?? -1; const rel = relation(g, o); return row(`data-ex="${k.x}" data-ey="${k.y}"`, rel.ic, esc(k.name), (now ? 'In sight now' : 'Last seen ' + fmt(g.time - k.t) + ' ago'), tag(rel.label, rel.cls)); }).join('') || '<div class="oemp">No other town found yet.</div>';
  n.enemy = en.length; hot.enemy = 0;
  return { html, n, hot };
}
const fmt = (s: number) => { s = Math.floor(s); return s >= 60 ? Math.floor(s / 60) + 'm ' + (s % 60) + 's' : s + 's'; };

export function updateOutliner(force = false) {
  if (!ctx || editing || (!force && document.activeElement instanceof HTMLSelectElement && root.contains(document.activeElement)) || (!force && performance.now() < holdUntil)) return;
  const t = ctx.game.time; if (!force && Math.abs(t - lastT) < OUTL.tickSecs) return; lastT = t;
  const d = gather();
  const s = open + '|' + SECS.map(x => d.n[x.k] + ':' + d.hot[x.k]).join(',') + '|' + (open ? d.html[open] : '');
  if (s === sig) return; sig = s;
  const rail = SECS.map(x => `<div class="orb${open === x.k ? ' on' : ''}" data-k="${x.k}" title="${x.name}">${x.ic}${(x.k === 'attn' || x.k === 'alerts' || x.k === 'towns' || x.k === 'workers') && d.n[x.k] && (x.k !== 'towns' || d.hot.towns) ? `<span class="obadge${d.hot[x.k] ? '' : ' a'}">${x.k === 'towns' ? d.hot.towns : d.n[x.k]}</span>` : ''}</div>`).join('');
  const fly = open ? `<div class="ofly pn"><div class="osh">${SECS.find(x => x.k === open)!.name}<span>${d.n[open]}</span></div><div class="olist">${d.html[open]}</div>${open === 'towns' ? '<div class="ohint">Arrow lists a town’s buildings · left-click selects · right-click jumps · double-click a name renames</div>' : '<div class="ohint">Left-click selects · right-click jumps there</div>'}</div>` : '';
  const scroll = (root.querySelector('.olist') as HTMLElement | null)?.scrollTop || 0;
  root.innerHTML = fly + `<div class="orail pn">${rail}</div>`;
  const l = root.querySelector('.olist') as HTMLElement | null; if (l) l.scrollTop = scroll;
}

function target(el: HTMLElement): { x: number; y: number; ents: Ent[] } | null {
  const g = ctx.game, r = el.closest('.orow') as HTMLElement | null; if (!r) return null;
  const one = (id: string | undefined) => { const e = id ? g.get(+id) : undefined; return e && !e.dead ? e : null; };
  if (r.dataset.g) { const all = r.dataset.g.split(',').map(id => one(id)).filter((e): e is Ent => !!e); if (all.length) return { x: all[0].x, y: all[0].y, ents: all }; } // a building group: select every one of that type
  const b = one(r.dataset.t) || one(r.dataset.b) || one(r.dataset.u);
  if (b) return { x: b.x, y: b.y, ents: [b] };
  if (r.dataset.ex !== undefined) return { x: +r.dataset.ex, y: +r.dataset.ey!, ents: [] }; // enemy town: jump to where it was last seen; selecting would show its live state
  if (r.dataset.s !== undefined) { const row = ctx.squads().filter(q => q.leader || q.units.length)[+r.dataset.s]; if (row) { const all = (row.leader ? [row.leader] : []).concat(row.units); const c = row.leader || all[0]; return { x: c.x, y: c.y, ents: all }; } }
  return null;
}
function rename(span: HTMLElement) {
  const id = +span.dataset.ren!, inp = document.createElement('input'); inp.value = townNames.get(id) || ''; inp.maxLength = 22; inp.className = 'oren';
  editing = true; span.replaceWith(inp); inp.focus(); inp.select();
  const done = (ok: boolean) => { if (!editing) return; editing = false; const v = inp.value.trim(); if (ok && v) townNames.set(id, v); sig = ''; updateOutliner(true); };
  inp.onkeydown = e => { e.stopPropagation(); if (e.key === 'Enter') done(true); else if (e.key === 'Escape') done(false); };
  inp.onblur = () => done(true);
}
/** Town names and the enemy HQs you have seen, for saving. */
export function outlState() { return { names: [...townNames], known: [...known] }; }
export function outlRestore(s: any) { if (!s) return; townNames.clear(); known.clear(); for (const [k, v] of s.names || []) townNames.set(k, v); for (const [k, v] of s.known || []) known.set(k, v); sig = ''; }
export function initOutliner(c: OutlCtx) {
  ctx = c; root = document.getElementById('outl')!; open = 'towns'; sig = ''; lastT = -1; editing = false; townNames.clear(); expanded.clear(); attackedAt.clear(); known.clear();
  if ((root as any)._bound) return; (root as any)._bound = true;
  root.addEventListener('contextmenu', e => { e.preventDefault(); const t = target(e.target as HTMLElement); if (t) ctx.jump(t.x, t.y); });
  root.addEventListener('mousedown', e => { e.stopPropagation(); holdUntil = performance.now() + 600; }); // no redraw between press and release, or the click is lost
  root.addEventListener('click', e => {
    holdUntil = performance.now() + 450;
    const el = e.target as HTMLElement, rb = el.closest('.orb') as HTMLElement | null;
    const st = el.closest('[data-cs]') as HTMLElement | null;
    if (st) { const k = st.dataset.cs as CrewKey, g = ctx.game; g.setCrew(k, g.crews[g.human][k] + +st.dataset.d!); sig = ''; updateOutliner(true); return; }
    if (el.closest('select')) return;
    const ex = el.closest('[data-exp]') as HTMLElement | null;
    if (ex) { const id = +ex.dataset.exp!; if (expanded.has(id)) expanded.delete(id); else expanded.add(id); sig = ''; updateOutliner(true); return; }
    if (rb) { const k = rb.dataset.k as Sec; open = open === k ? null : k; sig = ''; updateOutliner(true); return; }
    if (el.classList.contains('oren')) return;
    const t = target(el); if (t) { if (t.ents.length) ctx.select(t.ents); else ctx.jump(t.x, t.y); }
  });
  root.addEventListener('change', e => {
    const s = e.target as HTMLSelectElement, g = ctx.game;
    if (s.dataset.job) g.setJob(+s.dataset.job, (s.value || undefined) as Job | undefined);
    else if (s.dataset.rest) g.crews[g.human].rest = s.value as 'forest' | 'least';
    s.blur(); sig = ''; updateOutliner(true);
  });
  root.addEventListener('dblclick', e => { const s = (e.target as HTMLElement).closest('[data-ren]') as HTMLElement | null; if (s) rename(s); });
}
