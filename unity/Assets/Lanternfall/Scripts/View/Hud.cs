using System;
using System.Collections.Generic;
using System.Linq;
using Lanternfall.Sim;
using UnityEngine;
using UnityEngine.EventSystems;
using UnityEngine.UI;

namespace Lanternfall.View
{
    /// <summary>All screens, built with uGUI from code: main menu, in-game HUD (resources, minimap, selection panel,
    /// command card, messages, banner, tooltips, help) and the end screen. Port of the UI half of main.ts.</summary>
    public class Hud : MonoBehaviour
    {
        GameRunner R; Game g => R.game;
        Font font;
        Canvas canvas; RectTransform root;
        GameObject menu, hud, end, help;
        GameObject mainScr, skirScr, setScr, campScr; Font menuFont;

        // menu
        readonly List<(Image img, char f)> facBtns = new();
        readonly List<(Image img, string d)> diffBtns = new();
        readonly List<(Image img, Func<bool> on)> mutBtns = new();
        readonly List<(Image img, StyleKind k)> styleBtns = new();
        readonly List<(Image img, UiThemeKind k)> uiBtns = new();
        InputField seedField;

        // hud
        Text resT, resO, supply, tier, clock, eventTxt, modeHint, tipText, bannerTitle, bannerSub, heroTxt, idleTxt, speedTxt, pauseTxt, muteTxt;
        RectTransform msgBox, card, selPanel, tipBox, miniRect, dragBoxRt;
        CanvasGroup bannerGroup; float bannerT = 99;
        Image heroHp; GameObject heroBtn, idleBtn;
        RawImage miniBase, miniOver; Texture2D overTex; Color32[] overPix;
        readonly List<(GameObject go, Text t, float age, float life)> msgs = new();
        readonly List<(float x, float y, float t, Color c)> miniPings = new();
        public List<CardBtn> CurrentButtons { get; private set; } = new();
        readonly List<(RectTransform rt, CardBtn b)> cardRts = new();
        string cardSig = "";
        float slowT, miniT;
        Text endTitle, endStats; RawImage endChart;

        static readonly Color PanelCol = new(0.04f, 0.04f, 0.08f, 0.82f), Edge = new(0.9f, 0.7f, 0.35f, 0.5f);

        public void Init(GameRunner r)
        {
            R = r;
            font = Resources.GetBuiltinResource<Font>("LegacyRuntime.ttf");
            var cgo = new GameObject("UI", typeof(RectTransform));
            cgo.transform.SetParent(transform);
            canvas = cgo.AddComponent<Canvas>(); canvas.renderMode = RenderMode.ScreenSpaceOverlay; canvas.sortingOrder = 10;
            var sc = cgo.AddComponent<CanvasScaler>(); sc.uiScaleMode = CanvasScaler.ScaleMode.ScaleWithScreenSize; sc.referenceResolution = new Vector2(1920, 1080); sc.matchWidthOrHeight = 0.5f;
            cgo.AddComponent<GraphicRaycaster>();
            root = (RectTransform)cgo.transform;
            cgo.AddComponent<UiSkin>();
            BuildMenu(); BuildHud(); BuildEnd(); BuildHelp();
        }

        // ------------------------------------------------------------------ helpers
        RectTransform Rt(Transform parent, string name, Vector2 aMin, Vector2 aMax, Vector2 pivot, Vector2 pos, Vector2 size)
        {
            var go = new GameObject(name, typeof(RectTransform)); var rt = (RectTransform)go.transform; rt.SetParent(parent, false);
            rt.anchorMin = aMin; rt.anchorMax = aMax; rt.pivot = pivot; rt.anchoredPosition = pos; rt.sizeDelta = size; return rt;
        }
        RectTransform Panel(Transform parent, string name, Vector2 aMin, Vector2 aMax, Vector2 pivot, Vector2 pos, Vector2 size, Color col, bool block = true)
        {
            var rt = Rt(parent, name, aMin, aMax, pivot, pos, size);
            var img = rt.gameObject.AddComponent<Image>(); img.color = col; img.raycastTarget = block;
            return rt;
        }
        Text Label(Transform parent, string text, int size, Color col, TextAnchor align, Vector2 aMin, Vector2 aMax, Vector2 pos, Vector2 sz, FontStyle style = FontStyle.Normal)
        {
            var rt = Rt(parent, "Text", aMin, aMax, new Vector2(0.5f, 0.5f), pos, sz);
            var t = rt.gameObject.AddComponent<Text>(); t.font = font; t.fontSize = size; t.color = col; t.alignment = align; t.text = text; t.fontStyle = style;
            t.raycastTarget = false; t.supportRichText = true; t.horizontalOverflow = HorizontalWrapMode.Wrap; t.verticalOverflow = VerticalWrapMode.Overflow;
            var sh = rt.gameObject.AddComponent<Shadow>(); sh.effectColor = new Color(0, 0, 0, 0.8f); sh.effectDistance = new Vector2(1, -1);
            return t;
        }
        Text Fill(Transform parent, string text, int size, Color col, TextAnchor align = TextAnchor.MiddleCenter, FontStyle style = FontStyle.Normal)
            => Label(parent, text, size, col, align, Vector2.zero, Vector2.one, Vector2.zero, Vector2.zero, style);
        Button Btn(Transform parent, string label, Vector2 aMin, Vector2 aMax, Vector2 pivot, Vector2 pos, Vector2 size, Action onClick, int fsize = 18)
        {
            var rt = Panel(parent, "Btn " + label, aMin, aMax, pivot, pos, size, new Color(0.12f, 0.1f, 0.16f, 0.95f));
            var b = rt.gameObject.AddComponent<Button>();
            var cb = b.colors; cb.highlightedColor = new Color(1.3f, 1.2f, 1f); cb.pressedColor = new Color(0.8f, 0.8f, 0.8f); b.colors = cb;
            b.onClick.AddListener(() => onClick());
            Fill(rt, label, fsize, new Color(0.95f, 0.88f, 0.72f));
            var ol = rt.gameObject.AddComponent<Outline>(); ol.effectColor = Edge; ol.effectDistance = new Vector2(1, -1);
            return b;
        }
        static string Fmt(float t) { int m = Mathf.FloorToInt(t / 60), s = Mathf.FloorToInt(t % 60); return m + ":" + s.ToString("00"); }

