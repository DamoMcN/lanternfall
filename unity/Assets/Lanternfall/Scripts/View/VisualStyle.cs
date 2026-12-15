using Lanternfall.Sim;
using UnityEngine;
using UnityEngine.Rendering;
using UnityEngine.Rendering.Universal;

namespace Lanternfall.View
{
    public enum StyleKind { Classic, Diorama, Ink, Storybook, Dread }

    /// <summary>Art style presets, picked on the menu. Each one sets colour grading, terrain painting, outlines and
    /// atmosphere. They are look tests: the chosen one becomes the base for the final art.</summary>
    public static class VisualStyle
    {
        public static StyleKind Current = StyleKind.Dread;
        public static readonly string[] Names = { "Classic", "Lantern Diorama", "Ink & Ember", "Storybook", "Dread" };
        public static StyleKind Default = StyleKind.Dread;

        public static bool Outlines => Current == StyleKind.Diorama || Current == StyleKind.Ink;
        public static float OutlineScale => Current == StyleKind.Ink ? 1.13f : 1.07f;
        public static Color OutlineColor => Current == StyleKind.Ink ? new Color(0.02f, 0.015f, 0.02f) : new Color(0.09f, 0.05f, 0.03f);
        public static int Bands => Current == StyleKind.Ink ? 4 : 0;               // terrain colour posterising
                public static float Paint => Current == StyleKind.Storybook ? 0.5f : 0;
        public static bool Fireflies => Current == StyleKind.Diorama || Current == StyleKind.Storybook;
        public static bool Mist => Current != StyleKind.Classic && Current != StyleKind.Ink;
        public static bool Horror => Current == StyleKind.Dread;
        public static bool TiltShift => Current == StyleKind.Diorama || Current == StyleKind.Storybook;

        /// <summary>Terrain colour tweak per style (applied to the base colour of each tile).</summary>
        public static Color Ground(Color c)
        {
            switch (Current)
            {
                case StyleKind.Ink:
                    {
                        Color.RGBToHSV(c, out var h, out var s, out var v);
                        s = Mathf.Clamp01(s * 1.35f); v = Mathf.Round(v * Bands) / Bands * 0.95f + 0.05f;
                        return Color.HSVToRGB(h, s, v);
                    }
                case StyleKind.Storybook:
                    {
                        Color.RGBToHSV(c, out var h, out var s, out var v);
                        return Color.HSVToRGB(h, s * 0.8f, Mathf.Lerp(v, 0.55f, 0.25f) * 1.08f);
                    }
                case StyleKind.Dread:
                    {
                        // the ground keeps its colour so lit areas glow warm and green like the browser version;
                        // the darkness overlay and fog do the grim work outside the light
                        Color.RGBToHSV(c, out var h, out var s, out var v);
                        var kept = Color.HSVToRGB(h, Mathf.Clamp01(s * 1.15f), v);
                        return Color.Lerp(kept, new Color(0.22f, 0.21f, 0.15f) * (0.6f + v * 0.8f), 0.1f);
                    }
                case StyleKind.Diorama:
                    {
                        Color.RGBToHSV(c, out var h, out var s, out var v);
                        return Color.HSVToRGB(h, Mathf.Clamp01(s * 1.12f), v * 1.05f);
                    }
            }
            return c;
        }

        static Material outlineMat;
        public static Material OutlineMaterial
        {
            get
            {
                if (outlineMat != null) return outlineMat;
                outlineMat = new Material(Mats.Solid(OutlineColor, 0, 0)) { name = "outline" };
                outlineMat.SetColor("_BaseColor", OutlineColor);
                outlineMat.SetFloat("_Cull", (float)CullMode.Front);
                return outlineMat;
            }
        }

        /// <summary>Inverted-hull outlines: a slightly larger, front-culled dark copy of every opaque part.</summary>
        public static void AddOutlines(GameObject root)
        {
            if (!Outlines) return;
            if (outlineMat != null) outlineMat.SetColor("_BaseColor", OutlineColor);
            foreach (var mr in root.GetComponentsInChildren<MeshRenderer>())
            {
                var m = mr.sharedMaterial; if (m == null || m.renderQueue >= 2500) continue;
                if (m.IsKeywordEnabled("_EMISSION")) continue; // glowing bits stay clean
                var mf = mr.GetComponent<MeshFilter>(); if (mf == null) continue;
                var o = new GameObject("outline"); o.transform.SetParent(mr.transform, false);
                o.transform.localScale = Vector3.one * OutlineScale;
                o.AddComponent<MeshFilter>().sharedMesh = mf.sharedMesh;
                var r = o.AddComponent<MeshRenderer>(); r.sharedMaterial = OutlineMaterial; r.shadowCastingMode = ShadowCastingMode.Off; r.receiveShadows = false;
            }
        }

