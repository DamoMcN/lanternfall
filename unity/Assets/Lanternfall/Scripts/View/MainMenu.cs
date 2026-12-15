using System;
using System.Collections.Generic;
using UnityEngine;
using UnityEngine.EventSystems;
using UnityEngine.InputSystem;
using UnityEngine.UI;

namespace Lanternfall.View
{
    /// <summary>Animated main menu backdrop: a near-black void, cold grey fog drifting in three layers, the Taken's eyes,
    /// and a few distant lights flickering on the horizon. All RawImages, so the UI skin leaves it alone.</summary>
    public class MenuBackdrop : MonoBehaviour
    {
        class Layer { public RawImage img; public Vector2 speed; public float scale; }
        class Light { public RawImage glow, core, post; public float baseA, seed, outT, nextOut; }
        class Eyes { public RectTransform rt; public RawImage l, r, hl, hr; public float seed, blinkT, nextBlink, gap, size, drift, driftT; public Vector2 home; }
        readonly List<Eyes> eyes = new();
        readonly List<Layer> layers = new();
        readonly List<Light> lights = new();
        public Action onBack;

        public static RawImage Raw(Transform parent, string name, Texture tex, Color col, Vector2 aMin, Vector2 aMax, Vector2 pos, Vector2 size)
        {
            var go = new GameObject(name, typeof(RectTransform)); var rt = (RectTransform)go.transform; rt.SetParent(parent, false);
            rt.anchorMin = aMin; rt.anchorMax = aMax; rt.pivot = new Vector2(0.5f, 0.5f); rt.anchoredPosition = pos; rt.sizeDelta = size;
            var r = go.AddComponent<RawImage>(); r.texture = tex; r.color = col; r.raycastTarget = false; return r;
        }

        public void Build(RectTransform root)
        {
            // void: near-black (#050505), a touch warmer around the Watch's lanterns
            var bg = Raw(root, "Void", Radial(128, new Color(0.07f, 0.06f, 0.05f), new Color(0.02f, 0.02f, 0.02f), 0.62f, 0.4f, 1.1f), Color.white, Vector2.zero, Vector2.one, Vector2.zero, Vector2.zero);
            bg.raycastTarget = true; // block clicks to the world behind
            // distant lights sit under the mist so it drifts across them
            var glowTex = Radial(64, Color.white, new Color(1, 1, 1, 0), 0.5f, 0.5f, 0.5f, true);
            // the Last Watch's amber cage lanterns (#ffb347), far off and guttering
            var amber = new Color(1f, 0.7f, 0.28f);
            AddLight(root, glowTex, new Vector2(0.63f, 0.41f), 1f, amber);
            AddLight(root, glowTex, new Vector2(0.727f, 0.395f), 0.55f, amber);
            AddLight(root, glowTex, new Vector2(0.292f, 0.38f), 0.4f, amber);
            AddLight(root, glowTex, new Vector2(0.84f, 0.43f), 0.32f, amber);
            // the Taken: pairs of cold white pinprick eyes waiting in the dark, half lost in the fog
            var eyeTex = Radial(32, Color.white, new Color(1, 1, 1, 0), 0.5f, 0.5f, 0.5f, true);
            foreach (var (x, y, sz) in new[] { (0.43f, 0.36f, 1f), (0.53f, 0.31f, 0.8f), (0.2f, 0.47f, 1.2f), (0.9f, 0.3f, 0.75f), (0.77f, 0.52f, 1.3f), (0.36f, 0.56f, 1.1f) })
                AddEyes(root, eyeTex, new Vector2(x, y), sz);
            // mist: cold, desaturated grey-white fog (#9aa0a8) at low alpha, drifting slowly
            AddMist(root, 3, 1.3f, new Color(0.6f, 0.63f, 0.66f, 0.17f), new Vector2(0.004f, 0.001f), 0.15f, 1f);
            AddMist(root, 9, 2.2f, new Color(0.6f, 0.63f, 0.66f, 0.11f), new Vector2(-0.007f, 0.0015f), 0.3f, 1f);
            AddMist(root, 15, 3.6f, new Color(0.62f, 0.64f, 0.67f, 0.08f), new Vector2(0.011f, -0.0008f), 0.45f, 0.95f);
            // vignette
            Raw(root, "Vignette", Radial(128, new Color(0, 0, 0, 0), new Color(0, 0, 0, 0.88f), 0.5f, 0.5f, 0.75f, false, 0.45f), Color.white, Vector2.zero, Vector2.one, Vector2.zero, Vector2.zero);
        }