        // ------------------------------------------------------------------ menu
        void BuildMenu()
        {
            var m = Rt(root, "Menu", Vector2.zero, Vector2.one, new Vector2(0.5f, 0.5f), Vector2.zero, Vector2.zero);
            menu = m.gameObject;
            var backdrop = menu.AddComponent<MenuBackdrop>(); backdrop.Build(m);
            backdrop.onBack = () => { if (!mainScr.activeSelf) MenuScreen(mainScr); };
            menuFont = Font.CreateDynamicFontFromOSFont(new[] { "Georgia", "Cambria", "Times New Roman" }, 32);

            // ---- main screen: title top left, text menu bottom left, nothing else
            mainScr = Rt(m, "Main", Vector2.zero, Vector2.one, new Vector2(0.5f, 0.5f), Vector2.zero, Vector2.zero).gameObject;
            MenuText(mainScr.transform, "L A N T E R N F A L L", 72, new Color(0.85f, 0.8f, 0.69f), new Vector2(0, 1), new Vector2(96, -84), new Vector2(1400, 96));
            MenuText(mainScr.transform, "T H E    C H O I R    I S    R I S I N G", 14, new Color(0.37f, 0.45f, 0.44f), new Vector2(0, 1), new Vector2(98, -190), new Vector2(800, 24));
            MenuText(mainScr.transform, "v0.4", 12, new Color(0.24f, 0.28f, 0.27f), new Vector2(1, 0), new Vector2(-96, 40), new Vector2(120, 20), TextAnchor.LowerRight);
            var list = mainScr.AddComponent<MenuList>();
            MenuEntry(list, "Campaign", 34, 296, () => MenuScreen(campScr));
            MenuEntry(list, "Skirmish", 34, 240, () => MenuScreen(skirScr));
            MenuEntry(list, "Settings", 34, 184, () => MenuScreen(setScr));
            MenuEntry(list, "Quit", 18, 120, () => { R.sound.Play("ui"); Application.Quit(); });
            list.Select(list.items[0]);

            // ---- campaign: not built yet
            campScr = Rt(m, "Campaign", Vector2.zero, Vector2.one, new Vector2(0.5f, 0.5f), Vector2.zero, Vector2.zero).gameObject;
            var cbox = Panel(campScr.transform, "Box", new Vector2(0.5f, 0.5f), new Vector2(0.5f, 0.5f), new Vector2(0.5f, 0.5f), Vector2.zero, new Vector2(760, 300), PanelCol);
            Label(cbox, "Campaign", 44, Pal.LLight, TextAnchor.MiddleCenter, new Vector2(0.5f, 1), new Vector2(0.5f, 1), new Vector2(0, -60), new Vector2(700, 60), FontStyle.Bold);
            Label(cbox, "Coming soon. The world lies under the Choir's mist: you will push into it region by region until it is all lit.", 20, new Color(0.85f, 0.82f, 0.78f), TextAnchor.MiddleCenter, new Vector2(0.5f, 1), new Vector2(0.5f, 1), new Vector2(0, -140), new Vector2(660, 70));
            Btn(cbox, "Back", new Vector2(0.5f, 0), new Vector2(0.5f, 0), new Vector2(0.5f, 0), new Vector2(0, 30), new Vector2(200, 50), () => MenuScreen(mainScr), 20);

            // ---- skirmish setup
            skirScr = Rt(m, "Skirmish", Vector2.zero, Vector2.one, new Vector2(0.5f, 0.5f), Vector2.zero, Vector2.zero).gameObject;
            var box = Panel(skirScr.transform, "Box", new Vector2(0.5f, 0.5f), new Vector2(0.5f, 0.5f), new Vector2(0.5f, 0.5f), Vector2.zero, new Vector2(980, 820), PanelCol);
            Label(box, "Skirmish", 60, Pal.LLight, TextAnchor.MiddleCenter, new Vector2(0.5f, 1), new Vector2(0.5f, 1), new Vector2(0, -70), new Vector2(900, 80), FontStyle.Bold);
            Label(box, "Light is territory. Hold back the dark, or become it.", 22, new Color(0.8f, 0.78f, 0.9f), TextAnchor.MiddleCenter, new Vector2(0.5f, 1), new Vector2(0.5f, 1), new Vector2(0, -130), new Vector2(900, 30));

            // factions
            var fdesc = new Dictionary<char, (string n, string d)>
            {
                ['L'] = ("The Lamplighters", "Builders of light. Lamp posts claim land, fire scorches the dark. Hero: the Sun Warden (Solar Flare)."),
                ['G'] = ("The Gloam", "Creatures of the dark. They smother light, heal in shadow and strike from the night. Hero: Mother Murk (Swallow).")
            };
            int fi = 0;
            foreach (var f in new[] { 'L', 'G' })
            {
                var rt = Panel(box, "Faction" + f, new Vector2(0.5f, 1), new Vector2(0.5f, 1), new Vector2(0.5f, 1), new Vector2(fi == 0 ? -230 : 230, -175), new Vector2(430, 170), new Color(0.1f, 0.08f, 0.14f, 1));
                var img = rt.GetComponent<Image>(); var b = rt.gameObject.AddComponent<Button>(); char fc = f;
                b.onClick.AddListener(() => { R.menuFaction = fc; R.sound.Play("ui_select"); RefreshMenu(); });
                Label(rt, fdesc[f].n, 30, Pal.Light(f), TextAnchor.UpperCenter, new Vector2(0.5f, 1), new Vector2(0.5f, 1), new Vector2(0, -28), new Vector2(400, 40), FontStyle.Bold);
                Label(rt, fdesc[f].d, 17, new Color(0.85f, 0.82f, 0.78f), TextAnchor.UpperCenter, new Vector2(0.5f, 1), new Vector2(0.5f, 1), new Vector2(0, -100), new Vector2(390, 90));
                facBtns.Add((img, f)); fi++;
            }
            // difficulty
            Label(box, "Opponent", 22, new Color(0.9f, 0.85f, 0.7f), TextAnchor.MiddleLeft, new Vector2(0.5f, 1), new Vector2(0.5f, 1), new Vector2(-350, -385), new Vector2(200, 30));
            string[] diffs = { "easy", "normal", "hard" };
            for (int i = 0; i < 3; i++)
            {
                string d = diffs[i];
                var b = Btn(box, char.ToUpper(d[0]) + d.Substring(1), new Vector2(0.5f, 1), new Vector2(0.5f, 1), new Vector2(0.5f, 0.5f), new Vector2(-120 + i * 180, -385), new Vector2(160, 46), () => { R.menuDifficulty = d; R.sound.Play("ui"); RefreshMenu(); });
                diffBtns.Add((b.GetComponent<Image>(), d));
            }
            // mutators
            Label(box, "Mutators", 22, new Color(0.9f, 0.85f, 0.7f), TextAnchor.MiddleLeft, new Vector2(0.5f, 1), new Vector2(0.5f, 1), new Vector2(-350, -450), new Vector2(200, 30));
            var mu = R.menuMut;
            var muts = new (string n, Func<bool> get, Action flip)[]
            {
                ("Gold Rush", () => mu.goldRush, () => mu.goldRush = !mu.goldRush),
                ("Meteor Shower", () => mu.meteors, () => mu.meteors = !mu.meteors),
                ("Endless Night", () => mu.endlessNight, () => mu.endlessNight = !mu.endlessNight),
                ("Glass Cannons", () => mu.glassCannons, () => mu.glassCannons = !mu.glassCannons),
                ("Wildfire", () => mu.wildfire, () => mu.wildfire = !mu.wildfire),
                ("Chaos Weather", () => mu.chaosWeather, () => mu.chaosWeather = !mu.chaosWeather),
                ("Turbo", () => mu.turbo, () => mu.turbo = !mu.turbo),
            };
            for (int i = 0; i < muts.Length; i++)
            {
                var mm = muts[i]; int row = i / 4, col = i % 4;
                var b = Btn(box, mm.n, new Vector2(0.5f, 1), new Vector2(0.5f, 1), new Vector2(0.5f, 0.5f), new Vector2(-330 + col * 220, -500 - row * 58), new Vector2(205, 46), () => { mm.flip(); R.sound.Play("ui"); RefreshMenu(); }, 17);
                mutBtns.Add((b.GetComponent<Image>(), mm.get));
            }
            // seed + start
            Label(box, "Map seed", 22, new Color(0.9f, 0.85f, 0.7f), TextAnchor.MiddleLeft, new Vector2(0.5f, 1), new Vector2(0.5f, 1), new Vector2(-350, -640), new Vector2(200, 30));
            var sf = Panel(box, "Seed", new Vector2(0.5f, 1), new Vector2(0.5f, 1), new Vector2(0.5f, 0.5f), new Vector2(-120, -640), new Vector2(200, 44), new Color(0.06f, 0.06f, 0.1f, 1));
            var st = Fill(sf, "", 20, Color.white); st.supportRichText = false;
            seedField = sf.gameObject.AddComponent<InputField>(); seedField.textComponent = st; seedField.contentType = InputField.ContentType.IntegerNumber; seedField.characterLimit = 6;
            seedField.text = R.menuSeed.ToString();
            var start = Btn(box, "BEGIN", new Vector2(0.5f, 0), new Vector2(0.5f, 0), new Vector2(0.5f, 0), new Vector2(0, 40), new Vector2(320, 70), () =>
            {
                R.menuSeed = int.TryParse(seedField.text, out var s) && s > 0 ? s : 1;
                R.sound.Play("ui_select"); R.StartGame();
            }, 32);
            start.GetComponent<Image>().color = new Color(0.35f, 0.22f, 0.08f, 1);
            Btn(box, "Back", new Vector2(0, 0), new Vector2(0, 0), new Vector2(0, 0), new Vector2(40, 50), new Vector2(160, 50), () => MenuScreen(mainScr), 20);

            // ---- settings
            setScr = Rt(m, "Settings", Vector2.zero, Vector2.one, new Vector2(0.5f, 0.5f), Vector2.zero, Vector2.zero).gameObject;
            box = Panel(setScr.transform, "Box", new Vector2(0.5f, 0.5f), new Vector2(0.5f, 0.5f), new Vector2(0.5f, 0.5f), Vector2.zero, new Vector2(980, 460), PanelCol);
            Label(box, "Settings", 52, Pal.LLight, TextAnchor.MiddleCenter, new Vector2(0.5f, 1), new Vector2(0.5f, 1), new Vector2(0, -60), new Vector2(900, 70), FontStyle.Bold);
            Btn(box, "Back", new Vector2(0.5f, 0), new Vector2(0.5f, 0), new Vector2(0.5f, 0), new Vector2(0, 30), new Vector2(200, 50), () => MenuScreen(mainScr), 20);
            Label(box, "Art style", 22, new Color(0.9f, 0.85f, 0.7f), TextAnchor.MiddleLeft, new Vector2(0.5f, 1), new Vector2(0.5f, 1), new Vector2(-350, -160), new Vector2(200, 30));
            for (int i = 0; i < VisualStyle.Names.Length; i++)
            {
                var k = (StyleKind)i;
                var b = Btn(box, VisualStyle.Names[i], new Vector2(0.5f, 1), new Vector2(0.5f, 1), new Vector2(0.5f, 0.5f), new Vector2(-205 + i * 150, -160), new Vector2(140, 44), () => { VisualStyle.Current = k; R.sound.Play("ui"); RefreshMenu(); }, 16);
                styleBtns.Add((b.GetComponent<Image>(), k));
            }
            Label(box, "Interface", 22, new Color(0.9f, 0.85f, 0.7f), TextAnchor.MiddleLeft, new Vector2(0.5f, 1), new Vector2(0.5f, 1), new Vector2(-350, -225), new Vector2(200, 30));
            for (int i = 0; i < UiTheme.Names.Length; i++)
            {
                var k = (UiThemeKind)i;
                var b = Btn(box, UiTheme.Names[i], new Vector2(0.5f, 1), new Vector2(0.5f, 1), new Vector2(0.5f, 0.5f), new Vector2(-180 + i * 180, -225), new Vector2(170, 44), () => { UiTheme.Current = k; R.sound.Play("ui"); RefreshMenu(); }, 16);
                uiBtns.Add((b.GetComponent<Image>(), k));
            }
            Label(box, "Left-click select · Right-click command · Arrows / screen edge / middle-drag to pan · Wheel to zoom · Esc cancels", 16, new Color(0.65f, 0.65f, 0.75f), TextAnchor.MiddleCenter, new Vector2(0.5f, 0), new Vector2(0.5f, 0), new Vector2(0, 110), new Vector2(940, 30));
            MenuScreen(mainScr);
            RefreshMenu();
        }

