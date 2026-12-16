// Core simulation for Lanternfall. Ported 1:1 from the browser version's src/game.ts.
// Pure C#: no Unity objects here, so the view layer can render it however it likes.
using System;
using System.Collections.Generic;
using System.Linq;
using static Lanternfall.Sim.MapGen;

namespace Lanternfall.Sim
{
    public class Order
    {
        public string type = "idle"; public float x, y; public int target; public int tile; public float x2, y2; public bool hasX2;
        public Order() { }
        public Order(string type) { this.type = type; }
    }

    public class ProdItem { public string key; public float t, total; public bool hasCost; public Cost cost; }
    public class LastGather { public bool tree; public int id, tile; }

    public class Ent
    {
        public int id; public string kind; public int owner; public string key;
        public float x, y, hp, maxHp; public bool dead;
        // unit
        public UnitDef u; public Order order; public List<Order> queue; public List<P2> path; public float pathT; public float cd; public int tgt;
        public float carry; public char carryType; public float gatherT; public LastGather lastGather;
        public float fbCd, xp; public int rank; public float facing; public bool moving; public float stuckT; public bool hasLastPos; public float lastPosX, lastPosY; public float atkAnim, hitFlash;
        public bool hasHome; public float homeX, homeY; public bool leash; public float blind, z, acquireT, slowT; public bool summoned;
        public int bearer; public float squadSpd; public float snatchT; // snatchT: being dragged into the dark by a snatcher // squad: id of the light (or dark) bearer this unit marches with
        public bool squad; public float squadUntil;
        // formations / bearers: fmode is "hold" or "engage"; fslot is the follower's ring slot round its bearer
        public string fmode; public int nFollow; public float fSpeed; public int fslot; public bool hasFGoal; public float fGoalX, fGoalY;
        public float shieldCd; public bool hasAnchor; public float anchorX, anchorY; public float spdMult = 1, fleeT, haltT;
        // building
        public BldgDef b; public int tx, ty, size; public bool built; public float progress; public List<ProdItem> prod; public bool hasRally; public float rallyX, rallyY;
        public float charge; public int builders; public bool readyAnn; public int level = 1; public List<string> upgs = new();
        // resource / objective
        public float amount; public string objKind; public float capture; public int capOwner = -1; public List<int> guards; public bool star;
    }

    public class Stats { public float gathered; public int kills, lost, built, trained; public List<float> army = new(); public List<float> eco = new(); }

    public class Player
    {
        public int id; public char faction; public float resT, resO; public int supply, cap, tier = 1; public bool ai;
        public int heroId; public float heroCd, heroDeadT, dmgBonus, gatherMult = 1; public bool alive = true;
        public Stats stats = new();
        public int resAtk, resArm, resSpd; // army research levels
        public Dictionary<string, Dictionary<string, string>> rules = Behaviour.DefaultRules();
        public int Research(string k) => k == "atk" ? resAtk : k == "arm" ? resArm : resSpd;
    }

    public class Proj { public float x, y, z, sx, sy, tx, ty; public int tgt; public float speed, t, dur; public AttackDef atk; public int owner; public string kind; public float mult; public int src; }
    public class Fx { public string kind; public float x, y, t, life, r, z; public string c; public int owner; }
    public class Zone { public string kind; public float x, y, r, t, life; public int owner; public float delay, tick; public bool boomed, hit; public int src; }
    public class WorldEvent { public string name, kind; public float t, life; }

    public class Mutators { public bool goldRush, meteors, endlessNight, glassCannons, wildfire, chaosWeather, turbo; }

    /// <summary>Payload for Game.OnEvent. Only the fields relevant to each event type are set.</summary>
    public class Ev
    {
        public string name, key, msg, kind; public float x, y; public int owner = -1, tier, winner, tile, n; public bool bldg, worker; public Ent obj; public WorldEvent ev;
    }

    public class Game
    {
        public RNG rng; public float time; int nextId = 1;
        readonly Random rnd;
        public byte[] terrain; public float[] trees, treeMax; public byte[] deco; public float[] heightMap; public byte[] burnt;
        public float[] fire = new float[N * N]; public HashSet<int> burning = new();
        public float[] firebreak = new float[N * N]; public HashSet<int> fbTiles = new();
        public int[] occ = new int[N * N];
        public float[] lightL = new float[N * N], darkG = new float[N * N], eff = new float[N * N];
        public byte[] vis = new byte[N * N], explored = new byte[N * N];
        public Dictionary<int, Ent> ents = new(); public List<Ent> list = new(); public List<Proj> projs = new(); public List<Fx> fx = new(); public List<Zone> zones = new();
        public Player[] players; public int human = 0; public (int x, int y)[] starts;
        readonly List<Ent>[] buckets = new List<Ent>[256];
        float lightTimer, visTimer, slowTimer, statTimer;
        public WorldEvent ev; public float nextEventT = 300; int eventIdx; readonly string[] eventOrder;
        public bool leviathanSpawned; public int winner = -1; float meteorT = 40, lightningT;
        bool warned, levWarn;
        public Mutators mut; public string difficulty;
        public Action<string, Ev> OnEvent = (_, _) => { };
        // snatchers: neutral red-eyed things that lurk at the edge of the light and drag careless units into the dark (src/game.ts updateSnatch)
        public class Snatch { public int id; public float ex, ey, t, sx, sy, tx, ty; public string phase = "watch"; }
        public readonly List<Snatch> snatches = new();
        readonly float[] snatchCd = { 150, 150 };
        public float shake; int pathBudget; public int visVersion, lightVersion;

        float Rand() => (float)rnd.NextDouble();
        static float Hypot(float a, float b) => MathF.Sqrt(a * a + b * b);

        public string layout = "strait";
        public Game(int seed, char faction, string difficulty, Mutators mutators, string layoutPick = "random")
        {
            rng = new RNG((uint)seed ^ 0x9e3779b9u);
            rnd = new Random(seed);
            mut = mutators ?? new Mutators(); this.difficulty = difficulty;
            var m = MapGen.Generate(seed, layoutPick); layout = m.layout;
            terrain = m.terrain; trees = m.trees; treeMax = (float[])m.trees.Clone(); deco = m.deco; heightMap = m.height; starts = m.starts;
            burnt = new byte[N * N];
            for (int i = 0; i < 256; i++) buckets[i] = new List<Ent>();
            char pf = faction, af = pf == 'L' ? 'G' : 'L';
            players = new[] { MkP(0, pf, false), MkP(1, af, true), MkP(2, 'L', false) };
            players[2].alive = false;
            float diffMult = difficulty == "easy" ? 0.75f : difficulty == "hard" ? 1.35f : 1f;
            players[1].gatherMult = diffMult;
            if (mut.goldRush) { players[0].gatherMult *= 2; players[1].gatherMult *= 2; }
            for (int p = 0; p < 2; p++)
            {
                var s = m.starts[p]; char f = players[p].faction;
                PlaceBuilding(p, f == 'L' ? "beacon" : "heart", s.x - 2, s.y - 2, true);
                string wk = f == 'L' ? "wickling" : "grub";
                for (int k = 0; k < 5; k++) SpawnUnit(p, wk, s.x + 3 + (k % 3), s.y + 3 + k / 3);
                string sc = f == 'L' ? "lampguard" : "shade";
                SpawnUnit(p, sc, s.x - 3, s.y + 3);
                SpawnUnit(p, sc, s.x - 3, s.y + 4);
            }
            foreach (var o in m.objs)
            {
                if (o.kind == "seep") { var e = AddEnt(new Ent { kind = "res", owner = -1, key = "seep", x = o.x + 0.5f, y = o.y + 0.5f, hp = 1, maxHp = 1, amount = o.amount }); occ[(int)MathF.Floor(o.y) * N + (int)MathF.Floor(o.x)] = e.id; }
                else
                {
                    var e = AddEnt(new Ent { kind = "obj", owner = -1, key = o.kind, objKind = o.kind, x = o.x + 0.5f, y = o.y + 0.5f, hp = 1, maxHp = 1, capture = 0, capOwner = -1 });
                    if (o.kind == "cache")
                    {
                        e.guards = new List<int>();
                        int ng = o.guards > 0 ? o.guards : 3;
                        for (int g = 0; g < ng; g++)
                        {
                            float a = g / (float)ng * MathF.PI * 2;
                            var gu = SpawnUnit(2, "hollow", o.x + 0.5f + MathF.Cos(a) * 1.6f, o.y + 0.5f + MathF.Sin(a) * 1.6f);
                            gu.hasHome = true; gu.homeX = gu.x; gu.homeY = gu.y; gu.leash = true; e.guards.Add(gu.id);
                        }
                    }
                    if (o.kind == "lighthouse" || o.kind == "shrine") occ[(int)MathF.Floor(o.y) * N + (int)MathF.Floor(o.x)] = e.id;
                }
            }
            eventOrder = new[] { "eclipse", "storm", "aurora", "starfall", "fog", "eclipse", "storm", "aurora", "starfall" };
            if (mut.chaosWeather) nextEventT = 90;
            RecalcSupply();
            ComputeLight();
            ComputeVis();
        }

        static Player MkP(int id, char faction, bool ai) => new Player { id = id, faction = faction, resT = 400, resO = 200, ai = ai };

        // ------------------------------------------------------------ entity helpers
        public Ent AddEnt(Ent e) { e.id = nextId++; ents[e.id] = e; list.Add(e); return e; }
        public Ent Get(int id) { if (id == 0) return null; return ents.TryGetValue(id, out var e) && !e.dead ? e : null; }
        public Ent SpawnUnit(int owner, string key, float x, float y)
        {
            var u = Data.UNITS[key];
            var e = AddEnt(new Ent { kind = "unit", owner = owner, key = key, u = u, x = x, y = y, hp = u.hp, maxHp = u.hp, order = new Order(), queue = new List<Order>(), z = u.domain == Domain.Air ? 1 : 0, acquireT = Rand() * 0.5f });
            if (u.hero && owner < 2) players[owner].heroId = e.id;
            if (owner < 2) players[owner].supply += u.supply;
            return e;
        }
        public Ent PlaceBuilding(int owner, string key, int tx, int ty, bool complete)
        {
            var b = Data.BLDGS[key];
            var e = AddEnt(new Ent { kind = "bldg", owner = owner, key = key, b = b, tx = tx, ty = ty, size = b.size, x = tx + b.size / 2f, y = ty + b.size / 2f, hp = complete ? b.hp : b.hp * 0.1f, maxHp = b.hp, built = complete, progress = complete ? 1 : 0, prod = new List<ProdItem>() });
            for (int y = ty; y < ty + b.size; y++) for (int x = tx; x < tx + b.size; x++) { occ[y * N + x] = e.id; trees[y * N + x] = 0; }
            if (complete) RecalcSupply();
            return e;
        }
        public void RecalcSupply()
        {
            foreach (var p in players) p.cap = 0;
            foreach (var e in list) if (!e.dead && e.kind == "bldg" && e.built && e.b.supply > 0 && e.owner < 2) players[e.owner].cap += e.b.supply + (HasUpg(e, "hearth") ? 6 : 0);
            foreach (var p in players) p.cap = Math.Min(200, p.cap);
        }
        public bool IsEnemy(int a, int b) => a != b && a >= 0 && b >= 0;
        public int TileOf(float x, float y) { int tx = (int)MathF.Floor(x), ty = (int)MathF.Floor(y); return Math.Clamp(ty, 0, N - 1) * N + Math.Clamp(tx, 0, N - 1); }
        public bool InMap(float x, float y) => x >= 0 && y >= 0 && x < N && y < N;
        public bool HasUpg(Ent e, string k) => e.upgs != null && e.upgs.Contains(k);
        public float BRadMult(Ent e) => (1 + 0.15f * (e.level - 1)) * (HasUpg(e, "greatlamp") ? 1.4f : 1);
        public string Rule(Ent e, string key) { if (e.owner < 0 || e.owner > 1 || e.u == null) return ""; return players[e.owner].rules[Behaviour.CatOf(e.u)].TryGetValue(key, out var v) ? v : ""; }
        public string BearerRule(int owner, string key) => owner >= 0 && owner < 2 && players[owner].rules["bearers"].TryGetValue(key, out var v) ? v : "";
        public static float SafeR(Ent leader) { float l = leader.u.light > 0 ? leader.u.light : leader.u.dark > 0 ? leader.u.dark : 3; return MathF.Max(1.2f, l * 0.6f); }
        /// <summary>A tile where this owner's units take no environmental damage (strong = comfortably inside).</summary>
        public bool IsSafeTile(int owner, int i, bool strong = false)
        {
            if (players[owner].faction == 'L') return eff[i] >= (strong ? 0.5f : 0.25f);
            return eff[i] <= (strong ? 0.3f : 0.5f);
        }
        public P2? NearestSafe(int owner, float x, float y, bool strong = true, int maxR = 24)
        {
            int cx = (int)MathF.Floor(x), cy = (int)MathF.Floor(y);
            for (int r = 1; r <= maxR; r++)
            {
                P2? best = null; float bd = 1e9f;
                for (int dy = -r; dy <= r; dy++) for (int dx = -r; dx <= r; dx++)
                {
                    if (Math.Max(Math.Abs(dx), Math.Abs(dy)) != r) continue;
                    int tx = cx + dx, ty = cy + dy; if (!InMap(tx, ty)) continue; int i = ty * N + tx;
                    if (!PassGround(i) || !IsSafeTile(owner, i, strong)) continue;
                    float d = dx * dx + dy * dy; if (d < bd) { bd = d; best = new P2(tx + 0.5f, ty + 0.5f); }
                }
                if (best != null) return best;
            }
            return null;
        }

        public bool PassGround(int i) { var t = terrain[i]; return t != T_WATER && t != T_ROCK && trees[i] <= 0 && occ[i] == 0; }
        public bool PassSea(int i) { var t = terrain[i]; return (t == T_WATER || t == T_SHALLOW || t == T_BRIDGE) && occ[i] == 0; }
        public bool PassAir(int i) => true;
        public Func<int, bool> PassFor(Domain d) => d == Domain.Ground ? PassGround : d == Domain.Sea ? PassSea : PassAir;

        // ------------------------------------------------------------ queries
        void RebuildBuckets()
        {
            foreach (var b in buckets) b.Clear();
            foreach (var e in list)
            {
                if (e.dead || (e.kind != "unit" && e.kind != "bldg")) continue;
                int bx = Math.Min(15, Math.Max(0, (int)(e.x / 8))), by = Math.Min(15, Math.Max(0, (int)(e.y / 8)));
                buckets[by * 16 + bx].Add(e);
            }
        }
        public void Near(float x, float y, float r, Action<Ent> fn)
        {
            int x0 = Math.Max(0, (int)((x - r) / 8)), x1 = Math.Min(15, (int)((x + r) / 8)), y0 = Math.Max(0, (int)((y - r) / 8)), y1 = Math.Min(15, (int)((y + r) / 8));
            for (int by = y0; by <= y1; by++) for (int bx = x0; bx <= x1; bx++)
            {
                var bk = buckets[by * 16 + bx];
                for (int k = 0; k < bk.Count; k++) if (!bk[k].dead) fn(bk[k]);
            }
        }
        public float DistTo(Ent a, Ent b)
        {
            if (b.kind == "bldg") { float cx = Math.Max(b.tx, Math.Min(b.tx + b.size, a.x)), cy = Math.Max(b.ty, Math.Min(b.ty + b.size, a.y)); return Hypot(a.x - cx, a.y - cy); }
            return Hypot(a.x - b.x, a.y - b.y) - (b.u != null ? b.u.size : 0);
        }
        public Domain DomainOf(Ent e) => e.kind == "bldg" ? Domain.Ground : e.u.domain;
        public bool CanTarget(AttackDef atk, Ent t) => atk.Targets(DomainOf(t));

