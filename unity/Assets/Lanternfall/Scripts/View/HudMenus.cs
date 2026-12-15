using System;
using System.Collections.Generic;
using Lanternfall.Sim;
using UnityEngine;
using UnityEngine.EventSystems;
using UnityEngine.UI;

namespace Lanternfall.View
{
    /// <summary>A clickable word in the minimal menus: dim when off, warm and glowing when picked, brighter on hover.</summary>
    public class OptItem : MonoBehaviour, IPointerClickHandler, IPointerEnterHandler, IPointerExitHandler
    {
        public Text text; public Outline glow; public Func<bool> on; public Action click, hover;
        public Color off = new(0.44f, 0.47f, 0.5f), hot = new(0.94f, 0.86f, 0.71f), over = new(0.74f, 0.76f, 0.8f);
        bool inside;
        public void Refresh() { bool o = on != null && on(); text.color = o ? hot : inside ? over : off; glow.enabled = o; }
        public void OnPointerClick(PointerEventData e) { click?.Invoke(); }
        public void OnPointerEnter(PointerEventData e) { inside = true; hover?.Invoke(); Refresh(); }
        public void OnPointerExit(PointerEventData e) { inside = false; Refresh(); }
    }

    /// <summary>Skirmish, Settings and Campaign screens in the minimal mist style: plain text over soft dark backings.</summary>
    public partial class Hud
    {
        readonly List<OptItem> opts = new();
        static readonly Color Warm = new(0.94f, 0.86f, 0.71f), Dim = new(0.62f, 0.64f, 0.68f), LabCol = new(0.5f, 0.51f, 0.54f), DescCol = new(0.64f, 0.65f, 0.68f);
        static Sprite scrimSprite;

        // ---- layout helpers: everything is placed from the top left of the 1920x1080 reference canvas
        RectTransform TL(Transform parent, float x, float y, float w, float h, string name = "noskin")
            => Rt(parent, name, new Vector2(0, 1), new Vector2(0, 1), new Vector2(0, 1), new Vector2(x, -y), new Vector2(w, h));

        Text Txt(Transform parent, string s, int size, Color col, float x, float y, float w, float h = 0, TextAnchor align = TextAnchor.UpperLeft)
        {
            var rt = TL(parent, x, y, w, h > 0 ? h : size + 10);
            var t = rt.gameObject.AddComponent<Text>(); t.font = menuFont; t.fontSize = size; t.color = col; t.alignment = align; t.text = s; t.raycastTarget = false;
            t.horizontalOverflow = h > 0 || w > 0 ? HorizontalWrapMode.Wrap : HorizontalWrapMode.Overflow; t.verticalOverflow = VerticalWrapMode.Overflow; t.lineSpacing = 1.15f;
            return t;
        }
        Text Lab(Transform p, string s, float x, float y) => Txt(p, Spaced(s.ToUpper()), 13, LabCol, x, y, 600);
        static string Spaced(string s) => string.Join(" ", s.ToCharArray()).Replace("   ", "    ");

        OptItem Opt(Transform parent, string s, int size, float x, float y, Func<bool> on, Action click, float w = 0)
        {
            var t = Txt(parent, s, size, Color.white, x, y, w > 0 ? w : s.Length * size * 0.62f + 10, size + 14);
            t.raycastTarget = true; t.horizontalOverflow = HorizontalWrapMode.Overflow;
            var glow = t.gameObject.AddComponent<Outline>(); glow.effectColor = new Color(1f, 0.66f, 0.35f, 0.14f); glow.effectDistance = new Vector2(1.2f, 1.2f);
            var o = t.gameObject.AddComponent<OptItem>(); o.text = t; o.glow = glow; o.on = on;
            o.click = () => { click(); R.sound.Play("ui"); RefreshMenu(); };
            opts.Add(o); o.Refresh(); return o;
        }

