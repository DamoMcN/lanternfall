using System;
using System.Collections.Generic;
using UnityEngine;
using UnityEngine.UI;

namespace Lanternfall.View
{
    /// <summary>The campaign world map: a grid of irregular regions, nearly all swallowed by the dark. Lit regions glow,
    /// frontier regions (next to your light) can be picked, and the Choir's mist drifts over the rest.
    /// Region data is placeholder until campaign missions exist.</summary>
    public class CampaignMap : MonoBehaviour
    {
        public class Region
        {
            public int r, c; public string name, desc = "", goal = "", reward = "", layout = "random"; public int seed;
            public bool lit, front, water; public Vector2 centre;
        }

        const int COLS = 8, ROWS = 5; const float X0 = 90, Y0 = 165, W = 1240, H = 765; const int TW = 620, TH = 383;
        readonly List<Region> regions = new();
        Vector2[,] pts; RawImage img; Region sel;
        readonly Dictionary<Region, Text> subs = new();
        public Action<Region> onSelect;
        public Region Selected => sel;

        static RectTransform TL(Transform p, float x, float y, float w, float h, string name = "noskin")
        {
            var go = new GameObject(name, typeof(RectTransform)); var rt = (RectTransform)go.transform; rt.SetParent(p, false);
            rt.anchorMin = rt.anchorMax = rt.pivot = new Vector2(0, 1); rt.anchoredPosition = new Vector2(x, -y); rt.sizeDelta = new Vector2(w, h); return rt;
        }

        public static CampaignMap Build(Transform parent, MenuBackdrop backdrop)
        {
            var root = TL(parent, 0, 0, 1920, 1080, "CampaignMap");
            var cm = root.gameObject.AddComponent<CampaignMap>(); cm.Init(root, backdrop); return cm;
        }