        // ------------------------------------------------------------ territory
        public bool TerritoryOk(int owner, float x, float y, string key)
        {
            char f = players[owner].faction; int i = TileOf(x, y);
            if (key == "beacon" || key == "heart") return f == 'L' ? darkG[i] < 0.35f : eff[i] < 0.45f;
            if (f == 'L') return eff[i] >= 0.45f;
            return darkG[i] >= 0.45f && eff[i] < 0.45f;
        }
        public string CanPlace(int owner, string key, int tx, int ty)
        {
            var b = Data.BLDGS[key]; var p = players[owner];
            if (b.tier > p.tier) return "Requires tier " + b.tier;
            int water = 0;
            for (int y = ty; y < ty + b.size; y++) for (int x = tx; x < tx + b.size; x++)
            {
                if (x < 1 || y < 1 || x >= N - 1 || y >= N - 1) return "Out of bounds";
                int i = y * N + x; var t = terrain[i];
                if (t == T_WATER || t == T_SHALLOW || t == T_ROCK || t == T_BRIDGE) return "Blocked terrain";
                if (trees[i] > 0 || occ[i] != 0) return "Blocked";
                if (explored[i] == 0 && owner == human) return "Unexplored";
            }
            if (b.shore)
            {
                for (int y = ty - 1; y <= ty + b.size; y++) for (int x = tx - 1; x <= tx + b.size; x++)
                {
                    if (x >= tx && x < tx + b.size && y >= ty && y < ty + b.size) continue;
                    if (!InMap(x, y)) continue; var t = terrain[y * N + x]; if (t == T_WATER || t == T_SHALLOW) water++;
                }
                if (water < 2) return "Must touch water";
            }
            if (!TerritoryOk(owner, tx + b.size / 2f, ty + b.size / 2f, key)) return players[owner].faction == 'L' ? "Must be built in your light" : "Must be built in your darkness";
            return null; // null means OK
        }
        public bool Afford(Player p, Cost c) => p.resT >= c.t && p.resO >= c.o;
        public void Pay(Player p, Cost c) { p.resT -= c.t; p.resO -= c.o; }
        public void Refund(Player p, Cost c, float f = 1) { p.resT += c.t * f; p.resO += c.o * f; }
        Cost ItemCost(ProdItem q) => q.hasCost ? q.cost : q.key.StartsWith("tier") ? Data.TIER_COST[q.key] : Data.UNITS.TryGetValue(q.key, out var u) ? u.cost : new Cost(0, 0);

        void Emit(string type, Ev d = null) => OnEvent(type, d ?? new Ev());
        void Sfx(string name, float x, float y) => Emit("sfx", new Ev { name = name, x = x, y = y });
        void Err(int owner, string msg) { if (owner == human) Emit("error", new Ev { msg = msg }); }

        // ------------------------------------------------------------ commands
        /// <summary>A unit that carries light (Lamplighters) or darkness (Choir) and can lead a squad. Workers never lead.</summary>
        public bool IsBearer(Ent e) => e.kind == "unit" && !e.u.worker && (e.u.light >= 3 || e.u.dark >= 3);

        /// <summary>Player move orders: units ordered together with a bearer join its squad and march at the squad's slowest
        /// speed, staying inside the bearer's light. Several squads can be ordered at once and each keeps its own bearer.
        /// A flying bearer escorts a ground squad instead of leading it.</summary>
        public void CmdMoveSquads(IEnumerable<int> idsIn, float x, float y, bool amove = false, bool queued = false)
        {
            var ids = idsIn.ToList();
            var units = ids.Select(Get).Where(e => e != null && e.kind == "unit" && !e.u.worker).ToList();
            var bearers = units.Where(IsBearer).ToList();
            if (bearers.Count == 0) { foreach (var u in units) u.bearer = 0; CmdMove(ids, x, y, amove, queued); return; }
            var inSel = new HashSet<int>(units.Select(u => u.id));
            bool Leading(Ent b) => units.Any(u => u != b && u.bearer == b.id);
            var leaders = bearers.Where(b => Leading(b) || (b.u.domain != Domain.Air && !(b.bearer != 0 && b.bearer != b.id && inSel.Contains(b.bearer)))).ToList();
            if (leaders.Count == 0) leaders.Add(bearers[0]);
            var lset = new HashSet<int>(leaders.Select(b => b.id));
            foreach (var b in leaders) b.bearer = b.id;
            foreach (var u in units)
            {
                if (lset.Contains(u.id) || (u.bearer != 0 && lset.Contains(u.bearer))) continue;
                Ent best = leaders[0]; float bd = float.MaxValue;
                foreach (var b in leaders) { float d = MathF.Sqrt((b.x - u.x) * (b.x - u.x) + (b.y - u.y) * (b.y - u.y)); if (d < bd) { bd = d; best = b; } }
                u.bearer = best.id;
            }
            var goffs = Formation(leaders.Count);
            for (int gi = 0; gi < leaders.Count; gi++)
            {
                var b = leaders[gi]; var m = units.Where(u => u.bearer == b.id).ToList();
                float spd = m.Min(u => u.u.speed), gx = x + goffs[gi].x * 4, gy = y + goffs[gi].y * 4;
                var rest = m.Where(u => u != b).ToList(); var offs = Formation(rest.Count + 1);
                b.squadSpd = spd; SetOrder(b, new Order(amove ? "amove" : "move") { x = gx, y = gy }, queued);
                for (int k = 0; k < rest.Count; k++) { rest[k].squadSpd = spd; SetOrder(rest[k], new Order(amove ? "amove" : "move") { x = gx + offs[k + 1].x, y = gy + offs[k + 1].y }, queued); }
            }
            var others = ids.Where(i => { var e = Get(i); return e != null && e.kind == "unit" && e.u.worker; }).ToList();
            if (others.Count > 0) CmdMove(others, x, y, amove, queued);
        }

        public static float SquadLight(Ent b) => MathF.Max(2.5f, (b.u.light > 0 ? b.u.light : b.u.dark > 0 ? b.u.dark : 3) * 0.7f);

        /// <summary>Speed for a unit marching in a squad: the slowest member's pace, slower still if it gets ahead of the light.</summary>
        float SquadPace(Ent e)
        {
            if (e.bearer == e.id) return MathF.Min(e.u.speed, e.squadSpd > 0 ? e.squadSpd : e.u.speed);
            var b = Get(e.bearer);
            if (b == null || b.dead) { e.bearer = 0; return e.u.speed; }
            string bo = b.order?.type, eo = e.order?.type;
            if ((bo != "move" && bo != "amove") || (eo != "move" && eo != "amove")) return e.u.speed;
            float d = MathF.Sqrt((e.x - b.x) * (e.x - b.x) + (e.y - b.y) * (e.y - b.y));
            float myLeft = MathF.Sqrt((e.order.x - e.x) * (e.order.x - e.x) + (e.order.y - e.y) * (e.order.y - e.y));
            float bLeft = MathF.Sqrt((b.order.x - b.x) * (b.order.x - b.x) + (b.order.y - b.y) * (b.order.y - b.y));
            if (d > SquadLight(b) && myLeft < bLeft - 0.5f) return 0.15f * (e.squadSpd > 0 ? e.squadSpd : e.u.speed); // wait for the light
            if (d > SquadLight(b)) return e.u.speed; // fallen behind: hurry back in
            return MathF.Min(e.u.speed, e.squadSpd > 0 ? e.squadSpd : e.u.speed);
        }

        /// <summary>How exposed a unit is to the things waiting at the edge of the light (0 = safe). The twilight band is worst.</summary>
        public float SnatchExposure(Ent e)
        {
            var u = e.u; if (e.owner > 1 || e.owner < 0 || u.domain != Domain.Ground || u.supply >= 3 || e.snatchT > 0) return 0;
            int i = TileOf(e.x, e.y);
            if (players[e.owner].faction == 'L') { float l = eff[i]; return l >= 0.42f ? 0 : l >= 0.12f ? 1 : 0.6f; }
            if (eff[i] >= 0.45f) return 0; // the snatchers fear light too
            float d = darkG[i]; return d >= 0.42f ? 0 : d >= 0.12f ? 1 : 0.6f;
        }

        void UpdateSnatch(float dt)
        {
            for (int p = 0; p < 2; p++) if (snatchCd[p] > 0) snatchCd[p] -= dt;
            // roll once a second per player: pick an exposed unit
            if (MathF.Floor(time) != MathF.Floor(time - dt))
                for (int p = 0; p < 2; p++)
                {
                    if (snatchCd[p] > 0) continue;
                    var cands = new List<Ent>(); float tot = 0;
                    foreach (var c in list) { if (c.dead || c.kind != "unit" || c.owner != p) continue; float x = SnatchExposure(c); if (x > 0) { cands.Add(c); tot += x; } }
                    if (cands.Count == 0 || Rand() > MathF.Min(0.35f, tot * 0.0045f)) continue;
                    var e = cands[(int)(Rand() * cands.Count) % cands.Count];
                    // the eyes open in the darkest tile nearby
                    float bx = e.x, by = e.y, best = 9;
                    for (int a = 0; a < 12; a++)
                    {
                        float ang = a / 12f * MathF.PI * 2, x = e.x + MathF.Cos(ang) * 2.2f, y = e.y + MathF.Sin(ang) * 2.2f;
                        if (x < 1 || y < 1 || x >= N - 1 || y >= N - 1) continue;
                        int j = TileOf(x, y); if (!PassGround(j)) continue;
                        float v = eff[j] + darkG[j]; if (v < best) { best = v; bx = x; by = y; }
                    }
                    if (best > 0.5f) continue;
                    snatches.Add(new Snatch { id = e.id, ex = bx, ey = by, sx = e.x, sy = e.y });
                    snatchCd[p] = 40 + Rand() * 25;
                    OnEvent("snatchwarn", new Ev { owner = p, x = e.x, y = e.y, key = e.key });
                }
            foreach (var s in snatches)
            {
                s.t += dt; var e = Get(s.id);
                if (e == null || e.dead) { s.phase = "gone"; continue; }
                if (s.phase == "watch")
                {
                    if (SnatchExposure(e) == 0) { s.phase = "gone"; continue; } // ran back into the light in time
                    if (s.t >= 1.8f)
                    {
                        s.phase = "drag"; s.t = 0; s.sx = e.x; s.sy = e.y; e.snatchT = 1.1f; e.path = new List<P2>(); e.order = new Order("idle"); e.queue.Clear();
                        // drag target: past the eyes, deeper into the dark, on passable ground
                        float tx = s.ex + (s.ex - e.x) * 0.8f, ty = s.ey + (s.ey - e.y) * 0.8f;
                        if (tx < 1 || ty < 1 || tx >= N - 1 || ty >= N - 1 || !PassGround(TileOf(tx, ty))) { tx = s.ex; ty = s.ey; }
                        s.tx = tx; s.ty = ty;
                        OnEvent("sfx", new Ev { name = "roar", x = e.x, y = e.y });
                    }
                }
                else if (s.phase == "drag")
                {
                    float k = MathF.Min(1, s.t / 1.1f); e.x = s.sx + (s.tx - s.sx) * k; e.y = s.sy + (s.ty - s.sy) * k; e.snatchT = 1.1f - s.t;
                    if (k >= 1)
                    {
                        e.snatchT = 0; s.phase = "gone";
                        if (e.u.worker) { Kill(e, -1); OnEvent("snatched", new Ev { owner = e.owner, x = e.x, y = e.y, key = e.key, worker = true }); }
                        else
                        {
                            // veterans and higher-tier units fight free with less harm
                            float frac = e.u.hero ? 0.12f : MathF.Max(0.12f, 0.5f - e.rank * 0.1f - (e.u.tier - 1) * 0.08f);
                            Damage(e, e.maxHp * frac, "dark", -1, 0, true);
                            OnEvent("snatched", new Ev { owner = e.owner, x = e.x, y = e.y, key = e.key, worker = e.dead });
                        }
                    }
                }
            }
            if (snatches.Count > 0 && snatches.TrueForAll(s => s.phase == "gone")) snatches.Clear();
        }

