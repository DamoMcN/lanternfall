// Computer opponent. One brain, three difficulty settings, works for either faction.
// Ported from src/ai.ts.
using System;
using System.Collections.Generic;
using System.Linq;
using static Lanternfall.Sim.MapGen;

namespace Lanternfall.Sim
{
    public class AI
    {
        class Diff { public float tick; public int workers; public float firstAttack, waveGrow, maxBuild; public bool micro; public float expand; }
        static readonly Dictionary<string, Diff> DIFFS = new()
        {
            ["easy"] = new Diff { tick = 1.6f, workers = 14, firstAttack = 720, waveGrow = 600, maxBuild = 0.6f, micro = false, expand = 50 },
            ["normal"] = new Diff { tick = 1.0f, workers = 22, firstAttack = 400, waveGrow = 900, maxBuild = 1, micro = true, expand = 35 },
            ["hard"] = new Diff { tick = 0.6f, workers = 30, firstAttack = 300, waveGrow = 1300, maxBuild = 1.4f, micro = true, expand = 25 },
        };

        readonly Game g; readonly Diff d; readonly int me; float t, lastWave, lastLight, lastObj, lastImprove; int waveN; bool attacking; readonly P2 rallyPt;
        readonly Dictionary<string, string> role = new();
        readonly Random rnd;
        float Rand() => (float)rnd.NextDouble();
        static float Hypot(float a, float b) => MathF.Sqrt(a * a + b * b);

        public AI(Game g, int me)
        {
            this.g = g; this.me = me; d = DIFFS.TryGetValue(g.difficulty, out var dd) ? dd : DIFFS["normal"];
            rnd = new Random(me * 7919 + 17);
            char f = g.players[me].faction;
            foreach (var k in Data.BUILD_LIST[f]) role[Data.BLDGS[k].role] = k;
            var s = g.starts[me]; var o = g.starts[1 - me];
            rallyPt = new P2(s.x + (o.x - s.x) * 0.15f, s.y + (o.y - s.y) * 0.15f);
            // the AI's own standing orders for formations: keep the wave together if a bearer falls
            g.players[me].rules["bearers"]["leaderDies"] = "join";
            g.players[me].rules["bearers"]["fmode"] = g.difficulty == "easy" ? "hold" : "engage";
        }
        Player P => g.players[me];
        List<Ent> Mine(string kind) => g.list.Where(e => !e.dead && e.owner == me && e.kind == kind).ToList();
        string Role(string r) => role.TryGetValue(r, out var k) ? k : null;
        string WorkerKey => P.faction == 'L' ? "wickling" : "grub";