        /// <summary>A soft, slightly see-through dark backing so text reads over the mist without a hard box.</summary>
        Image Scrim(Transform parent, float x, float y, float w, float h)
        {
            if (scrimSprite == null)
            {
                const int n = 64; var tex = new Texture2D(n, n, TextureFormat.RGBA32, false) { wrapMode = TextureWrapMode.Clamp };
                var px = new Color32[n * n];
                for (int yy = 0; yy < n; yy++) for (int xx = 0; xx < n; xx++)
                    {
                        float d = Mathf.Min(Mathf.Min(xx, n - 1 - xx), Mathf.Min(yy, n - 1 - yy));
                        float a = Mathf.SmoothStep(0, 1, Mathf.Clamp01(d / 24f));
                        px[yy * n + xx] = new Color32(255, 255, 255, (byte)(a * 255));
                    }
                tex.SetPixels32(px); tex.Apply();
                scrimSprite = Sprite.Create(tex, new Rect(0, 0, n, n), new Vector2(0.5f, 0.5f), 100, 0, SpriteMeshType.FullRect, new Vector4(28, 28, 28, 28));
            }
            var rt = TL(parent, x - 30, y - 30, w + 60, h + 60);
            var img = rt.gameObject.AddComponent<Image>(); img.sprite = scrimSprite; img.type = Image.Type.Sliced; img.color = new Color(0.02f, 0.02f, 0.022f, 0.72f); img.raycastTarget = false;
            return img;
        }

        GameObject MkScreen(Transform m, string name) => Rt(m, name, Vector2.zero, Vector2.one, new Vector2(0.5f, 0.5f), Vector2.zero, Vector2.zero).gameObject;

        void Heading(Transform p, string title, string sub)
        {
            Txt(p, Spaced(title), 46, new Color(0.85f, 0.8f, 0.69f), 96, 70, 1600);
            if (sub != null) Txt(p, Spaced(sub.ToUpper()), 12, new Color(0.44f, 0.45f, 0.48f), 98, 136, 1000);
        }

        void Corner(Transform p, string s, int size, bool right, Action click, bool warm = false)
        {
            var t = Txt(p, s, size, Dim, right ? 1920 - 110 - 700 : 96, 1080 - 60 - size - 10, 700, size + 14, right ? TextAnchor.MiddleRight : TextAnchor.MiddleLeft);
            t.raycastTarget = true;
            var glow = t.gameObject.AddComponent<Outline>(); glow.effectColor = new Color(1f, 0.66f, 0.35f, 0.14f); glow.effectDistance = new Vector2(1.2f, 1.2f);
            var o = t.gameObject.AddComponent<OptItem>(); o.text = t; o.glow = glow; o.on = () => warm; o.off = Dim; o.click = click;
            if (warm) o.hot = Warm; opts.Add(o);
        }

        // ================================================================== skirmish
        RawImage preview; readonly RawImage[] thumbs = new RawImage[6]; readonly Outline[] thumbRing = new Outline[6];
        Text mapTitle, mapDesc, facDesc; int mapsSeed = -1;
        static readonly string[] MapDescs =
        {
            "A winding sea channel splits the land in two. Fords and bridges are the only ways across.",
            "Rivers run into a central lake and carve the land into pieces. Every crossing has a bridge or a ford, so armies funnel through them.",
            "Open country broken up by lakes, sometimes joined by a river. Plenty of room to manoeuvre.",
            "A scatter of islands linked by bridges. The sea matters as much as the land.",
            "Dry, rocky high ground with one winding river between the bases.",
        };