        void MenuScreen(GameObject scr)
        {
            if (mainScr == null) return;
            if (scr != mainScr || !mainScr.activeSelf) R.sound?.Play(scr == mainScr ? "ui" : "ui_select");
            foreach (var s in new[] { mainScr, skirScr, setScr, campScr }) if (s != null) s.SetActive(s == scr);
        }

        Text MenuText(Transform parent, string text, int size, Color col, Vector2 anchor, Vector2 pos, Vector2 sz, TextAnchor align = TextAnchor.MiddleLeft)
        {
            var rt = Rt(parent, "noskin", anchor, anchor, anchor, pos, sz);
            var t = rt.gameObject.AddComponent<Text>(); t.font = menuFont; t.fontSize = size; t.color = col; t.alignment = align; t.text = text;
            t.raycastTarget = false; t.horizontalOverflow = HorizontalWrapMode.Overflow; t.verticalOverflow = VerticalWrapMode.Overflow;
            return t;
        }

        void MenuEntry(MenuList list, string label, int size, float y, Action onClick)
        {
            var t = MenuText(list.transform, label, size, Color.white, Vector2.zero, new Vector2(96, y), new Vector2(420, size + 18), TextAnchor.MiddleLeft);
            t.rectTransform.pivot = new Vector2(0, 0.5f); t.rectTransform.anchoredPosition = new Vector2(96, y); t.raycastTarget = true;
            var glow = t.gameObject.AddComponent<Outline>(); glow.effectColor = new Color(1f, 0.66f, 0.35f, 0.12f); glow.effectDistance = new Vector2(1.2f, 1.2f);
            var it = t.gameObject.AddComponent<MenuItem>(); it.text = t; it.glow = glow; it.list = list; it.onClick = onClick;
            if (size < 30) it.rest = new Color(0.34f, 0.39f, 0.37f);
            list.items.Add(it);
        }

        void RefreshMenu()
        {
            foreach (var (img, f) in facBtns) img.color = R.menuFaction == f ? Color.Lerp(Pal.Dark(f), Pal.Main(f), 0.45f) : new Color(0.1f, 0.08f, 0.14f, 1);
            foreach (var (img, d) in diffBtns) img.color = R.menuDifficulty == d ? new Color(0.45f, 0.3f, 0.1f, 1) : new Color(0.12f, 0.1f, 0.16f, 0.95f);
            foreach (var (img, k) in uiBtns) img.color = UiTheme.Current == k ? new Color(0.45f, 0.3f, 0.1f, 1) : new Color(0.12f, 0.1f, 0.16f, 0.95f);
            foreach (var (img, k) in styleBtns) img.color = VisualStyle.Current == k ? new Color(0.45f, 0.3f, 0.1f, 1) : new Color(0.12f, 0.1f, 0.16f, 0.95f);
            foreach (var (img, on) in mutBtns) img.color = on() ? new Color(0.2f, 0.38f, 0.3f, 1) : new Color(0.12f, 0.1f, 0.16f, 0.95f);
        }