        /// <summary>Tileable painted brush-stroke texture used as a detail map on the ground.</summary>
        public static Texture2D BrushTexture(int size = 256)
        {
            var rnd = new System.Random(11);
            var src = new float[size * size];
            for (int i = 0; i < src.Length; i++) src[i] = (float)rnd.NextDouble();
            // directional smear along the diagonal gives stroke-like streaks
            var smear = new float[size * size];
            const int L = 10;
            for (int y = 0; y < size; y++) for (int x = 0; x < size; x++)
                {
                    float s = 0; for (int k = -L; k <= L; k++) { int xx = (x + k + size) % size, yy = (y + k / 3 + size) % size; s += src[yy * size + xx]; }
                    smear[y * size + x] = s / (2 * L + 1);
                }
            // low-frequency blotches (tileable value noise)
            int G = 8; var grid = new float[G * G]; for (int i = 0; i < grid.Length; i++) grid[i] = (float)rnd.NextDouble();
            var tex = new Texture2D(size, size, TextureFormat.RGBA32, true) { wrapMode = TextureWrapMode.Repeat, filterMode = FilterMode.Trilinear, name = "brush", anisoLevel = 4 };
            var px = new Color32[size * size];
            float lo = 1, hi = 0; foreach (var v in smear) { lo = Mathf.Min(lo, v); hi = Mathf.Max(hi, v); }
            for (int y = 0; y < size; y++) for (int x = 0; x < size; x++)
                {
                    float gx = x / (float)size * G, gy = y / (float)size * G; int x0 = (int)gx, y0 = (int)gy; float fx = gx - x0, fy = gy - y0;
                    fx = fx * fx * (3 - 2 * fx); fy = fy * fy * (3 - 2 * fy);
                    float a = grid[(y0 % G) * G + x0 % G], b = grid[(y0 % G) * G + (x0 + 1) % G], c = grid[((y0 + 1) % G) * G + x0 % G], d = grid[((y0 + 1) % G) * G + (x0 + 1) % G];
                    float blot = Mathf.Lerp(Mathf.Lerp(a, b, fx), Mathf.Lerp(c, d, fx), fy);
                    float st = (smear[y * size + x] - lo) / Mathf.Max(0.001f, hi - lo);
                    float v = 0.5f + (st - 0.5f) * 0.55f * Paint + (blot - 0.5f) * 0.35f * Paint;
                    byte bv = (byte)Mathf.Clamp(v * 255, 0, 255);
                    px[y * size + x] = new Color32(bv, bv, bv, 255);
                }
            tex.SetPixels32(px); tex.Apply(true);
            return tex;
        }

        public static void ApplyDetail(Material terrain)
        {
            if (Paint <= 0) return;
            terrain.SetTexture("_DetailAlbedoMap", BrushTexture());
            terrain.SetTextureScale("_DetailAlbedoMap", new Vector2(40, 40));
            terrain.SetFloat("_DetailAlbedoMapScale", 1);
            terrain.EnableKeyword("_DETAIL_MULX2");
        }

