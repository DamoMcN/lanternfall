using System.Collections.Generic;
using Lanternfall.Sim;
using UnityEngine;
using UnityEngine.Rendering;
using static Lanternfall.Sim.MapGen;

namespace Lanternfall.View
{
    /// <summary>Terrain mesh, water, forests and the light/dark/fog overlay painted into the terrain texture.</summary>
    public class MapView : MonoBehaviour
    {
        Game g;
        float[] vh;                    // vertex heights (N+1)^2
        Texture2D paintTex, glowTex, overTex;
        Color32[] glowPix, overPix;
        Color[] tileCol;               // static terrain colour per tile (minimap)
        int lastVis = -1;
        float overlayT, treeT;
        public Texture2D miniTex; Color32[] miniPix;

        Mesh trunkMesh, canopyMesh; Material trunkMat, canopyMat, canopyGloamMat, fireMat, charMat;
        readonly List<Matrix4x4> trunks = new(), canopies = new(), canopiesG = new(), fires = new(), charred = new();
        readonly List<Light> fireLights = new();
        Material waterMat;

        public void Init(Game game)
        {
            g = game;
            BuildHeights();
            BuildTerrainMesh();
            BuildWater();
            BuildBridges();
            trunkMesh = Meshes.Prim(PrimitiveType.Cylinder); canopyMesh = Meshes.Cone;
            trunkMat = Mats.Solid(VisualStyle.Ground(Pal.Hex("#4a3424")), 0, 0.1f);
            canopyMat = Mats.Solid(VisualStyle.Horror ? Pal.Hex("#26452a") : Pal.Hex("#2f5a2c"), 0, 0.15f);
            canopyGloamMat = Mats.Solid(Pal.Hex("#3b2f52"), 0, 0.15f);
            fireMat = Mats.Solid(Pal.Hex("#ff7a1e"), 3.2f, 0.1f);
            charMat = Mats.Solid(Pal.Hex("#1c1612"), 0, 0.05f);
            for (int i = 0; i < 24; i++)
            {
                var l = Build.PointLight(transform, Vector3.zero, Pal.Hex("#ff8a30"), 6, 3); l.gameObject.SetActive(false); fireLights.Add(l);
            }
            UpdateOverlay(true);
            RebuildTrees();
        }

        // ------------------------------------------------------------ heights
        static float TileH(byte t, float hm, byte deco) => t switch
        {
            T_WATER => -0.55f,
            T_SHALLOW => -0.22f,
            T_BRIDGE => -0.3f,
            T_SAND => -0.02f,
            T_MARSH => -0.04f,
            T_ROCK => 0.55f + deco / 255f * 0.35f,
            T_DIRT => 0.03f + hm * 0.25f,
            _ => hm * 0.35f,
        };
        void BuildHeights()
        {
            vh = new float[(N + 1) * (N + 1)];
            for (int vy = 0; vy <= N; vy++) for (int vx = 0; vx <= N; vx++)
                {
                    float s = 0; int n = 0; bool rock = false, water = false;
                    for (int oy = -1; oy <= 0; oy++) for (int ox = -1; ox <= 0; ox++)
                        {
                            int tx = vx + ox, ty = vy + oy; if (tx < 0 || ty < 0 || tx >= N || ty >= N) continue;
                            int i = ty * N + tx; s += TileH(g.terrain[i], Mathf.Max(0, g.heightMap[i]), g.deco[i]); n++;
                            if (g.terrain[i] == T_ROCK) rock = true; if (g.terrain[i] == T_WATER) water = true;
                        }
                    float h = n > 0 ? s / n : 0;
                    vh[vy * (N + 1) + vx] = h;
                    _ = rock; _ = water;
                }
        }
        public float GroundY(float x, float y)
        {
            x = Mathf.Clamp(x, 0, N - 0.001f); y = Mathf.Clamp(y, 0, N - 0.001f);
            int ix = (int)x, iy = (int)y; float fx = x - ix, fy = y - iy;
            float a = vh[iy * (N + 1) + ix], b = vh[iy * (N + 1) + ix + 1], c = vh[(iy + 1) * (N + 1) + ix], d = vh[(iy + 1) * (N + 1) + ix + 1];
            return Mathf.Lerp(Mathf.Lerp(a, b, fx), Mathf.Lerp(c, d, fx), fy);
        }
        public const float WaterY = -0.12f;

