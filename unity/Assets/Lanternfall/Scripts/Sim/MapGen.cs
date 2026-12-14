// Map generation: 2-player rotationally symmetric island world with a central sea strip.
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
    }

    public class MapObj { public string kind; public float x, y; public int amount; public int guards; }

    public class GenMap
    {
        public byte[] terrain; public float[] trees; public byte[] deco; public float[] height;
        public (int x, int y)[] starts; public List<MapObj> objs;
    }

    public static class MapGen
    {
        public const int N = 128;
        public const byte T_GRASS = 0, T_DIRT = 1, T_WATER = 2, T_ROCK = 3, T_SAND = 4, T_MARSH = 5, T_SHALLOW = 6;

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

        public static GenMap Generate(int seed)
        {
            var rng = new RNG((uint)seed);
            var terrain = new byte[N * N]; var trees = new float[N * N]; var deco = new byte[N * N];
            var h1 = Fbm(rng, N, new[] { 32, 16, 8, 4 }, new[] { 1f, 0.6f, 0.3f, 0.15f });
            var forest = Fbm(rng, N, new[] { 16, 8, 4 }, new[] { 1f, 0.6f, 0.3f });
            var rock = Fbm(rng, N, new[] { 12, 6 }, new[] { 1f, 0.5f });
            var wet = Fbm(rng, N, new[] { 20, 10 }, new[] { 1f, 0.5f });
            var height = new float[N * N];
            var starts = new[] { (20, 20), (N - 21, N - 21) };
            var fords = new[] { 0.5f, 0.2f, 0.8f };
            for (int y = 0; y < N; y++) for (int x = 0; x < N; x++)
            {
                int i = y * N + x;
                float d = (x + y - (N - 1)) / 1.41421356f;
                float h = h1[i] - 0.5f;
                float along = (x - y + N) / (2f * N);
                float strait = Math.Abs(d) - 8 - 2.5f * (float)Math.Sin(along * 17);
                float v = Math.Min(strait * 0.06f + h * 0.5f, strait < 0 ? -0.05f : 1);
                foreach (var f in fords) { float fd = Math.Abs(along - f) * N; if (fd < 3.5f && v < 0) v = -0.01f; }
                if (h < -0.24f) v = Math.Min(v, -0.1f);
                float corner = Hypot(x - (N - 1), y) / N;
                float corner2 = Hypot(x, y - (N - 1)) / N;
                if (corner < 0.22f || corner2 < 0.22f) v = Math.Min(v, (Math.Min(corner, corner2) - 0.22f) * 2);
                height[i] = v;
            }
            for (int y = 0; y < N; y++) for (int x = 0; x < N; x++)
            {
                if (x + y > N - 1 || (x + y == N - 1 && x > y))
                {
                    int j = (N - 1 - y) * N + (N - 1 - x), i = y * N + x;
                    height[i] = height[j]; h1[i] = h1[j]; forest[i] = forest[j]; rock[i] = rock[j]; wet[i] = wet[j];
                }
            }
            for (int i = 0; i < N * N; i++)
            {
                int x = i % N, y = i / N; float v = height[i];
                byte t = T_GRASS;
                if (v < -0.035f) t = T_WATER; else if (v < 0) t = T_SHALLOW; else if (v < 0.03f) t = T_SAND;
                else
                {
                    if (rock[i] > 0.68f && v > 0.06f) t = T_ROCK;
                    else if (wet[i] > 0.66f) t = T_MARSH;
                    else if (h1[i] > 0.62f) t = T_DIRT;
                }
                if (x == 0 || y == 0 || x == N - 1 || y == N - 1) { if (t != T_WATER && t != T_SHALLOW) t = T_ROCK; }
                terrain[i] = t;
                if ((t == T_GRASS || t == T_DIRT || t == T_MARSH) && forest[i] > 0.58f) trees[i] = 120 + forest[i] * 80;
                deco[i] = (byte)Math.Floor(rng.Next() * 256);
            }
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
            foreach (var (s, sign) in new[] { (starts[0], 1), (starts[1], -1) })
            {
                float cx = s.Item1 + sign * 9, cy = s.Item2 - sign * 1;
                for (int k = 0; k < 80; k++)
                {
                    for (int oy = -1; oy <= 1; oy++) for (int ox = -1; ox <= 1; ox++)
                    {
                        int ii = ((int)Math.Round(cy) + oy) * N + (int)Math.Round(cx) + ox;
                        if (ii >= 0 && ii < N * N) { terrain[ii] = T_WATER; trees[ii] = 0; }
                    }
                    if (Math.Abs(cx + cy - (N - 1)) < 7) break;
                    cx += sign * 0.7f; cy += sign * 0.7f;
                }
            }
            float mid = (N - 1) / 2f;
            void Pair(string kind, float x, float y, int amount = 0, int guards = 0)
            {
                objs.Add(new MapObj { kind = kind, x = x, y = y, amount = amount, guards = guards });
                objs.Add(new MapObj { kind = kind, x = N - 1 - x, y = N - 1 - y, amount = amount, guards = guards });
            }
            MakeIsland(terrain, trees, mid, mid, 4);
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
                if (o.kind == "wreck") { o.x = (float)Math.Round(o.x); o.y = (float)Math.Round(o.y); EnsureWater(terrain, trees, (int)o.x, (int)o.y); }
                else if (o.kind != "lighthouse" || o.x != mid) ClearArea(terrain, trees, o.x, o.y, o.kind == "seep" ? 1.5f : 3, true);
            }
            return new GenMap { terrain = terrain, trees = trees, deco = deco, height = height, starts = starts, objs = objs };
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