        void BuildSkirmish(Transform m)
        {
            skirScr = MkScreen(m, "Skirmish"); var p = skirScr.transform;
            Heading(p, "SKIRMISH", "One night. Your rules.");
            Scrim(p, 66, 240, 760, 400);
            Lab(p, "Side", 96, 250);
            Opt(p, "Lamplighters", 24, 96, 276, () => R.menuFaction == 'L', () => R.menuFaction = 'L');
            Opt(p, "Drowned Choir", 24, 300, 276, () => R.menuFaction == 'G', () => R.menuFaction = 'G');
            facDesc = Txt(p, "", 17, DescCol, 96, 322, 690);
            Lab(p, "Opponent", 96, 410);
            string[] diffs = { "easy", "normal", "hard" }; float dx = 96;
            foreach (var d0 in diffs) { var d = d0; Opt(p, char.ToUpper(d[0]) + d.Substring(1), 24, dx, 436, () => R.menuDifficulty == d, () => R.menuDifficulty = d); dx += d == "easy" ? 96 : 128; }
            Lab(p, "Mutators", 96, 510);
            var mu = R.menuMut;
            var muts = new (string n, Func<bool> get, Action flip, float x, int row)[]
            {
                ("Gold Rush", () => mu.goldRush, () => mu.goldRush = !mu.goldRush, 96, 0),
                ("Meteor Shower", () => mu.meteors, () => mu.meteors = !mu.meteors, 250, 0),
                ("Endless Night", () => mu.endlessNight, () => mu.endlessNight = !mu.endlessNight, 452, 0),
                ("Glass Cannons", () => mu.glassCannons, () => mu.glassCannons = !mu.glassCannons, 640, 0),
                ("Wildfire", () => mu.wildfire, () => mu.wildfire = !mu.wildfire, 96, 1),
                ("Chaos Weather", () => mu.chaosWeather, () => mu.chaosWeather = !mu.chaosWeather, 222, 1),
                ("Turbo", () => mu.turbo, () => mu.turbo = !mu.turbo, 418, 1),
            };
            foreach (var mm in muts) { var q = mm; Opt(p, q.n, 21, q.x, 536 + q.row * 36, q.get, () => q.flip()); }

            // map picker
            Scrim(p, 980, 240, 840, 700);
            Lab(p, "Map", 990, 250);
            string[] keys = { "random", "strait", "rivers", "lakes", "isles", "highlands" };
            string[] names = { "Random", "The Strait", "Crossed Rivers", "Lakelands", "Shattered Isles", "Dry Highlands" };
            for (int i = 0; i < 6; i++)
            {
                string key = keys[i]; float tx = 994 + (i % 2) * 130, ty = 282 + (i / 2) * 150;
                var r = TL(p, tx, ty, 108, 108);
                var ri = r.gameObject.AddComponent<RawImage>(); ri.raycastTarget = true; thumbs[i] = ri;
                var ring = r.gameObject.AddComponent<Outline>(); ring.effectColor = new Color(0.94f, 0.66f, 0.38f, 0.9f); ring.effectDistance = new Vector2(2, -2); thumbRing[i] = ring;
                var btn = r.gameObject.AddComponent<Button>(); btn.transition = Selectable.Transition.None;
                btn.onClick.AddListener(() => { R.menuLayout = key; R.sound.Play("ui"); RefreshMenu(); });
                Opt(p, names[i], 15, tx - 16, ty + 114, () => R.menuLayout == key, () => R.menuLayout = key, 140).text.alignment = TextAnchor.UpperCenter;
            }
            var pr = TL(p, 1300, 282, 500, 500); preview = pr.gameObject.AddComponent<RawImage>(); preview.raycastTarget = false;
            mapTitle = Txt(p, "", 28, Warm, 1300, 796, 500);
            mapDesc = Txt(p, "", 17, DescCol, 1300, 838, 500);
            Txt(p, "Seed", 18, Dim, 1300, 906, 60);
            var sf = TL(p, 1360, 902, 110, 30);
            var hit = sf.gameObject.AddComponent<Image>(); hit.color = new Color(0, 0, 0, 0); // gives the field something to click
            var stGo = new GameObject("noskin", typeof(RectTransform)); stGo.transform.SetParent(sf, false);
            var stRt = (RectTransform)stGo.transform; stRt.anchorMin = Vector2.zero; stRt.anchorMax = Vector2.one; stRt.offsetMin = stRt.offsetMax = Vector2.zero;
            var st = stGo.AddComponent<Text>(); st.font = menuFont; st.fontSize = 20; st.color = Warm; st.alignment = TextAnchor.MiddleLeft; st.supportRichText = false;
            seedField = sf.gameObject.AddComponent<InputField>(); seedField.textComponent = st; seedField.contentType = InputField.ContentType.IntegerNumber; seedField.characterLimit = 6;
            seedField.text = R.menuSeed.ToString();
            seedField.onEndEdit.AddListener(v => { R.menuSeed = int.TryParse(v, out var s) && s > 0 ? s : 1; RefreshMenu(); });
            Opt(p, "↻ New seed", 18, 1490, 902, () => true, () => { R.menuSeed = UnityEngine.Random.Range(1, 99999); seedField.text = R.menuSeed.ToString(); }).hot = new Color(0.94f, 0.69f, 0.44f);

            Corner(p, "Back", 24, false, () => MenuScreen(mainScr));
            Corner(p, "Begin", 40, true, () =>
            {
                R.menuSeed = int.TryParse(seedField.text, out var s) && s > 0 ? s : 1;
                R.sound.Play("ui_select"); R.StartGame();
            }, true);
        }