        public void CmdMove(IEnumerable<int> ids, float x, float y, bool amove = false, bool queued = false)
        {
            var units = ids.Select(Get).Where(e => e != null && e.kind == "unit").ToList();
            var offs = Formation(units.Count);
            for (int k = 0; k < units.Count; k++) SetOrder(units[k], new Order(amove ? "amove" : "move") { x = x + offs[k].x, y = y + offs[k].y }, queued);
        }
        public void CmdAttack(IEnumerable<int> ids, int target, bool queued = false)
        {
            foreach (var id in ids)
            {
                var u = Get(id);
                if (u == null || u.kind != "unit" || u.u.attack == null) { if (u != null && u.kind == "unit") { var t = Get(target); if (t != null) SetOrder(u, new Order("move") { x = t.x, y = t.y }, queued); } continue; }
                SetOrder(u, new Order("attack") { target = target }, queued);
            }
        }
        public void CmdGather(IEnumerable<int> ids, int target, int tile)
        {
            foreach (var id in ids) { var u = Get(id); if (u == null || !u.u.worker) continue; SetOrder(u, new Order("gather") { target = target, tile = tile }); }
        }
        public void CmdStop(IEnumerable<int> ids) { foreach (var id in ids) { var u = Get(id); if (u != null && u.kind == "unit") { u.order = new Order(); u.queue.Clear(); u.path = null; u.tgt = 0; } } }
        public void CmdHold(IEnumerable<int> ids) { foreach (var id in ids) { var u = Get(id); if (u != null && u.kind == "unit") { u.order = new Order("hold"); u.queue.Clear(); u.path = null; } } }
        /// <summary>Selected units fall in behind a bearer and follow inside its light. Returns how many joined.</summary>
        public int CmdFollow(IEnumerable<int> ids, int leaderId)
        {
            var L = Get(leaderId); if (L == null || L.kind != "unit" || !L.u.bearer) return 0;
            if (L.order.type == "follow") SetOrder(L, new Order()); // a leader never follows
            if (L.fmode == null) { var m = BearerRule(L.owner, "fmode"); L.fmode = m != "" ? m : "hold"; }
            int n = 0;
            foreach (var id in ids)
            {
                var u = Get(id); if (u == null || u.kind != "unit" || u.id == L.id || u.owner != L.owner) continue;
                if (u.u.bearer && u.nFollow > 0) continue; // leaders stay leaders
                if ((u.u.domain == Domain.Sea) != (L.u.domain == Domain.Sea)) continue;
                SetOrder(u, new Order("follow") { target = L.id }); n++;
            }
            FormationTick();
            return n;
        }
        public void CmdRelease(int leaderId) { foreach (var e in list) if (!e.dead && e.kind == "unit" && e.order.type == "follow" && e.order.target == leaderId) SetOrder(e, new Order()); FormationTick(); }
        public void SetFormationMode(IEnumerable<int> leaderIds, string mode) { foreach (var id in leaderIds) { var L = Get(id); if (L != null && L.u != null && L.u.bearer) L.fmode = mode; } }
        public List<Ent> FollowersOf(int leaderId) => list.Where(e => !e.dead && e.kind == "unit" && e.order.type == "follow" && e.order.target == leaderId).ToList();
        public void CmdPatrol(IEnumerable<int> ids, float x, float y) { foreach (var id in ids) { var u = Get(id); if (u != null && u.kind == "unit") SetOrder(u, new Order("patrol") { x = x, y = y, x2 = u.x, y2 = u.y, hasX2 = true }); } }
        public bool CmdBuild(IEnumerable<int> ids, string key, int tx, int ty, bool queued = false)
        {
            var workers = ids.Select(Get).Where(e => e != null && e.u != null && e.u.worker).ToList();
            if (workers.Count == 0) return false;
            int owner = workers[0].owner; var p = players[owner]; var b = Data.BLDGS[key];
            var why = CanPlace(owner, key, tx, ty);
            if (why != null) { Err(owner, why); return false; }
            if (!Afford(p, b.cost)) { Err(owner, "Not enough resources"); return false; }
            Pay(p, b.cost);
            var e = PlaceBuilding(owner, key, tx, ty, false);
            foreach (var u in list) if (!u.dead && u.kind == "unit" && u.u.domain == Domain.Ground && u.x >= tx - 0.3f && u.x <= tx + b.size + 0.3f && u.y >= ty - 0.3f && u.y <= ty + b.size + 0.3f) EjectUnit(u);
            foreach (var w in workers) SetOrder(w, new Order("build") { target = e.id }, queued);
            if (owner == human) Sfx("place", e.x, e.y);
            return true;
        }
        public void CmdRepair(IEnumerable<int> ids, int target) { foreach (var id in ids) { var u = Get(id); if (u != null && u.u != null && u.u.worker) SetOrder(u, new Order("build") { target = target }); } }
        public void SetOrder(Ent u, Order o, bool queued = false)
        {
            if (queued && u.order.type != "idle" && u.order.type != "hold") { u.queue.Add(o); return; }
            u.order = o; u.queue.Clear(); u.path = null; u.tgt = 0; u.stuckT = 0; u.hasAnchor = false; u.hasFGoal = false;
            if (o.type == "patrol" && !o.hasX2) { o.x2 = u.x; o.y2 = u.y; o.hasX2 = true; }
        }
        public bool Train(int bid, string key)
        {
            var b = Get(bid); if (b == null || !b.built) return false;
            var p = players[b.owner];
            if (b.prod.Count >= 6) return false;
            if (key == "lvl" || key.StartsWith("upg:") || key.StartsWith("res:")) return QueueImprove(b, key);
            if (key == "tier2" || key == "tier3")
            {
                int need = key == "tier2" ? 1 : 2;
                if (p.tier != need || b.prod.Any(q => q.key.StartsWith("tier"))) { Err(b.owner, p.tier > need ? "Already advanced" : "Requires previous tier"); return false; }
                var c = Data.TIER_COST[key]; if (!Afford(p, c)) { Err(b.owner, "Not enough resources"); return false; }
                Pay(p, c); b.prod.Add(new ProdItem { key = key, total = Data.TIER_TIME[key] }); return true;
            }
            var u = Data.UNITS[key];
            if (u.tier > p.tier) { Err(b.owner, "Requires tier " + u.tier); return false; }
            if (u.hero)
            {
                if (Get(p.heroId) != null || b.prod.Any(q => Data.UNITS.TryGetValue(q.key, out var qu) && qu.hero)) { Err(b.owner, "Hero already in play"); return false; }
                if (p.heroDeadT > 0) { Err(b.owner, "Hero revives in " + MathF.Ceiling(p.heroDeadT) + "s"); return false; }
            }
            if (!Afford(p, u.cost)) { Err(b.owner, "Not enough resources"); return false; }
            int pending = 0;
            foreach (var e in list) if (!e.dead && e.kind == "bldg" && e.owner == b.owner) foreach (var q in e.prod) if (Data.UNITS.TryGetValue(q.key, out var qu)) pending += qu.supply;
            if (p.supply + pending + u.supply > p.cap) { Err(b.owner, p.faction == 'L' ? "Build more Cottages" : "Grow more Brood Pods"); return false; }
            Pay(p, u.cost); b.prod.Add(new ProdItem { key = key, total = u.time }); return true;
        }
        public class ImproveInfo { public Cost cost; public float time; public int tier; public string name, why; public bool ok; }
        /// <summary>Building levels, building upgrades and army research all go through the production queue.</summary>
        public ImproveInfo GetImproveInfo(Ent b, string key)
        {
            var p = players[b.owner]; char f = p.faction;
            if (key == "lvl")
            {
                int lvl = b.level + 1 + b.prod.Count(q => q.key == "lvl");
                if (lvl > 3) return new ImproveInfo { name = "Max level", ok = false, why = "Already level III" };
                int tier = Data.LEVEL_TIER[lvl]; bool busy = b.prod.Any(q => q.key == "lvl");
                return new ImproveInfo { cost = Data.LevelCost(b.key, lvl), time = Data.LEVEL_TIME[lvl], tier = tier, name = "Level " + (lvl == 2 ? "II" : "III"), ok = p.tier >= tier && !busy, why = p.tier < tier ? "Requires tier " + tier : "Already upgrading" };
            }
            if (key.StartsWith("upg:"))
            {
                string k = key.Substring(4); if (!Data.BLDG_UPGS.TryGetValue(b.key, out var ups)) return null; var d = ups.FirstOrDefault(x => x.key == k); if (d == null) return null;
                bool done = HasUpg(b, k), queued = b.prod.Any(q => q.key == key);
                return new ImproveInfo { cost = d.cost, time = d.time, tier = d.tier, name = d.name, ok = !done && !queued && p.tier >= d.tier, why = done ? "Already done" : queued ? "In progress" : "Requires tier " + d.tier };
            }
            if (key.StartsWith("res:"))
            {
                string k = key.Substring(4); var d = Data.RESEARCH.First(r => r.key == k);
                bool queued = list.Any(o => !o.dead && o.kind == "bldg" && o.owner == b.owner && o.prod.Any(q => q.key == key));
                int lvl = p.Research(k) + 1; if (lvl > d.max) return new ImproveInfo { name = d.names[f][d.max - 1], ok = false, why = "Fully researched" };
                return new ImproveInfo { cost = Data.ResearchCost(lvl), time = Data.ResearchTime(lvl), tier = lvl, name = d.names[f][lvl - 1], ok = !queued && p.tier >= lvl, why = queued ? "Already researching" : "Requires tier " + lvl };
            }
            return null;
        }
        public bool QueueImprove(Ent b, string key)
        {
            var info = GetImproveInfo(b, key); var p = players[b.owner];
            if (info == null) return false;
            if (!info.ok) { Err(b.owner, info.why); return false; }
            if (!Afford(p, info.cost)) { Err(b.owner, "Not enough resources"); return false; }
            Pay(p, info.cost); b.prod.Add(new ProdItem { key = key, total = info.time, hasCost = true, cost = info.cost }); return true;
        }
        void FinishImprove(Ent b, string key)
        {
            var p = players[b.owner];
            if (key == "lvl") { b.level = Math.Min(3, b.level + 1); b.maxHp *= 1.25f; b.hp *= 1.25f; }
            else if (key.StartsWith("upg:")) { string k = key.Substring(4); b.upgs.Add(k); if (k == "greatlamp") { b.maxHp *= 1.5f; b.hp *= 1.5f; } if (k == "hearth") RecalcSupply(); }
            else if (key.StartsWith("res:")) { string k = key.Substring(4); if (k == "atk") p.resAtk++; else if (k == "arm") p.resArm++; else p.resSpd++; }
            lightTimer = 0;
            fx.Add(new Fx { kind = "nova", x = b.x, y = b.y, life = 0.9f, r = b.size + 1, c = p.faction == 'L' ? "#ffe9a0" : "#e9eef5" });
            Emit("improved", new Ev { owner = b.owner, key = key, name = b.key, x = b.x, y = b.y });
        }
        public void CancelTrain(int bid, int idx)
        {
            var b = Get(bid); if (b == null || idx < 0 || idx >= b.prod.Count) return;
            var q = b.prod[idx]; b.prod.RemoveAt(idx);
            Refund(players[b.owner], ItemCost(q));
        }
        public void CancelBuilding(int bid)
        {
            var b = Get(bid); if (b == null || b.built) return;
            Refund(players[b.owner], b.b.cost, 0.75f); Kill(b, -1, true);
        }
        public void SetRally(int bid, float x, float y) { var b = Get(bid); if (b != null) { b.hasRally = true; b.rallyX = x; b.rallyY = y; } }
        public bool UseAbility(int heroId, float x, float y)
        {
            var h = Get(heroId); if (h == null || h.u.ability == null) return false; var p = players[h.owner];
            if (p.heroCd > 0) return false;
            if (Hypot(x - h.x, y - h.y) > 9) { float a = MathF.Atan2(y - h.y, x - h.x); x = h.x + MathF.Cos(a) * 9; y = h.y + MathF.Sin(a) * 9; }
            p.heroCd = Data.ABILITY_CD;
            if (h.u.ability == "flare")
            {
                zones.Add(new Zone { kind = "flare", x = x, y = y, r = 7, life = 25, owner = h.owner });
                float fx_ = x, fy_ = y;
                Near(x, y, 7, e => { if (IsEnemy(e.owner, h.owner) && Hypot(e.x - fx_, e.y - fy_) < 7) { Damage(e, 140, "magic", h.owner, h.id); if (e.kind == "unit") e.blind = 6; } });
                fx.Add(new Fx { kind = "nova", x = x, y = y, life = 1.2f, r = 7, c = "#ffe9a8" });
                shake = Math.Max(shake, 6);
                Sfx("flare", x, y);
            }
            else
            {
                zones.Add(new Zone { kind = "swallow", x = x, y = y, r = 7, life = 22, owner = h.owner });
                fx.Add(new Fx { kind = "implode", x = x, y = y, life = 1.5f, r = 7, c = "#5a2a9a" });
                Sfx("swallow", x, y);
            }
            Emit("ability", new Ev { owner = h.owner, kind = h.u.ability });
            lightTimer = 0;
            return true;
        }

        public struct FbSpec { public int len; public float reach, cd; }
        public FbSpec? GetFbSpec(Ent e)
        {
            if (e == null || e.kind != "unit") return null;
            if (e.u.hero) return new FbSpec { len = 8, reach = 9, cd = 50 };
            if (e.u.domain == Domain.Air) return new FbSpec { len = e.u.tier == 3 ? 22 : 16, reach = 7, cd = 20 };
            return null;
        }
        public List<int> FbLine(float x0, float y0, float x1, float y1, int len)
        {
            int ax = (int)MathF.Floor(x0), ay = (int)MathF.Floor(y0), bx = (int)MathF.Floor(x1), by = (int)MathF.Floor(y1);
            int tot = Math.Abs(bx - ax) + Math.Abs(by - ay);
            if (tot > len) { float k = len / (float)tot; bx = (int)MathF.Round(ax + (bx - ax) * k); by = (int)MathF.Round(ay + (by - ay) * k); }
            var o = new List<int> { ay * N + ax }; int x = ax, y = ay; int nx = Math.Abs(bx - ax), ny = Math.Abs(by - ay), sx = Math.Sign(bx - ax), sy = Math.Sign(by - ay);
            // 4-connected line: step in x or y, never diagonally, so fire can't slip through corners
            for (int ix = 0, iy = 0; ix < nx || iy < ny;)
            {
                float fxk = nx == 0 ? float.PositiveInfinity : (0.5f + ix) / nx, fyk = ny == 0 ? float.PositiveInfinity : (0.5f + iy) / ny;
                if (fxk < fyk) { x += sx; ix++; } else { y += sy; iy++; }
                if (InMap(x, y)) o.Add(y * N + x);
            }
            return o;
        }
        public bool CmdFirebreak(int uid, float x0, float y0, float x1, float y1)
        {
            var e = Get(uid); var sp = GetFbSpec(e); if (e == null || sp == null) return false;
            if (e.fbCd > 0) { Err(e.owner, "Firebreak recharging (" + MathF.Ceiling(e.fbCd) + "s)"); return false; }
            float mx = (x0 + x1) / 2, my = (y0 + y1) / 2;
            if (Hypot(mx - e.x, my - e.y) > sp.Value.reach) { Err(e.owner, "Too far away: draw it closer to the unit"); return false; }
            foreach (var i in FbLine(x0, y0, x1, y1, sp.Value.len))
            {
                firebreak[i] = 180; fbTiles.Add(i);
                if (fire[i] > 0) { fire[i] = 0; burning.Remove(i); }
                fx.Add(new Fx { kind = "spark", x = i % N + 0.5f, y = i / N + 0.5f, life = 0.6f, c = "#9fe8ff" });
            }
            e.fbCd = sp.Value.cd;
            Sfx("firebreak", mx, my);
            return true;
        }
        public bool FireSuper(int bid, float x, float y)
        {
            var b = Get(bid); if (b == null || !b.built || b.b.super_ == null || b.charge < Data.SUPER_CHARGE) return false;
            b.charge = 0;
            if (b.b.super_ == "lance") zones.Add(new Zone { kind = "lance", x = x, y = y, r = 5, life = 9, owner = b.owner, delay = 3 });
            else zones.Add(new Zone { kind = "vortex", x = x, y = y, r = 6.5f, life = 11, owner = b.owner, delay = 2 });
            Emit("super", new Ev { owner = b.owner, kind = b.b.super_, x = x, y = y });
            return true;
        }

        // ------------------------------------------------------------ main update
        public void Update(float dt)
        {
            if (winner >= 0) { UpdateFx(dt); return; }
            time += dt; pathBudget = 14;
            RebuildBuckets();
            lightTimer -= dt; if (lightTimer <= 0) { lightTimer = 0.3f; ComputeLight(); }
            visTimer -= dt; if (visTimer <= 0) { visTimer = 0.2f; ComputeVis(); }
            slowTimer -= dt; if (slowTimer <= 0) { slowTimer = 0.5f; SlowTick(0.5f); }
            foreach (var p in players) { if (p.heroCd > 0) p.heroCd -= dt; if (p.heroDeadT > 0) p.heroDeadT -= dt; }
            for (int k = 0; k < list.Count; k++)
            {
                var e = list[k]; if (e.dead) continue;
                if (e.kind == "unit") UpdateUnit(e, dt);
                else if (e.kind == "bldg") UpdateBldg(e, dt);
            }
            UpdateProjs(dt);
            UpdateZones(dt);
            UpdateFire(dt);
            UpdateSnatch(dt);
            UpdateEvents(dt);
            UpdateFx(dt);
            Separate(dt);
            if (list.Count > 50 && Rand() < 0.02f) list.RemoveAll(e => e.dead);
            statTimer -= dt;
            if (statTimer <= 0)
            {
                statTimer = 10;
                for (int pi = 0; pi < 2; pi++)
                {
                    var p = players[pi]; float army = 0, eco = 0;
                    foreach (var e in list) if (!e.dead && e.owner == p.id && e.kind == "unit") { if (e.u.worker) eco++; else army += e.u.cost.t + e.u.cost.o; }
                    p.stats.army.Add(army); p.stats.eco.Add(eco);
                }
            }
        }

