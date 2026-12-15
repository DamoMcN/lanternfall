using System.Collections.Generic;
using UnityEngine;
using UnityEngine.UI;

namespace Lanternfall.View
{
    public enum UiThemeKind { Classic, IronLantern, GraveParchment, Hollow }

    /// <summary>Interface themes. The HUD is built with one base palette; UiSkin re-skins every graphic under the
    /// canvas each frame it changes (fonts, panel frames, colours), so themes can be swapped live from the menu.</summary>
    public class UiTheme
    {
        public static UiThemeKind Current = UiThemeKind.IronLantern;
        public static readonly string[] Names = { "Classic", "Iron Lantern", "Grave Parchment", "Hollow" };

        public string[] fonts; public Color bg, ink, accent, accentDark, edge; public float bgAlpha = 1, frameBorder = 14;
        public System.Func<Texture2D> frame;
        public bool keepOutlines;

        public static UiTheme Get(UiThemeKind k)
        {
            switch (k)
            {
                case UiThemeKind.IronLantern:
                    return new UiTheme
                    {
                        fonts = new[] { "Georgia", "Cambria", "Times New Roman" },
                        bg = new Color(0.075f, 0.068f, 0.062f), bgAlpha = 1.12f,
                        ink = new Color(0.9f, 0.83f, 0.7f), accent = new Color(0.98f, 0.58f, 0.22f), accentDark = new Color(0.42f, 0.19f, 0.06f),
                        edge = new Color(0.55f, 0.3f, 0.14f, 0.9f), frame = IronFrame,
                    };
                case UiThemeKind.GraveParchment:
                    return new UiTheme
                    {
                        fonts = new[] { "Palatino Linotype", "Book Antiqua", "Georgia" },
                        bg = new Color(0.15f, 0.12f, 0.095f), bgAlpha = 1.15f,
                        ink = new Color(0.88f, 0.81f, 0.66f), accent = new Color(0.82f, 0.16f, 0.12f), accentDark = new Color(0.36f, 0.06f, 0.05f),
                        edge = new Color(0.08f, 0.05f, 0.03f, 1), frame = BurntFrame, frameBorder = 18,
                    };
                case UiThemeKind.Hollow:
                    return new UiTheme
                    {
                        fonts = new[] { "Bahnschrift Light", "Segoe UI Light", "Segoe UI" },
                        bg = new Color(0.01f, 0.012f, 0.014f), bgAlpha = 0.85f,
                        ink = new Color(0.84f, 0.86f, 0.87f), accent = new Color(0.88f, 0.16f, 0.22f), accentDark = new Color(0.3f, 0.03f, 0.06f),
                        edge = new Color(0.8f, 0.82f, 0.84f, 0.35f), frame = HairlineFrame, frameBorder = 10,
                    };
            }
            return null;
        }

        /// <summary>Recolour a colour from the base palette into this theme, keeping its role (panel, text, highlight, status).</summary>
        public Color Map(Color c, bool isText)
        {
            Color.RGBToHSV(c, out var h, out var s, out var v);
            if (isText)
            {
                if (s > 0.45f && (h > 0.08f && h < 0.17f)) return new Color(accent.r, accent.g, accent.b, c.a);     // golden hotkeys / highlights
                if (s > 0.35f) return c;                                                                               // status colours stay
                return new Color(ink.r * (0.35f + v * 0.7f), ink.g * (0.35f + v * 0.7f), ink.b * (0.35f + v * 0.7f), c.a);
            }
            if (v < 0.22f && s < 0.75f) // panels and buttons
            {
                float k = Mathf.Clamp(v / 0.1f, 0.45f, 2.6f);
                return new Color(bg.r * k, bg.g * k, bg.b * k, Mathf.Clamp01(c.a * bgAlpha));
            }
            if (s > 0.6f && v < 0.5f && h > 0.05f && h < 0.13f) return new Color(accentDark.r, accentDark.g, accentDark.b, c.a); // selected (amber) buttons
            return c;
        }

        // ---- procedural 9-slice frames
        static Texture2D NewTex() => new Texture2D(64, 64, TextureFormat.RGBA32, false) { wrapMode = TextureWrapMode.Clamp, filterMode = FilterMode.Bilinear };

        static Texture2D IronFrame()
        {
            var t = NewTex(); var px = new Color32[64 * 64];
            for (int y = 0; y < 64; y++) for (int x = 0; x < 64; x++)
                {
                    int d = Mathf.Min(Mathf.Min(x, 63 - x), Mathf.Min(y, 63 - y));
                    Color c = Color.clear;
                    if (d <= 3)
                    {
                        float rust = Mathf.PerlinNoise(x * 0.5f + 9, y * 0.5f);
                        c = Color.Lerp(new Color(0.62f, 0.34f, 0.16f), new Color(0.28f, 0.17f, 0.12f), rust) * (d == 0 || d == 3 ? 0.65f : 1); c.a = 1;
                    }
                    else if (d == 4) c = new Color(0, 0, 0, 0.6f);
                    foreach (var (rx, ry) in new[] { (9, 9), (54, 9), (9, 54), (54, 54) })
                    {
                        float dd = Vector2.Distance(new Vector2(x, y), new Vector2(rx, ry));
                        if (dd < 2.8f) { float sh = Mathf.Clamp01(1.1f - dd * 0.3f + (x < rx && y > ry ? 0.25f : 0)); c = new Color(0.85f, 0.6f, 0.4f) * sh; c.a = 1; }
                    }
                    px[y * 64 + x] = c;
                }
            t.SetPixels32(px); t.Apply(); return t;
        }