        /// <summary>Post-processing and light settings for the current style.</summary>
        public static void ApplyPost(VolumeProfile prof, Light sun)
        {
            prof.TryGet(out Bloom bloom); prof.TryGet(out ColorAdjustments ca); prof.TryGet(out Vignette vig);
            if (!prof.TryGet(out SplitToning st)) st = prof.Add<SplitToning>(true);
            if (!prof.TryGet(out DepthOfField dof)) dof = prof.Add<DepthOfField>(true);
            st.active = false; dof.active = false;
            if (prof.TryGet(out FilmGrain fg0)) fg0.active = false;
            if (prof.TryGet(out ChromaticAberration ch0)) ch0.active = false;
            bloom.threshold.Override(1.05f); bloom.intensity.Override(0.75f); bloom.scatter.Override(0.6f);
            ca.postExposure.Override(0.35f); ca.saturation.Override(12); ca.contrast.Override(8);
            vig.intensity.Override(0.3f);
            sun.shadowStrength = 0.75f;
            switch (Current)
            {
                case StyleKind.Diorama:
                    st.active = true; st.shadows.Override(new Color(0.45f, 0.48f, 0.68f)); st.highlights.Override(new Color(0.95f, 0.8f, 0.6f)); st.balance.Override(-25);
                    ca.saturation.Override(14); ca.contrast.Override(14); ca.postExposure.Override(0.5f);
                    bloom.intensity.Override(0.95f); bloom.scatter.Override(0.7f);
                    dof.active = true; dof.mode.Override(DepthOfFieldMode.Bokeh); dof.aperture.Override(5.6f); dof.focalLength.Override(60); dof.focusDistance.Override(34);
                    vig.intensity.Override(0.32f);
                    break;
                case StyleKind.Ink:
                    ca.saturation.Override(30); ca.contrast.Override(38); ca.postExposure.Override(0.55f);
                    bloom.threshold.Override(1.15f); bloom.intensity.Override(0.55f); bloom.scatter.Override(0.45f);
                    vig.intensity.Override(0.18f);
                    sun.shadowStrength = 1f;
                    break;
                case StyleKind.Dread:
                    st.active = true; st.shadows.Override(new Color(0.42f, 0.55f, 0.5f)); st.highlights.Override(new Color(0.95f, 0.78f, 0.5f)); st.balance.Override(-35);
                    ca.saturation.Override(-6); ca.contrast.Override(22); ca.postExposure.Override(0.6f);
                    bloom.threshold.Override(0.95f); bloom.intensity.Override(0.6f); bloom.scatter.Override(0.5f);
                    vig.intensity.Override(0.55f); vig.smoothness.Override(0.5f);
                    if (!prof.TryGet(out FilmGrain fg)) fg = prof.Add<FilmGrain>(true);
                    fg.active = true; fg.type.Override(FilmGrainLookup.Medium3); fg.intensity.Override(0.55f); fg.response.Override(0.7f);
                    if (!prof.TryGet(out ChromaticAberration chr)) chr = prof.Add<ChromaticAberration>(true);
                    chr.active = true; chr.intensity.Override(0.25f);
                    sun.shadowStrength = 1f;
                    break;
                case StyleKind.Storybook:
                    st.active = true; st.shadows.Override(new Color(0.4f, 0.45f, 0.7f)); st.highlights.Override(new Color(1f, 0.82f, 0.62f)); st.balance.Override(10);
                    ca.saturation.Override(-8); ca.contrast.Override(-6); ca.postExposure.Override(0.7f);
                    bloom.threshold.Override(0.8f); bloom.intensity.Override(1.5f); bloom.scatter.Override(0.85f);
                    dof.active = true; dof.mode.Override(DepthOfFieldMode.Gaussian); dof.gaussianStart.Override(40); dof.gaussianEnd.Override(110); dof.gaussianMaxRadius.Override(1.2f);
                    vig.intensity.Override(0.42f);
                    break;
            }
        }

        /// <summary>How dark visible ground outside the light gets (the browser version is near black there).</summary>
        public static float VisibleDarkCap => Current == StyleKind.Dread ? 0.8f : 0.55f;
        public static float FogScale => Current == StyleKind.Diorama ? 0.8f : Current == StyleKind.Dread ? 1.04f : 1;
        public static float GroundGlow => Current == StyleKind.Diorama ? 0.4f : Current == StyleKind.Dread ? 1.1f : 1;
        public static Color NightColor => Current == StyleKind.Diorama ? new Color(8 / 255f, 10 / 255f, 30 / 255f) : Current == StyleKind.Dread ? new Color(3 / 255f, 4 / 255f, 5 / 255f) : new Color(6 / 255f, 6 / 255f, 20 / 255f);
        public static float FogStart => Current == StyleKind.Dread ? 36 : 70;
        public static float FogEnd => Current == StyleKind.Dread ? 105 : 170;

        /// <summary>Light flicker multiplier: in Dread lanterns gutter and sputter, worse in Gloam darkness.</summary>
        public static float Flicker(float t, int id, float gloam)
        {
            if (Current != StyleKind.Dread) return 1;
            float n = Mathf.PerlinNoise(t * 2.2f, id * 0.37f);
            float gutter = n < 0.28f + gloam * 0.3f ? Mathf.Lerp(0.35f, 1, n / 0.5f) : 1;
            return gutter * (0.85f + Random.value * 0.25f);
        }
        public static float SunScale => Current == StyleKind.Ink ? 1.5f : Current == StyleKind.Storybook ? 1.2f : Current == StyleKind.Dread ? 0.7f : 1;
        public static Color AmbientTint => Current == StyleKind.Dread ? new Color(0.65f, 0.7f, 0.7f) : Current == StyleKind.Storybook ? new Color(1.35f, 1.3f, 1.55f) : Current == StyleKind.Ink ? new Color(1.2f, 1.15f, 1.2f) : Color.white;
        public static Color FogTint => Current == StyleKind.Dread ? new Color(0.05f, 0.058f, 0.058f) : Current == StyleKind.Storybook ? new Color(0.12f, 0.12f, 0.2f) : new Color(0.024f, 0.024f, 0.055f);
    }