        // light & darkness ------------------------------------------------
        static void Stamp(float[] arr, float x, float y, float r, float str = 1)
        {
            if (r <= 0) return;
            int x0 = Math.Max(0, (int)MathF.Floor(x - r)), x1 = Math.Min(N - 1, (int)MathF.Ceiling(x + r)), y0 = Math.Max(0, (int)MathF.Floor(y - r)), y1 = Math.Min(N - 1, (int)MathF.Ceiling(y + r));
            float fade = Math.Max(1.2f, r * 0.35f);
            for (int ty = y0; ty <= y1; ty++) for (int tx = x0; tx <= x1; tx++)
            {
                float d = Hypot(tx + 0.5f - x, ty + 0.5f - y); if (d > r) continue;
                float v = Math.Min(1, (r - d) / fade) * str; int i = ty * N + tx; if (v > arr[i]) arr[i] = v;
            }
        }
        public void ComputeLight()
        {
            visVersion++; lightVersion++;
            var L = lightL; var D = darkG; Array.Clear(L, 0, L.Length); Array.Clear(D, 0, D.Length);
            string ek = ev?.kind;
            float evL = ek == "eclipse" ? 0.78f : ek == "aurora" ? 1.35f : 1;
            float nightL = mut.endlessNight ? 0.75f : 1;
            float evD = ek == "eclipse" ? 1.3f : ek == "aurora" ? 0.8f : 1;
            foreach (var e in list)
            {
                if (e.dead) continue;
                if (e.kind == "bldg")
                {
                    float done = e.built ? 1 : 0.5f;
                    if (e.b.light > 0) Stamp(L, e.x, e.y, e.b.light * BRadMult(e) * evL * nightL * done);
                    if (e.b.dark > 0) Stamp(D, e.x, e.y, e.b.dark * BRadMult(e) * evD * done);
                }
                else if (e.kind == "unit")
                {
                    if (e.u.light > 0 && !e.u.worker && (e.u.light >= 4 || e.u.hero)) Stamp(L, e.x, e.y, e.u.light * evL * nightL, 0.9f);
                    if (e.u.dark >= 3) Stamp(D, e.x, e.y, e.u.dark * evD, 0.9f);
                }
                else if (e.kind == "obj" && e.objKind == "lighthouse" && e.capOwner >= 0)
                {
                    char f = players[e.capOwner].faction;
                    if (f == 'L') Stamp(L, e.x, e.y, 12 * evL * nightL); else Stamp(D, e.x, e.y, 12 * evD);
                }
            }
            foreach (var z in zones)
            {
                if (z.kind == "flare" || z.kind == "lance" || z.kind == "meteor" || z.kind == "lightning") Stamp(L, z.x, z.y, z.kind == "flare" ? 9 : z.kind == "lance" ? 8 : 4, 1);
                if (z.kind == "swallow" || z.kind == "vortex") Stamp(D, z.x, z.y, z.r + 2, 1);
            }
            foreach (var i in burning) Stamp(L, i % N + 0.5f, i / N + 0.5f, 3.2f, 0.85f);
            for (int i = 0; i < N * N; i++) eff[i] = Math.Max(0, Math.Min(1, L[i] - D[i] * 0.85f));
        }
        public void ComputeVis()
        {
            visVersion++;
            Array.Clear(vis, 0, vis.Length);
            int h = human; char fac = players[h].faction;
            void Reveal(float x, float y, float r)
            {
                int x0 = Math.Max(0, (int)MathF.Floor(x - r)), x1 = Math.Min(N - 1, (int)MathF.Ceiling(x + r)), y0 = Math.Max(0, (int)MathF.Floor(y - r)), y1 = Math.Min(N - 1, (int)MathF.Ceiling(y + r));
                float r2 = r * r;
                for (int ty = y0; ty <= y1; ty++) for (int tx = x0; tx <= x1; tx++) { float dx = tx + 0.5f - x, dy = ty + 0.5f - y; if (dx * dx + dy * dy <= r2) { int i = ty * N + tx; vis[i] = 1; explored[i] = 1; } }
            }
            float fogMult = ev?.kind == "fog" ? 0.6f : 1;
            foreach (var e in list)
            {
                if (e.dead || e.owner != h) continue;
                if (e.kind == "unit")
                {
                    float s = e.u.sight * fogMult;
                    if (fac == 'L' && e.u.domain != Domain.Air && eff[TileOf(e.x, e.y)] < 0.25f && e.u.light <= 0) s = Math.Max(3, s * 0.6f);
                    Reveal(e.x, e.y, s);
                }
                else if (e.kind == "bldg") Reveal(e.x, e.y, (e.built ? e.b.sight + (HasUpg(e, "scope") ? 3 : 0) : 3) * fogMult + e.size / 2f);
            }
            foreach (var e in list) if (!e.dead && e.kind == "obj" && e.capOwner == h && e.objKind == "lighthouse") Reveal(e.x, e.y, 12);
            foreach (var z in zones) if (z.owner == h) Reveal(z.x, z.y, z.r + 2);
        }
        public bool VisibleToHuman(Ent e) { if (e.owner == human) return true; return vis[TileOf(e.x, e.y)] == 1; }

        // slow tick: darkness damage, regen, objectives -----------------------
        void SlowTick(float dt)
        {
            FormationTick();
            RuleTick(dt);
            foreach (var i in fbTiles.ToList()) { firebreak[i] -= dt; if (firebreak[i] <= 0) { firebreak[i] = 0; fbTiles.Remove(i); } }
            string ek = ev?.kind;
            for (int k = 0; k < list.Count; k++)
            {
                var e = list[k];
                if (e.dead) continue;
                if (e.kind == "unit" && e.owner < 2)
                {
                    char f = players[e.owner].faction; int i = TileOf(e.x, e.y);
                    bool air = e.u.domain == Domain.Air;
                    if (f == 'L')
                    {
                        if (eff[i] < 0.2f && !e.u.hero && !air) Damage(e, 0.6f * dt * (ek == "eclipse" ? 1.5f : 1), "dark", -1, 0, true);
                        else if (eff[i] > 0.6f && e.hp < e.maxHp) e.hp = Math.Min(e.maxHp, e.hp + 1.0f * dt);
                    }
                    else
                    {
                        if (eff[i] > 0.55f && !e.u.hero) Damage(e, 2.4f * dt * (ek == "aurora" ? 1.8f : 1), "light", -1, 0, true);
                        else if (darkG[i] > 0.3f || eff[i] < 0.12f) { if (e.hp < e.maxHp) e.hp = Math.Min(e.maxHp, e.hp + 1.0f * dt); }
                    }
                    if (e.dead) continue;
                    if (e.blind > 0) e.blind -= dt;
                    if (e.u.hero && e.hp < e.maxHp) e.hp = Math.Min(e.maxHp, e.hp + 2 * dt);
                }
                else if (e.kind == "unit" && e.owner == 2 && e.leash)
                {
                    if (e.hp < e.maxHp && e.order.type == "idle") e.hp = Math.Min(e.maxHp, e.hp + 5 * dt);
                }
                if (e.kind == "obj") UpdateObjective(e, dt);
                if (e.kind == "bldg" && e.built && e.owner < 2)
                {
                    char f = players[e.owner].faction; int i = TileOf(e.x, e.y);
                    if (f == 'G' && eff[i] > 0.75f && darkG[i] < 0.2f) Damage(e, 3 * dt, "light", -1, 0, true);
                }
                if (e.squad && time > e.squadUntil) e.squad = false;
            }
            foreach (var e in list) if (!e.dead && e.kind == "obj" && e.objKind == "lighthouse" && e.capOwner >= 0 && e.capOwner < 2) players[e.capOwner].resO += 1.5f * dt;
            foreach (var p in players) p.dmgBonus = 0;
            foreach (var e in list) if (!e.dead && e.kind == "obj" && e.objKind == "shrine" && e.capOwner >= 0 && e.capOwner < 2) players[e.capOwner].dmgBonus += 0.15f;
            for (int pi = 0; pi < 2; pi++)
            {
                var p = players[pi];
                if (!p.alive || winner >= 0) continue;
                bool has = list.Any(e => !e.dead && e.owner == p.id && ((e.kind == "bldg" && e.b.role != "light" && e.b.role != "tower") || (e.kind == "unit" && e.u.worker)));
                if (!has) { p.alive = false; winner = 1 - p.id; Emit("gameover", new Ev { winner = winner }); }
            }
        }
        void UpdateObjective(Ent o, float dt)
        {
            string k = o.objKind;
            if (k == "lighthouse" || k == "shrine")
            {
                int c0 = 0, c1 = 0;
                Near(o.x, o.y, 4, e => { if (e.kind == "unit" && e.owner < 2 && e.owner >= 0 && !e.u.worker && e.u.domain != Domain.Air && Hypot(e.x - o.x, e.y - o.y) < 4) { if (e.owner == 0) c0++; else c1++; } });
                int pusher = -1;
                if (c0 > 0 && c1 == 0) pusher = 0; else if (c1 > 0 && c0 == 0) pusher = 1;
                if (pusher >= 0 && o.capOwner != pusher)
                {
                    int dir = pusher == 0 ? 1 : -1; float rate = dt / 10 * Math.Min(3, 1 + (pusher == 0 ? c0 : c1) * 0.25f);
                    o.capture = Math.Max(-1, Math.Min(1, o.capture + dir * rate));
                    if (o.capOwner >= 0 && Math.Sign(o.capture) != (o.capOwner == 0 ? 1 : -1)) { int prev = o.capOwner; o.capOwner = -1; Emit("objlost", new Ev { obj = o, owner = prev }); }
                    if (Math.Abs(o.capture) >= 1) { o.capOwner = pusher; Emit("objcap", new Ev { obj = o, owner = pusher }); lightTimer = 0; }
                }
            }
            else if (k == "cache")
            {
                if (o.guards.Any(g => Get(g) != null)) return;
                int taker = -1;
                Near(o.x, o.y, 2, e => { if (e.kind == "unit" && e.owner < 2 && e.owner >= 0 && e.u.domain == Domain.Ground && Hypot(e.x - o.x, e.y - o.y) < 1.8f) taker = e.owner; });
                if (taker >= 0)
                {
                    var p = players[taker]; double roll = rng.Next();
                    string msg;
                    if (roll < 0.45) { p.resT += 300; p.resO += 250; msg = "Relic cache: +300 / +250 resources"; }
                    else if (roll < 0.8)
                    {
                        string key = p.faction == 'L' ? (p.tier >= 2 ? "brazier" : "lampguard") : (p.tier >= 2 ? "brute" : "shade");
                        for (int n = 0; n < 2; n++) { var u = SpawnUnit(taker, key, o.x + n * 0.6f, o.y + 0.5f); u.rank = 3; u.maxHp *= 1.36f; u.hp = u.maxHp; u.summoned = true; players[taker].supply -= u.u.supply; }
                        msg = "Relic cache: two veteran champions join you!";
                    }
                    else { p.gatherMult *= 1.15f; msg = "Relic cache: Ancient tools! +15% gather rate"; }
                    fx.Add(new Fx { kind = "nova", x = o.x, y = o.y, life = 1, r = 3, c = "#ffe066" });
                    Emit("relic", new Ev { owner = taker, msg = msg, x = o.x, y = o.y });
                    o.dead = true; ents.Remove(o.id);
                }
            }
            else if (k == "wreck")
            {
                int taker = -1;
                Near(o.x, o.y, 2.5f, e => { if (e.kind == "unit" && e.owner < 2 && e.owner >= 0 && e.u.domain == Domain.Sea && Hypot(e.x - o.x, e.y - o.y) < 2.2f) taker = e.owner; });
                if (taker >= 0)
                {
                    players[taker].resO += 350; players[taker].resT += 150;
                    Emit("relic", new Ev { owner = taker, msg = "Sunken treasure salvaged: +150 / +350", x = o.x, y = o.y });
                    fx.Add(new Fx { kind = "nova", x = o.x, y = o.y, life = 1, r = 2.5f, c = "#66e0ff" });
                    o.dead = true; ents.Remove(o.id);
                }
            }
        }