        void BuildTerrainMesh()
        {
            int V = N + 1;
            var verts = new Vector3[V * V]; var uvs = new Vector2[V * V];
            for (int vy = 0; vy < V; vy++) for (int vx = 0; vx < V; vx++) { int k = vy * V + vx; verts[k] = Iso.W(vx, vy, vh[k]); uvs[k] = new Vector2(vx / (float)N, 1 - vy / (float)N); }
            var tris = new int[N * N * 6]; int t = 0;
            for (int y = 0; y < N; y++) for (int x = 0; x < N; x++)
                {
                    int a = y * V + x, b = a + 1, c = a + V, d = c + 1;
                    // winding: map y goes to -z, so this order faces up
                    tris[t++] = a; tris[t++] = b; tris[t++] = d; tris[t++] = a; tris[t++] = d; tris[t++] = c;
                }
            var mesh = new Mesh { name = "terrain", indexFormat = IndexFormat.UInt32 };
            mesh.vertices = verts; mesh.uv = uvs; mesh.triangles = tris; mesh.RecalculateNormals(); mesh.RecalculateBounds();

            tileCol = new Color[N * N];
            for (int i = 0; i < N * N; i++) tileCol[i] = VisualStyle.Ground(TileColor(i));
            paintTex = GroundPainter.Paint(g);
            overTex = new Texture2D(N, N, TextureFormat.RGBA32, false) { wrapMode = TextureWrapMode.Clamp, filterMode = FilterMode.Bilinear, name = "fogOverlay" };
            glowTex = new Texture2D(N, N, TextureFormat.RGBA32, false) { wrapMode = TextureWrapMode.Clamp, filterMode = FilterMode.Bilinear, name = "terrainGlow" };
            miniTex = new Texture2D(N, N, TextureFormat.RGBA32, false) { wrapMode = TextureWrapMode.Clamp, filterMode = FilterMode.Point, name = "minimap" };
            overPix = new Color32[N * N]; glowPix = new Color32[N * N]; miniPix = new Color32[N * N];

            var go = new GameObject("Terrain"); go.transform.SetParent(transform, false);
            go.AddComponent<MeshFilter>().sharedMesh = mesh;
            var mr = go.AddComponent<MeshRenderer>(); mr.sharedMaterial = Mats.Textured(paintTex, glowTex); VisualStyle.ApplyDetail(mr.sharedMaterial);
            mr.shadowCastingMode = ShadowCastingMode.On;

            // light, darkness, fog of war and scorch marks sit on a see-through copy of the terrain just above it,
            // so the painted ground keeps its detail. It also covers water, so the sea darkens with the night.
            var over = new Mesh { name = "fogOverlay", indexFormat = IndexFormat.UInt32 };
            var ov = new Vector3[verts.Length];
            for (int k = 0; k < verts.Length; k++) { var w = verts[k]; ov[k] = new Vector3(w.x, Mathf.Max(w.y, WaterY) + 0.03f, w.z); }
            over.vertices = ov; over.uv = uvs; over.triangles = tris; over.RecalculateBounds();
            var og = new GameObject("FogOverlay"); og.transform.SetParent(transform, false);
            og.AddComponent<MeshFilter>().sharedMesh = over;
            var omr = og.AddComponent<MeshRenderer>(); omr.shadowCastingMode = ShadowCastingMode.Off; omr.receiveShadows = false;
            var om = Mats.NewGlow(Color.white); om.SetTexture("_BaseMap", overTex); om.renderQueue = 2995; om.name = "fogOverlay";
            omr.sharedMaterial = om;
        }