    /// <summary>Ambient particles for the stylised looks: fireflies and embers near the camera, low mist.</summary>
    public class Atmosphere : MonoBehaviour
    {
        ParticleSystem flies, mist;
        Transform eyesRoot;
        class Eye { public Transform root; public Material mat; public float life, max, blink; public Color col; }
        readonly System.Collections.Generic.List<Eye> eyes = new();
        float eyeT;

        /// <summary>Pairs of eyes that open in the darkness just past the edge of your light, stare, blink and fade.</summary>
        void UpdateEyes(Vector3 focus)
        {
            var g = GameRunner.I != null ? GameRunner.I.game : null; if (g == null) return;
            float dt = Time.deltaTime;
            eyeT -= dt;
            if (eyeT <= 0 && eyes.Count < 10)
            {
                eyeT = Random.Range(0.4f, 1.6f);
                // look for a dark tile near the view that sits close to light, so the eyes lurk at the edge
                for (int tries = 0; tries < 30; tries++)
                {
                    float fx = focus.x + Random.Range(-22f, 22f), fy = -focus.z + Random.Range(-22f, 22f);
                    int tx = Mathf.FloorToInt(fx), ty = Mathf.FloorToInt(fy); if (tx < 3 || ty < 3 || tx >= MapGen.N - 3 || ty >= MapGen.N - 3) continue;
                    int i = ty * MapGen.N + tx; if (g.eff[i] > 0.05f || g.terrain[i] == MapGen.T_WATER) continue;
                    bool edge = false; for (int k = -3; k <= 3 && !edge; k += 3) for (int m = -3; m <= 3 && !edge; m += 3) if (g.eff[(ty + k) * MapGen.N + tx + m] > 0.3f) edge = true;
                    if (!edge && Random.value < 0.75f) continue;
                    SpawnEye(new Vector3(fx, map.GroundY(fx, fy) + Random.Range(0.35f, 0.9f), -fy));
                    break;
                }
            }
            var cam = Camera.main;
            for (int k = eyes.Count - 1; k >= 0; k--)
            {
                var e = eyes[k]; e.life += dt;
                float a = Mathf.Clamp01(e.life / 0.8f) * Mathf.Clamp01((e.max - e.life) / 0.8f);
                e.blink -= dt; if (e.blink < -0.12f) e.blink = Random.Range(1.5f, 4f);
                if (e.blink < 0) a = 0;
                e.mat.SetColor("_BaseColor", e.col * a);
                if (cam != null) e.root.rotation = Quaternion.LookRotation(e.root.position - cam.transform.position);
                if (e.life >= e.max) { Destroy(e.root.gameObject); Destroy(e.mat); eyes.RemoveAt(k); }
            }
        }

        void SpawnEye(Vector3 at)
        {
            var root = new GameObject("eyes").transform; root.SetParent(eyesRoot, false); root.position = at;
            var col = Random.value < 0.7f ? new Color(1f, 0.25f, 0.12f, 1) : new Color(0.85f, 0.95f, 0.6f, 1);
            var mat = Mats.NewGlow(col, true);
            float gap = Random.Range(0.12f, 0.22f), size = Random.Range(0.06f, 0.1f);
            for (int s = -1; s <= 1; s += 2)
            {
                var d = Build.Part(root, PrimitiveType.Sphere, new Vector3(s * gap, 0, 0), new Vector3(size * 1.3f, size, size), mat, Vector3.zero);
                d.GetComponent<Renderer>().shadowCastingMode = UnityEngine.Rendering.ShadowCastingMode.Off;
            }
            var l = Build.PointLight(root, new Vector3(0, 0, 0.1f), col, 1.2f, 0.6f); l.shadows = LightShadows.None;
            eyes.Add(new Eye { root = root, mat = mat, life = 0, max = Random.Range(3f, 7f), blink = Random.Range(1f, 3f), col = col });
        }
        Camera cam; MapView map;