        // units ------------------------------------------------------------
        void UpdateUnit(Ent e, float dt)
        {
            var u = e.u; var o = e.order;
            if (e.cd > 0) e.cd -= dt * (e.blind > 0 ? 0.5f : 1);
            if (e.fbCd > 0) e.fbCd -= dt;
            if (e.atkAnim > 0) e.atkAnim -= dt;
            if (e.hitFlash > 0) e.hitFlash -= dt;
            e.moving = false;
            if (e.snatchT > 0) return; // held by a snatcher
            if (e.key == "leviathan") { UpdateLeviathan(e, dt); return; }
            e.acquireT -= dt;
            bool leading = u.bearer && e.nFollow > 0, marching = o.type == "amove" || o.type == "patrol";
            if (leading && marching)
            {
                // a bearer leading an attack-move pauses while its followers fight, but never stalls for long
                bool foe = false; float r = SafeR(e) + 4;
                Near(e.x, e.y, r, t => { if (!foe && IsEnemy(e.owner, t.owner) && t.owner < 2 && (t.kind == "unit" ? t.u.attack != null && t.u.domain == u.domain : t.kind == "bldg" && t.b.attack != null) && VisibleToOwner(e.owner, t) && Hypot(t.x - e.x, t.y - e.y) < r) foe = true; });
                e.tgt = 0;
                if (foe && e.haltT < 10)
                {
                    e.haltT += dt; e.path = null;
                    if (u.attack != null && e.cd <= 0) { var t = FindTarget(e, u.attack.range + 0.3f); if (t != null) { e.facing = MathF.Atan2(t.y - e.y, t.x - e.x); Attack(e, t, u.attack); } }
                    return;
                }
                if (!foe) e.haltT = MathF.Max(0, e.haltT - dt * 2); else if (e.haltT < 16) e.haltT += dt; else e.haltT = 0;
            }
            bool canAuto = u.attack != null && !(leading && marching) && (o.type == "idle" || o.type == "amove" || o.type == "hold" || o.type == "patrol" || o.type == "follow");
            string chase = o.type == "idle" && e.owner < 2 ? Rule(e, "chase") : "normal";
            if (o.type == "idle" && !e.hasAnchor && !e.moving) { e.hasAnchor = true; e.anchorX = e.x; e.anchorY = e.y; }
            if (canAuto && e.acquireT <= 0)
            {
                e.acquireT = 0.4f + Rand() * 0.2f;
                var cur = Get(e.tgt);
                if (cur == null || DistTo(e, cur) > u.sight + 1)
                {
                    float range = o.type == "hold" || chase == "hold" ? u.attack.range + 0.5f : (e.leash ? 4.5f : chase == "far" ? u.sight + 4 : chase == "short" ? MathF.Min(u.sight, u.attack.range + 3) : u.sight);
                    if (o.type == "follow") { var L = Get(o.target); if (L != null) range = L.fmode == "engage" ? u.sight : MathF.Max(u.attack.range + 0.5f, MathF.Min(u.sight, SafeR(L) - Hypot(e.x - L.x, e.y - L.y) + u.attack.range + 0.5f)); }
                    e.tgt = FindTarget(e, range)?.id ?? 0;
                }
            }
            switch (o.type)
            {
                case "idle": case "hold": case "amove": case "patrol":
                    {
                        var t = Get(e.tgt);
                        bool noChase = o.type == "hold" || (o.type == "idle" && chase == "hold");
                        if (t != null && u.attack != null && o.type == "idle" && chase == "short" && e.hasAnchor && Hypot(e.x - e.anchorX, e.y - e.anchorY) > 6) { e.tgt = 0; MoveTo(e, e.anchorX, e.anchorY, dt); break; }
                        if (t != null && u.attack != null && (!noChase || DistTo(e, t) <= u.attack.range + 0.3f)) { Engage(e, t, dt, !noChase); break; }
                        e.tgt = 0;
                        if (o.type == "idle" && chase == "short" && e.hasAnchor && Hypot(e.x - e.anchorX, e.y - e.anchorY) > 1) { MoveTo(e, e.anchorX, e.anchorY, dt); break; }
                        if (e.leash && e.hasHome && Hypot(e.x - e.homeX, e.y - e.homeY) > 1) { MoveTo(e, e.homeX, e.homeY, dt); break; }
                        if (o.type == "amove" || o.type == "patrol")
                        {
                            if (MoveTo(e, o.x, o.y, dt))
                            {
                                if (o.type == "patrol") { float tx = o.x, ty = o.y; o.x = o.x2; o.y = o.y2; o.x2 = tx; o.y2 = ty; e.path = null; }
                                else NextOrder(e);
                            }
                        }
                        break;
                    }
                case "move": if (MoveTo(e, o.x, o.y, dt)) NextOrder(e); break;
                case "follow": DoFollow(e, dt); break;
                case "attack":
                    {
                        var t = Get(o.target);
                        if (t == null || (t.owner != -1 && !VisibleToOwner(e.owner, t))) { NextOrder(e); break; }
                        Engage(e, t, dt, true); break;
                    }
                case "gather": DoGather(e, dt); break;
                case "return": DoReturn(e, dt); break;
                case "build": DoBuild(e, dt); break;
            }
            if (e.leash && e.hasHome && Hypot(e.x - e.homeX, e.y - e.homeY) > 9) { e.tgt = 0; e.order = new Order("move") { x = e.homeX, y = e.homeY }; e.path = null; }
            e.z = u.domain == Domain.Air ? 1 : 0;
        }
        // ------------------------------------------------------------ formations
        /// <summary>Count followers, give each a stable slot, and cap the leader's speed to its slowest follower.</summary>
        public void FormationTick()
        {
            var groups = new Dictionary<int, List<Ent>>();
            foreach (var e in list) if (!e.dead && e.kind == "unit" && e.order.type == "follow") { if (!groups.TryGetValue(e.order.target, out var g)) groups[e.order.target] = g = new List<Ent>(); g.Add(e); }
            foreach (var e in list) if (!e.dead && e.kind == "unit" && e.u.bearer) { e.nFollow = 0; e.fSpeed = 0; }
            foreach (var kv in groups)
            {
                var L = Get(kv.Key); if (L == null) continue;
                var fs = kv.Value; fs.Sort((a, b) => a.id - b.id); for (int k = 0; k < fs.Count; k++) fs[k].fslot = k;
                L.nFollow = fs.Count;
                var same = fs.Where(f => f.u.domain == L.u.domain).ToList();
                L.fSpeed = same.Count > 0 ? same.Min(BaseSpeed) : 0;
            }
        }
        /// <summary>Behaviour rules the player sets in the Behaviour panel (the AI uses the defaults).</summary>
        void RuleTick(float dt)
        {
            var repairing = new Dictionary<int, int>();
            foreach (var w in list) if (!w.dead && w.kind == "unit" && w.order.type == "build") repairing[w.order.target] = repairing.GetValueOrDefault(w.order.target) + 1;
            for (int k = 0; k < list.Count; k++)
            {
                var e = list[k];
                if (e.dead || e.owner < 0 || e.owner > 1) continue;
                if (e.kind == "bldg")
                {
                    if (e.built && HasUpg(e, "drydock")) { var b = e; Near(b.x, b.y, 7, s => { if (s.kind == "unit" && s.owner == b.owner && s.u.domain == Domain.Sea && s.hp < s.maxHp && Hypot(s.x - b.x, s.y - b.y) < 6) s.hp = Math.Min(s.maxHp, s.hp + 5 * dt); }); }
                    continue;
                }
                if (e.kind != "unit") continue;
                var u = e.u; var o = e.order;
                if (e.fleeT > 0) e.fleeT -= dt;
                if (e.shieldCd > 0) e.shieldCd -= dt;
                // bearer auto-shield
                if (u.ability == "shield" && e.shieldCd <= 0 && BearerRule(e.owner, "autoShield") == "danger")
                {
                    int foes = 0, mine = 0;
                    Near(e.x, e.y, 6, t => { if (t.kind == "unit" && Hypot(t.x - e.x, t.y - e.y) < 6) { if (IsEnemy(e.owner, t.owner) && t.u.attack != null) foes++; else if (t.owner == e.owner) mine++; } });
                    if (foes >= 3 && (foes >= mine * 0.6f || e.hp < e.maxHp * 0.5f)) CastShield(e);
                }
                bool free = o.type == "idle" || o.type == "amove" || o.type == "patrol" || o.type == "follow";
                // badly hurt: fall back
                if (!u.worker && free && e.hp < e.maxHp * 0.25f && Rule(e, "lowhp") == "retreat" && !e.leash)
                {
                    var home = NearestOwnBldg(e); if (home != null && DistTo(e, home) > 5) { SetOrder(e, new Order("move") { x = home.x + (Rand() - 0.5f) * 2, y = home.y + home.size / 2f + 1 }); continue; }
                }
                // standing in harmful ground while idle
                if (o.type == "idle" && u.domain != Domain.Air && !u.hero && e.fleeT <= 0 && Rule(e, "unsafe") == "seek" && !IsSafeTile(e.owner, TileOf(e.x, e.y)) && e.tgt == 0)
                {
                    e.fleeT = 3;
                    var s = NearestSafe(e.owner, e.x, e.y, true, 18) ?? HomeLight(e); if (s != null) { SetOrder(e, new Order("move") { x = s.Value.x, y = s.Value.y }); continue; }
                }
                // workers: repair damaged buildings nearby
                if (u.worker && (o.type == "idle" || (o.type == "gather" && e.carry <= 0)) && Rule(e, "repair") == "near" && Rand() < 0.5f)
                {
                    Ent best = null; float bd = 9;
                    Near(e.x, e.y, 9, b => { if (b.kind == "bldg" && b.owner == e.owner && b.built && b.hp < b.maxHp * 0.85f) { float d = DistTo(e, b); if (d < bd && repairing.GetValueOrDefault(b.id) < 2) { bd = d; best = b; } } });
                    if (best != null) { var prev = o.type == "gather" ? o : null; SetOrder(e, new Order("build") { target = best.id }); if (prev != null) e.queue.Add(prev); repairing[best.id] = repairing.GetValueOrDefault(best.id) + 1; }
                }
            }
        }
        Ent NearestOwnBldg(Ent e, Func<Ent, bool> pred = null)
        {
            Ent best = null; float bd = 1e9f;
            foreach (var b in list) if (!b.dead && b.kind == "bldg" && b.owner == e.owner && b.built && b.b.role != "light" && (pred == null || pred(b))) { float d = Hypot(b.x - e.x, b.y - e.y); if (d < bd) { bd = d; best = b; } }
            return best;
        }
        /// <summary>Far from any light: head for the nearest of our own buildings (all of them shed light or dark).</summary>
        P2? HomeLight(Ent e)
        {
            Ent best = null; float bd = 1e9f;
            foreach (var b in list) if (!b.dead && b.kind == "bldg" && b.owner == e.owner && b.built) { float d = Hypot(b.x - e.x, b.y - e.y); if (d < bd) { bd = d; best = b; } }
            return best != null ? new P2(best.x + best.size / 2f + 1, best.y + best.size / 2f + 1) : null;
        }
        public bool CastShield(Ent e)
        {
            if (e.u == null || e.u.ability != "shield" || e.shieldCd > 0) return false;
            e.shieldCd = 40;
            zones.Add(new Zone { kind = "shield", x = e.x, y = e.y, r = 3.6f, life = 6, owner = e.owner, src = e.id });
            fx.Add(new Fx { kind = "nova", x = e.x, y = e.y, life = 0.6f, r = 3.6f, c = players[e.owner].faction == 'L' ? "#fff0b0" : "#e9eef5" });
            Sfx("flare", e.x, e.y);
            return true;
        }
        public bool ShieldAt(int owner, float x, float y)
        {
            foreach (var z in zones) if (z.kind == "shield" && z.owner == owner && Hypot(z.x - x, z.y - y) < z.r) return true;
            return false;
        }
        /// <summary>Follower logic: stay in your slot inside the bearer's light; fight according to the formation's mode.</summary>
        void DoFollow(Ent e, float dt)
        {
            var u = e.u; var L = Get(e.order.target);
            if (L == null) { LeaderLost(e); return; }
            float safe = SafeR(L); string mode = L.fmode ?? "hold";
            float dL = Hypot(e.x - L.x, e.y - L.y);
            var t = Get(e.tgt);
            if (t != null && u.attack != null)
            {
                float tl = Hypot(t.x - L.x, t.y - L.y);
                if (mode == "hold")
                {
                    if (DistTo(e, t) <= u.attack.range + 0.3f && dL <= safe + 0.5f) { Engage(e, t, dt, false); return; }
                    if (tl <= safe + u.attack.range && dL < safe - 0.3f) { Engage(e, t, dt, true); return; }
                }
                else if (tl < safe + 7 && dL < safe + 7) { Engage(e, t, dt, true); return; }
                e.tgt = 0;
            }
            var off = SlotOffset(e.fslot, safe);
            float sx = L.x + off.x, sy = L.y + off.y;
            if (Hypot(e.x - sx, e.y - sy) > 0.35f) FollowMove(e, sx, sy, dt);
            else { e.path = null; if (L.moving) e.facing = L.facing; }
        }
        void FollowMove(Ent e, float x, float y, float dt)
        {
            float d = Hypot(x - e.x, y - e.y);
            var pass = PassFor(e.u.domain);
            if (d < 3 || e.u.domain == Domain.Air)
            {
                float sp = UnitSpeed(e, dt) * (d > 1.2f ? 1.15f : 1);
                float k = MathF.Min(1, sp / d); float nx = e.x + (x - e.x) * k, ny = e.y + (y - e.y) * k;
                if (InMap(nx, ny) && (e.u.domain == Domain.Air || pass(TileOf(nx, ny)))) { e.facing = MathF.Atan2(y - e.y, x - e.x); e.x = nx; e.y = ny; e.moving = true; e.path = null; return; }
            }
            if (e.path != null && e.hasFGoal && Hypot(e.fGoalX - x, e.fGoalY - y) > 1.5f) e.path = null;
            if (!e.hasFGoal || e.path == null || e.path.Count == 0) { e.hasFGoal = true; e.fGoalX = x; e.fGoalY = y; if (e.path != null && e.path.Count == 0) e.path = null; }
            MoveTo(e, e.fGoalX, e.fGoalY, dt);
        }
        void LeaderLost(Ent e)
        {
            string r = BearerRule(e.owner, "leaderDies");
            if (r == "join")
            {
                Ent best = null; float bd = 15;
                Near(e.x, e.y, 15, b => { if (b.kind == "unit" && b.owner == e.owner && b.u.bearer && b.order.type != "follow") { float d = Hypot(b.x - e.x, b.y - e.y); if (d < bd) { bd = d; best = b; } } });
                SetOrder(e, best != null ? new Order("follow") { target = best.id } : new Order("hold")); return;
            }
            if (r == "hold") { SetOrder(e, new Order("hold")); return; }
            var s = NearestSafe(e.owner, e.x, e.y, true, 30) ?? HomeLight(e);
            if (s != null) SetOrder(e, new Order("move") { x = s.Value.x + (Rand() - 0.5f), y = s.Value.y + (Rand() - 0.5f) }); else SetOrder(e, new Order());
        }
        /// <summary>Ring slots around a bearer: 6 in the first ring, 12 in the second, 18 in the third; squeezed to fit inside the light.</summary>
        public static P2 SlotOffset(int k, float safe)
        {
            int ring = 0, start = 0, cap = 6;
            while (k >= start + cap) { start += cap; ring++; cap = 6 * (ring + 1); }
            int idx = k - start; float maxR = MathF.Max(0.8f, safe - 0.4f);
            float want = 1.0f + ring * 0.9f;
            float r = MathF.Min(maxR, want) * (ring > 0 && want > maxR ? 0.85f + 0.15f * (idx % 2) : 1);
            float a = (float)idx / cap * MathF.PI * 2 + ring * 0.5f;
            return new P2(MathF.Cos(a) * r, MathF.Sin(a) * r);
        }
        public float BaseSpeed(Ent e) { var u = e.u; float s = u.speed * e.spdMult; if (u.domain == Domain.Ground && e.owner >= 0 && e.owner < 2) s *= 1 + 0.1f * players[e.owner].resSpd; return s; }
        float UnitSpeed(Ent e, float dt)
        {
            var u = e.u; float bs = BaseSpeed(e);
            float sp = e.bearer != 0 ? MathF.Min(bs, SquadPace(e) * bs / u.speed) : bs;
            if (e.nFollow > 0 && e.fSpeed > 0) sp = MathF.Min(sp, e.fSpeed * 0.95f); // a formation moves at its slowest member's pace
            sp *= dt;
            if (u.domain == Domain.Ground) { var t = terrain[TileOf(e.x, e.y)]; if (t == T_MARSH || t == T_SHALLOW) sp *= 0.7f; else if (t == T_SAND) sp *= 0.9f; }
            if (e.slowT > 0) { sp *= 0.5f; e.slowT -= dt; }
            return sp;
        }
        bool VisibleToOwner(int owner, Ent t) => owner != human || t.kind == "bldg" || vis[TileOf(t.x, t.y)] == 1;
        void NextOrder(Ent e)
        {
            e.path = null; e.tgt = 0;
            if (e.queue.Count > 0) { e.order = e.queue[0]; e.queue.RemoveAt(0); } else e.order = new Order();
        }
        Ent FindTarget(Ent e, float range)
        {
            Ent best = null; float bd = 1e9f; var atk = e.u?.attack ?? e.b?.attack; if (atk == null) return null;
            Near(e.x, e.y, range + 2, t =>
            {
                if (!IsEnemy(e.owner, t.owner) || t.dead) return;
                if (t.owner == 2 && e.owner < 2 && !((e.order != null && e.order.type == "amove") || e.tgt != 0)) { if (t.order != null && t.order.type == "idle") return; }
                if (e.owner == 2 && t.kind == "bldg") return;
                if (!CanTarget(atk, t)) return;
                if (atk.range < 2 && e.u != null && t.kind == "unit" && t.u.domain != e.u.domain && e.u.domain != Domain.Air) return;
                if (e.owner == human && !VisibleToOwner(e.owner, t)) return;
                float d = DistTo(e, t); if (d > range) return;
                if (t.kind == "bldg") d += 6;
                if (t.u != null && t.u.worker) d += 1.5f;
                if (t.u != null && t.u.attack == null) d += 2;
                if (d < bd) { bd = d; best = t; }
            });
            return best;
        }
        void Engage(Ent e, Ent t, float dt, bool chase)
        {
            var atk = e.u.attack; if (atk == null) { NextOrder(e); return; }
            if (!CanTarget(atk, t)) { NextOrder(e); return; }
            float d = DistTo(e, t);
            if (atk.range < 2 && t.kind == "unit" && t.u.domain != e.u.domain && e.u.domain != Domain.Air && d > atk.range + 0.5f) { if (e.order.type == "attack") NextOrder(e); else e.tgt = 0; return; }
            if (d <= atk.range + 0.15f && !(atk.minRange > 0 && d < atk.minRange))
            {
                e.path = null; e.facing = MathF.Atan2(t.y - e.y, t.x - e.x);
                if (e.cd <= 0) Attack(e, t, atk);
            }
            else if (chase)
            {
                if (atk.minRange > 0 && d < atk.minRange) { float a = MathF.Atan2(e.y - t.y, e.x - t.x); MoveTo(e, e.x + MathF.Cos(a) * 2, e.y + MathF.Sin(a) * 2, dt); return; }
                if (e.path != null && e.hasLastPos && Hypot(e.lastPosX - t.x, e.lastPosY - t.y) > 1.5f) e.path = null;
                if (e.path == null) { e.hasLastPos = true; e.lastPosX = t.x; e.lastPosY = t.y; }
                if (t.kind == "bldg") MoveTo(e, t.x, t.y, dt, t); else MoveTo(e, t.x, t.y, dt);
            }
        }
        float OwnerBonus(int owner) => owner >= 0 && owner < players.Length ? players[owner].dmgBonus : 0;
        void Attack(Ent e, Ent t, AttackDef atk)
        {
            float mult = 1 + e.rank * 0.12f + OwnerBonus(e.owner);
            if (e.owner >= 0 && e.owner < 2 && players[e.owner].faction == 'G') { int i = TileOf(e.x, e.y); if (darkG[i] > 0.3f || eff[i] < 0.12f) mult += 0.15f; if (ev?.kind == "eclipse") mult += 0.25f; }
            if (e.owner >= 0 && e.owner < 2 && players[e.owner].faction == 'L') { if (eff[TileOf(e.x, e.y)] > 0.5f) mult += 0.2f; if (ev?.kind == "aurora") mult += 0.2f; }
            if (e.owner >= 0 && e.owner < 2) mult += 0.1f * players[e.owner].resAtk;
            if (mut.glassCannons) mult *= 2;
            e.cd = atk.cd; e.atkAnim = 0.25f;
            if (atk.proj != null)
            {
                float dist = Hypot(t.x - e.x, t.y - e.y);
                float speed = atk.proj == "shell" || atk.proj == "skull" ? 7 : atk.proj == "bomb" ? 4 : atk.proj == "flame" ? 9 : 14;
                projs.Add(new Proj { x = e.x, y = e.y, z = e.z + 0.6f, sx = e.x, sy = e.y, tx = t.x, ty = t.y, tgt = t.id, speed = speed, dur = Math.Max(0.1f, dist / speed), atk = atk, owner = e.owner, kind = atk.proj, mult = mult, src = e.id });
                Sfx("shot_" + atk.proj, e.x, e.y);
            }
            else
            {
                if (atk.splash > 0) Splash(t.x, t.y, atk, e.owner, mult, e.id); else Damage(t, atk.dmg * mult, atk.type, e.owner, e.id);
                Sfx(atk.type == "siege" ? "smash" : "hit", e.x, e.y);
                fx.Add(new Fx { kind = "spark", x = t.x, y = t.y, life = 0.3f, c = e.owner >= 0 && e.owner < 2 && players[e.owner].faction == 'L' ? "#ffd27a" : "#c49bff" });
            }
        }
        void Splash(float x, float y, AttackDef atk, int owner, float mult, int src)
        {
            float r = atk.splash > 0 ? atk.splash : 0.5f;
            Near(x, y, r + 2, t =>
            {
                if (!IsEnemy(owner, t.owner)) return;
                if (!CanTarget(atk, t)) return;
                float d = t.kind == "bldg" ? DistPoint(t, x, y) : Hypot(t.x - x, t.y - y);
                if (d > r) return;
                Damage(t, atk.dmg * mult * (d < r * 0.4f ? 1 : 0.6f), atk.type, owner, src);
            });
            if (atk.ignite > 0 && rng.Next() < atk.ignite) IgniteNear(x, y, 1.5f);
            fx.Add(new Fx { kind = "boom", x = x, y = y, life = 0.6f, r = r });
        }
        public float DistPoint(Ent b, float x, float y) { float cx = Math.Max(b.tx, Math.Min(b.tx + b.size, x)), cy = Math.Max(b.ty, Math.Min(b.ty + b.size, y)); return Hypot(x - cx, y - cy); }
        public void Damage(Ent t, float amt, string type, int srcOwner, int srcId, bool raw = false)
        {
            if (t.dead || t.kind == "res" || t.kind == "obj") return;
            string armor = t.kind == "bldg" ? "building" : t.u.armor;
            float m = 1; if (Data.MULT.TryGetValue(type, out var row) && row.TryGetValue(armor, out var mv)) m = mv;
            float dmg = raw ? amt : amt * m;
            if (!raw && t.kind == "bldg" && !t.built) dmg *= 1.5f;
            if (!raw && t.kind == "unit" && t.owner >= 0 && t.owner < 2)
            {
                dmg *= 1 - 0.08f * players[t.owner].resArm;
                if (ShieldAt(t.owner, t.x, t.y)) dmg *= 0.2f;
            }
            t.hp -= dmg; t.hitFlash = 0.12f;
            if (!raw && srcOwner >= 0 && t.kind == "unit")
            {
                var src = Get(srcId);
                if (src != null && t.u.attack != null && t.order.type == "idle" && t.tgt == 0 && CanTarget(t.u.attack, src)) t.tgt = src.id;
                if (t.owner == 2 && t.leash && src != null)
                    foreach (var g in list) if (!g.dead && g.owner == 2 && g.leash && Hypot(g.x - t.x, g.y - t.y) < 5 && g.tgt == 0) g.tgt = src.id;
                if (t.owner < 2 && t.u.worker && src != null && t.order.type != "attack" && t.fleeT <= 0)
                {
                    string r = Rule(t, "attacked"); var prev = t.order.type == "gather" || t.order.type == "build" || t.order.type == "return" ? t.order : null;
                    if (r == "flee")
                    {
                        var home = NearestOwnBldg(t, b => b.b.dropoff || b.b.role == "hq");
                        if (home != null) { t.fleeT = 6; SetOrder(t, new Order("move") { x = home.x + (t.x > home.x ? 1 : -1) * (home.size / 2f + 0.8f), y = home.y + (t.y > home.y ? 1 : -1) * (home.size / 2f + 0.8f) }); if (prev != null) t.queue.Add(prev); }
                    }
                    else if (r == "fight" && t.u.attack != null && CanTarget(t.u.attack, src)) { t.fleeT = 4; SetOrder(t, new Order("attack") { target = src.id }); if (prev != null) t.queue.Add(prev); }
                }
            }
            if (t.owner == human && srcOwner >= 0 && srcOwner != human) Emit("attacked", new Ev { x = t.x, y = t.y, bldg = t.kind == "bldg", worker = t.u != null && t.u.worker });
            if (t.hp <= 0) Kill(t, srcOwner, false, srcId);
        }
        public void Kill(Ent t, int killerOwner, bool silent = false, int srcId = 0)
        {
            if (t.dead) return;
            t.dead = true; t.hp = 0; ents.Remove(t.id);
            if (t.kind == "unit")
            {
                if (t.owner >= 0 && t.owner < 2 && !t.summoned) players[t.owner].supply -= t.u.supply;
                if (t.owner >= 0 && t.owner < 2) players[t.owner].stats.lost++;
                if (t.u.hero && t.owner >= 0 && t.owner < 2) { players[t.owner].heroDeadT = 60; Emit("herodied", new Ev { owner = t.owner }); }
                if (t.u.bearer && t.nFollow > 0) Emit("bearerdown", new Ev { owner = t.owner, x = t.x, y = t.y, n = t.nFollow, msg = BearerRule(t.owner, "leaderDies") });
                string fc = t.owner >= 0 && t.owner < 2 ? players[t.owner].faction.ToString() : "N";
                fx.Add(new Fx { kind = "death", x = t.x, y = t.y, life = 1.2f, owner = t.owner, z = t.z, c = fc, r = t.u.size });
                if (t.u.domain == Domain.Sea) fx.Add(new Fx { kind = "splash", x = t.x, y = t.y, life = 1, r = t.u.size * 2 });
                if (t.u.domain == Domain.Air) fx.Add(new Fx { kind = "fall", x = t.x, y = t.y, life = 1, r = t.u.size, c = fc });
                if (t.owner >= 0 && t.owner < 2 && players[t.owner].faction == 'L' && !t.u.hero)
                {
                    foreach (var z in zones) if (z.kind == "swallow" && Hypot(z.x - t.x, z.y - t.y) < z.r && t.u.domain == Domain.Ground)
                        {
                            var s = SpawnUnit(z.owner, "shade", t.x, t.y); s.summoned = true; players[z.owner].supply -= s.u.supply; s.order = new Order("amove") { x = t.x, y = t.y };
                            fx.Add(new Fx { kind = "implode", x = t.x, y = t.y, life = 0.6f, r = 1, c = "#5a2a9a" }); break;
                        }
                }
                if (t.key == "leviathan" && killerOwner >= 0 && killerOwner < 2)
                {
                    var p = players[killerOwner]; p.resO += 1000; p.resT += 600;
                    Emit("leviathan_slain", new Ev { owner = killerOwner });
                    fx.Add(new Fx { kind = "nova", x = t.x, y = t.y, life = 2, r = 8, c = "#66e0ff" }); shake = 12;
                }
                Sfx(t.u.domain == Domain.Air ? "fall" : t.u.armor == "heavy" || t.u.domain == Domain.Sea ? "boom" : "die", t.x, t.y);
            }
            else if (t.kind == "bldg")
            {
                for (int y = t.ty; y < t.ty + t.size; y++) for (int x = t.tx; x < t.tx + t.size; x++) { occ[y * N + x] = 0; burnt[y * N + x] = 2; Emit("treefell", new Ev { tile = y * N + x }); }
                if (!silent)
                {
                    string fc = t.owner >= 0 && t.owner < 2 ? players[t.owner].faction.ToString() : "N";
                    fx.Add(new Fx { kind = "collapse", x = t.x, y = t.y, life = 2, r = t.size, c = fc });
                    for (int k = 0; k < 6; k++) fx.Add(new Fx { kind = "boom", x = t.x + (Rand() - 0.5f) * t.size, y = t.y + (Rand() - 0.5f) * t.size, t = -k * 0.15f, life = 0.7f, r = 1.2f });
                    shake = Math.Max(shake, t.size * 2);
                    Sfx("collapse", t.x, t.y);
                    if (t.owner == human) Emit("bldglost", new Ev { key = t.key });
                }
                RecalcSupply();
                if (t.prod != null && t.owner >= 0 && t.owner < 2) foreach (var q in t.prod) Refund(players[t.owner], ItemCost(q), 0.5f);
                lightTimer = 0;
            }
            var killer = Get(srcId);
            if (killer != null && killer.kind == "unit" && killerOwner >= 0)
            {
                float val = t.kind == "unit" ? (t.u.cost.t + t.u.cost.o) / 60f + (t.u.hero ? 6 : 0) + (t.key == "hollow" ? 2 : 0) : 3;
                killer.xp += val;
                int[] ranks = { 0, 2, 6, 14 };
                int r = 0; for (int k = 1; k < 4; k++) if (killer.xp >= ranks[k]) r = k;
                if (r > killer.rank)
                {
                    float gain = 1 + 0.12f * (r - killer.rank); killer.maxHp *= gain; killer.hp = killer.maxHp; killer.rank = r;
                    fx.Add(new Fx { kind = "rankup", x = killer.x, y = killer.y, life = 1.5f, z = killer.z });
                    if (killer.owner == human) Sfx("rankup", killer.x, killer.y);
                }
            }
            if (killerOwner >= 0 && killerOwner < 2 && t.owner != killerOwner) players[killerOwner].stats.kills++;
        }