        public bool TypingInField => seedField != null && seedField.isFocused;

        public void ShowMenu()
        {
            menu.SetActive(true); hud.SetActive(false); end.SetActive(false); help.SetActive(false); MenuScreen(mainScr);
            R.menuSeed = UnityEngine.Random.Range(1, 99999); seedField.text = R.menuSeed.ToString(); RefreshMenu();
        }
        public void ShowGame()
        {
            menu.SetActive(false); hud.SetActive(true); end.SetActive(false);
            foreach (var m in msgs) Destroy(m.go); msgs.Clear(); miniPings.Clear(); bannerT = 99; cardSig = "";
            miniBase.texture = R.map.miniTex;
            RefreshCard(true);
        }

        // ------------------------------------------------------------------ in-game hud
        void BuildHud()
        {
            var h = Rt(root, "HUD", Vector2.zero, Vector2.one, new Vector2(0.5f, 0.5f), Vector2.zero, Vector2.zero); hud = h.gameObject;
            // top bar
            var top = Panel(h, "Top", new Vector2(0, 1), new Vector2(1, 1), new Vector2(0.5f, 1), Vector2.zero, new Vector2(0, 44), PanelCol);
            var tc = new Color(0.95f, 0.88f, 0.72f);
            resT = Label(top, "", 21, tc, TextAnchor.MiddleLeft, new Vector2(0, 0.5f), new Vector2(0, 0.5f), new Vector2(110, 0), new Vector2(200, 40), FontStyle.Bold);
            resO = Label(top, "", 21, tc, TextAnchor.MiddleLeft, new Vector2(0, 0.5f), new Vector2(0, 0.5f), new Vector2(300, 0), new Vector2(200, 40), FontStyle.Bold);
            supply = Label(top, "", 21, tc, TextAnchor.MiddleLeft, new Vector2(0, 0.5f), new Vector2(0, 0.5f), new Vector2(500, 0), new Vector2(200, 40), FontStyle.Bold);
            tier = Label(top, "", 21, tc, TextAnchor.MiddleLeft, new Vector2(0, 0.5f), new Vector2(0, 0.5f), new Vector2(720, 0), new Vector2(260, 40));
            clock = Label(top, "", 22, Color.white, TextAnchor.MiddleCenter, new Vector2(0.5f, 0.5f), new Vector2(0.5f, 0.5f), new Vector2(60, 0), new Vector2(200, 40), FontStyle.Bold);
            eventTxt = Label(top, "", 19, new Color(0.75f, 0.85f, 1f), TextAnchor.MiddleLeft, new Vector2(0.5f, 0.5f), new Vector2(0.5f, 0.5f), new Vector2(300, 0), new Vector2(300, 40));
            float bx = -10;
            Button TopBtn(string l, float w, Action a, out Text t) { var b = Btn(top, l, new Vector2(1, 0.5f), new Vector2(1, 0.5f), new Vector2(1, 0.5f), new Vector2(bx, 0), new Vector2(w, 34), a, 17); bx -= w + 8; t = b.GetComponentInChildren<Text>(); return b; }
            TopBtn("Surrender", 110, () => R.Surrender(), out _);
            TopBtn("Help", 70, ToggleHelp, out _);
            TopBtn("Sound on", 100, () => { R.sound.SetMuted(!R.sound.muted); muteTxt.text = R.sound.muted ? "Sound off" : "Sound on"; }, out muteTxt);
            TopBtn("x1", 60, () => { R.speed = R.speed == 1 ? 1.5f : R.speed == 1.5f ? 2 : R.speed == 2 ? 0.5f : 1; speedTxt.text = "x" + R.speed; }, out speedTxt);
            TopBtn("Pause", 80, () => R.paused = !R.paused, out pauseTxt);

            // messages
            msgBox = Rt(h, "Messages", new Vector2(0, 1), new Vector2(0, 1), new Vector2(0, 1), new Vector2(16, -56), new Vector2(700, 400));
            var vl = msgBox.gameObject.AddComponent<VerticalLayoutGroup>(); vl.childControlHeight = true; vl.childControlWidth = true; vl.childForceExpandHeight = false; vl.spacing = 4; vl.childAlignment = TextAnchor.UpperLeft;

            // banner
            var ban = Rt(h, "Banner", new Vector2(0.5f, 1), new Vector2(0.5f, 1), new Vector2(0.5f, 1), new Vector2(0, -120), new Vector2(1200, 140));
            bannerGroup = ban.gameObject.AddComponent<CanvasGroup>(); bannerGroup.blocksRaycasts = false; bannerGroup.alpha = 0;
            bannerTitle = Label(ban, "", 58, Color.white, TextAnchor.MiddleCenter, new Vector2(0.5f, 1), new Vector2(0.5f, 1), new Vector2(0, -36), new Vector2(1200, 76), FontStyle.Bold);
            bannerSub = Label(ban, "", 24, new Color(0.9f, 0.9f, 0.95f), TextAnchor.MiddleCenter, new Vector2(0.5f, 1), new Vector2(0.5f, 1), new Vector2(0, -98), new Vector2(1200, 40));

            // bottom: minimap
            var mm = Panel(h, "MinimapFrame", Vector2.zero, Vector2.zero, Vector2.zero, new Vector2(8, 8), new Vector2(330, 330), PanelCol);
            var holder = Rt(mm, "Holder", new Vector2(0.5f, 0.5f), new Vector2(0.5f, 0.5f), new Vector2(0.5f, 0.5f), Vector2.zero, new Vector2(226, 226));
            holder.localRotation = Quaternion.Euler(0, 0, -45);
            miniRect = holder;
            miniBase = holder.gameObject.AddComponent<RawImage>(); miniBase.color = Color.white;
            var ov = Rt(holder, "Overlay", Vector2.zero, Vector2.one, new Vector2(0.5f, 0.5f), Vector2.zero, Vector2.zero);
            miniOver = ov.gameObject.AddComponent<RawImage>(); miniOver.raycastTarget = false;
            overTex = new Texture2D(MapGen.N, MapGen.N, TextureFormat.RGBA32, false) { filterMode = FilterMode.Point, wrapMode = TextureWrapMode.Clamp };
            overPix = new Color32[MapGen.N * MapGen.N]; miniOver.texture = overTex;

            heroBtn = Btn(h, "", Vector2.zero, Vector2.zero, Vector2.zero, new Vector2(346, 268), new Vector2(150, 60), () => R.input.SelectHero(), 16).gameObject;
            heroTxt = heroBtn.GetComponentInChildren<Text>();
            var hb = Panel(heroBtn.transform, "HP", new Vector2(0, 0), new Vector2(1, 0), new Vector2(0, 0), new Vector2(0, 0), new Vector2(0, 6), new Color(0.35f, 0.95f, 0.35f), false);
            heroHp = hb.GetComponent<Image>();
            idleBtn = Btn(h, "", Vector2.zero, Vector2.zero, Vector2.zero, new Vector2(346, 200), new Vector2(150, 50), () => R.input.SelectIdle(), 17).gameObject;
            idleTxt = idleBtn.GetComponentInChildren<Text>();

            // selection panel
            selPanel = Panel(h, "Selection", new Vector2(0.5f, 0), new Vector2(0.5f, 0), new Vector2(0.5f, 0), new Vector2(-40, 8), new Vector2(760, 200), PanelCol);
            // command card
            card = Panel(h, "Card", new Vector2(1, 0), new Vector2(1, 0), new Vector2(1, 0), new Vector2(-8, 8), new Vector2(420, 260), PanelCol);
            // mode hint + tooltip
            modeHint = Label(h, "", 22, new Color(1f, 0.9f, 0.6f), TextAnchor.MiddleCenter, new Vector2(0.5f, 0), new Vector2(0.5f, 0), new Vector2(0, 236), new Vector2(1000, 34), FontStyle.Bold);
            tipBox = Panel(h, "Tooltip", new Vector2(1, 0), new Vector2(1, 0), new Vector2(1, 0), new Vector2(-8, 276), new Vector2(420, 130), new Color(0.03f, 0.03f, 0.06f, 0.95f), false);
            tipText = Label(tipBox, "", 18, new Color(0.95f, 0.92f, 0.85f), TextAnchor.UpperLeft, Vector2.zero, Vector2.one, Vector2.zero, new Vector2(-20, -16));
            var fitter = tipBox.gameObject.AddComponent<VerticalLayoutGroup>(); fitter.padding = new RectOffset(10, 10, 8, 8); fitter.childControlHeight = true; fitter.childControlWidth = true;
            tipBox.gameObject.AddComponent<ContentSizeFitter>().verticalFit = ContentSizeFitter.FitMode.PreferredSize;
            tipBox.gameObject.SetActive(false);
            // drag box
            dragBoxRt = Panel(h, "DragBox", Vector2.zero, Vector2.zero, Vector2.zero, Vector2.zero, Vector2.zero, new Color(0.4f, 1f, 0.45f, 0.12f), false);
            dragBoxRt.gameObject.AddComponent<Outline>().effectColor = new Color(0.5f, 1f, 0.5f, 0.9f);
        }

