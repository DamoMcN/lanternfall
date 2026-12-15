// Map generation: 2-player rotationally symmetric worlds in five layouts (strait, rivers, lakes, isles, highlands).
// Ported from src/map.ts. Same seed gives the same map as the browser version.
using System;
using System.Collections.Generic;

namespace Lanternfall.Sim
{
    public class RNG
    {
        uint s;
        public RNG(uint seed) { s = seed == 0 ? 1u : seed; }
        public double Next()
        {
            unchecked
            {
                uint t = s += 0x6D2B79F5u;
                t = (t ^ (t >> 15)) * (t | 1u);
                t ^= t + (t ^ (t >> 7)) * (t | 61u);
                return (t ^ (t >> 14)) / 4294967296.0;
            }
        }
        public float NextF() => (float)Next();
        public float Range(float a, float b) => a + (b - a) * NextF();
        public int Int(int a, int b) => (int)Math.Floor(a + (b + 1 - a) * Next());
    }

    public class MapObj { public string kind; public float x, y; public int amount; public int guards; }

    public class GenMap
    {
        public byte[] terrain; public float[] trees; public byte[] deco; public float[] height;
        public (int x, int y)[] starts; public List<MapObj> objs; public string layout;
    }

    public static class MapGen
    {
        public const int N = 128;
        public const byte T_GRASS = 0, T_DIRT = 1, T_WATER = 2, T_ROCK = 3, T_SAND = 4, T_MARSH = 5, T_SHALLOW = 6, T_BRIDGE = 7;

        static float[] ValueNoise(RNG rng, int size, int cell)
        {
            int g = (int)Math.Ceiling(size / (double)cell) + 2;
            var grid = new float[g * g];
            for (int i = 0; i < grid.Length; i++) grid[i] = rng.NextF();
            var o = new float[size * size];
            for (int y = 0; y < size; y++) for (int x = 0; x < size; x++)
            {
                float fx = x / (float)cell, fy = y / (float)cell; int ix = (int)Math.Floor(fx), iy = (int)Math.Floor(fy);
                float tx = fx - ix, ty = fy - iy;
                float sx = tx * tx * (3 - 2 * tx), sy = ty * ty * (3 - 2 * ty);
                float a = grid[iy * g + ix], b = grid[iy * g + ix + 1], c = grid[(iy + 1) * g + ix], d = grid[(iy + 1) * g + ix + 1];
                o[y * size + x] = a + (b - a) * sx + (c - a) * sy + (a - b - c + d) * sx * sy;
            }
            return o;
        }

        static float[] Fbm(RNG rng, int size, int[] cells, float[] weights)
        {
            var o = new float[size * size]; float wsum = 0;
            for (int ci = 0; ci < cells.Length; ci++)
            {
                var n = ValueNoise(rng, size, cells[ci]); float w = weights[ci]; wsum += w;
                for (int k = 0; k < o.Length; k++) o[k] += n[k] * w;
            }
            for (int k = 0; k < o.Length; k++) o[k] /= wsum;
            return o;
        }

        static float Hypot(float a, float b) => (float)Math.Sqrt(a * a + b * b);

        public static readonly string[] LayoutKeys = { "strait", "rivers", "lakes", "isles", "highlands" };
        public static readonly string[] LayoutNames = { "The Strait", "Crossed Rivers", "Lakelands", "Shattered Isles", "Dry Highlands" };
        public static string LayoutName(string key) { int i = Array.IndexOf(LayoutKeys, key); return i >= 0 ? LayoutNames[i] : "Random"; }