        bool MoveTo(Ent e, float x, float y, float dt, Ent bldg = null)
        {
            var u = e.u;
            if (bldg == null && Hypot(e.x - x, e.y - y) < 0.35f) return true;
            if (bldg != null && DistTo(e, bldg) < 0.6f) return true;
            var pass = PassFor(u.domain);
            if (e.path == null || e.path.Count == 0)
            {
                if (e.pathT > 0 && time - e.pathT < 0.25f && e.path != null) return false;
                if (u.domain != Domain.Air) { if (pathBudget <= 0) return false; pathBudget--; }
                e.pathT = time;
                if (u.domain == Domain.Air) e.path = new List<P2> { new P2(x, y) };
                else
                {
                    int tx = (int)MathF.Floor(x), ty = (int)MathF.Floor(y);
                    List<P2> p;
                    if (bldg != null) p = Pathfinder.FindPath((int)MathF.Floor(e.x), (int)MathF.Floor(e.y), bldg.tx, bldg.ty, bldg.tx + bldg.size - 1, bldg.ty + bldg.size - 1, 1, pass);
                    else
                    {
                        bool goalOk = InMap(tx, ty) && pass(ty * N + tx);
                        p = Pathfinder.FindPath((int)MathF.Floor(e.x), (int)MathF.Floor(e.y), tx, ty, tx, ty, goalOk ? 0 : 1, pass);
                        if (p != null && p.Count > 0 && goalOk) p[p.Count - 1] = new P2(x, y);
                    }
                    e.path = p ?? new List<P2>();
                    if (e.path.Count > 0) { var lp = e.path[e.path.Count - 1]; float gd = bldg != null ? DistPoint(bldg, lp.x, lp.y) : Hypot(lp.x - x, lp.y - y); if (gd > 2.5f) e.pathT = time + 1.2f; }
                    if (e.path.Count == 0) { if (bldg == null && Hypot(e.x - x, e.y - y) < 1.5f) return true; e.stuckT += 1; if (e.stuckT > 3) { e.stuckT = 0; return true; } return false; }
                }
            }
            var wp = e.path[0];
            float dx = wp.x - e.x, dy = wp.y - e.y, d = Hypot(dx, dy);
            float sp = UnitSpeed(e, dt);
            if (d <= sp)
            {
                e.x = wp.x; e.y = wp.y; e.path.RemoveAt(0);
                if (e.path.Count == 0) { if (bldg != null) return DistTo(e, bldg) < 1.2f; return Hypot(e.x - x, e.y - y) < 0.6f; }
            }
            else
            {
                float nx = e.x + dx / d * sp, ny = e.y + dy / d * sp;
                if (u.domain == Domain.Air || pass(TileOf(nx, ny))) { e.x = nx; e.y = ny; }
                else e.path = null;
                e.facing = MathF.Atan2(dy, dx);
            }
            e.moving = true;
            return false;
        }
        void EjectUnit(Ent u)
        {
            var pass = PassFor(u.u.domain);
            for (int r = 1; r < 8; r++) for (int a = 0; a < 16; a++)
                {
                    float x = u.x + MathF.Cos(a / 16f * MathF.PI * 2) * r, y = u.y + MathF.Sin(a / 16f * MathF.PI * 2) * r;
                    if (InMap(x, y) && pass(TileOf(x, y))) { u.x = MathF.Floor(x) + 0.5f; u.y = MathF.Floor(y) + 0.5f; u.path = null; return; }
                }
        }
        void Separate(float dt)
        {
            foreach (var b in buckets)
            {
                for (int i = 0; i < b.Count; i++)
                {
                    var a = b[i]; if (a.kind != "unit" || a.dead) continue;
                    for (int j = i + 1; j < b.Count; j++)
                    {
                        var c = b[j]; if (c.kind != "unit" || c.dead) continue;
                        if ((a.u.domain == Domain.Air) != (c.u.domain == Domain.Air)) continue;
                        float dx = c.x - a.x, dy = c.y - a.y; float rr = a.u.size + c.u.size; float d2 = dx * dx + dy * dy;
                        if (d2 > rr * rr || d2 < 1e-6f) { if (d2 < 1e-6f) { c.x += 0.01f * (Rand() - 0.5f); c.y += 0.01f; } continue; }
                        float d = MathF.Sqrt(d2); float push = (rr - d) * 0.5f * Math.Min(1, dt * 8);
                        float am = a.moving && !c.moving ? 0.2f : !a.moving && c.moving ? 0.8f : 0.5f;
                        float px = dx / d * push, py = dy / d * push;
                        Nudge(a, -px * (1 - am) * 2, -py * (1 - am) * 2);
                        Nudge(c, px * am * 2, py * am * 2);
                    }
                }
            }
        }
        void Nudge(Ent e, float dx, float dy)
        {
            if (e.key == "leviathan") return;
            float nx = e.x + dx, ny = e.y + dy;
            if (!InMap(nx, ny)) return;
            if (PassFor(e.u.domain)(TileOf(nx, ny))) { e.x = nx; e.y = ny; }
        }