        public void Update(float dt)
        {
            t += dt; if (t < d.tick) return; t = 0;
            if (!P.alive || g.winner >= 0) return;
            var units = Mine("unit"); var bldgs = Mine("bldg");
            var workers = units.Where(u => u.u.worker).ToList(); var army = units.Where(u => !u.u.worker).ToList();
            var hq = bldgs.FirstOrDefault(b => b.b.role == "hq" && b.built) ?? bldgs.FirstOrDefault();
            if (hq == null) return;
            bool Has(string r) => bldgs.Any(b => b.b.role == r);
            bool HasBuilt(string r) => bldgs.Any(b => b.b.role == r && b.built);
            bool building = bldgs.Any(b => !b.built && b.b.role == "supply");
            // ---- economy
            ManageWorkers(workers, hq);
            if (workers.Count < d.workers && hq.prod.Count < 2) g.Train(hq.id, WorkerKey);
            int pendingSupply = bldgs.Count(b => !b.built && b.b.supply > 0) * 10;
            if (P.cap + pendingSupply - P.supply < 8 + P.cap * 0.1f && P.cap + pendingSupply < 200 && (!building || P.cap > 60)) Build(Role("supply"), hq, workers);
            if (workers.Count < 10 && g.time > 120) { if (hq.prod.Count < 3) g.Train(hq.id, WorkerKey); }
            bool broke = workers.Count < 8 && g.time > 120;
            // ---- build order
            float time = g.time; int tier = P.tier;
            var want = new List<(string role, int n, float tmin)> { ("prod", 1, 60), ("light", 1, 90), ("dropoff", 1, 200), ("dock", 1, 260), ("air", 1, 330), ("prod", 2, 420), ("tower", 1, 360) };
            if (tier >= 2) want.AddRange(new[] { ("siege", 1, 0f), ("tower", 2, 600f), ("prod", 3, 900f), ("air", 2, 1000f) });
            if (tier >= 3) want.AddRange(new[] { ("super", 1, 0f), ("siege", 2, 0f) });
            if (!broke) foreach (var (r, n, tmin) in want)
                {
                    if (time < tmin / d.maxBuild) continue;
                    var k = Role(r); if (k == null) continue;
                    if (bldgs.Count(b => b.b.role == r) < n) { if (Build(k, hq, workers)) break; }
                }
            // tier up
            if (tier == 1 && time > 480 / d.maxBuild && HasBuilt("prod") && !hq.prod.Any(q => q.key.StartsWith("tier")) && g.Afford(P, Data.TIER_COST["tier2"])) g.Train(hq.id, "tier2");
            if (tier == 2 && time > 1080 / d.maxBuild && HasBuilt("siege") && !hq.prod.Any(q => q.key.StartsWith("tier")) && g.Afford(P, Data.TIER_COST["tier3"])) g.Train(hq.id, "tier3");
            if (time - lastLight > d.expand && time > 120) { lastLight = time; ExpandLight(hq, workers); }
            // ---- hero
            var hero = g.Get(P.heroId);
            if (hero == null && P.heroDeadT <= 0 && time > 240 && !hq.prod.Any(q => Data.UNITS.TryGetValue(q.key, out var qu) && qu.hero)) g.Train(hq.id, P.faction == 'L' ? "wick" : "murk");
            if (hero != null && P.heroCd <= 0)
            {
                int n = 0; float sx = 0, sy = 0; g.Near(hero.x, hero.y, 8, e => { if (e.kind == "unit" && g.IsEnemy(me, e.owner) && e.owner < 2) { n++; sx += e.x; sy += e.y; } });
                if (n >= 3) g.UseAbility(hero.id, sx / n, sy / n);
            }
            // ---- army production
            bool saving = (tier == 1 && time > 480 / d.maxBuild && HasBuilt("prod")) || (tier == 2 && time > 1080 / d.maxBuild && HasBuilt("siege")) || (tier == 3 && !Has("super") && time > 1500 / d.maxBuild);
            if ((!saving && !broke) || Rand() < 0.25f || FindThreat(bldgs) != null) Produce(bldgs, units);
            Improve(bldgs);
            // ---- superweapon
            foreach (var b in bldgs) if (b.b.super_ != null && b.built && b.charge >= 180) { var tg = BestStrike(); if (tg.HasValue) g.FireSuper(b.id, tg.Value.x, tg.Value.y); }
            // ---- defence
            var threat = FindThreat(bldgs);
            var fighters = army.Where(u => u.u.attack != null).ToList();
            if (threat != null)
            {
                foreach (var u in fighters) if (u.order.type != "attack" && u.order.type != "follow" && Hypot(u.x - threat.x, u.y - threat.y) < 45) g.CmdMove(new[] { u.id }, threat.x, threat.y, true);
                return;
            }
            // ---- attack waves
            float value = fighters.Sum(u => u.u.cost.t + u.u.cost.o);
            float need = 900 + waveN * 500 * (d.waveGrow / 900);
            bool timeOk = time > d.firstAttack && time - lastWave > 90;
            if (timeOk && (value > need || (time - lastWave > 300 && value > need * 0.6f)))
            {
                lastWave = time; waveN++; attacking = true;
                if (me != g.human) g.OnEvent("wave", new Ev { n = waveN });
                var tgt = AttackTarget();
                if (tgt != null) { var rest = FormUp(fighters.Where(u => !u.u.hero || u.hp > u.maxHp * 0.5f).ToList(), tgt); g.CmdMove(rest, tgt.x, tgt.y, true); }
                var support = units.Where(u => u.key == "kitelight" || u.key == "moth").ToList();
                if (tgt != null && support.Count > 0) g.CmdMove(support.Select(u => u.id), tgt.x, tgt.y, false);
            }
            else
            {
                if (time - lastObj > 60 && fighters.Count >= 6) { lastObj = time; SendObjectiveSquad(fighters); }
                foreach (var u in fighters) if (u.order.type == "idle" && Hypot(u.x - rallyPt.x, u.y - rallyPt.y) > 10 && !u.squad) g.CmdMove(new[] { u.id }, rallyPt.x + (Rand() - 0.5f) * 6, rallyPt.y + (Rand() - 0.5f) * 6, true);
                if (attacking)
                {
                    var idle = fighters.Where(u => u.order.type == "idle" && !u.squad && Hypot(u.x - rallyPt.x, u.y - rallyPt.y) > 25).ToList(); var tgt = AttackTarget();
                    if (tgt != null && idle.Count > 0) g.CmdMove(idle.Select(u => u.id), tgt.x, tgt.y, true);
                }
            }
            // fleets: idle warships fall in behind the nearest sea bearer
            var seaLead = units.Where(u => u.u.domain == Domain.Sea && u.u.bearer).ToList();
            foreach (var sh in units.Where(u => u.u.domain == Domain.Sea && !u.u.bearer && u.order.type == "idle").ToList())
            {
                var L = seaLead.Where(l => l.nFollow < 6).OrderBy(l => Hypot(l.x - sh.x, l.y - sh.y)).FirstOrDefault();
                if (L != null && Hypot(L.x - sh.x, L.y - sh.y) < 25) { g.CmdFollow(new[] { sh.id }, L.id); if (L.fmode == null) L.fmode = "engage"; }
            }
            // ships: hunt wrecks and enemy ships
            foreach (var s in units.Where(u => u.u.domain == Domain.Sea && u.order.type == "idle"))
            {
                var wreck = g.list.FirstOrDefault(o => !o.dead && o.kind == "obj" && o.objKind == "wreck");
                if (wreck != null && Rand() < 0.5f) g.CmdMove(new[] { s.id }, wreck.x, wreck.y, true);
                else { var tgt = AttackTarget(); if (tgt != null && time - lastWave < 60) g.CmdMove(new[] { s.id }, tgt.x, tgt.y, true); }
            }
        }