        Color TileColor(int i)
        {
            byte t = g.terrain[i]; float d = g.deco[i] / 255f; float hgt = g.heightMap[i];
            float r, gg, b;
            switch (t)
            {
                case T_GRASS: r = 46 + d * 14; gg = 72 + d * 18 + hgt * 30; b = 34 + d * 8; break;
                case T_DIRT: r = 82 + d * 12; gg = 68 + d * 10; b = 46; break;
                case T_SAND: r = 128 + d * 12; gg = 114 + d * 10; b = 80; break;
                case T_MARSH: r = 40 + d * 10; gg = 62 + d * 10; b = 52; break;
                case T_WATER: r = 12; gg = 34 + hgt * 60; b = 62 + hgt * 90; break;
                case T_SHALLOW: case T_BRIDGE: r = 30; gg = 80; b = 98; break;
                default: r = 70 + d * 10; gg = 70 + d * 10; b = 78 + d * 10; break;
            }
            return new Color(r / 255f * 1.35f, gg / 255f * 1.35f, b / 255f * 1.35f);
        }

        /// <summary>Timber decks over T_BRIDGE tiles, with rails along the sides that face open water.</summary>
        void BuildBridges()
        {
            var root = new GameObject("Bridges").transform; root.SetParent(transform, false);
            var deck = Mats.Solid(VisualStyle.Ground(Pal.Hex("#7a5634")), 0, 0.15f);
            var dark = Mats.Solid(VisualStyle.Ground(Pal.Hex("#3a2716")), 0, 0.1f);
            bool Wet(int x, int y) { if (x < 0 || y < 0 || x >= N || y >= N) return true; var t = g.terrain[y * N + x]; return t == T_WATER || t == T_SHALLOW; }
            const float Y = WaterY + 0.14f;
            for (int y = 0; y < N; y++) for (int x = 0; x < N; x++)
                {
                    if (g.terrain[y * N + x] != T_BRIDGE) continue;
                    var c = Iso.W(x + 0.5f, y + 0.5f, Y);
                    Build.Part(root, PrimitiveType.Cube, c, new Vector3(1.02f, 0.1f, 1.02f), deck);
                    Build.Part(root, PrimitiveType.Cube, c + new Vector3(0, -0.22f, 0), new Vector3(0.18f, 0.4f, 0.18f), dark); // piling
                    void Rail(float ox, float oy, bool alongX)
                    {
                        var p = Iso.W(x + 0.5f + ox, y + 0.5f + oy, Y + 0.17f);
                        Build.Part(root, PrimitiveType.Cube, p, alongX ? new Vector3(1f, 0.05f, 0.06f) : new Vector3(0.06f, 0.05f, 1f), dark);
                        Build.Part(root, PrimitiveType.Cube, p + new Vector3(0, -0.08f, 0), new Vector3(0.07f, 0.2f, 0.07f), dark);
                    }
                    if (Wet(x, y - 1)) Rail(0, -0.44f, true);
                    if (Wet(x, y + 1)) Rail(0, 0.44f, true);
                    if (Wet(x - 1, y)) Rail(-0.44f, 0, false);
                    if (Wet(x + 1, y)) Rail(0.44f, 0, false);
                }
            StaticBatchingUtility.Combine(root.gameObject);
        }

        void BuildWater()
        {
            var go = new GameObject("Water"); go.transform.SetParent(transform, false);
            go.AddComponent<MeshFilter>().sharedMesh = Meshes.Prim(PrimitiveType.Plane);
            var mr = go.AddComponent<MeshRenderer>();
            waterMat = Mats.LitTransparent(new Color(0.08f, 0.22f, 0.32f, 0.62f), 0.92f);
            waterMat.renderQueue = 2990; // under the fog layer
            mr.sharedMaterial = waterMat; mr.shadowCastingMode = ShadowCastingMode.Off;
            go.transform.position = Iso.W(N / 2f, N / 2f, WaterY);
            go.transform.localScale = new Vector3(N / 10f + 4, 1, N / 10f + 4);
        }