        void AddLight(Transform root, Texture glowTex, Vector2 at, float s, Color c)
        {
            var post = Raw(root, "Post", null, new Color(c.r, c.g, c.b, 0.25f), at, at, new Vector2(0, -8 - 30 * s), new Vector2(3, 60 * s));
            var glow = Raw(root, "Glow", glowTex, new Color(c.r, c.g, c.b, 0.45f), at, at, Vector2.zero, new Vector2(240, 240) * s);
            var core = Raw(root, "Core", glowTex, new Color(c.r * 1.2f, c.g * 1.2f, c.b * 1.2f, 1), at, at, Vector2.zero, new Vector2(16, 16) * Mathf.Max(0.7f, s));
            lights.Add(new Light { glow = glow, core = core, post = post, baseA = 0.45f, seed = at.x * 37, nextOut = Time.unscaledTime + 6 + at.x * 20 });
        }

        void AddEyes(Transform root, Texture tex, Vector2 at, float s)
        {
            var rt = Raw(root, "Eyes", null, new Color(0, 0, 0, 0), at, at, Vector2.zero, new Vector2(40, 20)).rectTransform;
            var e = new Eyes { rt = rt, seed = at.x * 91 + at.y * 13, size = s, gap = 7 * s, home = at };
            e.hl = Raw(rt, "Halo", tex, new Color(0.96f, 0.97f, 1f, 0.1f), new Vector2(0.5f, 0.5f), new Vector2(0.5f, 0.5f), Vector2.zero, Vector2.one * 14 * s);
            e.hr = Raw(rt, "Halo", tex, new Color(0.96f, 0.97f, 1f, 0.1f), new Vector2(0.5f, 0.5f), new Vector2(0.5f, 0.5f), Vector2.zero, Vector2.one * 14 * s);
            e.l = Raw(rt, "Eye", tex, new Color(0.96f, 0.97f, 1f, 0.9f), new Vector2(0.5f, 0.5f), new Vector2(0.5f, 0.5f), Vector2.zero, Vector2.one * 3.2f * s);
            e.r = Raw(rt, "Eye", tex, new Color(0.96f, 0.97f, 1f, 0.9f), new Vector2(0.5f, 0.5f), new Vector2(0.5f, 0.5f), Vector2.zero, Vector2.one * 3.2f * s);
            e.nextBlink = Time.unscaledTime + 3 + (e.seed % 7);
            eyes.Add(e);
        }

        public RawImage AddMist(Transform root, int seed, float scale, Color c, Vector2 speed, float top, float bottom)
        {
            var img = Raw(root, "Mist" + seed, MistTex(seed), c, Vector2.zero, Vector2.one, Vector2.zero, Vector2.zero);
            img.uvRect = new Rect(seed * 0.13f, 0, scale, scale * 1.5f); // taller uv = flattened, horizontal wisps
            layers.Add(new Layer { img = img, speed = speed, scale = scale });
            return img;
        }

        void Update()
        {
            float dt = Mathf.Min(0.1f, Time.unscaledDeltaTime), t = Time.unscaledTime;
            foreach (var l in layers)
            {
                var r = l.img.uvRect; r.x += l.speed.x * dt; r.y += l.speed.y * dt; l.img.uvRect = r;
            }
            foreach (var l in lights)
            {
                // guttering flicker; now and then a lantern goes out for a few seconds and sputters back
                float f = 0.7f + 0.3f * Mathf.PerlinNoise(t * 2.6f, l.seed) + 0.1f * Mathf.Sin(t * 13 + l.seed);
                if (t > l.nextOut) { l.outT = 2.5f + Mathf.PerlinNoise(l.seed, t) * 3; l.nextOut = t + l.outT + 12 + Mathf.PerlinNoise(t, l.seed) * 20; }
                if (l.outT > 0) { l.outT -= dt; f *= l.outT > 0.6f ? 0.04f : (Mathf.Sin(t * 40) > 0 ? 0.8f : 0.1f); }
                var c = l.glow.color; c.a = l.baseA * f; l.glow.color = c;
                var k = l.core.color; k.a = Mathf.Clamp01((0.7f + 0.3f * f) * Mathf.Min(1, f * 1.6f)); l.core.color = k;
            }
            foreach (var e in eyes)
            {
                // they hold still and blink rarely; now and then a pair drifts a little closer
                if (t > e.nextBlink) { e.blinkT = 0.16f; e.nextBlink = t + 4 + Mathf.PerlinNoise(e.seed, t) * 9; if (Mathf.PerlinNoise(t, e.seed) > 0.62f) e.driftT = 5; }
                float open = 1;
                if (e.blinkT > 0) { e.blinkT -= dt; open = 0.05f; }
                if (e.driftT > 0) { e.driftT -= dt; e.drift = Mathf.Min(1, e.drift + dt * 0.12f); } else e.drift = Mathf.Max(0, e.drift - dt * 0.03f);
                float grow = 1 + e.drift * 0.45f, gap = e.gap * grow;
                e.rt.anchorMin = e.rt.anchorMax = e.home + new Vector2(0, -0.02f * e.drift);
                e.l.rectTransform.anchoredPosition = e.hl.rectTransform.anchoredPosition = new Vector2(-gap / 2, 0);
                e.r.rectTransform.anchoredPosition = e.hr.rectTransform.anchoredPosition = new Vector2(gap / 2, 0);
                var sc = new Vector3(grow, grow * open, 1);
                e.l.rectTransform.localScale = e.r.rectTransform.localScale = sc;
                e.hl.rectTransform.localScale = e.hr.rectTransform.localScale = new Vector3(grow, grow, 1);
                var hc = e.hl.color; hc.a = 0.1f * open; e.hl.color = e.hr.color = hc;
            }
            var kb = Keyboard.current;
            if (kb != null && kb.escapeKey.wasPressedThisFrame) onBack?.Invoke();
        }