        void BuildHelp()
        {
            var hp = Panel(root, "Help", new Vector2(0.5f, 0.5f), new Vector2(0.5f, 0.5f), new Vector2(0.5f, 0.5f), Vector2.zero, new Vector2(900, 640), new Color(0.03f, 0.03f, 0.07f, 0.96f));
            help = hp.gameObject;
            hp.gameObject.AddComponent<Button>().onClick.AddListener(ToggleHelp);
            Label(hp, "How to play", 36, Pal.LLight, TextAnchor.UpperCenter, new Vector2(0.5f, 1), new Vector2(0.5f, 1), new Vector2(0, -36), new Vector2(800, 50), FontStyle.Bold);
            Label(hp,
                "<b>Goal:</b> destroy every enemy building.\n" +
                "<b>Light is territory.</b> You can only build inside your own light (Lamplighters) or darkness (Gloam).\n\n" +
                "<b>Left-click / drag</b> select · <b>double-click</b> select all of that type on screen\n" +
                "<b>Right-click</b> move, attack, gather (forest or seep), repair, set rally point\n" +
                "<b>A</b> attack-move · <b>S</b> stop · <b>H</b> hold · <b>P</b> patrol · <b>F</b> hero ability or superweapon\n" +
                "<b>G</b> firebreak (fliers and heroes): drag a line that wildfire cannot cross\n" +
                "<b>Q W E R T Y U I O Z</b> build or train from the command card · <b>Shift</b> queue orders or place several\n" +
                "<b>Ctrl+0-9</b> set group · <b>0-9</b> recall (twice to jump) · <b>F1</b> hero · <b>F2</b> army · <b>.</b> idle worker\n" +
                "<b>Space</b> last alert · <b>Home</b> base · <b>Arrows / edges / middle-drag</b> pan · <b>Wheel</b> zoom\n" +
                "<b>F10</b> or <b>Ctrl+P</b> pause · <b>Esc</b> cancel\n\n" +
                "Forests block ground units. Capture lighthouses and shrines with soldiers, raid relic caches, salvage wrecks with ships, and beware the Leviathan after 15 minutes.",
                20, new Color(0.9f, 0.88f, 0.84f), TextAnchor.UpperLeft, new Vector2(0.5f, 1), new Vector2(0.5f, 1), new Vector2(0, -330), new Vector2(820, 520));
            help.SetActive(false);
        }
        public bool HelpOpen => help.activeSelf;
        public void ToggleHelp() { help.SetActive(!help.activeSelf); }

        void BuildEnd()
        {
            var e = Panel(root, "End", Vector2.zero, Vector2.one, new Vector2(0.5f, 0.5f), Vector2.zero, Vector2.zero, new Color(0, 0, 0, 0.7f));
            end = e.gameObject;
            var box = Panel(e, "Box", new Vector2(0.5f, 0.5f), new Vector2(0.5f, 0.5f), new Vector2(0.5f, 0.5f), Vector2.zero, new Vector2(760, 700), PanelCol);
            endTitle = Label(box, "VICTORY", 80, Pal.LLight, TextAnchor.MiddleCenter, new Vector2(0.5f, 1), new Vector2(0.5f, 1), new Vector2(0, -70), new Vector2(700, 100), FontStyle.Bold);
            endStats = Label(box, "", 22, new Color(0.92f, 0.9f, 0.85f), TextAnchor.UpperLeft, new Vector2(0.5f, 1), new Vector2(0.5f, 1), new Vector2(0, -260), new Vector2(560, 240));
            var ch = Rt(box, "Chart", new Vector2(0.5f, 0), new Vector2(0.5f, 0), new Vector2(0.5f, 0), new Vector2(0, 120), new Vector2(600, 200));
            endChart = ch.gameObject.AddComponent<RawImage>();
            Btn(box, "Play again", new Vector2(0.5f, 0), new Vector2(0.5f, 0), new Vector2(0.5f, 0), new Vector2(0, 30), new Vector2(260, 60), () => R.QuitToMenu(), 26);
            end.SetActive(false);
        }

