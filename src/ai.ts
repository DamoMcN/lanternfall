// Computer opponent. One brain, three difficulty settings, works for either faction.
import { Game, Ent, isP } from './game';
import { BLDGS, UNITS, BUILD_LIST, TIER_COST, BLDG_UPGS } from './data';
import { N, T_WATER, T_ROCK } from './map';

interface Diff { tick: number; workers: number; firstAttack: number; waveGrow: number; maxBuild: number; micro: boolean; expand: number }
const DIFFS: Record<string, Diff> = {
  easy: { tick: 1.6, workers: 14, firstAttack: 720, waveGrow: 600, maxBuild: 0.6, micro: false, expand: 50 },
  normal: { tick: 1.0, workers: 22, firstAttack: 400, waveGrow: 900, maxBuild: 1, micro: true, expand: 35 },
  hard: { tick: 0.6, workers: 30, firstAttack: 300, waveGrow: 1300, maxBuild: 1.4, micro: true, expand: 25 },
};

/** Faction-pair grudges, keyed by my faction code + theirs (e.g. 'LG'). Empty until factions get personalities. */
const GRUDGES: Record<string, number> = {};

const role0 = (b: Ent) => b.b!.role;
export class AI {
  d: Diff; t = 0; lastImprove = 0; me: number; lastWave = 0; waveN = 0; lastLight = 0; lastSettle = 0; probeN = 0; saving = false; savingLine = false; probeIds: number[] = []; knownOre = new Set<number>(); probePts: number[][] = []; probeTgt: Record<number, number[]> = {}; lastObj = 0; attacking = false; focus = -1; focusT = -999; w = { close: 1 * (0.7 + Math.random() * 0.6), weak: 0.8 * (0.7 + Math.random() * 0.6), threat: 0.6 * (0.7 + Math.random() * 0.6), busy: 0.7 * (0.7 + Math.random() * 0.6), revenge: 1.5 * (0.7 + Math.random() * 0.6) }; rallyPt: { x: number; y: number };
  role: Record<string, string> = {};
  constructor(public g: Game, me: number) {
    this.me = me; this.d = DIFFS[g.difficulty] || DIFFS.normal;
    const f = g.players[me].faction;
    for (const k of BUILD_LIST[f]) this.role[BLDGS[k].role] = k;
    const s = g.starts[me]; let o = s, od = 1e9; for (const q of g.pids) if (g.isEnemy(me, q)) { const d = Math.hypot(g.starts[q].x - s.x, g.starts[q].y - s.y); if (d < od) { od = d; o = g.starts[q]; } }
    this.rallyPt = { x: s.x + (o.x - s.x) * 0.15, y: s.y + (o.y - s.y) * 0.15 };
    this.lastWave = 0;
    // the AI's own standing orders for formations: keep the wave together if a bearer falls
    g.players[me].rules.bearers.leaderDies = 'join';
    g.players[me].rules.bearers.fmode = g.difficulty === 'easy' ? 'hold' : 'engage';
  }
  get p() { return this.g.players[this.me]; }
  /** Saving for the metal HQ or a barracks line: no new spending except what a threat or a collapsed economy forces. */
  get hold() { return this.saving || this.savingLine; }
  foe(owner: number) { return isP(owner) && this.g.isEnemy(this.me, owner); }
  mine(kind: 'unit' | 'bldg') { return this.g.list.filter(e => !e.dead && e.owner === this.me && e.kind === kind); }
  off = false;
  update(dt: number) {
    if (this.off) return;
    this.t += dt; if (this.t < this.d.tick) return; this.t = 0;
    const g = this.g; if (!this.p.alive || g.winner >= 0) return;
    const units = this.mine('unit'), bldgs = this.mine('bldg');
    const workers = units.filter(u => u.u!.worker), army = units.filter(u => (!u.u!.worker && !u.u!.hero || u.u!.hero) && !this.probeIds.includes(u.id)); // metal scouts stay out of squads and waves
    const hq = bldgs.find(b => b.b!.role === 'hq' && b.built) || bldgs[0];
    if (!hq) return;
    const count = (key: string) => bldgs.filter(b => b.key === key).length;
    const has = (role: string) => bldgs.some(b => b.b!.role === role);
    const hasBuilt = (role: string) => bldgs.some(b => b.b!.role === role && b.built);
    const building = bldgs.some(b => !b.built && b.b!.role === 'supply');
    // ---- economy
    this.manageWorkers(workers, hq);
    if (workers.length < (this.hold ? 14 : this.d.workers) && hq.prod!.length < 2) g.train(hq.id, this.p.faction === 'L' ? 'wickling' : 'grub');
    // supply
    const pendingSupply = bldgs.filter(b => !b.built && b.b!.supply).length * 10;
    if (this.p.cap + pendingSupply - this.p.supply < 8 + this.p.cap * 0.1 && this.p.cap + pendingSupply < 200 && (!building || this.p.cap > 60)) this.build(this.role.supply, hq, workers);
    // ---- rebuild the economy first if it collapsed
    if (workers.length < 10 && g.time > 120) { if (hq.prod!.length < 3) g.train(hq.id, this.p.faction === 'L' ? 'wickling' : 'grub'); }
    const broke = workers.length < 8 && g.time > 120;
    // ---- build order
    const time = g.time; const tier = this.p.tier;
    const want: [string, number, number][] = [ // role, count, min time
      ['prod', 1, 60], ['range', 1, 150], ['light', 1, 90], ['storage', 1, 200], ['dropoff', 1, 200], ['dock', 1, 260], ['air', 1, 330], ['prod', 2, 420], ['tower', 1, 360],
    ];
    want.push(['farm', 2, 200], ['comfort', 1, 420], ['farm', 4, 700], ['comfort2', 1, 800]);
    if (tier >= 2) want.push(['comfort3', 1, 0]);
    if (tier >= 2) want.push(['stable', 1, 0], ['siege', 1, 0], ['tower', 2, 600], ['prod', 3, 900], ['air', 2, 1000], ['range', 2, 1100]);
    if (tier >= 3) want.push(['super', 1, 0], ['siege', 2, 0]);
    // losing every HQ ends the game: after losing one, replace it at once (a scaffold counts); late on, keep a spare anyway
    const hqCount = bldgs.filter(b => b.b!.role === 'hq').length;
    if (this.role.hq && hqCount < 2 && ((this.p.hqPeak > hqCount && this.p.hqGrace < 0) || (this.p.hqGrace >= 0 && hqCount === 0)) && workers.length) this.build(this.role.hq, hq, workers);
    want.push(['hq', 2, 900]);
    if (!broke) for (const [role, n, tmin] of want) {
      if (this.hold || time < tmin / this.d.maxBuild) continue;
      const k = this.role[role]; if (!k) continue;
      if (bldgs.filter(b => b.b!.role === role).length < n) { if (this.build(k, hq, workers)) break; }
    }
    // tier up
    if (!this.hold && tier === 1 && time > 480 / this.d.maxBuild && hasBuilt('prod') && !hq.prod!.some(q => q.key.startsWith('tier')) && g.afford(this.p, TIER_COST.tier2)) g.train(hq.id, 'tier2');
    if (!this.hold && tier === 2 && time > 1080 / this.d.maxBuild && hasBuilt('siege') && !hq.prod!.some(q => q.key.startsWith('tier')) && g.afford(this.p, TIER_COST.tier3)) g.train(hq.id, 'tier3');
    // light expansion toward resources/objectives
    if (!this.hold && time - this.lastLight > this.d.expand && time > 120) { this.lastLight = time; this.expandLight(hq, workers); }
    // metal never spawns at a start base: search for it, then settle it with a new HQ
    if (time - this.lastSettle > 15 && time > 120 / this.d.maxBuild) { this.lastSettle = time; this.metalEconomy(bldgs, army); this.settleMetal(hq, bldgs, workers, units.filter(u => !u.u!.worker && !u.u!.hero)); }
    // ---- hero
    const hero = g.get(this.p.heroId);
    if (!this.hold && !hero && this.p.heroDeadT <= 0 && time > 240 && !hq.prod!.some(q => UNITS[q.key]?.hero)) g.train(hq.id, this.p.faction === 'L' ? 'wick' : 'murk');
    if (hero && this.p.heroCd <= 0) {
      let n = 0, sx = 0, sy = 0; g.near(hero.x, hero.y, 8, e => { if (e.kind === 'unit' && g.isEnemy(this.me, e.owner) && isP(e.owner)) { n++; sx += e.x; sy += e.y; } });
      if (n >= 3) g.useAbility(hero.id, sx / n, sy / n);
    }
    // ---- army production (save up for tier advances when due)
    const saving = (tier === 1 && time > 480 / this.d.maxBuild && hasBuilt('prod')) || (tier === 2 && time > 1080 / this.d.maxBuild && hasBuilt('siege')) || (tier === 3 && !has('super') && time > 1500 / this.d.maxBuild);
    if ((!saving && !broke && !this.hold) || (!this.hold && Math.random() < 0.25) || (this.findThreat(bldgs) && (!this.hold || Math.random() < 0.3))) this.produce(bldgs, units);
    this.improve(bldgs);
    // ---- superweapon
    for (const b of bldgs) if (b.b!.super && b.built && b.charge! >= 180) { const t = this.bestStrike(); if (t) g.fireSuper(b.id, t.x, t.y); }
    // ---- defence
    const threat = this.findThreat(bldgs);
    const fighters = army.filter(u => u.u!.attack);
    // a Smotherer darkness patch threatening our lit buildings: nearby fighters go and wear it down
    const smo = g.dark.smoth.find(m => bldgs.some(b => b.built && b.b!.light && Math.hypot(b.x - m.x, b.y - m.y) < m.r + 12));
    // (a small detachment only, and no early return, so attack waves, the economy and the rest of the brain keep running)
    if (smo && !threat) {
      const d = (u: Ent) => Math.hypot(u.x - smo.x, u.y - smo.y), inIt = fighters.filter(u => d(u) < smo.r + 3).length;
      const pick = fighters.filter(u => d(u) < 60 && (u.order!.type === 'idle' || (u as any)._smo === smo.id)).sort((a, c) => d(a) - d(c)).slice(0, Math.max(0, 8 - inIt));
      for (const u of pick) if (u.order!.type === 'idle' || (u as any)._smo !== smo.id) { (u as any)._smo = smo.id; g.cmdMove([u.id], smo.x, smo.y, true); }
    }
    if (threat) {
      for (const u of fighters) if (u.order!.type !== 'attack' && u.order!.type !== 'follow' && Math.hypot(u.x - threat.x, u.y - threat.y) < (this.hqThreat(bldgs, threat) ? 140 : 45)) g.cmdMove([u.id], threat.x, threat.y, true);
      return;
    }
    // ---- attack waves
    const value = fighters.reduce((s, u) => s + u.u!.cost.t + u.u!.cost.o, 0);
    const need = 900 + Math.min(this.waveN, 4) * 500 * (this.d.waveGrow / 900); // capped: a small, resource-starved army must still be sent in eventually
    const timeOk = time > this.d.firstAttack && time - this.lastWave > 90;
    if (timeOk && (value > need || (time - this.lastWave > 300 && value > need * 0.6) || (time - this.lastWave > 600 && value > 350))) {
      this.lastWave = time; this.waveN++; this.attacking = true;
      if (this.me !== g.human) g.onEvent('wave', { n: this.waveN });
      const tgt = this.attackTarget();
      if (tgt) { const rest = this.formUp(fighters.filter(u => !u.u!.hero || u.hp > u.maxHp * 0.5), tgt); g.cmdMove(rest, tgt.x, tgt.y, true); }
      // escorts: light-bearers / darkness-bearers follow
      const support = units.filter(u => u.key === 'kitelight' || u.key === 'moth');
      if (tgt && support.length) g.cmdMove(support.map(u => u.id), tgt.x, tgt.y, false);
    } else {
      // idle army gathers at rally; objective squads
      if (time - this.lastObj > 60 && fighters.length >= 6) { this.lastObj = time; this.sendObjectiveSquad(fighters); }
      for (const u of fighters) if (u.order!.type === 'idle' && Math.hypot(u.x - this.rallyPt.x, u.y - this.rallyPt.y) > 10 && !(u as any)._squad) g.cmdMove([u.id], this.rallyPt.x + (Math.random() - 0.5) * 6, this.rallyPt.y + (Math.random() - 0.5) * 6, true);
      // continue pushing if attack was ongoing and army still large
      if (this.attacking) { const idle = fighters.filter(u => u.order!.type === 'idle' && !(u as any)._squad && Math.hypot(u.x - this.rallyPt.x, u.y - this.rallyPt.y) > 25); const tgt = this.attackTarget(); if (tgt && idle.length) g.cmdMove(idle.map(u => u.id), tgt.x, tgt.y, true); }
    }
    // ships: hunt wrecks and enemy ships
    // fleets: idle warships fall in behind the nearest sea bearer
    const seaLead = units.filter(u => u.u!.domain === 'sea' && u.u!.bearer);
    for (const s of units.filter(u => u.u!.domain === 'sea' && !u.u!.bearer && u.order!.type === 'idle')) {
      const L = seaLead.filter(l => (l.nFollow || 0) < 6).sort((a, c) => Math.hypot(a.x - s.x, a.y - s.y) - Math.hypot(c.x - s.x, c.y - s.y))[0];
      if (L && Math.hypot(L.x - s.x, L.y - s.y) < 25) { g.cmdFollow([s.id], L.id); L.fmode = L.fmode || 'engage'; }
    }
    for (const s of units.filter(u => u.u!.domain === 'sea' && u.order!.type === 'idle')) {
      const wreck = g.list.find(o => !o.dead && o.kind === 'obj' && o.objKind === 'wreck');
      if (wreck && Math.random() < 0.5) g.cmdMove([s.id], wreck.x, wreck.y, true);
      else { const tgt = this.attackTarget(); if (tgt && time - this.lastWave < 60) g.cmdMove([s.id], tgt.x, tgt.y, true); }
    }
    void count; void has;
  }
  manageWorkers(workers: Ent[], hq: Ent) {
    const g = this.g; const p = this.p;
    const isOil = (w: Ent) => (w.order!.type === 'gather' && !!w.order!.target) || (w.order!.type === 'return' && w.carryType === 'o');
    const isTree = (w: Ent) => (w.order!.type === 'gather' && !w.order!.target) || (w.order!.type === 'return' && w.carryType === 't');
    const ratio = p.res.o > p.res.t * 1.5 + 200 ? 0.15 : p.res.o * 1.5 + 200 < p.res.t ? 0.55 : 0.35;
    const want = Math.round(workers.length * ratio);
    let oilW = workers.filter(isOil).length;
    const seep = this.nearestSafeSeep(hq);
    for (const w of workers) {
      if (w.order!.type !== 'idle') continue;
      if (seep && oilW < want) { g.cmdGather([w.id], seep.id, 0); oilW++; continue; }
      const t = g.findNearestTree(Math.floor(w.x), Math.floor(w.y), 14, undefined, this.me);
      if (t >= 0) g.cmdGather([w.id], 0, t);
      else { const t2 = g.findNearestTree(Math.floor(hq.x), Math.floor(hq.y), 30, undefined, this.me); if (t2 >= 0) g.cmdGather([w.id], 0, t2); }
    }
    // rebalance a couple of workers per tick
    if (seep && oilW < want - 1) { for (const w of workers.filter(w => isTree(w) && !w.carry).slice(0, 2)) g.cmdGather([w.id], seep.id, 0); }
    else if (oilW > want + 2) { for (const w of workers.filter(w => isOil(w) && !w.carry).slice(0, 2)) { const t = g.findNearestTree(Math.floor(w.x), Math.floor(w.y), 16, undefined, this.me); if (t >= 0) g.cmdGather([w.id], 0, t); } }
  }
  nearestSafeSeep(hq: Ent) {
    const g = this.g; let best: Ent | undefined, bd = 1e9;
    const f = this.p.faction;
    for (const r of g.list) {
      if (r.dead || r.kind !== 'res') continue; const i = g.tileOf(r.x, r.y);
      const ok = f === 'L' ? g.eff[i] > 0.3 : g.eff[i] < 0.5;
      const d = Math.hypot(r.x - hq.x, r.y - hq.y) + (ok ? 0 : 40);
      // nearest dropoff
      if (d < bd && d < 40) { bd = d; best = r; }
    }
    return best;
  }
  findSpot(key: string, ax: number, ay: number, maxR = 22): { x: number; y: number } | null {
    const g = this.g; const b = BLDGS[key];
    let best: { x: number; y: number } | null = null, bd = 1e9;
    for (let k = 0; k < 220; k++) {
      const r = 2 + Math.random() * maxR, a = Math.random() * Math.PI * 2;
      const tx = Math.floor(ax + Math.cos(a) * r - b.size / 2), ty = Math.floor(ay + Math.sin(a) * r - b.size / 2);
      if (!g.canPlace(this.me, key, tx, ty).ok) continue;
      // keep a 1-tile margin around other buildings so paths stay open
      let crowd = false;
      for (let y = ty - 1; y <= ty + b.size && !crowd; y++) for (let x = tx - 1; x <= tx + b.size; x++) { if (!g.inMap(x, y)) continue; const o = g.occ[y * N + x]; if (o && g.get(o)?.kind === 'bldg') { crowd = true; break; } }
      if (crowd && b.size > 1) continue;
      // towers and lamps go on high ground: it sees further, shoots harder and its light carries
      const hi = b.role === 'tower' || b.role === 'light' ? 5 * g.terra.levelAt(tx + b.size / 2, ty + b.size / 2) : 0;
      const d = r + (b.role === 'super' ? -r * 0.5 : 0) - hi;
      if (d < bd) { bd = d; best = { x: tx, y: ty }; }
      if (k > (b.role === 'tower' || b.role === 'light' ? 140 : 60) && best) break;
    }
    return best;
  }
  build(key: string, hq: Ent, workers: Ent[]): boolean {
    const g = this.g; if (!key) return false; const b = BLDGS[key];
    if (!g.afford(this.p, b.cost) || b.tier > this.p.tier) return false;
    let spot: { x: number; y: number } | null = null;
    if (b.role === 'dropoff' || b.role === 'storage') { const s = this.nearestSafeSeep(hq); if (s && Math.hypot(s.x - hq.x, s.y - hq.y) > 9) spot = this.findSpot(key, s.x, s.y, 6); if (!spot) return false; }
    else if (b.shore) {
      // look for shore near base
      for (let r = 6; r < 40 && !spot; r += 4) spot = this.findSpot(key, hq.x, hq.y, r);
    } else {
      spot = this.findSpot(key, hq.x, hq.y, b.role === 'tower' ? 14 : 16);
      if (!spot) { const anchors = this.mine('bldg').filter(o => o.built); for (let k = 0; k < 4 && !spot; k++) { const a = anchors[Math.floor(Math.random() * anchors.length)]; if (a) spot = this.findSpot(key, a.x, a.y, 12); } }
      if (!spot) spot = this.findSpot(key, hq.x, hq.y, 28);
    }
    if (!spot) return false;
    const free = workers.filter(w => w.order!.type === 'gather' || w.order!.type === 'idle').sort((a, c) => Math.hypot(a.x - spot!.x, a.y - spot!.y) - Math.hypot(c.x - spot!.x, c.y - spot!.y));
    const n = b.size >= 3 ? 2 : 1; const ids = free.slice(0, n).map(w => w.id);
    if (!ids.length) return false;
    return g.cmdBuild(ids, key, spot.x, spot.y);
  }
  /** After settling: build a Mine beside a vein next to one of our HQs, then spend the metal: Veteran/Master Lines at a barracks, then upgrade fighters. (Watch only: the Gloam have no metal.) */
  metalEconomy(bldgs: Ent[], army: Ent[]) {
    const g = this.g; const mineKey = BUILD_LIST[this.p.faction].find(k => BLDGS[k].gather === 'm'); if (!mineKey) return;
    this.savingLine = false;
    for (const hq of bldgs.filter(b => b.b!.role === 'hq' && b.built)) {
      const v = g.list.find(e => !e.dead && e.kind === 'res' && e.key === 'ore' && (e.amount || 0) > 0 && Math.hypot(e.x - hq.x, e.y - hq.y) < 22 && !bldgs.some(b => b.key === mineKey && Math.hypot(b.x - e.x, b.y - e.y) < 8));
      if (!v) continue;
      if (!g.afford(this.p, BLDGS[mineKey].cost)) { this.savingLine = true; continue; } // pay for the Mine before anything else
      let best: { x: number; y: number } | null = null, bd = 1e9;
      for (let k = 0; k < 200; k++) {
        const a = Math.random() * Math.PI * 2, r = 2 + Math.random() * 4; const tx = Math.floor(v.x + Math.cos(a) * r) - 1, ty = Math.floor(v.y + Math.sin(a) * r) - 1;
        if (!g.inMap(tx, ty) || !g.canPlace(this.me, mineKey, tx, ty).ok) continue;
        const d = Math.hypot(tx + 1.5 - v.x, ty + 1.5 - v.y); if (d < bd) { bd = d; best = { x: tx, y: ty }; }
      }
      const w = best && this.mine('unit').filter(u => u.u!.worker && (u.order!.type === 'gather' || u.order!.type === 'idle')).sort((a, c) => Math.hypot(a.x - best!.x, a.y - best!.y) - Math.hypot(c.x - best!.x, c.y - best!.y))[0];
      if (w && best) { g.cmdBuild([w.id], mineKey, best.x, best.y); break; }
    }
    // spend metal: unlock the lines, then upgrade fighters
    for (const line of ['line2', 'line3']) {
      const br = bldgs.find(b => b.built && b.b!.role === 'prod' && (BLDG_UPGS[b.key] || []).some(u => u.key === line));
      if (!br || g.hasUpg(br, line) || br.prod!.some(q => q.key === 'upg:' + line)) continue;
      if (g.train(br.id, 'upg:' + line)) { this.savingLine = false; break; }
      const c = (BLDG_UPGS[br.key] || []).find(u => u.key === line)!.cost; if (this.p.res.m >= (c.m || 0)) this.savingLine = true; // metal is there: hold other spending until timber and oil catch up
      break;
    }
    const ups = army.filter(u => !u.u!.worker && g.canUpgradeUnit(u).ok);
    if (ups.length && this.p.res.m >= (ups[0].u!.upCost?.m || 1e9)) g.upgradeUnits(ups.slice(0, 3).map(u => u.id));
  }
  /** Metal sits away from every start base. Scouts probe the map until one of our units is close enough to see a vein; then a worker founds an HQ beside it (HQs may go anywhere not in enemy territory). */
  settleMetal(hq: Ent, bldgs: Ent[], workers: Ent[], army: Ent[]) {
    const g = this.g; const key = this.role.hq; if (!key) return;
    const hqs = bldgs.filter(b => b.b!.role === 'hq'); if (hqs.length >= 3 || hqs.some(b => !b.built)) return;
    const mine = g.list.filter(e => !e.dead && e.owner === this.me);
    const nearHq = (x: number, y: number, r: number) => hqs.some(b => Math.hypot(b.x - x, b.y - y) < r);
    const veins = g.list.filter(e => !e.dead && e.kind === 'res' && e.key === 'ore' && (e.amount || 0) > 0 && !nearHq(e.x, e.y, 22));
    if (hqs.some(b => g.list.some(e => !e.dead && e.kind === 'res' && e.key === 'ore' && Math.hypot(e.x - b.x, e.y - b.y) < 22))) return; // already have metal in reach
    for (const v of veins) if (!this.knownOre.has(v.id) && mine.some(u => Math.hypot(u.x - v.x, u.y - v.y) < 18)) this.knownOre.add(v.id); // once seen, a vein stays known
    const seen = veins.filter(v => this.knownOre.has(v.id))
      .filter(v => !g.list.some(e => !e.dead && e.kind === 'bldg' && e.b!.role === 'hq' && this.foe(e.owner) && Math.hypot(e.x - v.x, e.y - v.y) < 30))
      .sort((a, c) => Math.hypot(a.x - hq.x, a.y - hq.y) - Math.hypot(c.x - hq.x, c.y - hq.y));
    this.saving = false;
    if (!seen.length) { // not found yet: Normal/Hard send two scouts, Easy one, each to a fresh far point when idle (or every 70 s)
      const time = g.time; const nScouts = g.difficulty === 'easy' ? 1 : 2;
      this.probeIds = this.probeIds.filter(id => { const u = g.get(id); return u && !u.dead; });
      while (this.probeIds.length < nScouts) { const sc = army.find(u => !u.u!.worker && !u.u!.hero && u.u!.attack && u.order!.type === 'idle' && !this.probeIds.includes(u.id)); if (!sc) break; this.probeIds.push(sc.id); delete this.probeTgt[sc.id]; }
      for (const id of this.probeIds) {
        const sc = g.get(id)!; const tg = this.probeTgt[id];
        if (tg && Math.hypot(sc.x - tg[0], sc.y - tg[1]) > 6 && g.time - tg[2] < 90) { if (sc.order!.type !== 'move') g.cmdMove([id], tg[0], tg[1], false); continue; } // still on its way (or pulled into a squad: take it back)
        if (!this.probePts.length) { // sweep rings round the base, nearest first, ~20 tiles apart
          const a0 = Math.random() * 6.28;
          for (const r of [35, 62, 90, 118, 146]) { const n = Math.round(6.28 * r / 20); for (let j = 0; j < n; j++) { const a = a0 + j / n * 6.28; const x = hq.x + Math.cos(a) * r, y = hq.y + Math.sin(a) * r; if (g.inMap(Math.floor(x), Math.floor(y)) && x > 2 && y > 2 && x < N - 3 && y < N - 3 && g.terrain[g.tileOf(x, y)] !== T_WATER && g.terrain[g.tileOf(x, y)] !== T_ROCK) this.probePts.push([x, y]); } }
        }
        // after ~5 minutes of fruitless sweeping, scouts head for the known veins instead (nearest first)
        const lead = time > 300 / this.d.maxBuild ? veins.filter(v => !g.list.some(e => !e.dead && e.kind === 'bldg' && e.b!.role === 'hq' && this.foe(e.owner) && Math.hypot(e.x - v.x, e.y - v.y) < 30)).sort((a, c) => Math.hypot(a.x - hq.x, a.y - hq.y) - Math.hypot(c.x - hq.x, c.y - hq.y)) : [];
        const pt = lead.length ? [lead[this.probeN++ % Math.min(2, lead.length)].x, lead[(this.probeN - 1) % Math.min(2, lead.length)].y] : this.probePts[this.probeN++ % this.probePts.length]; this.probeTgt[id] = [pt[0], pt[1], g.time]; g.cmdMove([id], pt[0], pt[1], false);
      }
      return;
    }
    const v = seen[0]; const b = BLDGS[key];
    this.saving = !g.afford(this.p, b.cost); // found a vein: stop spending on new buildings until the HQ is paid for
    if (this.saving || workers.length < 12) return;
    let best: { x: number; y: number } | null = null, bd = 1e9;
    for (let k = 0; k < 200; k++) {
      const a = Math.random() * Math.PI * 2, r = 5 + Math.random() * 6; const tx = Math.floor(v.x + Math.cos(a) * r), ty = Math.floor(v.y + Math.sin(a) * r);
      if (!g.inMap(tx, ty) || !g.canPlace(this.me, key, tx, ty).ok) continue;
      const d = Math.abs(r - 7); if (d < bd) { bd = d; best = { x: tx, y: ty }; }
    }
    if (!best) return;
    const w = workers.filter(w => w.order!.type === 'gather' || w.order!.type === 'idle').sort((a, c) => Math.hypot(a.x - best!.x, a.y - best!.y) - Math.hypot(c.x - best!.x, c.y - best!.y))[0];
    if (w) g.cmdBuild([w.id], key, best.x, best.y);
  }
  expandLight(hq: Ent, workers: Ent[]) {
    const g = this.g; const key = this.role.light; const b = BLDGS[key];
    if (!g.afford(this.p, b.cost)) return;
    // targets: seeps and objectives not in our territory, nearest first
    const f = this.p.faction;
    const inTerr = (x: number, y: number) => { const i = g.tileOf(x, y); return f === 'L' ? g.eff[i] >= 0.45 : g.darkG[i] >= 0.45; };
    const targets = g.list.filter(e => !e.dead && (e.kind === 'res' || (e.kind === 'obj' && (e.objKind === 'lighthouse' || e.objKind === 'shrine'))) && !inTerr(e.x, e.y))
      .sort((a, c) => Math.hypot(a.x - hq.x, a.y - hq.y) - Math.hypot(c.x - hq.x, c.y - hq.y));
    const tgt = targets[0]; if (!tgt || Math.hypot(tgt.x - hq.x, tgt.y - hq.y) > 60) return;
    let best: { x: number; y: number } | null = null, bd = 1e9;
    for (let k = 0; k < 400; k++) {
      const r = Math.random() * 30, a = Math.random() * Math.PI * 2; const tx = Math.floor(tgt.x + Math.cos(a) * r), ty = Math.floor(tgt.y + Math.sin(a) * r);
      if (!g.inMap(tx, ty) || !inTerr(tx + 0.5, ty + 0.5)) continue;
      if (!g.canPlace(this.me, key, tx, ty).ok) continue;
      const d = Math.hypot(tx - tgt.x, ty - tgt.y); if (d < bd) { bd = d; best = { x: tx, y: ty }; }
    }
    if (!best) return;
    const w = workers.filter(w => w.order!.type === 'gather' || w.order!.type === 'idle').sort((a, c) => Math.hypot(a.x - best!.x, a.y - best!.y) - Math.hypot(c.x - best!.x, c.y - best!.y))[0];
    if (w) g.cmdBuild([w.id], key, best.x, best.y);
  }
  produce(bldgs: Ent[], units: Ent[]) {
    const g = this.g; const f = this.p.faction;
    // enemy composition
    const enemy = g.list.filter(e => !e.dead && e.kind === 'unit' && this.foe(e.owner) && !e.u!.worker);
    const air = enemy.filter(e => e.u!.domain === 'air').length, heavy = enemy.filter(e => e.u!.armor === 'heavy').length, light = enemy.filter(e => e.u!.armor === 'light').length;
    const tot = Math.max(8, enemy.length);
    const mine = (k: string) => units.filter(u => u.key === k).length;
    for (const b of bldgs) {
      if (!b.built || !b.b!.trains || b.b!.role === 'hq' || b.prod!.length >= 2) continue;
      const allOpts = b.b!.trains.filter(k => UNITS[k] && UNITS[k].tier <= this.p.tier);
      // bearers first: one porter per formation, Lightbearers once tier 2 is reached
      const bearerKeys = allOpts.filter(k => UNITS[k].bearer);
      if (role0(b) === 'prod' && bearerKeys.length && g.time > 240) {
        const have = units.filter(u => u.u!.bearer).length + b.prod!.filter(q => UNITS[q.key]?.bearer).length;
        const fighters = units.filter(u => !u.u!.worker && !u.u!.bearer && u.u!.attack).length;
        const want = Math.min(1 + this.p.tier, 1 + Math.floor(fighters / 7));
        if (have < want) { const k = bearerKeys[bearerKeys.length - 1]; if (g.afford(this.p, UNITS[k].cost)) { g.train(b.id, k); continue; } }
      }
      const opts = role0(b) === 'prod' ? allOpts.filter(k => !UNITS[k].bearer) : allOpts;
      if (!opts.length) continue;
      let pick = opts[0];
      const role = b.b!.role;
      if (role === 'prod') {
        const [inf, arch, hv] = opts.concat(opts, opts);
        if (air / tot > 0.25) pick = opts.find(k => UNITS[k].attack?.targets.includes('air')) || inf; // melee Watchman/Trapper can't hit air
        else if (heavy / tot > 0.35 && opts.length > 2) pick = Math.random() < 0.5 ? hv : inf;
        else if (light / tot > 0.5) pick = Math.random() < 0.6 ? inf : (opts[2] || arch);
        else pick = [inf, inf, arch, opts[2] || arch][Math.floor(Math.random() * 4)];
      } else if (role === 'range') {
        // archers, with Pitchthrowers mixed in on Normal/Hard (never on Easy): they burn clustered armies and buildings
        const pt = opts.find(k => UNITS[k].attack?.proj === 'flask'), bow = opts.find(k => k !== pt) || opts[0];
        pick = bow;
        if (pt && g.difficulty !== 'easy' && air / tot < 0.25 && mine(pt) < 2 + this.p.tier * 2 && Math.random() < (g.difficulty === 'hard' ? 0.4 : 0.25)) pick = pt;
      } else if (role === 'air') {
        const light = f === 'L' ? 'kitelight' : 'moth';
        if (mine(light) < 2) pick = light;
        else pick = opts.length > 2 && Math.random() < 0.4 ? opts[2] : opts[1] || opts[0];
      } else if (role === 'dock') {
        if (units.filter(u => u.u!.domain === 'sea').length >= 4 + this.p.tier * 2) continue;
        pick = opts.length > 1 && Math.random() < 0.5 ? opts[1] : opts[0];
      } else if (role === 'siege') {
        pick = opts.length > 1 && Math.random() < 0.35 ? opts[1] : opts[0];
      }
      if (pick && g.afford(this.p, UNITS[pick].cost)) g.train(b.id, pick);
    }
  }
  // buildings: levels, own upgrades and army research when there is money to spare
  improve(bldgs: Ent[]) {
    const g = this.g; const p = this.p; const rich = p.res.t > 350 && p.res.o > 450;
    if (this.hold || !rich || g.time < 480 / this.d.maxBuild || g.time - this.lastImprove < 40 / this.d.maxBuild || this.findThreat(bldgs)) return;
    const army = this.mine('unit').filter(u => !u.u!.worker && u.u!.attack).length; if (army < 8 + this.p.tier * 4) return;
    const order: [(b: Ent) => boolean, string][] = [
      [b => b.b!.role === 'prod', 'res:atk'], [b => b.b!.role === 'prod', 'res:arm'], [b => b.b!.role === 'tower', 'upg:lens'],
      [b => b.b!.role === 'hq', 'upg:ballistae'], [b => b.b!.role === 'prod', 'upg:drill'], [b => b.b!.role === 'supply', 'upg:hearth'],
      [b => b.b!.role === 'prod', 'res:spd'], [b => b.b!.role === 'tower', 'lvl'], [b => b.b!.role === 'prod', 'lvl'],
      [b => b.b!.role === 'siege', 'upg:bellows'], [b => b.b!.role === 'super', 'upg:capacitor'], [b => b.b!.role === 'light', 'upg:greatlamp'],
    ];
    for (const [pick, key] of order) {
      const b = bldgs.find(x => x.built && pick(x) && x.prod!.length < 2 && g.improveInfo(x, key)?.ok);
      if (b) { const info = g.improveInfo(b, key)!; if (g.afford(p, info.cost)) { g.train(b.id, key); this.lastImprove = g.time; return; } }
    }
  }
  // split the wave among bearers: each leads up to 8 fighters; the rest attack-move as before
  formUp(fighters: Ent[], tgt: { x: number; y: number }): number[] {
    const g = this.g; const bearers = this.mine('unit').filter(u => u.u!.bearer && u.u!.domain === 'ground');
    const taken = new Set<number>();
    for (const b of bearers) {
      if (!b.fmode) b.fmode = this.p.rules.bearers.fmode as any;
      const pool = fighters.filter(f => !taken.has(f.id) && !f.u!.bearer && !f.u!.hero && f.u!.domain === 'ground').sort((a, c) => Math.hypot(a.x - b.x, a.y - b.y) - Math.hypot(c.x - b.x, c.y - b.y)).slice(0, 8);
      if (!pool.length) break;
      for (const f of pool) taken.add(f.id);
      g.cmdFollow(pool.map(f => f.id), b.id);
      g.cmdMove([b.id], tgt.x, tgt.y, true);
    }
    return fighters.filter(f => !taken.has(f.id) && !f.u!.bearer).map(f => f.id);
  }
  /** true when the threat is at one of our HQs: everyone comes home, however far away */
  hqThreat(bldgs: Ent[], t: Ent) {
    const hq = bldgs.find(b => b.b!.role === 'hq' && Math.hypot(b.x - t.x, b.y - t.y) < 14); if (!hq) return false;
    // a lone scout poking at the HQ must not drag the whole army home: it takes a real attack (3+ fighters) or a hurt HQ
    let n = 0; this.g.near(hq.x, hq.y, 14, e => { if (e.kind === 'unit' && !e.dead && this.foe(e.owner) && !e.u!.worker && e.u!.attack) n++; });
    return n >= 3 || hq.hp < hq.maxHp * 0.6;
  }
  findThreat(bldgs: Ent[]) {
    const g = this.g;
    for (const b of [...bldgs].sort((a, c) => +(c.b!.role === 'hq') - +(a.b!.role === 'hq'))) {
      let t: Ent | undefined;
      g.near(b.x, b.y, 11, e => { if (!t && e.kind === 'unit' && this.foe(e.owner) && !e.u!.worker && Math.hypot(e.x - b.x, e.y - b.y) < 11) t = e; });
      if (t) return t;
    }
    return undefined;
  }
  /**
   * Which enemy player to go after (matters with 2+ foes). Each foe gets a score; the best wins and is kept for ~25 s
   * (plus a stickiness bonus) so the army does not flip-flop. Parts: closeness, weakness, threat (the strongest foe,
   * but only when it outguns us), opportunism (just fought someone else), revenge (damage they did to us recently)
   * and `grudge()` (per-faction hatred, empty for now). Weights get a random +-30% per AI so each one plays differently.
   */
  pickFoe(): number {
    const g = this.g, now = g.time;
    if (this.focus >= 0 && now - this.focusT < 25 && g.players[this.focus].alive && this.foe(this.focus)) return this.focus;
    const foes = g.pids.filter(q => q !== this.me && g.players[q].alive && this.foe(q));
    if (!foes.length) return this.focus = -1;
    if (foes.length === 1) { this.focusT = now; return this.focus = foes[0]; }
    const s = g.starts[this.me];
    const power = new Map<number, number>(), nearest = new Map<number, number>();
    for (const q of g.pids) { power.set(q, 0); nearest.set(q, 1e9); }
    for (const e of g.list) {
      if (e.dead || !isP(e.owner)) continue;
      if (e.kind === 'unit' && !e.u!.worker) power.set(e.owner, power.get(e.owner)! + e.u!.cost.t + e.u!.cost.o);
      else if (e.kind === 'bldg') { power.set(e.owner, power.get(e.owner)! + 40); const d = Math.hypot(e.x - s.x, e.y - s.y); if (d < nearest.get(e.owner)!) nearest.set(e.owner, d); }
    }
    const mine = Math.max(300, power.get(this.me)!), maxP = Math.max(...foes.map(q => power.get(q)!), 1);
    const dMin = Math.min(...foes.map(q => nearest.get(q)!)), dMax = Math.max(...foes.map(q => nearest.get(q)!));
    let best = foes[0], bs = -1e9;
    for (const q of foes) {
      const closeS = dMax > dMin ? 1 - (nearest.get(q)! - dMin) / (dMax - dMin) : 0.5;
      const weakS = 1 - power.get(q)! / maxP;
      const threatS = Math.min(1, Math.max(0, power.get(q)! / mine - 1)); // only when they are stronger than us
      const busyS = Math.max(0, 1 - (now - Math.max(...g.pids.filter(o => o !== this.me && o !== q).map(o => g.fightT[q][o]), -999)) / 60); // they hit or were hit by a third party within the last minute
      const revengeS = Math.min(1.5, g.hurtBy(this.me, q) / 400);
      const w = this.w;
      const score = closeS * w.close + weakS * w.weak + threatS * w.threat + busyS * w.busy + revengeS * w.revenge + this.grudge(q) + (q === this.focus ? 0.4 : 0);
      if (score > bs) { bs = score; best = q; }
    }
    this.focusT = now; return this.focus = best;
  }
  /** Hook for faction-vs-faction hatred (e.g. the Watch hunt the Taken-touched, the Mirror House despise Foxfire). 0 = indifferent; try +-0.5 for a mild grudge. */
  grudge(foe: number): number { return GRUDGES[this.p.faction + this.g.players[foe].faction] || 0; }
  attackTarget() {
    const g = this.g; const s = g.starts[this.me];
    const want = this.pickFoe();
    let best: Ent | undefined, bd = 1e9;
    for (const e of g.list) if (!e.dead && e.kind === 'bldg' && this.foe(e.owner) && (want < 0 || e.owner === want)) { const d = Math.hypot(e.x - s.x, e.y - s.y) + (e.b!.role === 'light' ? 10 : 0); if (d < bd) { bd = d; best = e; } }
    if (!best && want >= 0) { this.focusT = -999; for (const e of g.list) if (!e.dead && e.kind === 'bldg' && this.foe(e.owner)) { const d = Math.hypot(e.x - s.x, e.y - s.y); if (d < bd) { bd = d; best = e; } } }
    return best;
  }
  bestStrike() {
    const g = this.g; let best: { x: number; y: number } | null = null, bv = 0;
    for (const e of g.list) {
      if (e.dead || !this.foe(e.owner) || (e.kind !== 'unit' && e.kind !== 'bldg')) continue;
      let v = 0; g.near(e.x, e.y, 5, o => { if (this.foe(o.owner) && Math.hypot(o.x - e.x, o.y - e.y) < 5) v += o.kind === 'bldg' ? 300 : (o.u!.cost.t + o.u!.cost.o); });
      if (v > bv) { bv = v; best = { x: e.x, y: e.y }; }
    }
    return best;
  }
  sendObjectiveSquad(fighters: Ent[]) {
    const g = this.g; const s = g.starts[this.me];
    const objs = g.list.filter(o => !o.dead && o.kind === 'obj' && ((o.objKind === 'lighthouse' || o.objKind === 'shrine') ? o.capOwner !== this.me : o.objKind === 'cache'))
      .sort((a, b) => Math.hypot(a.x - s.x, a.y - s.y) - Math.hypot(b.x - s.x, b.y - s.y));
    const o = objs[0]; if (!o || Math.hypot(o.x - s.x, o.y - s.y) > 75) return;
    const squad = fighters.filter(u => u.order!.type === 'idle' && u.u!.domain === 'ground').slice(0, o.objKind === 'cache' ? 6 : 4);
    if (squad.length < 3) return;
    for (const u of squad) (u as any)._squad = true;
    g.cmdMove(squad.map(u => u.id), o.x, o.y, true);
    setTimeout(() => squad.forEach(u => (u as any)._squad = false), 60000);
  }
}