        // ---- procedural textures
        public static Texture2D Radial(int n, Color inner, Color outer, float cx, float cy, float r, bool soft = false, float start = 0)
        {
            var t = new Texture2D(n, n, TextureFormat.RGBA32, false) { wrapMode = TextureWrapMode.Clamp };
            var px = new Color[n * n];
            for (int y = 0; y < n; y++) for (int x = 0; x < n; x++)
                {
                    float d = Vector2.Distance(new Vector2((x + 0.5f) / n, (y + 0.5f) / n), new Vector2(cx, cy)) / r;
                    float k = Mathf.Clamp01((d - start) / (1 - start));
                    if (soft) k = 1 - Mathf.Pow(1 - Mathf.Clamp01(d), 2.2f);
                    else k = k * k * (3 - 2 * k);
                    px[y * n + x] = Color.Lerp(inner, outer, k);
                }
            t.SetPixels(px); t.Apply(); return t;
        }

        /// <summary>Tileable fractal noise turned into soft wisps (white with alpha), so a RawImage tint colours it.</summary>
        public static Texture2D MistTex(int seed)
        {
            const int N = 256;
            var t = new Texture2D(N, N, TextureFormat.RGBA32, false) { wrapMode = TextureWrapMode.Repeat, filterMode = FilterMode.Bilinear };
            var px = new Color32[N * N];
            float ox = seed * 17.3f, oy = seed * 5.1f;
            float Fbm(float x, float y)
            {
                float v = 0, a = 0.5f, f = 1, sum = 0;
                for (int o = 0; o < 5; o++) { v += a * Mathf.PerlinNoise(ox + x * f, oy + y * f); sum += a; a *= 0.5f; f *= 2; }
                return v / sum;
            }
            const float P = 4; // noise period across the tile
            for (int y = 0; y < N; y++) for (int x = 0; x < N; x++)
                {
                    float u = (float)x / N, v = (float)y / N, X = u * P, Y = v * P;
                    // blend four shifted samples so the tile wraps seamlessly
                    float n = Fbm(X, Y) * (1 - u) * (1 - v) + Fbm(X - P, Y) * u * (1 - v) + Fbm(X, Y - P) * (1 - u) * v + Fbm(X - P, Y - P) * u * v;
                    n = (n - 0.5f) * 1.9f + 0.5f; // the blend flattens contrast: restore it
                    float a = Mathf.Clamp01((n - 0.36f) / 0.55f); a = a * a * (3 - 2 * a);
                    px[y * N + x] = new Color32(255, 255, 255, (byte)(a * 255));
                }
            t.SetPixels32(px); t.Apply(); return t;
        }
    }

    /// <summary>A text-only menu entry: dim at rest, warm and glowing when hovered or picked with the keys.</summary>
    public class MenuItem : MonoBehaviour, IPointerEnterHandler, IPointerClickHandler
    {
        public Text text; public Outline glow; public Action onClick; public MenuList list;
        public Color rest = new(0.62f, 0.64f, 0.68f), hot = new(0.94f, 0.86f, 0.71f);
        public void OnPointerEnter(PointerEventData e) => list.Select(this);
        public void OnPointerClick(PointerEventData e) => onClick?.Invoke();
        public void SetHot(bool on) { text.color = on ? hot : rest; glow.enabled = on; }
    }

    /// <summary>Keeps one menu entry highlighted; up/down move it and Enter picks it.</summary>
    public class MenuList : MonoBehaviour
    {
        public readonly List<MenuItem> items = new(); int sel;
        void OnEnable() { if (items.Count > 0) Select(items[0]); }
        public void Select(MenuItem it) { sel = items.IndexOf(it); for (int i = 0; i < items.Count; i++) items[i].SetHot(i == sel); }
        void Update()
        {
            var kb = Keyboard.current; if (kb == null || items.Count == 0) return;
            if (kb.downArrowKey.wasPressedThisFrame || kb.sKey.wasPressedThisFrame) Select(items[(sel + 1) % items.Count]);
            if (kb.upArrowKey.wasPressedThisFrame || kb.wKey.wasPressedThisFrame) Select(items[(sel + items.Count - 1) % items.Count]);
            if (kb.enterKey.wasPressedThisFrame || kb.numpadEnterKey.wasPressedThisFrame) items[sel].onClick?.Invoke();
        }
    }
}