        // Every map is 180-degree rotationally symmetric so both sides are fair. The layout picks where the
        // water goes; the seed also turns and flips the whole map, so bases land in different corners.
        public static GenMap Generate(int seed, string layoutPick = "random")
        {
            var rng = new RNG((uint)seed);
            string layout = Array.IndexOf(LayoutKeys, layoutPick) >= 0 ? layoutPick : LayoutKeys[(int)Math.Floor(rng.Next() * LayoutKeys.Length)];
            var terrain = new byte[N * N]; var trees = new float[N * N]; var deco = new byte[N * N];
            var h1 = Fbm(rng, N, new[] { 32, 16, 8, 4 }, new[] { 1f, 0.6f, 0.3f, 0.15f });
            var forest = Fbm(rng, N, new[] { 16, 8, 4 }, new[] { 1f, 0.6f, 0.3f });
            var rock = Fbm(rng, N, new[] { 12, 6 }, new[] { 1f, 0.5f });
            var wet = Fbm(rng, N, new[] { 20, 10 }, new[] { 1f, 0.5f });
            var height = new float[N * N];
            int j0 = rng.Int(-4, 4), j2 = rng.Int(-4, 4);
            var starts = new[] { (20 + j0, 20 + j2), (N - 21 - j0, N - 21 - j2) };
            float mid = (N - 1) / 2f;
            var s0 = starts[0]; var s1 = starts[1];
            float DistBase(float x, float y) => Math.Min(Hypot(x - s0.Item1, y - s0.Item2), Hypot(x - s1.Item1, y - s1.Item2));
            var riv = new float[N * N]; for (int i = 0; i < riv.Length; i++) riv[i] = 99;
            void StampPath(float x, float y, float tx, float ty, float wig)
            {
                float a; float ph = rng.Range(0, 6), fq = rng.Range(0.05f, 0.12f);
                for (int k = 0; k < 260; k++)
                {
                    float want = (float)Math.Atan2(ty - y, tx - x); a = want + (float)Math.Sin(k * fq + ph) * wig;
                    x += (float)Math.Cos(a); y += (float)Math.Sin(a);
                    for (int oy = -6; oy <= 6; oy++) for (int ox = -6; ox <= 6; ox++)
                        {
                            int xx = (int)Math.Round(x) + ox, yy = (int)Math.Round(y) + oy; if (xx < 0 || yy < 0 || xx >= N || yy >= N) continue;
                            float d = Hypot(ox, oy); int i = yy * N + xx; if (d < riv[i]) riv[i] = d;
                        }
                    if (Hypot(tx - x, ty - y) < 1.5f) break;
                }
            }
            float W = rng.Range(5, 11), amp = rng.Range(1, 5), fqP = rng.Range(8, 24), lakeT = rng.Range(-0.3f, -0.2f);
            bool corners = rng.Next() < 0.6; float cornerR = rng.Range(0.14f, 0.26f), centreLake = rng.Range(5, 13), rivW = rng.Range(1.8f, 3.4f);
            var lakes = new List<(float x, float y, float r)>(); float sea = rng.Range(0.02f, 0.07f);
            if (layout == "rivers")
            {
                int n = rng.Int(1, 2);
                for (int k = 0; k < n; k++) { bool ex = rng.Next() < 0.5; float e = rng.Range(45, 120); StampPath(ex ? e : 0, ex ? 0 : e, mid, mid, rng.Range(0.5f, 1.1f)); }
            }
            else if (layout == "highlands")
            {
                float e = rng.Range(40, 100); StampPath(e, 0, mid, mid, rng.Range(0.6f, 1.2f)); rivW = rng.Range(2.4f, 3.2f);
            }
            else if (layout == "lakes")
            {
                int n = rng.Int(2, 4);
                for (int k = 0; k < 40 && lakes.Count < n; k++)
                {
                    float x = rng.Range(10, N - 10), y = rng.Range(10, N - 10), r = rng.Range(7, 15);
                    if (x + y > N - 1) continue; if (DistBase(x, y) < r + 14) continue;
                    lakes.Add((x, y, r));
                }
                if (rng.Next() < 0.6 && lakes.Count > 0) { var l = lakes[0]; StampPath(l.x, l.y, mid, mid, 0.8f); rivW = rng.Range(1.6f, 2.6f); }
            }
            for (int y = 0; y < N; y++) for (int x = 0; x < N; x++)
                {
                    int i = y * N + x; float h = h1[i] - 0.5f;
                    float d = (x + y - (N - 1)) / 1.41421356f; float along = (x - y + N) / (2f * N);
                    float v = 0.2f + h * 0.5f;
                    if (layout == "strait")
                    {
                        float st = Math.Abs(d) - W - amp * (float)Math.Sin(along * fqP);
                        v = Math.Min(st * 0.06f + h * 0.5f, st < 0 ? -0.05f : 1);
                        if (h < lakeT) v = Math.Min(v, -0.1f);
                    }
                    else if (layout == "rivers" || layout == "highlands" || layout == "lakes")
                    {
                        if (riv[i] < 99) v = Math.Min(v, (riv[i] - rivW) * 0.05f);
                        if (layout == "rivers") { float cd = Hypot(x - mid, y - mid) - centreLake + h * 10; v = Math.Min(v, cd * 0.04f); }
                        if (layout == "lakes") foreach (var l in lakes) { float ld = Hypot(x - l.x, y - l.y) / l.r - 1 + h * 1.3f; v = Math.Min(v, ld * 0.5f); }
                        if (h < (layout == "highlands" ? -0.3f : lakeT)) v = Math.Min(v, -0.1f);
                    }
                    else if (layout == "isles")
                        v = h * 1.1f + sea + Math.Max(0, 1 - DistBase(x, y) / 30) * 0.35f - (Math.Abs(d) < 10 ? 0.08f : 0);
                    if (corners && layout != "isles")
                    {
                        float c1 = Hypot(x - (N - 1), y) / N, c2 = Hypot(x, y - (N - 1)) / N;
                        if (c1 < cornerR || c2 < cornerR) v = Math.Min(v, (Math.Min(c1, c2) - cornerR) * 2);
                    }
                    height[i] = v;
                }
            for (int y = 0; y < N; y++) for (int x = 0; x < N; x++)
                {
                    if (x + y > N - 1 || (x + y == N - 1 && x > y))
                    {
                        int jj = (N - 1 - y) * N + (N - 1 - x), i = y * N + x;
                        height[i] = height[jj]; h1[i] = h1[jj]; forest[i] = forest[jj]; rock[i] = rock[jj]; wet[i] = wet[jj];
                    }
                }
            float rockT = layout == "highlands" ? 0.6f : 0.68f, forestT = layout == "highlands" ? 0.55f : layout == "isles" ? 0.62f : 0.58f;
            for (int i = 0; i < N * N; i++)
            {
                int x = i % N, y = i / N; float v = height[i];
                byte t = T_GRASS;
                if (v < -0.035f) t = T_WATER; else if (v < 0) t = T_SHALLOW; else if (v < 0.03f) t = T_SAND;
                else
                {
                    if (rock[i] > rockT && v > 0.06f) t = T_ROCK;
                    else if (wet[i] > 0.66f) t = T_MARSH;
                    else if (h1[i] > 0.62f) t = T_DIRT;
                }
                if (x == 0 || y == 0 || x == N - 1 || y == N - 1) { if (t != T_WATER && t != T_SHALLOW) t = T_ROCK; }
                terrain[i] = t;
                if ((t == T_GRASS || t == T_DIRT || t == T_MARSH) && forest[i] > forestT) trees[i] = 120 + forest[i] * 80;
                deco[i] = (byte)Math.Floor(rng.Next() * 256);
            }
            int MirrorI(int i) => (N - 1 - i / N) * N + (N - 1 - i % N);
            void SetT(int x, int y, byte t) { if (x < 1 || y < 1 || x >= N - 1 || y >= N - 1) return; int i = y * N + x; terrain[i] = t; trees[i] = 0; int m = MirrorI(i); terrain[m] = t; trees[m] = 0; }
            var objs = new List<MapObj>();
            foreach (var s in starts) ClearArea(terrain, trees, s.Item1, s.Item2, 9, true);
            void BaseFeatures((int x, int y) s, int sign)
            {
                foreach (var (dx, dy) in new[] { (7, -2), (-2, 8), (9, 7) })
                {
                    int qx = s.x + dx * sign, qy = s.y + dy * sign;
                    ClearArea(terrain, trees, qx, qy, 1.5f, true); objs.Add(new MapObj { kind = "seep", x = qx, y = qy, amount = 2500 });
                }
                foreach (var (dx, dy) in new[] { (-8, 2), (3, -9), (-7, -7) }) Grove(terrain, trees, s.x + dx * sign, s.y + dy * sign, 3.5f, rng);
            }
            BaseFeatures(starts[0], 1); BaseFeatures(starts[1], -1);
            // every base needs open water for docks: carve a winding creek to the biggest body of water
            var (compId, biggest) = WaterComponents(terrain);
            if (biggest >= 0)
            {
                int best = -1; float bd = 1e9f;
                for (int i = 0; i < N * N; i++) if (compId[i] == biggest) { float d = Hypot(i % N - s0.Item1, i / N - s0.Item2); if (d < bd) { bd = d; best = i; } }
                if (best >= 0 && bd > 11)
                {
                    int tx = best % N, ty = best / N; float a = (float)Math.Atan2(ty - s0.Item2, tx - s0.Item1);
                    float sx = s0.Item1 + (float)Math.Cos(a) * 9, sy = s0.Item2 + (float)Math.Sin(a) * 9; float L = Hypot(tx - sx, ty - sy);
                    float ph = rng.Range(0, 6), am = Math.Min(6, L / 6);
                    for (int k = 0; k <= L * 1.5f; k++)
                    {
                        float f = k / (L * 1.5f); float off = (float)(Math.Sin(f * Math.PI * 2.5 + ph) * am * Math.Sin(f * Math.PI));
                        float cx = sx + (tx - sx) * f - (float)Math.Sin(a) * off, cy = sy + (ty - sy) * f + (float)Math.Cos(a) * off;
                        for (int oy = -1; oy <= 1; oy++) for (int ox = -1; ox <= 1; ox++) SetT((int)Math.Round(cx) + ox, (int)Math.Round(cy) + oy, T_WATER);
                    }
                }
            }
            // objectives: mirrored pairs, nudged per seed, moved onto land (or water for wrecks)
            void Pair(string kind, float x, float y, int amount = 0, int guards = 0)
            {
                bool wantWater = kind == "wreck";
                var q = FindTile(terrain, x + rng.Range(-7, 7), y + rng.Range(-7, 7), wantWater, 14, starts);
                if (q == null) { if (wantWater) return; q = ((int)Math.Round(x), (int)Math.Round(y)); }
                objs.Add(new MapObj { kind = kind, x = q.Value.x, y = q.Value.y, amount = amount, guards = guards });
                objs.Add(new MapObj { kind = kind, x = N - 1 - q.Value.x, y = N - 1 - q.Value.y, amount = amount, guards = guards });
            }
            bool centreWater = terrain[(int)Math.Round(mid) * N + (int)Math.Round(mid)] == T_WATER;
            if (centreWater || layout == "strait") MakeIsland(terrain, trees, mid, mid, 4);
            objs.Add(new MapObj { kind = "lighthouse", x = mid, y = mid });
            Pair("lighthouse", 30, 70);
            Pair("shrine", 52, 30);
            Pair("cache", 40, 50, guards: 3);
            Pair("cache", 14, 58, guards: 2);
            Pair("cache", 70, 12, guards: 4);
            Pair("wreck", 60, 58);
            Pair("wreck", 100, 14);
            Pair("seep", 36, 36, 3000);
            Pair("seep", 58, 44, 3000);
            Pair("seep", 22, 82, 3000);
            Pair("seep", 84, 22, 3000);
            foreach (var o in objs)
            {
                if (o.kind == "wreck") EnsureWater(terrain, trees, (int)o.x, (int)o.y);
                else if (o.kind != "lighthouse" || o.x != mid) ClearArea(terrain, trees, o.x, o.y, o.kind == "seep" ? 1.5f : 3, true);
            }
            // bridges: walk a few routes between the bases; short water crossings get a bridge, long ones a ford
            var routes = new (float, float)[] { (mid, mid), (mid - rng.Range(18, 34), mid + rng.Range(18, 34)), (mid + rng.Range(18, 34), mid - rng.Range(18, 34)) };
            bool WetT(int x, int y) { var t = terrain[y * N + x]; return t == T_WATER || t == T_SHALLOW; }
            void BridgeRoute(float wx, float wy)
            {
                var pts = new List<(float x, float y)>();
                void Seg(float ax, float ay, float bx, float by) { int L = (int)Math.Ceiling(Hypot(bx - ax, by - ay) * 2); for (int k = 0; k <= L; k++) pts.Add((ax + (bx - ax) * k / L, ay + (by - ay) * k / L)); }
                Seg(s0.Item1, s0.Item2, wx, wy); Seg(wx, wy, s1.Item1, s1.Item2);
                var run = new List<(float x, float y)>(); (float x, float y)? before = null;
                void Flush()
                {
                    if (run.Count == 0) return;
                    var (ax, ay) = run[0]; var (bx, by) = run[run.Count - 1];
                    List<(int, int)> TryAxis(bool horiz)
                    {
                        int dir = Math.Sign(horiz ? bx - ax : by - ay); if (dir == 0) dir = 1;
                        int x = (int)Math.Round(before.HasValue ? before.Value.x : ax), y = (int)Math.Round(before.HasValue ? before.Value.y : ay);
                        var span = new List<(int, int)>(); bool landed = false;
                        for (int k = 0; k < 26; k++)
                        {
                            if (horiz) x += dir; else y += dir;
                            if (x < 1 || y < 1 || x >= N - 1 || y >= N - 1) break;
                            if (!WetT(x, y)) { landed = terrain[y * N + x] != T_ROCK; break; }
                            span.Add((x, y));
                        }
                        if (!landed || span.Count == 0) return null;
                        int across = 0;
                        foreach (var (sx, sy) in span)
                        {
                            bool ok = horiz ? (WetT(sx, Math.Max(0, sy - 2)) && WetT(sx, Math.Min(N - 1, sy + 3))) : (WetT(Math.Max(0, sx - 2), sy) && WetT(Math.Min(N - 1, sx + 3), sy));
                            if (ok) across++;
                        }
                        return across >= span.Count * 0.6f ? span : null;
                    }
                    bool h0 = Math.Abs(bx - ax) >= Math.Abs(by - ay);
                    bool horizB = h0; var spanB = TryAxis(h0); if (spanB == null) { horizB = !h0; spanB = TryAxis(!h0); }
                    if (spanB != null)
                        foreach (var (sx, sy) in spanB) { SetT(sx, sy, T_BRIDGE); if (horizB) { if (WetT(sx, sy + 1)) SetT(sx, sy + 1, T_BRIDGE); } else if (WetT(sx + 1, sy)) SetT(sx + 1, sy, T_BRIDGE); }
                    else
                        foreach (var (rx, ry) in run) for (int o = -1; o <= 1; o++)
                            {
                                int tx2 = (int)Math.Round(horizB ? rx : rx + o), ty2 = (int)Math.Round(horizB ? ry + o : ry);
                                if (terrain[ty2 * N + tx2] == T_WATER) SetT(tx2, ty2, T_SHALLOW);
                            }
                    run.Clear();
                }
                foreach (var (x, y) in pts) { var t = terrain[(int)Math.Round(y) * N + (int)Math.Round(x)]; if (t == T_WATER) run.Add((x, y)); else { Flush(); before = (x, y); } }
                Flush();
            }
            int nRoutes = layout == "highlands" || layout == "isles" ? 3 : rng.Int(1, 3);
            for (int k = 0; k < nRoutes; k++) BridgeRoute(routes[k].Item1, routes[k].Item2);
            for (int k = 0; k < 6 && !GroundLinked(terrain, s0, s1); k++) BridgeRoute(rng.Range(30, 98), rng.Range(30, 98));
            foreach (var s in starts) ClearArea(terrain, trees, s.Item1, s.Item2, 7, true);
            // spin and flip the whole map so bases land in different corners
            int rot = rng.Int(0, 3); bool flip = rng.Next() < 0.5;
            (int, int) Tf(int x, int y) { int a = x, b = y; if (flip) (a, b) = (b, a); for (int k = 0; k < rot; k++) (a, b) = (N - 1 - b, a); return (a, b); }
            T[] Re<T>(T[] arr) { var o = new T[N * N]; for (int y = 0; y < N; y++) for (int x = 0; x < N; x++) { var (a, b) = Tf(x, y); o[b * N + a] = arr[y * N + x]; } return o; }
            (float, float) TfP(float qx, float qy) { int fx = (int)Math.Floor(qx), fy = (int)Math.Floor(qy); var (a, b) = Tf(fx, fy); return (a + (qx - fx), b + (qy - fy)); }
            foreach (var o in objs) { var (nx, ny) = TfP(o.x, o.y); o.x = nx; o.y = ny; }
            var st2 = new (int, int)[2]; for (int k = 0; k < 2; k++) st2[k] = Tf(starts[k].Item1, starts[k].Item2);
            return new GenMap { terrain = Re(terrain), trees = Re(trees), deco = Re(deco), height = Re(height), starts = st2, objs = objs, layout = layout };
        }