        public void Init(Camera c, MapView m)
        {
            cam = c; map = m;
            var soft = SoftDot();
            if (VisualStyle.Fireflies) flies = Make("Fireflies", soft, true, new Color(1f, 0.8f, 0.4f, 0.9f), 0.12f, 5, 70, new Vector3(46, 1.5f, 46), 0.6f);
            if (VisualStyle.Horror) { eyesRoot = new GameObject("Eyes").transform; eyesRoot.SetParent(transform, false); }
            if (VisualStyle.Mist) mist = Make("Mist", soft, false, VisualStyle.Horror ? new Color(0.5f, 0.55f, 0.5f, 0.11f) : new Color(0.55f, 0.6f, 0.9f, VisualStyle.Current == StyleKind.Storybook ? 0.09f : 0.06f), 9f, 14, VisualStyle.Horror ? 22 : 14, new Vector3(60, 0.4f, 60), 0.15f);
        }

        ParticleSystem Make(string name, Texture2D tex, bool additive, Color c, float size, float life, float rate, Vector3 box, float noise)
        {
            var go = new GameObject(name); go.transform.SetParent(transform, false);
            var ps = go.AddComponent<ParticleSystem>();
            var main = ps.main; main.startLifetime = life; main.startSize = new ParticleSystem.MinMaxCurve(size * 0.6f, size * 1.4f); main.startSpeed = 0.05f;
            main.startColor = c; main.maxParticles = 600; main.simulationSpace = ParticleSystemSimulationSpace.World;
            var em = ps.emission; em.rateOverTime = rate;
            var sh = ps.shape; sh.shapeType = ParticleSystemShapeType.Box; sh.scale = box;
            var n = ps.noise; n.enabled = true; n.strength = noise; n.frequency = 0.3f;
            var col = ps.colorOverLifetime; col.enabled = true;
            var gr = new Gradient(); gr.SetKeys(new[] { new GradientColorKey(Color.white, 0), new GradientColorKey(Color.white, 1) }, new[] { new GradientAlphaKey(0, 0), new GradientAlphaKey(1, 0.3f), new GradientAlphaKey(1, 0.7f), new GradientAlphaKey(0, 1) });
            col.color = gr;
            var pr = go.GetComponent<ParticleSystemRenderer>();
            var tpl = Resources.Load<Material>("LanternfallMats/Particles");
            var m = tpl != null ? new Material(tpl) : new Material(Shader.Find("Universal Render Pipeline/Particles/Unlit"));
            m.SetTexture("_BaseMap", tex); m.SetColor("_BaseColor", Color.white);
            m.SetFloat("_Surface", 1); m.SetFloat("_Blend", additive ? 2 : 0);
            m.SetFloat("_SrcBlend", (float)BlendMode.SrcAlpha); m.SetFloat("_DstBlend", additive ? (float)BlendMode.One : (float)BlendMode.OneMinusSrcAlpha);
            m.SetFloat("_ZWrite", 0); m.EnableKeyword("_SURFACE_TYPE_TRANSPARENT"); m.renderQueue = (int)RenderQueue.Transparent;
            pr.sharedMaterial = m;
            if (!additive) pr.renderMode = ParticleSystemRenderMode.HorizontalBillboard;
            ps.Play();
            return ps;
        }

        static Texture2D SoftDot()
        {
            const int S = 64; var t = new Texture2D(S, S, TextureFormat.RGBA32, false) { wrapMode = TextureWrapMode.Clamp };
            var px = new Color32[S * S];
            for (int y = 0; y < S; y++) for (int x = 0; x < S; x++)
                {
                    float d = Vector2.Distance(new Vector2(x, y), new Vector2(S / 2f, S / 2f)) / (S / 2f);
                    float a = Mathf.Clamp01(1 - d); a = a * a;
                    px[y * S + x] = new Color32(255, 255, 255, (byte)(a * 255));
                }
            t.SetPixels32(px); t.Apply(); return t;
        }

        void LateUpdate()
        {
            if (cam == null) return;
            var fwd = Vector3.ProjectOnPlane(cam.transform.forward, Vector3.up).normalized;
            // the point on the ground the camera looks at
            var ray = new Ray(cam.transform.position, cam.transform.forward);
            new Plane(Vector3.up, Vector3.zero).Raycast(ray, out float t);
            var focus = ray.GetPoint(t);
            if (flies != null) flies.transform.position = focus + Vector3.up * 1.2f;
            if (mist != null) mist.transform.position = focus + Vector3.up * 0.25f + fwd * 6;
            if (eyesRoot != null) UpdateEyes(focus);
        }
    }
}