        static Texture2D BurntFrame()
        {
            var t = NewTex(); var px = new Color32[64 * 64];
            for (int y = 0; y < 64; y++) for (int x = 0; x < 64; x++)
                {
                    float d = Mathf.Min(Mathf.Min(x, 63 - x), Mathf.Min(y, 63 - y));
                    float n = Mathf.PerlinNoise(x * 0.3f + 3, y * 0.3f + 11) * 6;
                    float e = d - n * 0.7f;
                    Color c;
                    if (e < 1.2f) c = new Color(0.02f, 0.015f, 0.01f, 0.95f);                    // charred lip
                    else if (e < 9) c = new Color(0.1f, 0.05f, 0.02f, Mathf.Lerp(0.85f, 0, (e - 1.2f) / 7.8f)); // scorch fading inward
                    else c = Color.clear;
                    if (e >= 1.2f && e < 2.2f) c = new Color(0.55f, 0.22f, 0.08f, 0.8f);            // faint ember glow along the burn
                    px[y * 64 + x] = c;
                }
            t.SetPixels32(px); t.Apply(); return t;
        }

        static Texture2D HairlineFrame()
        {
            var t = NewTex(); var px = new Color32[64 * 64];
            for (int y = 0; y < 64; y++) for (int x = 0; x < 64; x++)
                {
                    int d = Mathf.Min(Mathf.Min(x, 63 - x), Mathf.Min(y, 63 - y));
                    bool corner = (x < 10 || x > 53) && (y < 10 || y > 53);
                    Color c = Color.clear;
                    if (d == 1) c = new Color(0.85f, 0.86f, 0.88f, 0.28f);
                    if (corner && d <= 2 && d >= 1) c = new Color(0.9f, 0.9f, 0.92f, 0.9f);
                    px[y * 64 + x] = c;
                }
            t.SetPixels32(px); t.Apply(); return t;
        }
    }

    public class UiSkin : MonoBehaviour
    {
        class Rec { public Color orig, set; public Font origFont; public GameObject frame; }
        readonly Dictionary<Graphic, Rec> recs = new();
        readonly List<Graphic> tmp = new();
        UiThemeKind applied = (UiThemeKind)(-1);
        UiTheme theme; Font themeFont; Sprite frameSprite;

        void Rebuild()
        {
            applied = UiTheme.Current; theme = UiTheme.Get(applied);
            themeFont = null; frameSprite = null;
            if (theme != null)
            {
                themeFont = Font.CreateDynamicFontFromOSFont(theme.fonts, 16);
                var tex = theme.frame(); float b = theme.frameBorder;
                frameSprite = Sprite.Create(tex, new Rect(0, 0, 64, 64), new Vector2(0.5f, 0.5f), 100, 0, SpriteMeshType.FullRect, new Vector4(b, b, b, b));
            }
            foreach (var kv in recs) { kv.Value.set = new Color(-1, -1, -1, -1); if (kv.Value.frame != null) { Destroy(kv.Value.frame); kv.Value.frame = null; } } // force re-skin
        }

        void LateUpdate()
        {
            if (applied != UiTheme.Current) Rebuild();
            tmp.Clear(); GetComponentsInChildren(true, tmp);
            foreach (var gr in tmp)
            {
                if (gr is RawImage || gr.gameObject.name == "skinframe" || gr.gameObject.name.StartsWith("noskin")) continue;
                if (!recs.TryGetValue(gr, out var r))
                {
                    r = new Rec { orig = gr.color, set = new Color(-1, -1, -1, -1) };
                    if (gr is Text t0) r.origFont = t0.font;
                    recs[gr] = r;
                }
                else if (gr.color != r.set) r.orig = gr.color; // the HUD changed it: treat as the new base colour
                if (gr.color == r.set) continue;
                bool isText = gr is Text;
                Color c = theme == null ? r.orig : theme.Map(r.orig, isText);
                gr.color = c; r.set = c;
                if (gr is Text t)
                {
                    t.font = themeFont != null ? themeFont : r.origFont;
                }
                else if (gr is Image img && img.sprite == null)
                {
                    var sz = img.rectTransform.rect.size;
                    bool framed = theme != null && sz.x >= 34 && sz.y >= 30 && sz.x < 1500 && r.orig.a > 0.3f && Mathf.Max(c.r, Mathf.Max(c.g, c.b)) < 0.45f;
                    if (framed && r.frame == null)
                    {
                        var go = new GameObject("skinframe", typeof(RectTransform)); var frt = (RectTransform)go.transform; frt.SetParent(img.transform, false);
                        frt.anchorMin = Vector2.zero; frt.anchorMax = Vector2.one; frt.offsetMin = Vector2.zero; frt.offsetMax = Vector2.zero; frt.SetAsFirstSibling();
                        var fi = go.AddComponent<Image>(); fi.sprite = frameSprite; fi.type = Image.Type.Sliced; fi.fillCenter = false; fi.raycastTarget = false; fi.pixelsPerUnitMultiplier = 1.4f;
                        r.frame = go;
                    }
                    else if (!framed && r.frame != null) { Destroy(r.frame); r.frame = null; }
                    foreach (var ol in img.GetComponents<Outline>()) { ol.enabled = theme == null || !framed; if (theme != null) ol.effectColor = theme.edge; }
                }
            }
        }
    }

}