        void Init(RectTransform root, MenuBackdrop backdrop)
        {
            var rnd = new System.Random(5);
            float J(double a) => (float)((rnd.NextDouble() * 2 - 1) * a);
            pts = new Vector2[ROWS + 1, COLS + 1];
            for (int r = 0; r <= ROWS; r++) for (int c = 0; c <= COLS; c++)
                    pts[r, c] = new Vector2(X0 + W * c / COLS + (c > 0 && c < COLS ? J(38) : 0), Y0 + H * r / ROWS + (r > 0 && r < ROWS ? J(34) : 0));
            var info = new Dictionary<(int, int), (string n, bool lit, bool front, string desc, string goal, string reward, string layout)>
            {
                [(4, 0)] = ("Moth Hollow", true, false, "", "", "", ""),
                [(4, 1)] = ("Last Light", true, false, "", "", "", ""),
                [(3, 0)] = ("Sorrow Coast", true, false, "", "", "", ""),
                [(3, 1)] = ("Gallow Heath", false, true, "An old gibbet road at the edge of the light. Shades roost in the gallows. Light the three waystones and hold them until dawn.", "Light 3 waystones  ·  Destroy the Shade Den", "The Lantern Porter joins you", "highlands"),
                [(4, 2)] = ("Grubwold", false, true, "Soft black earth riddled with Grub tunnels. The rivers here run warm and the bridges are rotten.", "Hold both bridges  ·  Burn the Brood Pods", "+1 starting lamp post", "rivers"),
                [(2, 0)] = ("Weeping Weald", false, true, "A drowned forest where the trees weep sap. The Choir sings from the pools between them.", "Light the old lighthouse  ·  Survive 3 nights", "Unlocks the Lantern Skiff", "lakes"),
            };
            var water = new HashSet<(int, int)> { (0, 7), (1, 7), (0, 6) };
            for (int r = 0; r < ROWS; r++) for (int c = 0; c < COLS; c++)
                {
                    var rg = new Region { r = r, c = c, water = water.Contains((r, c)), seed = 1000 + r * 37 + c * 11 };
                    rg.centre = (pts[r, c] + pts[r, c + 1] + pts[r + 1, c + 1] + pts[r + 1, c]) / 4;
                    if (info.TryGetValue((r, c), out var d)) { rg.name = d.n; rg.lit = d.lit; rg.front = d.front; rg.desc = d.desc; rg.goal = d.goal; rg.reward = d.reward; rg.layout = d.layout; }
                    regions.Add(rg);
                }
            sel = regions.Find(x => x.r == 3 && x.c == 1);

            img = TL(root, X0, Y0, W, H).gameObject.AddComponent<RawImage>(); img.raycastTarget = false;
            var glowTex = MenuBackdrop.Radial(64, Color.white, new Color(1, 1, 1, 0), 0.5f, 0.5f, 0.5f, true);
            foreach (var rg in regions)
            {
                if (rg.lit)
                {
                    var g = TL(root, rg.centre.x - 110, rg.centre.y - 110, 220, 220).gameObject.AddComponent<RawImage>(); g.texture = glowTex; g.color = new Color(1f, 0.69f, 0.31f, 0.4f); g.raycastTarget = false;
                    var dot = TL(root, rg.centre.x - 7, rg.centre.y - 26, 14, 14).gameObject.AddComponent<RawImage>(); dot.texture = glowTex; dot.color = new Color(1f, 0.85f, 0.6f, 1); dot.raycastTarget = false;
                }
                else if (!rg.front && !rg.water && rnd.NextDouble() < 0.2)
                {
                    for (int e = 0; e < 2; e++) { var eye = TL(root, rg.centre.x - 4 + e * 6, rg.centre.y - 2, 2.5f, 2.5f).gameObject.AddComponent<RawImage>(); eye.color = new Color(0.96f, 0.97f, 1f, 0.85f); eye.raycastTarget = false; }
                }
            }
            // the Heart of Murk waits in the far corner
            var hx = X0 + W * 0.93f; var hy = Y0 + H * 0.86f;
            var hm = TL(root, hx - 70, hy - 70, 140, 140).gameObject.AddComponent<RawImage>(); hm.texture = glowTex; hm.color = new Color(0.85f, 0.88f, 0.95f, 0.22f); hm.raycastTarget = false;
            var hc = TL(root, hx - 8, hy - 8, 16, 16).gameObject.AddComponent<RawImage>(); hc.texture = glowTex; hc.color = new Color(0.96f, 0.97f, 1f, 1); hc.raycastTarget = false;
            Label(root, "Heart of Murk", null, hx, hy + 14, 15, new Color(0.78f, 0.8f, 0.85f), FontStyle.Italic);
            // mist over the map, under the labels
            backdrop.AddMist(root, 21, 1.3f, new Color(0.6f, 0.63f, 0.66f, 0.28f), new Vector2(0.005f, 0.001f), 0, 1);
            foreach (var rg in regions)
            {
                if (rg.lit) Label(root, rg.name, null, rg.centre.x, rg.centre.y - 4, 16, new Color(0.96f, 0.88f, 0.74f));
                else if (rg.front)
                {
                    var t = Label(root, rg.name, "", rg.centre.x, rg.centre.y - 14, 17, new Color(0.85f, 0.75f, 0.6f)); subs[rg] = t;
                    var hit = TL(root, rg.centre.x - 85, rg.centre.y - 60, 170, 120, "noskin").gameObject.AddComponent<Image>(); hit.color = new Color(0, 0, 0, 0);
                    var b = hit.gameObject.AddComponent<Button>(); b.transition = Selectable.Transition.None; var rr = rg;
                    b.onClick.AddListener(() => { sel = rr; Paint(); onSelect?.Invoke(sel); });
                }
            }
            Paint();
        }

        Text Label(Transform root, string name, string sub, float cx, float cy, int size, Color col, FontStyle style = FontStyle.Normal)
        {
            var rt = TL(root, cx - 120, cy, 240, 50);
            var t = rt.gameObject.AddComponent<Text>(); t.font = Font.CreateDynamicFontFromOSFont(new[] { "Georgia", "Times New Roman" }, size); t.fontSize = size; t.fontStyle = style;
            t.color = col; t.alignment = TextAnchor.UpperCenter; t.raycastTarget = false; t.supportRichText = true; t.text = name;
            var sh = rt.gameObject.AddComponent<Shadow>(); sh.effectColor = new Color(0, 0, 0, 0.9f); sh.effectDistance = new Vector2(1, -1);
            return t;
        }