        public void ShowEnd(bool win)
        {
            end.SetActive(true); hud.SetActive(false); help.SetActive(false);
            endTitle.text = win ? "VICTORY" : "DEFEAT"; endTitle.color = win ? Pal.Hex("#ffd27a") : Pal.Hex("#ff6060");
            var me = g.players[g.human]; var them = g.players[1 - g.human];
            string Row(string n, object a, object b) => $"{n,-22}\t{a,8}\t{b,8}\n";
            endStats.text = "<b>                                   You      Enemy</b>\n" +
                $"Time                             {Fmt(g.time)}\n" +
                $"Units trained                 {me.stats.trained,-8} {them.stats.trained}\n" +
                $"Kills                               {me.stats.kills,-8} {them.stats.kills}\n" +
                $"Losses                           {me.stats.lost,-8} {them.stats.lost}\n" +
                $"Buildings                       {me.stats.built,-8} {them.stats.built}\n" +
                $"Resources gathered      {Mathf.FloorToInt(me.stats.gathered),-8} {Mathf.FloorToInt(them.stats.gathered)}";
            _ = (Func<string, object, object, string>)Row;
            // army value chart
            const int W = 600, H = 200; var tex = new Texture2D(W, H, TextureFormat.RGBA32, false); var px = new Color32[W * H];
            for (int i = 0; i < px.Length; i++) px[i] = new Color32(10, 10, 18, 255);
            for (int k = 1; k < 4; k++) for (int x = 0; x < W; x++) px[k * H / 4 * W + x] = new Color32(50, 50, 60, 255);
            var a = me.stats.army; var bb = them.stats.army; float mx = 1; foreach (var v in a) mx = Mathf.Max(mx, v); foreach (var v in bb) mx = Mathf.Max(mx, v);
            int n = Mathf.Max(2, Mathf.Max(a.Count, bb.Count));
            void Line(List<float> arr, Color32 c)
            {
                for (int i = 1; i < arr.Count; i++)
                {
                    float x0 = (i - 1) / (float)(n - 1) * (W - 1), x1 = i / (float)(n - 1) * (W - 1);
                    float y0 = arr[i - 1] / mx * (H - 10) + 5, y1 = arr[i] / mx * (H - 10) + 5;
                    int steps = Mathf.CeilToInt(Mathf.Max(Mathf.Abs(x1 - x0), Mathf.Abs(y1 - y0))) + 1;
                    for (int s = 0; s <= steps; s++)
                    {
                        float t = s / (float)steps; int x = Mathf.RoundToInt(Mathf.Lerp(x0, x1, t)), y = Mathf.RoundToInt(Mathf.Lerp(y0, y1, t));
                        for (int dy = -1; dy <= 1; dy++) { int yy = Mathf.Clamp(y + dy, 0, H - 1); px[yy * W + Mathf.Clamp(x, 0, W - 1)] = c; }
                    }
                }
            }
            Line(a, Pal.Team(me.faction)); Line(bb, Pal.Team(them.faction));
            tex.SetPixels32(px); tex.Apply(); endChart.texture = tex;
        }

        // ------------------------------------------------------------------ messages
        public void Announce(string text, string cls = "")
        {
            var col = cls switch { "err" => Pal.Hex("#ff7070"), "warn" => Pal.Hex("#ffb060"), "good" => Pal.Hex("#90ff90"), "event" => Pal.Hex("#c8b8ff"), "tip" => Pal.Hex("#a8dcff"), _ => Pal.Hex("#ece4d4") };
            var rt = Rt(msgBox, "Msg", Vector2.zero, Vector2.zero, new Vector2(0, 1), Vector2.zero, new Vector2(700, 30));
            var hl = rt.gameObject.AddComponent<HorizontalLayoutGroup>(); hl.padding = new RectOffset(10, 10, 4, 4); hl.childControlHeight = true; hl.childControlWidth = true;
            var t = Fill(rt, text, cls == "tip" ? 19 : 21, col, TextAnchor.MiddleLeft);
            rt.SetAsFirstSibling();
            msgs.Add((rt.gameObject, t, 0, cls == "tip" ? 11 : 5));
            while (msgs.Count > 6) { Destroy(msgs[0].go); msgs.RemoveAt(0); }
        }

        public void Banner(string title, string sub, Color col)
        {
            bannerTitle.text = title; bannerTitle.color = col; bannerSub.text = sub; bannerT = 0;
        }

        public void MiniPing(float x, float y, Color c) { miniPings.Add((x, y, 0, c)); }

        public bool PointerOverUi(Vector2 mp) => false;

        // ------------------------------------------------------------------ per frame
        public void Tick(float dt)
        {
            if (!hud.activeSelf) return;
            // messages fade
            for (int i = msgs.Count - 1; i >= 0; i--)
            {
                var m = msgs[i]; m.age += dt; msgs[i] = m;
                float a = Mathf.Clamp01((m.life + 1.5f - m.age) / 1.5f); var c = m.t.color; c.a = a; m.t.color = c;
                if (m.age > m.life + 1.5f) { Destroy(m.go); msgs.RemoveAt(i); }
            }
            bannerT += dt; bannerGroup.alpha = bannerT < 0.3f ? bannerT / 0.3f : Mathf.Clamp01((4.5f - bannerT) / 1f);
            modeHint.text = R.input.ModeHint;
            // drag box (canvas units = screen / scale)
            var db = R.input.dragBox; float sc = canvas.scaleFactor;
            if (db.HasValue) { dragBoxRt.gameObject.SetActive(true); dragBoxRt.anchoredPosition = db.Value.position / sc; dragBoxRt.sizeDelta = db.Value.size / sc; }
            else dragBoxRt.gameObject.SetActive(false);
            Tooltip();
            pauseTxt.text = R.paused ? "Resume" : "Pause";

            slowT -= dt;
            if (slowT <= 0) { slowT = 0.25f; UpdateTop(); RefreshCard(false); UpdateSelPanel(); }
            miniT -= dt;
            if (miniT <= 0) { miniT = 0.2f; DrawMiniOverlay(); }
            MinimapInput();
        }

        void UpdateTop()
        {
            var p = g.players[g.human]; char f = p.faction; var rn = Data.RES_NAMES[f];
            resT.text = rn[0] + "  " + Mathf.FloorToInt(p.resT); resO.text = rn[1] + "  " + Mathf.FloorToInt(p.resO);
            supply.text = "Supply  " + p.supply + "/" + p.cap; supply.color = p.supply >= p.cap ? Pal.Hex("#ff7060") : new Color(0.95f, 0.88f, 0.72f);
            tier.text = "Tier " + p.tier + " · " + Data.TIER_NAMES[f][p.tier];
            clock.text = Fmt(g.time) + (R.speed != 1 ? "  x" + R.speed : "") + (R.paused ? "  (paused)" : "");
            var ev = g.ev;
            eventTxt.text = ev != null ? ev.name + " " + Mathf.CeilToInt(ev.life - ev.t) + "s" : g.leviathanSpawned ? "" : "Leviathan wakes " + Fmt(Mathf.Max(0, 900 - g.time));
            eventTxt.color = ev == null ? new Color(0.6f, 0.75f, 0.9f) : ev.kind == "eclipse" ? Pal.Hex("#ff6060") : ev.kind == "aurora" ? Pal.Hex("#80ffc0") : ev.kind == "starfall" ? Pal.Hex("#ffc070") : Pal.Hex("#b0c0e0");
            var hero = g.Get(p.heroId);
            heroBtn.SetActive(hero != null || p.heroDeadT > 0);
            if (hero != null) { heroTxt.text = "Hero " + (p.heroCd > 0 ? "(" + Mathf.CeilToInt(p.heroCd) + "s)" : "[F ready]"); heroHp.rectTransform.anchorMax = new Vector2(hero.hp / hero.maxHp, 0); heroHp.enabled = true; }
            else if (p.heroDeadT > 0) { heroTxt.text = "Hero revives " + Mathf.CeilToInt(p.heroDeadT) + "s"; heroHp.enabled = false; }
            int idle = R.input.IdleWorkers().Count;
            idleBtn.SetActive(idle > 0); idleTxt.text = idle + " idle";
        }