        static (int[] id, int biggest) WaterComponents(byte[] terrain)
        {
            var id = new int[N * N]; for (int i = 0; i < id.Length; i++) id[i] = -1;
            int biggest = -1, bsize = 0, cur = 0; var st = new Stack<int>();
            for (int i = 0; i < N * N; i++)
            {
                if (id[i] >= 0 || terrain[i] != T_WATER) continue;
                int size = 0; st.Push(i); id[i] = cur;
                while (st.Count > 0)
                {
                    int k = st.Pop(); size++; int x = k % N, y = k / N;
                    foreach (var (ox, oy) in Dirs4) { int nx = x + ox, ny = y + oy; if (nx < 0 || ny < 0 || nx >= N || ny >= N) continue; int j = ny * N + nx; if (id[j] < 0 && terrain[j] == T_WATER) { id[j] = cur; st.Push(j); } }
                }
                if (size > bsize) { bsize = size; biggest = cur; }
                cur++;
            }
            return (id, bsize > 150 ? biggest : -1);
        }
        static readonly (int, int)[] Dirs4 = { (1, 0), (-1, 0), (0, 1), (0, -1) };
        static bool GroundLinked(byte[] terrain, (int, int) a, (int, int) b)
        {
            var seen = new bool[N * N]; var st = new Stack<int>(); int s = a.Item2 * N + a.Item1; st.Push(s); seen[s] = true; int goal = b.Item2 * N + b.Item1;
            while (st.Count > 0)
            {
                int k = st.Pop(); if (k == goal) return true; int x = k % N, y = k / N;
                foreach (var (ox, oy) in Dirs4)
                {
                    int nx = x + ox, ny = y + oy; if (nx < 0 || ny < 0 || nx >= N || ny >= N) continue; int j = ny * N + nx; var t = terrain[j];
                    if (!seen[j] && t != T_WATER && t != T_ROCK) { seen[j] = true; st.Push(j); }
                }
            }
            return false;
        }
        static (int x, int y)? FindTile(byte[] terrain, float x, float y, bool water, int r, (int, int)[] starts)
        {
            int cx = (int)Math.Round(x), cy = (int)Math.Round(y);
            for (int d = 0; d <= r; d++) for (int oy = -d; oy <= d; oy++) for (int ox = -d; ox <= d; ox++)
                    {
                        if (Math.Max(Math.Abs(ox), Math.Abs(oy)) != d) continue;
                        int tx = cx + ox, ty = cy + oy; if (tx < 4 || ty < 4 || tx >= N - 4 || ty >= N - 4) continue;
                        if (tx + ty >= N - 2) continue; // stay on our half so the mirror doesn't collide
                        bool near = false; foreach (var s in starts) if (Hypot(s.Item1 - tx, s.Item2 - ty) < 13) near = true;
                        if (near) continue;
                        bool ok = true;
                        for (int qy = -1; qy <= 1 && ok; qy++) for (int qx = -1; qx <= 1 && ok; qx++)
                            {
                                var t = terrain[(ty + qy) * N + tx + qx];
                                ok = water ? t == T_WATER : (t != T_WATER && t != T_SHALLOW && t != T_ROCK && t != T_BRIDGE);
                            }
                        if (ok) return (tx, ty);
                    }
            return null;
        }