        /// <summary>Thumbnails and the big preview are rendered from the real generator for the current seed.</summary>
        void RefreshMaps()
        {
            if (preview == null) return;
            facDesc.text = R.menuFaction == 'L'
                ? "Builders of light. Lamp posts claim the land, fire scorches the dark. Hero: the Sun Warden."
                : "Creatures of the deep dark. They smother light, heal in shadow and sing from the water. Hero: Mother Murk.";
            string[] keys = { "random", "strait", "rivers", "lakes", "isles", "highlands" };
            if (mapsSeed != R.menuSeed)
            {
                mapsSeed = R.menuSeed;
                for (int i = 0; i < 6; i++)
                {
                    if (thumbs[i].texture != null) Destroy(thumbs[i].texture);
                    thumbs[i].texture = MapPreview.Render(MapGen.Generate(R.menuSeed, keys[i]), i == 0);
                }
            }
            int sel = Mathf.Max(0, Array.IndexOf(keys, R.menuLayout));
            for (int i = 0; i < 6; i++) { thumbRing[i].enabled = i == sel; thumbs[i].color = i == sel ? Color.white : new Color(1, 1, 1, 0.6f); }
            var gm = MapGen.Generate(R.menuSeed, R.menuLayout);
            if (preview.texture != null) Destroy(preview.texture);
            preview.texture = MapPreview.Render(gm, false);
            int li = Array.IndexOf(MapGen.LayoutKeys, gm.layout);
            mapTitle.text = (sel == 0 ? "Random: " : "") + MapGen.LayoutName(gm.layout);
            mapDesc.text = li >= 0 ? MapDescs[li] : "";
        }

        // ================================================================== settings
        int setCat; Transform setRows; Text setDesc;
        void BuildSettings(Transform m)
        {
            setScr = MkScreen(m, "Settings"); var p = setScr.transform;
            Heading(p, "SETTINGS", null);
            Scrim(p, 66, 230, 230, 160);
            string[] cats = { "Graphics", "Audio", "Controls" };
            for (int i = 0; i < cats.Length; i++) { int k = i; Opt(p, cats[i], 24, 96, 240 + i * 49, () => setCat == k, () => setCat = k); }
            Scrim(p, 430, 230, 940, 420);
            setRows = TL(p, 0, 0, 1920, 1080);
            setDesc = Txt(p, "", 17, DescCol, 460, 600, 900);
            Corner(p, "Back", 24, false, () => MenuScreen(mainScr));
            Corner(p, "Restore defaults", 18, true, () =>
            {
                VisualStyle.Current = StyleKind.Dread; UiTheme.Current = UiThemeKind.IronLantern; AudioListener.volume = 1; R.sound.muted = false;
                R.sound.Play("ui"); RefreshMenu();
            });
        }