        // ------------------------------------------------------------------ command card
        public void RefreshCard(bool force)
        {
            if (g == null || card == null) return;
            var btns = R.input.CardButtons(); var p = g.players[g.human];
            string sig = string.Join("|", btns.Select(b => b.key + b.label + (b.dis ? 1 : 0) + (b.prog >= 0 ? Mathf.FloorToInt(b.prog * 20).ToString() : ""))) + p.tier;
            if (sig == cardSig && !force) return; cardSig = sig;
            CurrentButtons = btns;
            foreach (Transform c in card) Destroy(c.gameObject);
            cardRts.Clear();
            const int cols = 5; const float sz = 78, gap = 4;
            for (int i = 0; i < btns.Count; i++)
            {
                var b = btns[i]; int r = i / cols, c = i % cols;
                var rt = Panel(card, "Cb " + b.key, new Vector2(0, 1), new Vector2(0, 1), new Vector2(0, 1), new Vector2(8 + c * (sz + gap), -8 - r * (sz + gap)), new Vector2(sz, sz),
                    b.dis ? new Color(0.09f, 0.08f, 0.1f, 0.95f) : new Color(0.18f, 0.14f, 0.1f, 0.98f));
                rt.gameObject.AddComponent<Outline>().effectColor = b.dis ? new Color(0.4f, 0.4f, 0.4f, 0.4f) : Edge;
                var btn = rt.gameObject.AddComponent<Button>(); var bb = b;
                btn.onClick.AddListener(() => { R.input.Press(bb); RefreshCard(true); });
                string lbl = b.icon != null && b.icon.Length <= 2 ? b.icon + "\n" + b.label : b.label;
                var lt = Label(rt, b.label, 13, b.dis ? new Color(0.55f, 0.55f, 0.55f) : new Color(0.97f, 0.92f, 0.8f), TextAnchor.MiddleCenter, Vector2.zero, Vector2.one, new Vector2(0, -4), new Vector2(-6, -18));
                lt.resizeTextForBestFit = true; lt.resizeTextMinSize = 9; lt.resizeTextMaxSize = 14; lt.verticalOverflow = VerticalWrapMode.Truncate;
                Label(rt, b.key, 15, new Color(1f, 0.85f, 0.4f), TextAnchor.UpperLeft, Vector2.zero, Vector2.one, new Vector2(4, -2), new Vector2(-6, -4), FontStyle.Bold);
                if (b.cost.HasValue)
                {
                    var cc = b.cost.Value;
                    Label(rt, cc.t + (cc.o > 0 ? "/" + cc.o : ""), 11, new Color(0.8f, 0.8f, 0.7f), TextAnchor.LowerCenter, Vector2.zero, Vector2.one, new Vector2(0, 2), new Vector2(-4, -4));
                }
                if (b.prog >= 0 && b.prog < 1)
                {
                    var pg = Panel(rt, "Prog", new Vector2(0, 1), new Vector2(1, 1), new Vector2(0.5f, 1), Vector2.zero, new Vector2(0, sz * (1 - Mathf.Min(1, b.prog))), new Color(0, 0, 0, 0.55f), false);
                    _ = pg;
                }
                cardRts.Add((rt, b));
            }
        }

        void Tooltip()
        {
            var mp = UnityEngine.InputSystem.Mouse.current?.position.ReadValue() ?? Vector2.zero;
            foreach (var (rt, b) in cardRts)
            {
                if (rt != null && RectTransformUtility.RectangleContainsScreenPoint(rt, mp, null))
                {
                    tipText.text = b.tip; tipBox.gameObject.SetActive(true); return;
                }
            }
            tipBox.gameObject.SetActive(false);
        }

        // ------------------------------------------------------------------ selection panel
        void UpdateSelPanel()
        {
            foreach (Transform c in selPanel) Destroy(c.gameObject);
            var sel = R.input.Selected();
            var txtCol = new Color(0.92f, 0.9f, 0.85f);
            if (sel.Count == 0)
            {
                Label(selPanel, "Left-click or drag to select. Right-click to command.\nBuild only inside your " + (g.players[g.human].faction == 'L' ? "light" : "darkness") + ".", 20, new Color(0.7f, 0.7f, 0.8f), TextAnchor.MiddleCenter, Vector2.zero, Vector2.one, Vector2.zero, new Vector2(-30, -30));
                return;
            }
            if (sel.Count == 1)
            {
                var e = sel[0]; bool own = e.owner == g.human; char f = e.owner >= 0 && e.owner < 2 ? g.players[e.owner].faction : 'N';
                string nm = "", hp = "", st = "", ds = "";
                if (e.kind == "unit")
                {
                    var u = e.u; var a = u.attack;
                    nm = u.name + (e.rank > 0 ? " <color=#ffd060>" + new string('*', e.rank) + "</color>" : "");
                    hp = Mathf.CeilToInt(e.hp) + " / " + Mathf.CeilToInt(e.maxHp);
                    st = (a != null ? $"{a.type} {a.dmg}{(a.splash > 0 ? " splash" : "")} · range {a.range}" : "no attack") + $" · {u.armor} armour · {u.domain.ToString().ToLower()}";
                    if (e.carry > 0) st += $"\nCarrying {Mathf.FloorToInt(e.carry)} {Data.RES_NAMES[f == 'N' ? 'L' : f][e.carryType == 't' ? 0 : 1]}";
                    if (!own) st += e.owner == 2 || e.owner < 0 ? "\n<color=#ffe080>Neutral</color>" : "\n<color=#ff8080>Enemy</color>";
                    ds = u.desc;
                }
                else if (e.kind == "bldg")
                {
                    var b = e.b; nm = b.name; hp = Mathf.CeilToInt(e.hp) + " / " + Mathf.CeilToInt(e.maxHp) + (!e.built ? " · building " + Mathf.FloorToInt(e.progress * 100) + "%" : "");
                    ds = b.desc; if (b.trains != null && own) st = "Right-click to set rally point";
                    if (!own) st = "<color=#ff8080>Enemy</color>";
                    if (own && e.prod.Count > 0)
                    {
                        for (int i = 0; i < e.prod.Count; i++)
                        {
                            var it = e.prod[i]; int idx = i;
                            string label = it.key.StartsWith("tier") ? "Tier" : Data.UNITS[it.key].name;
                            var q = Btn(selPanel, label, new Vector2(0, 0), new Vector2(0, 0), new Vector2(0, 0), new Vector2(180 + i * 88, 10), new Vector2(84, 40), () => { g.CancelTrain(e.id, idx); R.sound.Play("ui"); }, 12);
                            if (i == 0) Panel(q.transform, "Prog", new Vector2(0, 0), new Vector2(it.t / it.total, 0), Vector2.zero, Vector2.zero, new Vector2(0, 5), new Color(0.4f, 0.9f, 0.5f), false);
                        }
                    }
                }
                else if (e.kind == "res") { nm = e.star ? "Starfall Shard" : Data.RES_NAMES[g.players[g.human].faction][1] + " Seep"; hp = Mathf.FloorToInt(e.amount) + " left"; }
                else if (e.kind == "obj")
                {
                    var info = new Dictionary<string, (string, string)>
                    {
                        ["lighthouse"] = ("Ancient Lighthouse", "Capture with soldiers (not workers or flyers). Floods a huge area with your light or darkness, grants vision and +1.5 oil/s."),
                        ["shrine"] = ("Ember Shrine", "Capture with soldiers: +15% damage for all your units while held."),
                        ["cache"] = ("Relic Cache", "Slay its Hollow guardians, then touch it with any ground unit for a random treasure."),
                        ["wreck"] = ("Sunken Wreck", "Sail a ship over it to salvage treasure."),
                    };
                    var n = info[e.objKind]; nm = n.Item1; ds = n.Item2;
                    st = e.capOwner >= 0 ? (e.capOwner == g.human ? "Held by you" : "Held by the enemy") : "";
                }
                var badge = Panel(selPanel, "Badge", new Vector2(0, 0.5f), new Vector2(0, 0.5f), new Vector2(0, 0.5f), new Vector2(16, 10), new Vector2(140, 140), Color.Lerp(Pal.Dark(f), Pal.Main(f), 0.5f), false);
                Fill(badge, Initials(e), 46, Pal.Light(f), TextAnchor.MiddleCenter, FontStyle.Bold);
                Label(selPanel, $"<b>{nm}</b>", 28, Pal.Light(f == 'N' ? 'L' : f), TextAnchor.UpperLeft, new Vector2(0, 1), new Vector2(0, 1), new Vector2(480, -26), new Vector2(580, 36));
                Label(selPanel, hp, 20, Pal.Hex("#90ff90"), TextAnchor.UpperLeft, new Vector2(0, 1), new Vector2(0, 1), new Vector2(480, -58), new Vector2(580, 28));
                Label(selPanel, st, 17, new Color(0.8f, 0.8f, 0.9f), TextAnchor.UpperLeft, new Vector2(0, 1), new Vector2(0, 1), new Vector2(480, -100), new Vector2(580, 50));
                Label(selPanel, ds, 16, txtCol, TextAnchor.UpperLeft, new Vector2(0, 1), new Vector2(0, 1), new Vector2(480, -150), new Vector2(580, 50));
                return;
            }
            // multi
            var groups = sel.GroupBy(e => e.key).ToList();
            int k = 0;
            foreach (var grp in groups)
            {
                var es = grp.ToList(); var f0 = es[0].owner >= 0 && es[0].owner < 2 ? g.players[es[0].owner].faction : 'N';
                float hpf = es.Average(e => e.hp / e.maxHp);
                int col = k % 9, row = k / 9; if (row > 2) break;
                string name = Data.UNITS.TryGetValue(grp.Key, out var ud) ? ud.name : Data.BLDGS.TryGetValue(grp.Key, out var bd) ? bd.name : grp.Key;
                var b = Btn(selPanel, "", new Vector2(0, 1), new Vector2(0, 1), new Vector2(0, 1), new Vector2(12 + col * 82, -10 - row * 62), new Vector2(78, 58), () => { R.input.SelectEnts(es, false); }, 12);
                b.GetComponent<Image>().color = Color.Lerp(Pal.Dark(f0), new Color(0.1f, 0.1f, 0.12f), 0.4f);
                var t = b.GetComponentInChildren<Text>(); t.text = name + "\n<b>" + es.Count + "</b>"; t.fontSize = 12;
                Panel(b.transform, "HP", Vector2.zero, new Vector2(hpf, 0), Vector2.zero, Vector2.zero, new Vector2(0, 5), hpf > 0.6f ? Pal.Hex("#5af05a") : hpf > 0.3f ? Pal.Hex("#ffcc33") : Pal.Hex("#ff4d40"), false);
                k++;
            }
        }