        // ------------------------------------------------------------ overlay (light, dark, fog)
        float[] darkA = new float[N * N]; Color[] darkC = new Color[N * N];
        void UpdateOverlay(bool force)
        {
            if (!force && g.visVersion == lastVis) return;
            lastVis = g.visVersion;
            bool lp = g.players[g.human].faction == 'L';
            string ek = g.ev?.kind;
            bool aur = ek == "aurora", ecl = ek == "eclipse";
            for (int i = 0; i < N * N; i++)
            {
                float e = g.eff[i], dk = g.darkG[i]; bool exp = g.explored[i] != 0, v = g.vis[i] != 0;
                float a = VisualStyle.Horror ? 0.9f * Mathf.Pow(1 - e, 0.7f) + 0.02f : 0.76f * (1 - e) + 0.06f;
                Color dc = VisualStyle.NightColor;
                if (dk > 0.1f) dc = new Color(28 / 255f, 8 / 255f, 52 / 255f);
                if (ecl) { dc.r += 30 / 255f; a = Mathf.Min(0.94f, a + 0.06f); }
                if (!exp) a = 1;
                else if (v) a = Mathf.Min(a, lp ? VisualStyle.VisibleDarkCap : 0.36f + (1 - dk) * 0.15f);
                else a = 1 - (1 - Mathf.Max(a, 0.55f)) * 0.55f;
                // let the 3D lights do part of the work: keep the overlay a bit lighter than the 2D version
                a *= 0.88f * VisualStyle.FogScale;
                darkA[i] = a; darkC[i] = dc;
                float glowA = exp ? e * (lp ? 0.30f : 0.26f) * VisualStyle.GroundGlow : 0;
                Color gc = aur ? new Color(120 / 255f, 230 / 255f, 190 / 255f) : new Color(1f, 160 / 255f, 70 / 255f);
                gc *= glowA;
                if (exp && dk > 0.25f && e < 0.3f) { gc += new Color(0.22f, 0.06f, 0.42f) * (dk * 0.18f); }
                glowPix[i] = (Color32)new Color(gc.r, gc.g, gc.b, 1);
                // minimap pixel
                Color mc = g.trees[i] > 0 ? new Color(20 / 255f, 50 / 255f, 30 / 255f) : tileCol[i];
                mc = Color.Lerp(mc, dc, a * 0.85f);
                if (!exp) mc = new Color(0.02f, 0.02f, 0.05f);
                miniPix[MiniIdx(i)] = mc;
            }
            // fog layer per tile: scorch, firebreak tint, then darkness, composited over the painted ground
            for (int y = 0; y < N; y++) for (int x = 0; x < N; x++)
                {
                    int i = y * N + x;
                    Color cp = Color.clear; float A = 0;
                    void Layer(Color col, float al) { cp = col * al + cp * (1 - al); A = al + A * (1 - al); }
                    if (g.burnt[i] == 1) Layer(new Color(0.12f, 0.1f, 0.08f), 0.6f);
                    else if (g.burnt[i] == 2) Layer(new Color(0.22f, 0.2f, 0.18f), 0.6f);
                    if (g.firebreak[i] > 0) Layer(new Color(0.45f, 0.85f, 1f), 0.45f);
                    Layer(darkC[i], darkA[i]);
                    Color c = A > 0.001f ? cp / A : Color.black;
                    overPix[(N - 1 - y) * N + x] = (Color32)new Color(c.r, c.g, c.b, A);
                }
            // glow texture is per tile, flipped the same way
            var gflip = new Color32[N * N];
            for (int y = 0; y < N; y++) System.Array.Copy(glowPix, y * N, gflip, (N - 1 - y) * N, N);
            overTex.SetPixels32(overPix); overTex.Apply(false);
            glowTex.SetPixels32(gflip); glowTex.Apply(false);
            miniTex.SetPixels32(miniPix); miniTex.Apply(false);
        }