        void RefreshSettings()
        {
            if (setRows == null) return;
            for (int i = setRows.childCount - 1; i >= 0; i--)
            {
                var c = setRows.GetChild(i); var oi = c.GetComponent<OptItem>(); if (oi != null) opts.Remove(oi); Destroy(c.gameObject);
            }
            var rows = new List<(string name, string val, Action prev, Action next, string desc)>();
            int Cyc(int v, int d, int n) => (v + d + n) % n;
            if (setCat == 0)
            {
                string[] styleDesc = { "The original look: clean colours and soft light.", "Painted ground and toy-like warm lighting.", "Inky outlines and ember highlights.", "Soft storybook colours.", "Drained colour, heavy fog and guttering lanterns. The horror look." };
                int sv = (int)VisualStyle.Current, uv = (int)UiTheme.Current;
                rows.Add(("Art style", VisualStyle.Names[sv], () => VisualStyle.Current = (StyleKind)Cyc(sv, -1, VisualStyle.Names.Length), () => VisualStyle.Current = (StyleKind)Cyc(sv, 1, VisualStyle.Names.Length), styleDesc[Mathf.Min(sv, styleDesc.Length - 1)] + " Applies to the next match."));
                rows.Add(("Interface", UiTheme.Names[uv], () => UiTheme.Current = (UiThemeKind)Cyc(uv, -1, UiTheme.Names.Length), () => UiTheme.Current = (UiThemeKind)Cyc(uv, 1, UiTheme.Names.Length), "Frames and colours for the in-game panels."));
                Action fs = () => UnityEngine.Screen.fullScreen = !UnityEngine.Screen.fullScreen;
                rows.Add(("Fullscreen", UnityEngine.Screen.fullScreen ? "On" : "Off", fs, fs, "Play in a window or fill the screen."));
                Action vs = () => QualitySettings.vSyncCount = QualitySettings.vSyncCount > 0 ? 0 : 1;
                rows.Add(("Vertical sync", QualitySettings.vSyncCount > 0 ? "On" : "Off", vs, vs, "Locks the frame rate to your screen to stop tearing."));
            }
            else if (setCat == 1)
            {
                int vol = Mathf.RoundToInt(AudioListener.volume * 10);
                rows.Add(("Volume", vol * 10 + "%", () => AudioListener.volume = Mathf.Max(0, vol - 1) / 10f, () => AudioListener.volume = Mathf.Min(10, vol + 1) / 10f, "Master volume for music and effects."));
                Action mt = () => R.sound.muted = !R.sound.muted;
                rows.Add(("Sound", R.sound.muted ? "Off" : "On", mt, mt, "Mute everything. M toggles this in a match."));
            }
            else
            {
                rows.Add(("Select", "Left click or drag", null, null, ""));
                rows.Add(("Command", "Right click", null, null, ""));
                rows.Add(("Pan", "Arrows, screen edge, middle drag", null, null, ""));
                rows.Add(("Zoom", "Mouse wheel", null, null, ""));
                rows.Add(("Cancel", "Esc", null, null, ""));
                rows.Add(("Help", "F1", null, null, ""));
            }
            setDesc.text = rows.Count > 0 ? rows[0].desc : "";
            setDesc.rectTransform.anchoredPosition = new Vector2(460, -(240 + rows.Count * 54 + 24));
            for (int i = 0; i < rows.Count; i++)
            {
                var r = rows[i]; float y = 240 + i * 54;
                var nm = Txt(setRows, r.name, 24, i == 0 ? Warm : Dim, 460, y, 400);
                var line = TL(setRows, 460, y + 44, 900, 1); var li = line.gameObject.AddComponent<Image>(); li.color = new Color(0.6f, 0.62f, 0.66f, 0.12f); li.raycastTarget = false;
                Txt(setRows, r.val, 24, Warm, 980, y, 340, 34, TextAnchor.UpperRight);
                if (r.prev != null)
                {
                    var pv = r.prev; var nx = r.next; string d = r.desc;
                    var a = Opt(setRows, "‹", 24, 950, y - 2, () => false, pv, 30); a.hover = () => setDesc.text = d;
                    var b = Opt(setRows, "›", 24, 1340, y - 2, () => false, nx, 30); b.hover = () => setDesc.text = d;
                }
            }
        }