        static string Initials(Ent e)
        {
            string n = e.kind == "unit" ? e.u.name : e.kind == "bldg" ? e.b.name : e.kind == "res" ? "Seep" : e.objKind;
            var parts = n.Split(' ', StringSplitOptions.RemoveEmptyEntries);
            return parts.Length >= 2 ? ("" + parts[0][0] + parts[1][0]).ToUpper() : n.Substring(0, Math.Min(2, n.Length)).ToUpper();
        }

        // ------------------------------------------------------------------ minimap
        void DrawMiniOverlay()
        {
            int N = MapGen.N;
            Array.Clear(overPix, 0, overPix.Length);
            void Dot(float x, float y, Color32 c, int s)
            {
                int cx = (int)x, cy = (int)y;
                for (int dy = 0; dy < s; dy++) for (int dx = 0; dx < s; dx++)
                {
                    int px = cx + dx - s / 2, py = cy + dy - s / 2; if (px < 0 || py < 0 || px >= N || py >= N) continue;
                    overPix[(N - 1 - py) * N + px] = c;
                }
            }
            foreach (var e in g.list)
            {
                if (e.dead) continue; int ti = g.TileOf(e.x, e.y);
                if (e.kind == "unit") { if (e.owner != g.human && g.vis[ti] == 0) continue; }
                else if (g.explored[ti] == 0) continue;
                Color32 c;
                if (e.kind == "obj") c = new Color32(255, 220, 60, 255);
                else if (e.kind == "res") c = new Color32(60, 232, 176, 255);
                else if (e.owner == g.human) c = new Color32(80, 255, 90, 255);
                else if (e.owner >= 0 && e.owner < 2) c = new Color32(255, 60, 50, 255);
                else c = new Color32(220, 220, 200, 255);
                Dot(e.x, e.y, c, e.kind == "bldg" ? Mathf.Max(3, e.size + 1) : e.kind == "obj" ? 3 : 2);
            }
            // pings
            for (int i = miniPings.Count - 1; i >= 0; i--)
            {
                var p = miniPings[i]; p.t += 0.2f; miniPings[i] = p;
                if (p.t > 3) { miniPings.RemoveAt(i); continue; }
                int rr = 2 + (int)(p.t * 4) % 6;
                for (int a = 0; a < 24; a++) { float ang = a / 24f * Mathf.PI * 2; Dot(p.x + Mathf.Cos(ang) * rr, p.y + Mathf.Sin(ang) * rr, p.c, 1); }
            }
            // camera view outline
            var corners = new[] { new Vector2(0, 0), new Vector2(Screen.width, 0), new Vector2(Screen.width, Screen.height), new Vector2(0, Screen.height) }
                .Select(s => R.rig.ScreenToMap(s)).ToArray();
            for (int i = 0; i < 4; i++)
            {
                var a = corners[i]; var b = corners[(i + 1) % 4]; int steps = Mathf.CeilToInt((b - a).magnitude) + 1;
                for (int s = 0; s <= steps; s++) { var p = Vector2.Lerp(a, b, s / (float)steps); Dot(p.x, p.y, new Color32(255, 255, 255, 200), 1); }
            }
            overTex.SetPixels32(overPix); overTex.Apply(false);
        }

        bool miniDrag;
        void MinimapInput()
        {
            var mouse = UnityEngine.InputSystem.Mouse.current; if (mouse == null) return;
            var mp = mouse.position.ReadValue();
            bool inside = RectTransformUtility.RectangleContainsScreenPoint(miniRect, mp, null);
            if (mouse.leftButton.wasPressedThisFrame && inside) miniDrag = true;
            if (!mouse.leftButton.isPressed) miniDrag = false;
            if (!(miniDrag || (inside && mouse.rightButton.wasPressedThisFrame))) return;
            RectTransformUtility.ScreenPointToLocalPointInRectangle(miniRect, mp, null, out var lp);
            var size = miniRect.rect.size;
            float u = lp.x / size.x + 0.5f, v = lp.y / size.y + 0.5f;
            float x = Mathf.Clamp(u, 0, 1) * MapGen.N, y = (1 - Mathf.Clamp(v, 0, 1)) * MapGen.N;
            if (mouse.rightButton.wasPressedThisFrame && inside) { R.input.CommandAt(x, y, null, UnityEngine.InputSystem.Keyboard.current.shiftKey.isPressed); return; }
            R.rig.CenterOn(x, y);
        }
    }
}