        void ManageWorkers(List<Ent> workers, Ent hq)
        {
            var p = P;
            bool IsOil(Ent w) => (w.order.type == "gather" && w.order.target != 0) || (w.order.type == "return" && w.carryType == 'o');
            bool IsTree(Ent w) => (w.order.type == "gather" && w.order.target == 0) || (w.order.type == "return" && w.carryType == 't');
            float ratio = p.resO > p.resT * 1.5f + 200 ? 0.15f : p.resO * 1.5f + 200 < p.resT ? 0.55f : 0.35f;
            int want = (int)MathF.Round(workers.Count * ratio);
            int oilW = workers.Count(IsOil);
            var seep = NearestSafeSeep(hq);
            foreach (var w in workers)
            {
                if (w.order.type != "idle") continue;
                if (seep != null && oilW < want) { g.CmdGather(new[] { w.id }, seep.id, 0); oilW++; continue; }
                int tr = g.FindNearestTree((int)MathF.Floor(w.x), (int)MathF.Floor(w.y), 14, -1, me);
                if (tr >= 0) g.CmdGather(new[] { w.id }, 0, tr);
                else { int t2 = g.FindNearestTree((int)MathF.Floor(hq.x), (int)MathF.Floor(hq.y), 30, -1, me); if (t2 >= 0) g.CmdGather(new[] { w.id }, 0, t2); }
            }
            if (seep != null && oilW < want - 1) { foreach (var w in workers.Where(w => IsTree(w) && w.carry <= 0).Take(2).ToList()) g.CmdGather(new[] { w.id }, seep.id, 0); }
            else if (oilW > want + 2) { foreach (var w in workers.Where(w => IsOil(w) && w.carry <= 0).Take(2).ToList()) { int tr = g.FindNearestTree((int)MathF.Floor(w.x), (int)MathF.Floor(w.y), 16, -1, me); if (tr >= 0) g.CmdGather(new[] { w.id }, 0, tr); } }
        }
        Ent NearestSafeSeep(Ent hq)
        {
            Ent best = null; float bd = 1e9f; char f = P.faction;
            foreach (var r in g.list)
            {
                if (r.dead || r.kind != "res") continue; int i = g.TileOf(r.x, r.y);
                bool ok = f == 'L' ? g.eff[i] > 0.3f : g.eff[i] < 0.5f;
                float dd = Hypot(r.x - hq.x, r.y - hq.y) + (ok ? 0 : 40);
                if (dd < bd && dd < 40) { bd = dd; best = r; }
            }
            return best;
        }
        (int x, int y)? FindSpot(string key, float ax, float ay, float maxR = 22)
        {
            var b = Data.BLDGS[key];
            (int x, int y)? best = null; float bd = 1e9f;
            for (int k = 0; k < 220; k++)
            {
                float r = 2 + Rand() * maxR, a = Rand() * MathF.PI * 2;
                int tx = (int)MathF.Floor(ax + MathF.Cos(a) * r - b.size / 2f), ty = (int)MathF.Floor(ay + MathF.Sin(a) * r - b.size / 2f);
                if (g.CanPlace(me, key, tx, ty) != null) continue;
                bool crowd = false;
                for (int y = ty - 1; y <= ty + b.size && !crowd; y++) for (int x = tx - 1; x <= tx + b.size; x++) { if (!g.InMap(x, y)) continue; int o = g.occ[y * N + x]; if (o != 0 && g.Get(o)?.kind == "bldg") { crowd = true; break; } }
                if (crowd && b.size > 1) continue;
                float dd = r + (b.role == "super" ? -r * 0.5f : 0);
                if (dd < bd) { bd = dd; best = (tx, ty); }
                if (k > 60 && best.HasValue) break;
            }
            return best;
        }
        bool Build(string key, Ent hq, List<Ent> workers)
        {
            if (key == null) return false; var b = Data.BLDGS[key];
            if (!g.Afford(P, b.cost) || b.tier > P.tier) return false;
            (int x, int y)? spot = null;
            if (b.role == "dropoff") { var s = NearestSafeSeep(hq); if (s != null && Hypot(s.x - hq.x, s.y - hq.y) > 9) spot = FindSpot(key, s.x, s.y, 6); if (!spot.HasValue) return false; }
            else if (b.shore) { for (int r = 6; r < 40 && !spot.HasValue; r += 4) spot = FindSpot(key, hq.x, hq.y, r); }
            else
            {
                spot = FindSpot(key, hq.x, hq.y, b.role == "tower" ? 14 : 16);
                if (!spot.HasValue)
                {
                    var anchors = Mine("bldg").Where(o => o.built).ToList();
                    for (int k = 0; k < 4 && !spot.HasValue && anchors.Count > 0; k++) { var a = anchors[(int)(Rand() * anchors.Count) % anchors.Count]; spot = FindSpot(key, a.x, a.y, 12); }
                }
                if (!spot.HasValue) spot = FindSpot(key, hq.x, hq.y, 28);
            }
            if (!spot.HasValue) return false;
            var sp = spot.Value;
            var free = workers.Where(w => w.order.type == "gather" || w.order.type == "idle").OrderBy(w => Hypot(w.x - sp.x, w.y - sp.y)).ToList();
            int nn = b.size >= 3 ? 2 : 1; var ids = free.Take(nn).Select(w => w.id).ToList();
            if (ids.Count == 0) return false;
            return g.CmdBuild(ids, key, sp.x, sp.y);
        }
        void ExpandLight(Ent hq, List<Ent> workers)
        {
            var key = Role("light"); if (key == null) return; var b = Data.BLDGS[key];
            if (!g.Afford(P, b.cost)) return;
            char f = P.faction;
            bool InTerr(float x, float y) { int i = g.TileOf(x, y); return f == 'L' ? g.eff[i] >= 0.45f : g.darkG[i] >= 0.45f; }
            var tgt = g.list.Where(e => !e.dead && (e.kind == "res" || (e.kind == "obj" && (e.objKind == "lighthouse" || e.objKind == "shrine"))) && !InTerr(e.x, e.y))
                .OrderBy(a => Hypot(a.x - hq.x, a.y - hq.y)).FirstOrDefault();
            if (tgt == null || Hypot(tgt.x - hq.x, tgt.y - hq.y) > 60) return;
            (int x, int y)? best = null; float bd = 1e9f;
            for (int k = 0; k < 400; k++)
            {
                float r = Rand() * 30, a = Rand() * MathF.PI * 2; int tx = (int)MathF.Floor(tgt.x + MathF.Cos(a) * r), ty = (int)MathF.Floor(tgt.y + MathF.Sin(a) * r);
                if (!g.InMap(tx, ty) || !InTerr(tx + 0.5f, ty + 0.5f)) continue;
                if (g.CanPlace(me, key, tx, ty) != null) continue;
                float dd = Hypot(tx - tgt.x, ty - tgt.y); if (dd < bd) { bd = dd; best = (tx, ty); }
            }
            if (!best.HasValue) return;
            var bp = best.Value;
            var w = workers.Where(w => w.order.type == "gather" || w.order.type == "idle").OrderBy(w => Hypot(w.x - bp.x, w.y - bp.y)).FirstOrDefault();
            if (w != null) g.CmdBuild(new[] { w.id }, key, bp.x, bp.y);
        }
        void Produce(List<Ent> bldgs, List<Ent> units)
        {
            char f = P.faction;
            var enemy = g.list.Where(e => !e.dead && e.kind == "unit" && e.owner == 1 - me && !e.u.worker).ToList();
            int air = enemy.Count(e => e.u.domain == Domain.Air), heavy = enemy.Count(e => e.u.armor == "heavy"), light = enemy.Count(e => e.u.armor == "light");
            float tot = Math.Max(8, enemy.Count);
            int MineCount(string k) => units.Count(u => u.key == k);
            foreach (var b in bldgs)
            {
                if (!b.built || b.b.trains == null || b.b.role == "hq" || b.prod.Count >= 2) continue;
                var allOpts = b.b.trains.Where(k => Data.UNITS.ContainsKey(k) && Data.UNITS[k].tier <= P.tier).ToList();
                // bearers first: one porter per formation, Lightbearers once tier 2 is reached
                var bearerKeys = allOpts.Where(k => Data.UNITS[k].bearer).ToList();
                if (b.b.role == "prod" && bearerKeys.Count > 0 && g.time > 240)
                {
                    int have = units.Count(u => u.u.bearer) + b.prod.Count(q => Data.UNITS.TryGetValue(q.key, out var qu) && qu.bearer);
                    int fightersN = units.Count(u => !u.u.worker && !u.u.bearer && u.u.attack != null);
                    int want = Math.Min(1 + P.tier, 1 + fightersN / 7);
                    if (have < want) { var k = bearerKeys[bearerKeys.Count - 1]; if (g.Afford(P, Data.UNITS[k].cost)) { g.Train(b.id, k); continue; } }
                }
                var opts = b.b.role == "prod" ? allOpts.Where(k => !Data.UNITS[k].bearer).ToList() : allOpts;
                if (opts.Count == 0) continue;
                string pick = opts[0];
                string r = b.b.role;
                if (r == "prod")
                {
                    var tri = opts.Concat(opts).Concat(opts).ToList(); string inf = tri[0], arch = tri[1], hv = tri[2];
                    string third = opts.Count > 2 ? opts[2] : arch;
                    if (air / tot > 0.25f) pick = arch;
                    else if (heavy / tot > 0.35f && opts.Count > 2) pick = Rand() < 0.5f ? hv : inf;
                    else if (light / tot > 0.5f) pick = Rand() < 0.6f ? inf : third;
                    else pick = new[] { inf, inf, arch, third }[(int)(Rand() * 4) % 4];
                }
                else if (r == "air")
                {
                    string lt = f == 'L' ? "kitelight" : "moth";
                    if (MineCount(lt) < 2) pick = lt;
                    else pick = opts.Count > 2 && Rand() < 0.4f ? opts[2] : (opts.Count > 1 ? opts[1] : opts[0]);
                }
                else if (r == "dock")
                {
                    if (units.Count(u => u.u.domain == Domain.Sea) >= 4 + P.tier * 2) continue;
                    pick = opts.Count > 1 && Rand() < 0.5f ? opts[1] : opts[0];
                }
                else if (r == "siege") pick = opts.Count > 1 && Rand() < 0.35f ? opts[1] : opts[0];
                if (pick != null && g.Afford(P, Data.UNITS[pick].cost)) g.Train(b.id, pick);
            }
        }
        // buildings: levels, own upgrades and army research when there is money to spare
        void Improve(List<Ent> bldgs)
        {
            var p = P; bool rich = p.resT > 350 && p.resO > 450;
            if (!rich || g.time < 480 / d.maxBuild || g.time - lastImprove < 40 / d.maxBuild || FindThreat(bldgs) != null) return;
            int army = Mine("unit").Count(u => !u.u.worker && u.u.attack != null); if (army < 8 + p.tier * 4) return;
            var order = new (string role, string key)[]
            {
                ("prod", "res:atk"), ("prod", "res:arm"), ("tower", "upg:lens"), ("hq", "upg:ballistae"), ("prod", "upg:drill"), ("supply", "upg:hearth"),
                ("hq", "lvl"), ("prod", "res:spd"), ("tower", "lvl"), ("prod", "lvl"), ("siege", "upg:bellows"), ("super", "upg:capacitor"), ("light", "upg:greatlamp"),
            };
            foreach (var (r, key) in order)
            {
                var b = bldgs.FirstOrDefault(x => x.built && x.b.role == r && x.prod.Count < 2 && (g.GetImproveInfo(x, key)?.ok ?? false));
                if (b != null) { var info = g.GetImproveInfo(b, key); if (g.Afford(p, info.cost)) { g.Train(b.id, key); lastImprove = g.time; return; } }
            }
        }
        // split the wave among bearers: each leads up to 8 fighters; the rest attack-move as before
        List<int> FormUp(List<Ent> fighters, Ent tgt)
        {
            var bearers = Mine("unit").Where(u => u.u.bearer && u.u.domain == Domain.Ground).ToList();
            var taken = new HashSet<int>();
            foreach (var b in bearers)
            {
                if (b.fmode == null) b.fmode = P.rules["bearers"]["fmode"];
                var pool = fighters.Where(f => !taken.Contains(f.id) && !f.u.bearer && !f.u.hero && f.u.domain == Domain.Ground).OrderBy(f => Hypot(f.x - b.x, f.y - b.y)).Take(8).ToList();
                if (pool.Count == 0) break;
                foreach (var f in pool) taken.Add(f.id);
                g.CmdFollow(pool.Select(f => f.id), b.id);
                g.CmdMove(new[] { b.id }, tgt.x, tgt.y, true);
            }
            return fighters.Where(f => !taken.Contains(f.id) && !f.u.bearer).Select(f => f.id).ToList();
        }
        Ent FindThreat(List<Ent> bldgs)
        {
            foreach (var b in bldgs)
            {
                Ent t = null;
                g.Near(b.x, b.y, 11, e => { if (t == null && e.kind == "unit" && e.owner == 1 - me && !e.u.worker && Hypot(e.x - b.x, e.y - b.y) < 11) t = e; });
                if (t != null) return t;
            }
            return null;
        }
        Ent AttackTarget()
        {
            var s = g.starts[me]; Ent best = null; float bd = 1e9f;
            foreach (var e in g.list) if (!e.dead && e.kind == "bldg" && e.owner == 1 - me) { float dd = Hypot(e.x - s.x, e.y - s.y) + (e.b.role == "light" ? 10 : 0); if (dd < bd) { bd = dd; best = e; } }
            return best;
        }
        P2? BestStrike()
        {
            P2? best = null; float bv = 0;
            foreach (var e in g.list)
            {
                if (e.dead || e.owner != 1 - me || (e.kind != "unit" && e.kind != "bldg")) continue;
                float v = 0; g.Near(e.x, e.y, 5, o => { if (o.owner == 1 - me && Hypot(o.x - e.x, o.y - e.y) < 5) v += o.kind == "bldg" ? 300 : (o.u.cost.t + o.u.cost.o); });
                if (v > bv) { bv = v; best = new P2(e.x, e.y); }
            }
            return best;
        }
        void SendObjectiveSquad(List<Ent> fighters)
        {
            var s = g.starts[me];
            var o = g.list.Where(x => !x.dead && x.kind == "obj" && ((x.objKind == "lighthouse" || x.objKind == "shrine") ? x.capOwner != me : x.objKind == "cache"))
                .OrderBy(x => Hypot(x.x - s.x, x.y - s.y)).FirstOrDefault();
            if (o == null || Hypot(o.x - s.x, o.y - s.y) > 75) return;
            var squad = fighters.Where(u => u.order.type == "idle" && u.u.domain == Domain.Ground).Take(o.objKind == "cache" ? 6 : 4).ToList();
            if (squad.Count < 3) return;
            foreach (var u in squad) { u.squad = true; u.squadUntil = g.time + 60; }
            g.CmdMove(squad.Select(u => u.id), o.x, o.y, true);
        }
    }
}