        // economy -----------------------------------------------------------
        void DoGather(Ent e, float dt)
        {
            var o = e.order;
            if (e.carry >= 10) { SetOrderKeepGather(e); return; }
            int tx, ty; bool isTree = false; Ent seep = null;
            if (o.target != 0)
            {
                seep = Get(o.target);
                if (seep == null || seep.amount <= 0) { var n = FindNearestRes("seep", e.x, e.y); if (n == null) { e.order = new Order(); return; } o.target = n.id; seep = n; }
                tx = (int)MathF.Floor(seep.x); ty = (int)MathF.Floor(seep.y);
            }
            else
            {
                if (trees[o.tile] <= 0 || fire[o.tile] > 0)
                {
                    int nt = FindNearestTree(o.tile % N, o.tile / N, 10, -1, e.owner);
                    if (nt < 0) { e.order = new Order(); return; }
                    o.tile = nt; e.path = null;
                }
                tx = o.tile % N; ty = o.tile / N; isTree = true;
            }
            int wx = (int)MathF.Floor(e.x), wy = (int)MathF.Floor(e.y);
            bool adj = Math.Max(Math.Abs(wx - tx), Math.Abs(wy - ty)) <= 1 && Math.Max(Math.Abs(e.x - (tx + 0.5f)), Math.Abs(e.y - (ty + 0.5f))) < 1.7f;
            if (!adj)
            {
                if (e.path == null || e.path.Count == 0)
                {
                    if (e.pathT > 0 && time - e.pathT < 0.3f) return;
                    if (pathBudget <= 0) return; pathBudget--;
                    e.pathT = time;
                    var p = Pathfinder.FindPath(wx, wy, tx, ty, tx, ty, 1, PassGround);
                    P2? last = p != null && p.Count > 0 ? p[p.Count - 1] : null;
                    bool reaches = last.HasValue && Math.Max(Math.Abs((int)MathF.Floor(last.Value.x) - tx), Math.Abs((int)MathF.Floor(last.Value.y) - ty)) <= 1;
                    if (!reaches)
                    {
                        e.path = null;
                        if (isTree) { int nt = FindNearestTree(tx, ty, 8, o.tile, e.owner); if (nt < 0 || nt == o.tile) e.order = new Order(); else o.tile = nt; }
                        else e.order = new Order();
                        e.stuckT += 1; if (e.stuckT > 6) { e.stuckT = 0; e.order = new Order(); }
                        return;
                    }
                    e.path = p;
                }
                var lp = e.path[e.path.Count - 1];
                MoveTo(e, lp.x, lp.y, dt);
                return;
            }
            e.path = null; e.facing = MathF.Atan2(ty + 0.5f - e.y, tx + 0.5f - e.x);
            e.gatherT += dt; e.atkAnim = 0.1f;
            float rate = isTree ? 0.5f : 0.42f;
            if (e.gatherT >= rate)
            {
                e.gatherT = 0;
                char ty2 = isTree ? 't' : 'o';
                if (e.carryType != ty2) { e.carry = 0; e.carryType = ty2; }
                if (isTree) { trees[o.tile] -= 1; if (trees[o.tile] <= 0) { trees[o.tile] = 0; burnt[o.tile] = 1; Emit("treefell", new Ev { tile = o.tile }); } }
                else { seep.amount -= 1; if (seep.amount <= 0) { occ[TileOf(seep.x, seep.y)] = 0; seep.dead = true; ents.Remove(seep.id); } }
                e.carry += 1;
                if (Rand() < 0.3f) Sfx(isTree ? "chop" : "slurp", e.x, e.y);
                e.lastGather = new LastGather { tree = isTree, id = o.target, tile = o.tile };
            }
        }
        void SetOrderKeepGather(Ent e) { var g = e.order; e.order = new Order("return"); e.queue.Clear(); e.queue.Add(g); e.path = null; }
        void DoReturn(Ent e, float dt)
        {
            if (e.carry <= 0) { NextOrder(e); return; }
            Ent drop = null; float bd = 1e9f;
            foreach (var b in list) if (!b.dead && b.kind == "bldg" && b.owner == e.owner && b.built && b.b.dropoff) { float d = DistTo(e, b); if (d < bd) { bd = d; drop = b; } }
            if (drop == null) { e.order = new Order(); return; }
            if (DistTo(e, drop) < 1.0f)
            {
                var p = players[e.owner]; float amt = e.carry * p.gatherMult * (e.carryType == 'o' && HasUpg(drop, "refinery") ? 1.2f : 1);
                if (e.carryType == 't') p.resT += amt; else p.resO += amt;
                p.stats.gathered += amt; e.carry = 0; e.path = null;
                NextOrder(e);
                if (e.order.type == "idle" && e.lastGather != null) e.order = e.lastGather.tree ? new Order("gather") { tile = e.lastGather.tile } : new Order("gather") { target = e.lastGather.id };
                return;
            }
            MoveTo(e, drop.x, drop.y, dt, drop);
        }
        void DoBuild(Ent e, float dt)
        {
            var b = Get(e.order.target);
            if (b == null || b.kind != "bldg" || b.owner != e.owner) { NextOrder(e); return; }
            if (b.built && b.hp >= b.maxHp) { NextOrder(e); if (e.order.type == "idle" && Rule(e, "idle") != "wait") AutoGather(e); return; }
            if (DistTo(e, b) > 1.1f) { MoveTo(e, b.x, b.y, dt, b); return; }
            e.path = null; e.facing = MathF.Atan2(b.y - e.y, b.x - e.x); e.atkAnim = 0.1f;
            b.builders += 1;
            float share = 1 / MathF.Sqrt(Math.Max(1, b.builders));
            if (!b.built)
            {
                float inc = dt / b.b.time * share * (players[e.owner].ai ? (difficulty == "hard" ? 1.2f : 1) : 1);
                b.progress += inc; b.hp = Math.Min(b.maxHp, b.hp + b.maxHp * 0.9f * inc);
                if (Rand() < dt * 2) Sfx("hammer", b.x, b.y);
                if (b.progress >= 1)
                {
                    b.progress = 1; b.built = true; RecalcSupply(); players[b.owner].stats.built++;
                    fx.Add(new Fx { kind = "nova", x = b.x, y = b.y, life = 0.8f, r = b.size, c = players[b.owner].faction == 'L' ? "#ffd27a" : "#a070ff" });
                    if (b.owner == human) Emit("built", new Ev { key = b.key, x = b.x, y = b.y });
                    if (b.b.super_ != null && b.owner != human) Emit("enemysuper", new Ev { key = b.key });
                    lightTimer = 0;
                    NextOrder(e); if (e.order.type == "idle" && Rule(e, "idle") != "wait") AutoGather(e);
                }
            }
            else
            {
                var p = players[e.owner];
                if (p.resT > 1) { b.hp = Math.Min(b.maxHp, b.hp + b.maxHp * dt / b.b.time * 0.5f * share); p.resT -= dt * 0.5f; }
            }
        }
        void AutoGather(Ent e)
        {
            int t = FindNearestTree((int)MathF.Floor(e.x), (int)MathF.Floor(e.y), 10, -1, e.owner);
            if (t >= 0) e.order = new Order("gather") { tile = t };
        }
        public int FindNearestTree(int cx, int cy, int r, int exclude = -1, int owner = -1)
        {
            int best = -1; float bd = 1e9f; char fac = owner >= 0 && owner < 2 ? players[owner].faction : ' ';
            for (int y = Math.Max(0, cy - r); y <= Math.Min(N - 1, cy + r); y++) for (int x = Math.Max(0, cx - r); x <= Math.Min(N - 1, cx + r); x++)
                {
                    int i = y * N + x; if (trees[i] <= 0 || i == exclude || fire[i] > 0) continue;
                    bool acc = false;
                    if (InMap(x + 1, y) && PassGround(i + 1)) acc = true;
                    else if (InMap(x - 1, y) && PassGround(i - 1)) acc = true;
                    else if (InMap(x, y + 1) && PassGround(i + N)) acc = true;
                    else if (InMap(x, y - 1) && PassGround(i - N)) acc = true;
                    if (!acc) continue;
                    float d = Hypot(x - cx, y - cy);
                    if (fac == 'L' && eff[i] < 0.25f) d += 12; else if (fac == 'G' && eff[i] > 0.55f) d += 12;
                    if (d < bd) { bd = d; best = i; }
                }
            return best;
        }
        Ent FindNearestRes(string key, float x, float y)
        {
            Ent best = null; float bd = 1e9f;
            foreach (var r in list) if (!r.dead && r.kind == "res" && r.key == key) { float d = Hypot(r.x - x, r.y - y); if (d < bd) { bd = d; best = r; } }
            return bd < 30 ? best : null;
        }

        // buildings ---------------------------------------------------------
        void UpdateBldg(Ent b, float dt)
        {
            b.builders = 0;
            if (b.hitFlash > 0) b.hitFlash -= dt;
            if (!b.built) return;
            if (b.cd > 0) b.cd -= dt;
            var atk = b.b.attack;
            if (atk != null)
            {
                float rng = atk.range + (HasUpg(b, "scope") ? 2 : 0) + 0.5f * (b.level - 1);
                var t = Get(b.tgt);
                if (t == null || DistTo(b, t) > rng + b.size / 2f)
                {
                    b.acquireT -= dt;
                    if (b.acquireT <= 0) { b.acquireT = 0.5f; t = FindTarget(b, rng + b.size / 2f); b.tgt = t?.id ?? 0; }
                }
                if (t != null && b.cd <= 0 && Hypot(t.x - b.x, t.y - b.y) <= rng + b.size / 2f)
                {
                    b.cd = atk.cd * (HasUpg(b, "ballistae") ? 0.5f : 1);
                    float bm = (1 + 0.2f * (b.level - 1)) * (HasUpg(b, "lens") ? 1.4f : 1);
                    float dist = Hypot(t.x - b.x, t.y - b.y);
                    projs.Add(new Proj { x = b.x, y = b.y, z = 2, sx = b.x, sy = b.y, tx = t.x, ty = t.y, tgt = t.id, speed = 14, dur = dist / 14, atk = atk, owner = b.owner, kind = atk.proj ?? "arrow", mult = (1 + players[b.owner].dmgBonus) * bm, src = b.id });
                }
            }
            if (b.b.super_ != null)
            {
                b.charge = Math.Min(Data.SUPER_CHARGE, b.charge + dt * (HasUpg(b, "capacitor") ? 1.3f : 1));
                if (b.charge >= Data.SUPER_CHARGE && !b.readyAnn) { b.readyAnn = true; Emit("superready", new Ev { owner = b.owner, key = b.key }); }
                if (b.charge < Data.SUPER_CHARGE) b.readyAnn = false;
            }
            var q = b.prod;
            if (q.Count > 0)
            {
                var item = q[0]; var p = players[b.owner];
                float speed = p.ai ? (difficulty == "hard" ? 1.25f : difficulty == "easy" ? 0.8f : 1) : 1;
                item.t += dt * speed * (1 + 0.2f * (b.level - 1)) * (HasUpg(b, "bellows") ? 1.35f : 1);
                if (item.t >= item.total)
                {
                    if (item.key == "lvl" || item.key.StartsWith("upg:") || item.key.StartsWith("res:")) { q.RemoveAt(0); FinishImprove(b, item.key); }
                    else if (item.key.StartsWith("tier"))
                    {
                        p.tier = item.key == "tier2" ? 2 : 3; q.RemoveAt(0);
                        Emit("tier", new Ev { owner = b.owner, tier = p.tier });
                        fx.Add(new Fx { kind = "nova", x = b.x, y = b.y, life = 1.5f, r = 8, c = p.faction == 'L' ? "#ffd27a" : "#a070ff" });
                    }
                    else
                    {
                        var u = Data.UNITS[item.key];
                        var pos = SpawnPos(b, u.domain);
                        if (pos == null) return;
                        q.RemoveAt(0);
                        var e = SpawnUnit(b.owner, item.key, pos.Value.x, pos.Value.y);
                        p.stats.trained++;
                        if (HasUpg(b, "drill") && !u.worker) { e.rank = 1; e.xp = 2; e.maxHp *= 1.12f; e.hp = e.maxHp; }
                        if (HasUpg(b, "winches") && u.domain == Domain.Air) e.spdMult = 1.2f;
                        if (b.hasRally)
                        {
                            if (u.worker)
                            {
                                int ti = TileOf(b.rallyX, b.rallyY);
                                var res = list.FirstOrDefault(r => !r.dead && r.kind == "res" && Hypot(r.x - b.rallyX, r.y - b.rallyY) < 1);
                                if (res != null) e.order = new Order("gather") { target = res.id };
                                else if (trees[ti] > 0) e.order = new Order("gather") { tile = ti };
                                else e.order = new Order("move") { x = b.rallyX, y = b.rallyY };
                            }
                            else e.order = new Order("amove") { x = b.rallyX + (Rand() - 0.5f) * 2, y = b.rallyY + (Rand() - 0.5f) * 2 };
                        }
                        else if (u.worker && Rule(e, "idle") != "wait") AutoGather(e);
                        if (b.owner == human) Emit("trained", new Ev { key = item.key });
                        if (u.hero) Emit("heroready", new Ev { owner = b.owner, key = item.key });
                    }
                }
            }
        }
        P2? SpawnPos(Ent b, Domain dom)
        {
            var pass = PassFor(dom);
            for (int r = 0; r < 8; r++)
            {
                int x0 = b.tx - 1 - r, y0 = b.ty - 1 - r, s = b.size + 1 + r * 2;
                for (int k = 0; k <= s; k++)
                {
                    int[,] cand = { { x0 + k, y0 + s }, { x0 + s, y0 + k }, { x0 + k, y0 }, { x0, y0 + k } };
                    for (int c = 0; c < 4; c++) { int x = cand[c, 0], y = cand[c, 1]; if (InMap(x, y) && pass(y * N + x)) return new P2(x + 0.5f, y + 0.5f); }
                }
            }
            return null;
        }