        int RegionAt(float x, float y)
        {
            int c0 = Mathf.Clamp((int)((x - X0) / W * COLS), 0, COLS - 1), r0 = Mathf.Clamp((int)((y - Y0) / H * ROWS), 0, ROWS - 1);
            for (int dr = -1; dr <= 1; dr++) for (int dc = -1; dc <= 1; dc++)
                {
                    int r = r0 + dr, c = c0 + dc; if (r < 0 || c < 0 || r >= ROWS || c >= COLS) continue;
                    if (InQuad(x, y, pts[r, c], pts[r, c + 1], pts[r + 1, c + 1], pts[r + 1, c])) return r * COLS + c;
                }
            return r0 * COLS + c0;
        }
        static bool InQuad(float x, float y, Vector2 a, Vector2 b, Vector2 c, Vector2 d)
        {
            static float Cr(Vector2 p, Vector2 q, float x, float y) => (q.x - p.x) * (y - p.y) - (q.y - p.y) * (x - p.x);
            float s1 = Cr(a, b, x, y), s2 = Cr(b, c, x, y), s3 = Cr(c, d, x, y), s4 = Cr(d, a, x, y);
            return (s1 >= 0 && s2 >= 0 && s3 >= 0 && s4 >= 0) || (s1 <= 0 && s2 <= 0 && s3 <= 0 && s4 <= 0);
        }

        /// <summary>Paints region fills and borders into one texture; repainted when the selection changes.</summary>
        void Paint()
        {
            var ids = new int[TW * TH];
            for (int y = 0; y < TH; y++) for (int x = 0; x < TW; x++) ids[y * TW + x] = RegionAt(X0 + (x + 0.5f) * W / TW, Y0 + (y + 0.5f) * H / TH);
            var px = new Color32[TW * TH];
            Color warmIn = new(0.48f, 0.35f, 0.16f), warmOut = new(0.16f, 0.12f, 0.08f), front = new(0.075f, 0.068f, 0.062f), dark = new(0.03f, 0.03f, 0.031f), sea = new(0.04f, 0.094f, 0.125f);
            int selId = sel.r * COLS + sel.c;
            for (int y = 0; y < TH; y++) for (int x = 0; x < TW; x++)
                {
                    int id = ids[y * TW + x]; var rg = regions[id];
                    Color c;
                    if (rg.lit) { float cx = (rg.centre.x - X0) / W * TW, cy = (rg.centre.y - Y0) / H * TH; float d = Mathf.Clamp01(Mathf.Sqrt((x - cx) * (x - cx) + (y - cy) * (y - cy)) / 60f); c = Color.Lerp(warmIn, warmOut, d); }
                    else c = rg.water ? sea : rg.front ? front : dark;
                    // borders: a pixel is on a border if a neighbour within reach belongs to another region
                    bool selEdge = false, edge = false; Region other = null;
                    int reach = (id == selId) ? 2 : 1;
                    for (int oy = -reach; oy <= reach && !selEdge; oy++) for (int ox = -reach; ox <= reach; ox++)
                        {
                            int nx = x + ox, ny = y + oy; if (nx < 0 || ny < 0 || nx >= TW || ny >= TH) continue;
                            int nid = ids[ny * TW + nx]; if (nid == id) continue;
                            if (Mathf.Abs(ox) <= 1 && Mathf.Abs(oy) <= 1) { edge = true; other = regions[nid]; }
                            if (id == selId || nid == selId) { selEdge = true; break; }
                        }
                    if (selEdge && (id == selId || edge)) c = new Color(0.94f, 0.54f, 0.23f);
                    else if (edge)
                    {
                        bool litEdge = rg.lit || other.lit, frontEdge = rg.front || other.front;
                        if (litEdge && !(rg.lit && other.lit && false)) c = new Color(0.63f, 0.38f, 0.17f);
                        else if (frontEdge) c = ((x + y) / 4) % 2 == 0 ? new Color(0.54f, 0.35f, 0.17f) : c;
                        else if (rg.water || other.water) c = new Color(0.075f, 0.19f, 0.23f);
                        else c = new Color(0.1f, 0.1f, 0.105f);
                    }
                    px[(TH - 1 - y) * TW + x] = c;
                }
            var tex = img.texture as Texture2D;
            if (tex == null) { tex = new Texture2D(TW, TH, TextureFormat.RGBA32, false) { wrapMode = TextureWrapMode.Clamp }; img.texture = tex; }
            tex.SetPixels32(px); tex.Apply();
            foreach (var kv in subs)
                kv.Value.text = kv.Key.name + "\n<size=11><color=#a0703c>" + (kv.Key == sel ? "S E L E C T E D" : "C A N   P U S H   H E R E") + "</color></size>";
        }
    }
}