        static void ClearArea(byte[] terrain, float[] trees, float cx, float cy, float r, bool land)
        {
            for (int y = (int)Math.Floor(cy - r - 1); y <= cy + r + 1; y++) for (int x = (int)Math.Floor(cx - r - 1); x <= cx + r + 1; x++)
            {
                if (x < 1 || y < 1 || x >= N - 1 || y >= N - 1) continue;
                if (Hypot(x - cx, y - cy) > r) continue;
                int i = y * N + x; trees[i] = 0;
                if (land && (terrain[i] == T_WATER || terrain[i] == T_SHALLOW || terrain[i] == T_ROCK)) terrain[i] = T_GRASS;
            }
        }
        static void Grove(byte[] terrain, float[] trees, float cx, float cy, float r, RNG rng)
        {
            for (int y = (int)Math.Floor(cy - r); y <= cy + r; y++) for (int x = (int)Math.Floor(cx - r); x <= cx + r; x++)
            {
                if (x < 1 || y < 1 || x >= N - 1 || y >= N - 1) continue;
                int i = y * N + x;
                if (Hypot(x - cx, y - cy) < r * (0.7f + rng.NextF() * 0.3f) && (terrain[i] == T_GRASS || terrain[i] == T_DIRT)) trees[i] = 150;
            }
        }
        static void MakeIsland(byte[] terrain, float[] trees, float cx, float cy, float r)
        {
            for (int y = (int)Math.Floor(cy - r - 2); y <= cy + r + 2; y++) for (int x = (int)Math.Floor(cx - r - 2); x <= cx + r + 2; x++)
            {
                float d = Hypot(x - cx, y - cy); int i = y * N + x;
                if (d < r) { terrain[i] = d < r - 1.2f ? T_GRASS : T_SAND; trees[i] = 0; }
            }
        }
        static void EnsureWater(byte[] terrain, float[] trees, int cx, int cy)
        {
            for (int y = cy - 1; y <= cy + 1; y++) for (int x = cx - 1; x <= cx + 1; x++) { int i = y * N + x; terrain[i] = T_WATER; trees[i] = 0; }
        }
    }