        // projectiles -------------------------------------------------------
        void UpdateProjs(float dt)
        {
            for (int i = projs.Count - 1; i >= 0; i--)
            {
                var p = projs[i]; p.t += dt;
                var t = Get(p.tgt);
                bool homing = !(p.kind == "shell" || p.kind == "skull" || p.kind == "bomb");
                if (t != null && homing) { p.tx = t.x; p.ty = t.y; }
                float k = Math.Min(1, p.t / p.dur);
                p.x = p.sx + (p.tx - p.sx) * k; p.y = p.sy + (p.ty - p.sy) * k;
                float arc = p.kind == "shell" || p.kind == "skull" ? 3 : p.kind == "arrow" ? 0.8f : 0;
                float tz = t != null ? t.z : 0;
                p.z = (p.kind == "bomb" ? 1 - k : 0.6f * (1 - k) + tz * k) + MathF.Sin(k * MathF.PI) * arc;
                if (k >= 1)
                {
                    projs.RemoveAt(i);
                    if (p.atk.splash > 0) Splash(p.tx, p.ty, p.atk, p.owner, p.mult, p.src);
                    else if (t != null) { Damage(t, p.atk.dmg * p.mult, p.atk.type, p.owner, p.src); fx.Add(new Fx { kind = "spark", x = t.x, y = t.y, life = 0.25f, c = p.kind == "spit" || p.kind == "voidbolt" ? "#7dffb0" : "#ffd27a", z = t.z }); }
                    if (p.kind == "firebolt" && rng.Next() < 0.05) IgniteNear(p.tx, p.ty, 0.8f);
                }
            }
        }

        // zones (abilities, superweapons, weather) ------------------------------
        void UpdateZones(float dt)
        {
            for (int i = zones.Count - 1; i >= 0; i--)
            {
                var z = zones[i]; z.t += dt;
                if (z.kind == "shield") { var s = Get(z.src); if (s == null) z.t = z.life; else { z.x = s.x; z.y = s.y; } }
                else if (z.kind == "swallow")
                {
                    z.tick -= dt;
                    if (z.tick <= 0) { z.tick = 0.5f; Near(z.x, z.y, z.r, e => { if (IsEnemy(e.owner, z.owner) && Hypot(e.x - z.x, e.y - z.y) < z.r && e.kind == "unit") Damage(e, 9, "magic", z.owner, 0, true); }); }
                }
                else if (z.kind == "lance" && z.t > z.delay)
                {
                    z.tick -= dt;
                    if (z.tick <= 0 && z.t < z.delay + 4)
                    {
                        z.tick = 0.5f; shake = Math.Max(shake, 14);
                        Near(z.x, z.y, z.r + 2, e => { if (e.owner != z.owner && e.owner != -1) { float d = e.kind == "bldg" ? DistPoint(e, z.x, z.y) : Hypot(e.x - z.x, e.y - z.y); if (d < z.r) Damage(e, 160, "siege", z.owner, 0, false); } });
                        for (int k = 0; k < 4; k++) IgniteNear(z.x + (Rand() - 0.5f) * z.r * 2, z.y + (Rand() - 0.5f) * z.r * 2, 1);
                        fx.Add(new Fx { kind = "boom", x = z.x + (Rand() - 0.5f) * 3, y = z.y + (Rand() - 0.5f) * 3, life = 0.8f, r = 2.5f });
                        Sfx("lance", z.x, z.y);
                    }
                }
                else if (z.kind == "vortex" && z.t > z.delay)
                {
                    z.tick -= dt;
                    Near(z.x, z.y, z.r + 3, e =>
                    {
                        if (e.kind != "unit" || e.owner == z.owner || e.key == "leviathan") return;
                        float d = Hypot(e.x - z.x, e.y - z.y); if (d > z.r + 2 || d < 0.2f) return;
                        float pull = 2.2f * dt; Nudge(e, (z.x - e.x) / d * pull, (z.y - e.y) / d * pull); e.slowT = 0.5f;
                    });
                    if (z.tick <= 0)
                    {
                        z.tick = 0.5f;
                        Near(z.x, z.y, z.r, e => { if (e.owner != z.owner && e.owner != -1) { float d = e.kind == "bldg" ? DistPoint(e, z.x, z.y) : Hypot(e.x - z.x, e.y - z.y); if (d < z.r) Damage(e, e.kind == "bldg" ? 45 : 40, "magic", z.owner, 0, false); } });
                    }
                    if (z.t >= z.life - dt && !z.boomed)
                    {
                        z.boomed = true; shake = 16;
                        Near(z.x, z.y, 4, e => { if (e.owner != z.owner && e.owner != -1) Damage(e, 300, "magic", z.owner, 0); });
                        fx.Add(new Fx { kind = "nova", x = z.x, y = z.y, life = 1.2f, r = 6, c = "#b070ff" });
                        Sfx("vortexboom", z.x, z.y);
                    }
                }
                else if (z.kind == "lightning" && !z.hit)
                {
                    z.hit = true; shake = Math.Max(shake, 4);
                    Near(z.x, z.y, 2.5f, e => { if (e.owner != -1 && Hypot(e.x - z.x, e.y - z.y) < 1.8f) Damage(e, 90, "magic", -1, 0); });
                    if (rng.Next() < 0.7) IgniteNear(z.x, z.y, 1);
                    Sfx("thunder", z.x, z.y);
                }
                else if (z.kind == "meteor" && z.t > z.delay && !z.hit)
                {
                    z.hit = true; shake = Math.Max(shake, 8);
                    Near(z.x, z.y, 3.5f, e => { if (e.owner != -1 && Hypot(e.x - z.x, e.y - z.y) < 2.5f) Damage(e, 200, "siege", -1, 0); });
                    IgniteNear(z.x, z.y, 2);
                    fx.Add(new Fx { kind = "boom", x = z.x, y = z.y, life = 1, r = 3 });
                    Sfx("boom", z.x, z.y);
                    int ti = TileOf(z.x, z.y);
                    if (terrain[ti] != T_WATER && terrain[ti] != T_ROCK && occ[ti] == 0)
                    {
                        var e = AddEnt(new Ent { kind = "res", owner = -1, key = "seep", x = MathF.Floor(z.x) + 0.5f, y = MathF.Floor(z.y) + 0.5f, hp = 1, maxHp = 1, amount = 500, star = true });
                        occ[ti] = e.id; trees[ti] = 0;
                    }
                }
                if (z.t >= z.life) { zones.RemoveAt(i); lightTimer = Math.Min(lightTimer, 0.05f); }
            }
        }

        // fire -----------------------------------------------------------------
        public void IgniteNear(float x, float y, float r)
        {
            for (int ty = (int)MathF.Floor(y - r); ty <= y + r; ty++) for (int tx = (int)MathF.Floor(x - r); tx <= x + r; tx++)
                {
                    if (!InMap(tx, ty)) continue; int i = ty * N + tx;
                    if (trees[i] > 0 && fire[i] <= 0 && firebreak[i] <= 0) { fire[i] = 1; burning.Add(i); }
                }
        }
        static readonly int[] FOX = { 1, -1, 0, 0, 1, -1, 1, -1 }, FOY = { 0, 0, 1, -1, 1, -1, -1, 1 };
        readonly List<int> burnTmp = new(); readonly List<int> burnAdd = new();
        void UpdateFire(float dt)
        {
            if (burning.Count == 0) return;
            bool raining = ev?.kind == "storm";
            float spread = (mut.wildfire ? 0.12f : 0.025f) * (raining ? 0.3f : 1);
            burnAdd.Clear(); burnTmp.Clear(); burnTmp.AddRange(burning);
            foreach (var i in burnTmp)
            {
                trees[i] -= dt * 9;
                fire[i] += dt;
                if (Rand() < dt * 2)
                {
                    int x = i % N, y = i / N;
                    for (int k = 0; k < 8; k++)
                    {
                        int ox = FOX[k], oy = FOY[k];
                        int nx = x + ox, ny = y + oy; if (!InMap(nx, ny)) continue; int j = ny * N + nx;
                        if (firebreak[j] > 0 || (ox != 0 && oy != 0 && (firebreak[y * N + nx] > 0 || firebreak[ny * N + x] > 0))) continue;
                        if (trees[j] > 0 && fire[j] <= 0 && Rand() < spread) burnAdd.Add(j);
                    }
                }
                if (raining && Rand() < dt * 0.25f) { fire[i] = 0; burning.Remove(i); burnt[i] = 1; continue; }
                if (trees[i] <= 0) { trees[i] = 0; fire[i] = 0; burning.Remove(i); burnt[i] = 1; Emit("treefell", new Ev { tile = i }); }
            }
            foreach (var j in burnAdd) { fire[j] = 0.01f; burning.Add(j); }
            if (Rand() < dt * 2)
            {
                for (int k = 0; k < list.Count; k++)
                {
                    var e = list[k];
                    if (e.dead || e.kind != "unit" || e.u.domain == Domain.Air) continue;
                    int x = (int)MathF.Floor(e.x), y = (int)MathF.Floor(e.y);
                    bool hot = false;
                    for (int q = -1; q < 4 && !hot; q++)
                    {
                        int ox = q == -1 ? 0 : FOX[q], oy = q == -1 ? 0 : FOY[q];
                        if (InMap(x + ox, y + oy) && fire[(y + oy) * N + x + ox] > 0) hot = true;
                    }
                    if (hot)
                    {
                        Damage(e, 3, "fire", -1, 0, true);
                        if (!e.dead && e.u.worker && e.order.type == "gather" && e.order.tile != 0) { int nt = FindNearestTree(x, y, 14, e.order.tile, e.owner); if (nt >= 0) { e.order.tile = nt; e.path = null; } }
                    }
                }
            }
        }

        // world events ------------------------------------------------------------
        static readonly Dictionary<string, string> EV_NAMES = new() { ["eclipse"] = "Blood Eclipse", ["storm"] = "Thunderstorm", ["aurora"] = "Aurora of Dawn", ["fog"] = "Creeping Fog", ["starfall"] = "Starfall" };
        void UpdateEvents(float dt)
        {
            if (ev != null)
            {
                ev.t += dt;
                if (ev.kind == "storm")
                {
                    lightningT -= dt;
                    if (lightningT <= 0)
                    {
                        lightningT = (mut.wildfire ? 1.5f : 2.5f) + Rand() * 3;
                        float x = 10 + Rand() * (N - 20), y = 10 + Rand() * (N - 20);
                        if (Rand() < 0.5f) { var cand = list.Where(e => !e.dead && e.kind == "unit").ToList(); if (cand.Count > 0) { var c = cand[(int)(Rand() * cand.Count) % cand.Count]; x = c.x + (Rand() - 0.5f) * 6; y = c.y + (Rand() - 0.5f) * 6; } }
                        zones.Add(new Zone { kind = "lightning", x = x, y = y, r = 2, life = 0.6f, owner = -1 });
                        fx.Add(new Fx { kind = "bolt", x = x, y = y, life = 0.35f });
                    }
                }
                if (ev.t >= ev.life) { Emit("eventend", new Ev { ev = ev }); ev = null; nextEventT = time + (mut.chaosWeather ? 60 : 150) + Rand() * 60; lightTimer = 0; }
            }
            else if (time >= nextEventT - 10 && !warned)
            {
                warned = true; Emit("eventwarn", new Ev { kind = eventOrder[eventIdx % eventOrder.Length] });
            }
            else if (time >= nextEventT)
            {
                warned = false;
                string kind = eventOrder[eventIdx++ % eventOrder.Length];
                ev = new WorldEvent { name = EV_NAMES[kind], kind = kind, life = kind == "storm" ? 70 : 60 };
                lightningT = 3;
                Emit("eventstart", new Ev { ev = ev, kind = kind });
                lightTimer = 0;
            }
            if (!leviathanSpawned && time >= 15 * 60)
            {
                leviathanSpawned = true;
                int best = -1; float bd = 1e9f;
                for (int i = N; i < N * N - N; i++) if (terrain[i] == T_WATER) { int x = i % N, y = i / N; float d = -Math.Min(Hypot(x - starts[0].x, y - starts[0].y), Hypot(x - starts[1].x, y - starts[1].y)) + (terrain[i - 1] == T_WATER && terrain[i + 1] == T_WATER && terrain[i - N] == T_WATER && terrain[i + N] == T_WATER ? 0 : 50); if (d < bd) { bd = d; best = i; } }
                if (best >= 0)
                {
                    var lv = SpawnUnit(2, "leviathan", best % N + 0.5f, best / N + 0.5f);
                    lv.hasHome = true; lv.homeX = lv.x; lv.homeY = lv.y;
                    Emit("leviathan", new Ev { x = lv.x, y = lv.y });
                    fx.Add(new Fx { kind = "splash", x = lv.x, y = lv.y, life = 2, r = 4 });
                }
            }
            else if (!leviathanSpawned && time >= 15 * 60 - 30 && !levWarn) { levWarn = true; Emit("leviathanwarn"); }
            if (mut.meteors || ev?.kind == "starfall")
            {
                meteorT -= dt * (ev?.kind == "starfall" ? 3 : 1);
                if (meteorT <= 0)
                {
                    meteorT = 30 + Rand() * 20;
                    Emit("meteors");
                    for (int k = 0; k < 4; k++)
                    {
                        float x = 8 + Rand() * (N - 16), y = 8 + Rand() * (N - 16);
                        zones.Add(new Zone { kind = "meteor", x = x, y = y, r = 2.5f, life = 4 + k, owner = -1, delay = 2.5f + k * 0.7f });
                    }
                }
            }
        }
        void UpdateLeviathan(Ent e, float dt)
        {
            var atk = e.u.attack;
            e.acquireT -= dt;
            if (e.acquireT <= 0)
            {
                e.acquireT = 0.8f;
                Ent best = null; float bd = 1e9f;
                Near(e.x, e.y, 10, t => { if (t.owner >= 0 && t.owner < 2) { float d = DistTo(e, t); if (d < 9 && d < bd) { bd = d; best = t; } } });
                e.tgt = best?.id ?? 0;
            }
            var tg = Get(e.tgt);
            if (tg != null)
            {
                float d = DistTo(e, tg);
                if (d <= atk.range + 1) { if (e.cd <= 0) { Attack(e, tg, atk); fx.Add(new Fx { kind = "splash", x = tg.x, y = tg.y, life = 0.8f, r = 1.5f }); } }
                else MoveTo(e, tg.x, tg.y, dt);
                return;
            }
            if (e.order.x == 0 || MoveTo(e, e.order.x, e.order.y, dt))
            {
                for (int k = 0; k < 30; k++)
                {
                    float x = Rand() * N, y = Rand() * N; int i = TileOf(x, y);
                    if (terrain[i] == T_WATER && (!e.hasHome || Hypot(x - e.homeX, y - e.homeY) < 40)) { e.order = new Order("move") { x = x, y = y }; e.path = null; break; }
                }
            }
        }
        public void UpdateFx(float dt)
        {
            for (int i = fx.Count - 1; i >= 0; i--) { var f = fx[i]; f.t += dt; if (f.t >= f.life) fx.RemoveAt(i); }
            shake *= MathF.Pow(0.02f, dt);
        }

        static List<P2> Formation(int n)
        {
            var o = new List<P2>();
            if (n == 1) { o.Add(new P2(0, 0)); return o; }
            int cols = (int)MathF.Ceiling(MathF.Sqrt(n)); float sp = 0.85f;
            int rows = (int)MathF.Ceiling(n / (float)cols);
            for (int k = 0; k < n; k++) { int r = k / cols, c = k % cols; o.Add(new P2((c - (cols - 1) / 2f) * sp, (r - (rows - 1) / 2f) * sp)); }
            return o;
        }
    }
}