        // ================================================================== campaign
        void BuildCampaign(Transform m, MenuBackdrop backdrop)
        {
            campScr = MkScreen(m, "Campaign"); var p = campScr.transform;
            var world = CampaignMap.Build(p, backdrop);
            Heading(p, "THE LONG NIGHT", "Lamplighters  ·  3 of 37 regions lit");
            Scrim(p, 1380, 210, 440, 520);
            var kind = Txt(p, Spaced("FRONTIER"), 13, LabCol, 1380, 220, 440, 0, TextAnchor.UpperRight);
            var name = Txt(p, "", 40, Warm, 1180, 246, 640, 0, TextAnchor.UpperRight);
            var desc = Txt(p, "", 17, DescCol, 1400, 312, 420, 0, TextAnchor.UpperRight);
            Txt(p, Spaced("TO LIGHT IT"), 13, LabCol, 1380, 432, 440, 0, TextAnchor.UpperRight);
            var goal = Txt(p, "", 17, DescCol, 1380, 456, 440, 0, TextAnchor.UpperRight);
            Txt(p, Spaced("REWARD"), 13, LabCol, 1380, 520, 440, 0, TextAnchor.UpperRight);
            var reward = Txt(p, "", 17, DescCol, 1380, 544, 440, 0, TextAnchor.UpperRight);
            Txt(p, Spaced("DIFFICULTY"), 13, LabCol, 1380, 608, 440, 0, TextAnchor.UpperRight);
            string[] diffs = { "easy", "normal", "hard" }; string[] dn = { "Story", "Normal", "Hard" }; float dx = 1508;
            for (int i = 0; i < 3; i++) { var d = diffs[i]; Opt(p, dn[i], 24, dx, 636, () => R.menuDifficulty == d, () => R.menuDifficulty = d); dx += i == 0 ? 100 : 128; }
            void Show(CampaignMap.Region rg) { name.text = rg.name; desc.text = rg.desc; goal.text = rg.goal; reward.text = rg.reward; }
            world.onSelect = Show; Show(world.Selected);
            Corner(p, "Back", 24, false, () => MenuScreen(mainScr));
            Txt(p, "Lamplighters  ·  <color=#56585e>Drowned Choir</color>", 18, LabCol, 300, 1080 - 60 - 28, 600).supportRichText = true;
            Corner(p, "Push into the dark", 40, true, () =>
            {
                // until campaign missions exist, a region plays as a match on its own fixed map
                var rg = world.Selected; R.menuFaction = 'L'; R.menuLayout = rg.layout; R.menuSeed = rg.seed;
                R.sound.Play("ui_select"); R.StartGame();
            }, true);
        }
    }

    public partial class Hud
    {
        // ================================================================== A2 floating plates (in-game HUD)
        static Sprite plateSprite, discSprite, ringSprite;

        /// <summary>Rounded plate with a thin inner border baked in; tinted per faction.</summary>
        static Sprite PlateSprite()
        {
            if (plateSprite != null) return plateSprite;
            const int n = 48; const float rad = 10;
            var tex = new Texture2D(n, n, TextureFormat.RGBA32, false) { wrapMode = TextureWrapMode.Clamp };
            var px = new Color32[n * n];
            for (int y = 0; y < n; y++) for (int x = 0; x < n; x++)
                {
                    float cx = Mathf.Clamp(x + 0.5f, rad, n - rad), cy = Mathf.Clamp(y + 0.5f, rad, n - rad);
                    float d = rad - Mathf.Sqrt((x + 0.5f - cx) * (x + 0.5f - cx) + (y + 0.5f - cy) * (y + 0.5f - cy)); // distance inside the edge
                    float a = Mathf.Clamp01(d + 0.5f);
                    // body is dark (value 0.25), a bright 1.5px rim sits 3px in
                    float rim = Mathf.Clamp01(1 - Mathf.Abs(d - 3.5f) / 1.1f);
                    float v = Mathf.Lerp(0.16f, 1f, rim);
                    px[y * n + x] = new Color(v, v, v, a * Mathf.Lerp(0.9f, 1f, rim));
                }
            tex.SetPixels32(px); tex.Apply();
            return plateSprite = Sprite.Create(tex, new Rect(0, 0, n, n), new Vector2(0.5f, 0.5f), 100, 0, SpriteMeshType.FullRect, new Vector4(16, 16, 16, 16));
        }

        static Sprite CircleSprite(bool ring)
        {
            if (ring ? ringSprite != null : discSprite != null) return ring ? ringSprite : discSprite;
            const int n = 256; var tex = new Texture2D(n, n, TextureFormat.RGBA32, false) { wrapMode = TextureWrapMode.Clamp };
            var px = new Color32[n * n]; float R0 = n / 2f;
            for (int y = 0; y < n; y++) for (int x = 0; x < n; x++)
                {
                    float r = Mathf.Sqrt((x + 0.5f - R0) * (x + 0.5f - R0) + (y + 0.5f - R0) * (y + 0.5f - R0));
                    Color c;
                    if (ring)
                    {
                        float outer = Mathf.Clamp01(R0 - r), inner = Mathf.Clamp01(r - (R0 - 9));
                        float line = Mathf.Clamp01(1 - Mathf.Abs(r - (R0 - 4.5f)) / 1.3f);
                        float v = Mathf.Lerp(0.3f, 1f, line); c = new Color(v, v, v, outer * inner);
                    }
                    else c = new Color(1, 1, 1, Mathf.Clamp01(R0 - 1 - r));
                    px[y * n + x] = c;
                }
            tex.SetPixels32(px); tex.Apply();
            var sp = Sprite.Create(tex, new Rect(0, 0, n, n), new Vector2(0.5f, 0.5f), 100);
            if (ring) ringSprite = sp; else discSprite = sp; return sp;
        }