    public struct P2 { public float x, y; public P2(float x, float y) { this.x = x; this.y = y; } }

    // A* pathfinding on the tile grid with rectangle goals (src/path.ts)
    public static class Pathfinder
    {
        const int N = MapGen.N;
        static readonly float[] gScore = new float[N * N];
        static readonly int[] fromArr = new int[N * N];
        static readonly uint[] stamp = new uint[N * N];
        static readonly uint[] closed = new uint[N * N];
        static uint curStamp = 1;
        static readonly int[] DX = { 1, -1, 0, 0, 1, 1, -1, -1 }, DY = { 0, 0, 1, -1, 1, -1, 1, -1 };

        class Heap
        {
            readonly List<int> a = new(); readonly List<float> f = new();
            public int Count => a.Count;
            public void Push(int i, float fv)
            {
                a.Add(i); f.Add(fv); int k = a.Count - 1;
                while (k > 0) { int p = (k - 1) >> 1; if (f[p] <= f[k]) break; (a[p], a[k]) = (a[k], a[p]); (f[p], f[k]) = (f[k], f[p]); k = p; }
            }
            public int Pop()
            {
                int top = a[0]; int last = a.Count - 1; int la = a[last]; float lf = f[last]; a.RemoveAt(last); f.RemoveAt(last);
                if (a.Count > 0)
                {
                    a[0] = la; f[0] = lf; int k = 0;
                    for (; ; )
                    {
                        int l = 2 * k + 1, r = l + 1, m = k;
                        if (l < a.Count && f[l] < f[m]) m = l; if (r < a.Count && f[r] < f[m]) m = r;
                        if (m == k) break; (a[m], a[k]) = (a[k], a[m]); (f[m], f[k]) = (f[k], f[m]); k = m;
                    }
                }
                return top;
            }
        }