        /// <summary>Minimap is drawn rotated so the map diagonal matches the camera: we just flip vertically,
        /// and the UI rotates the RawImage 45 degrees.</summary>
        static int MiniIdx(int i) { int x = i % N, y = i / N; return (N - 1 - y) * N + x; }

        // ------------------------------------------------------------ forests
        void RebuildTrees()
        {
            trunks.Clear(); canopies.Clear(); canopiesG.Clear(); fires.Clear(); charred.Clear();
            for (int i = 0; i < N * N; i++)
            {
                float tv = g.trees[i];
                if (tv <= 0 || g.explored[i] == 0) continue;
                int x = i % N, y = i / N; byte d = g.deco[i];
                float jx = ((d * 37) % 100) / 100f * 0.4f - 0.2f, jy = ((d * 61) % 100) / 100f * 0.4f - 0.2f;
                float s = Mathf.Clamp(tv / Mathf.Max(1, g.treeMax[i]), 0.35f, 1f) * (0.8f + (d % 7) / 7f * 0.45f);
                var p = Iso.W(x + 0.5f + jx, y + 0.5f + jy, GroundY(x + 0.5f, y + 0.5f));
                var rot = Quaternion.Euler(0, d * 1.4f, 0);
                trunks.Add(Matrix4x4.TRS(p + Vector3.up * 0.25f * s, rot, new Vector3(0.14f, 0.25f, 0.14f) * s));
                var cm = Matrix4x4.TRS(p + Vector3.up * 0.4f * s, rot, new Vector3(0.95f, 1.5f, 0.95f) * s);
                bool burning = g.fire[i] > 0;
                if (burning) { fires.Add(cm); }
                else if (g.darkG[i] > 0.4f && g.eff[i] < 0.2f) canopiesG.Add(cm);
                else canopies.Add(cm);
            }
            // fire lights on a sample of burning tiles
            int li = 0;
            if (g.burning.Count > 0)
            {
                int step = Mathf.Max(1, g.burning.Count / fireLights.Count), k = 0;
                foreach (var i in g.burning)
                {
                    if (k++ % step != 0) continue; if (li >= fireLights.Count) break;
                    if (g.explored[i] == 0) continue;
                    var l = fireLights[li++]; l.gameObject.SetActive(true);
                    l.transform.position = Iso.W(i % N + 0.5f, i / N + 0.5f, 1.2f);
                    l.intensity = 2.5f + Random.value * 1.5f; l.range = 4 + Mathf.Min(6, step);
                }
            }
            for (; li < fireLights.Count; li++) fireLights[li].gameObject.SetActive(false);
        }

        void Draw(Mesh mesh, Material m, List<Matrix4x4> list)
        {
            if (list.Count == 0) return;
            var rp = new RenderParams(m) { shadowCastingMode = ShadowCastingMode.On, receiveShadows = true };
            for (int s = 0; s < list.Count; s += 1000)
                Graphics.RenderMeshInstanced(rp, mesh, 0, list, Mathf.Min(1000, list.Count - s), s);
        }

        public void Tick(float dt)
        {
            overlayT -= dt; if (overlayT <= 0) { overlayT = 0.2f; UpdateOverlay(false); }
            treeT -= dt; if (treeT <= 0) { treeT = 0.35f; RebuildTrees(); }
            foreach (var l in fireLights) if (l.gameObject.activeSelf) l.intensity = Mathf.Clamp(l.intensity + (Random.value - 0.5f) * 1.2f, 1.8f, 4.5f);
            Draw(trunkMesh, trunkMat, trunks);
            Draw(canopyMesh, canopyMat, canopies);
            Draw(canopyMesh, canopyGloamMat, canopiesG);
            Draw(canopyMesh, fireMat, fires);
            if (waterMat != null) waterMat.SetTextureOffset("_BaseMap", new Vector2(Time.time * 0.01f, 0));
        }
    }
}