        /// <summary>Lamplighters get warm brass-edged plates, the dark side cold violet ones.</summary>
        void SkinPlates(char f)
        {
            bool L = f != 'G';
            var tint = L ? new Color(0.6f, 0.4f, 0.24f, 0.93f) : new Color(0.46f, 0.35f, 0.66f, 0.93f);
            foreach (var img in plates)
            {
                if (img == null) continue;
                img.sprite = PlateSprite(); img.type = Image.Type.Sliced; img.color = tint;
                if (!img.gameObject.name.StartsWith("noskin")) img.gameObject.name = "noskin " + img.gameObject.name;
                var b = img.GetComponent<Button>();
                if (b != null) { var cb = b.colors; cb.highlightedColor = new Color(1.4f, 1.3f, 1.2f); b.colors = cb; }
            }
            miniDisc.color = L ? new Color(0.05f, 0.06f, 0.05f) : new Color(0.05f, 0.04f, 0.07f); if (!miniDisc.name.StartsWith("noskin")) miniDisc.name = "noskin " + miniDisc.name;
            miniRing.color = L ? new Color(0.78f, 0.52f, 0.3f) : new Color(0.6f, 0.45f, 0.82f); if (!miniRing.name.StartsWith("noskin")) miniRing.name = "noskin " + miniRing.name;
        }
    }

    /// <summary>Top-down preview of a generated map for the menus: terrain colours, bridges and both start points.</summary>
    public static class MapPreview
    {
        public static Texture2D Render(GenMap m, bool mystery)
        {
            const int N = MapGen.N;
            var tex = new Texture2D(N, N, TextureFormat.RGBA32, false) { filterMode = FilterMode.Bilinear, wrapMode = TextureWrapMode.Clamp };
            var px = new Color32[N * N];
            for (int y = 0; y < N; y++) for (int x = 0; x < N; x++)
                {
                    int i = y * N + x; byte t = m.terrain[i]; float d = m.deco[i] / 255f * 0.08f;
                    Color c = t switch
                    {
                        MapGen.T_WATER => new Color(0.08f, 0.2f, 0.24f),
                        MapGen.T_SHALLOW => new Color(0.14f, 0.31f, 0.35f),
                        MapGen.T_SAND => new Color(0.42f, 0.37f, 0.25f),
                        MapGen.T_ROCK => new Color(0.29f, 0.28f, 0.27f),
                        MapGen.T_MARSH => new Color(0.14f, 0.19f, 0.16f),
                        MapGen.T_DIRT => new Color(0.24f, 0.2f, 0.14f),
                        MapGen.T_BRIDGE => new Color(0.6f, 0.44f, 0.25f),
                        _ => new Color(0.13f, 0.18f, 0.11f),
                    };
                    if (m.trees[i] > 0 && t != MapGen.T_BRIDGE) c = new Color(0.08f, 0.13f, 0.08f);
                    c += new Color(d, d, d);
                    if (mystery) c = Color.Lerp(c, new Color(0.05f, 0.05f, 0.055f), 0.82f);
                    px[(N - 1 - y) * N + x] = c;
                }
            if (!mystery)
                for (int k = 0; k < 2; k++)
                {
                    var s = m.starts[k]; var col = k == 0 ? new Color(1f, 0.7f, 0.28f) : new Color(0.93f, 0.95f, 1f);
                    for (int oy = -6; oy <= 6; oy++) for (int ox = -6; ox <= 6; ox++)
                        {
                            float r = Mathf.Sqrt(ox * ox + oy * oy); int x = s.x + ox, y = s.y + oy; if (x < 0 || y < 0 || x >= N || y >= N || r > 6) continue;
                            int pi = (N - 1 - y) * N + x; Color b = px[pi];
                            px[pi] = r < 2.6f ? col : Color.Lerp(b, col, 0.25f * (1 - r / 6));
                        }
                }
            tex.SetPixels32(px); tex.Apply(); return tex;
        }
    }
}