        public static List<P2> FindPath(int sx, int sy, int gx0, int gy0, int gx1, int gy1, int reach, Func<int, bool> pass, int maxExp = 5000)
        {
            sx = Math.Max(0, Math.Min(N - 1, sx)); sy = Math.Max(0, Math.Min(N - 1, sy));
            curStamp++;
            int start = sy * N + sx;
            int DistRect(int x, int y) => Math.Max(Math.Max(Math.Max(gx0 - x, 0), x - gx1), Math.Max(Math.Max(gy0 - y, 0), y - gy1));
            float H(int x, int y) { int dx = Math.Max(Math.Max(gx0 - x, 0), x - gx1), dy = Math.Max(Math.Max(gy0 - y, 0), y - gy1); return Math.Max(dx, dy) + 0.414f * Math.Min(dx, dy); }
            var heap = new Heap();
            stamp[start] = curStamp; gScore[start] = 0; fromArr[start] = -1;
            heap.Push(start, H(sx, sy));
            int best = start; float bestH = H(sx, sy); int exp = 0;
            while (heap.Count > 0)
            {
                int cur = heap.Pop();
                if (closed[cur] == curStamp) continue;
                closed[cur] = curStamp;
                int cx = cur % N, cy = cur / N;
                if (DistRect(cx, cy) <= reach) { best = cur; bestH = 0; break; }
                float hh = H(cx, cy);
                if (hh < bestH) { bestH = hh; best = cur; }
                if (++exp > maxExp) break;
                for (int d = 0; d < 8; d++)
                {
                    int nx = cx + DX[d], ny = cy + DY[d];
                    if (nx < 0 || ny < 0 || nx >= N || ny >= N) continue;
                    int ni = ny * N + nx;
                    if (!pass(ni)) continue;
                    if (d >= 4 && (!pass(cy * N + nx) || !pass(ny * N + cx))) continue;
                    float ng = gScore[cur] + (d >= 4 ? 1.414f : 1f);
                    if (stamp[ni] != curStamp || ng < gScore[ni])
                    {
                        stamp[ni] = curStamp; gScore[ni] = ng; fromArr[ni] = cur;
                        heap.Push(ni, ng + H(nx, ny) * 1.05f);
                    }
                }
            }
            var pts = new List<P2>();
            int c = best;
            while (c != -1 && c != start) { pts.Add(new P2(c % N + 0.5f, c / N + 0.5f)); c = fromArr[c]; }
            pts.Reverse();
            return Smooth(sx + 0.5f, sy + 0.5f, pts, pass);
        }

        static bool LineClear(float x0, float y0, float x1, float y1, Func<int, bool> pass)
        {
            float dist = (float)Math.Sqrt((x1 - x0) * (x1 - x0) + (y1 - y0) * (y1 - y0)); int steps = (int)Math.Ceiling(dist * 3);
            for (int s = 1; s <= steps; s++)
            {
                float t = s / (float)steps; float x = x0 + (x1 - x0) * t, y = y0 + (y1 - y0) * t;
                for (int k = 0; k < 4; k++)
                {
                    float ox = (k & 1) == 0 ? 0.3f : -0.3f, oy = k < 2 ? 0.3f : -0.3f;
                    int tx = (int)Math.Floor(x + ox), ty = (int)Math.Floor(y + oy);
                    if (tx < 0 || ty < 0 || tx >= N || ty >= N || !pass(ty * N + tx)) return false;
                }
            }
            return true;
        }

        static List<P2> Smooth(float sx, float sy, List<P2> pts, Func<int, bool> pass)
        {
            if (pts.Count < 2) return pts;
            var o = new List<P2>(); float ax = sx, ay = sy; int i = 0;
            while (i < pts.Count)
            {
                int j = Math.Min(pts.Count - 1, i + 12);
                while (j > i && !LineClear(ax, ay, pts[j].x, pts[j].y, pass)) j--;
                o.Add(pts[j]); ax = pts[j].x; ay = pts[j].y; i = j + 1;
            }
            return o;
        }
    }
}
