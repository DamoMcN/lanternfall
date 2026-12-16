// The Behaviour panel [B]: per-category rules for what units do on their own. Port of main.ts renderBehaviour.
using System.Collections.Generic;
using Lanternfall.Sim;
using UnityEngine;
using UnityEngine.UI;
using Behaviour = Lanternfall.Sim.Behaviour;

namespace Lanternfall.View
{
    public partial class Hud
    {
        GameObject behav;
        readonly List<(Text t, string cat, string rule)> behavRows = new();
        const string RulesPref = "lanternfall.rules";

        public bool BehaviourOpen => behav != null && behav.activeSelf;

        public void ToggleBehaviour()
        {
            if (behav == null) BuildBehaviour();
            bool open = !behav.activeSelf;
            if (open) RefreshBehaviour();
            behav.SetActive(open); R.sound.Play("ui");
        }

        void BuildBehaviour()
        {
            var g = R.game; bool watch = g.players[g.human].faction != 'G';
            var pnl = Panel(root, "noskin Behaviour", new Vector2(0.5f, 0.5f), new Vector2(0.5f, 0.5f), new Vector2(0.5f, 0.5f), new Vector2(0, 30), new Vector2(1480, 780), Color.white);
            var img = pnl.GetComponent<Image>(); img.sprite = PlateSprite(); img.type = Image.Type.Sliced;
            img.color = watch ? new Color(0.16f, 0.11f, 0.07f, 0.97f) : new Color(0.09f, 0.09f, 0.1f, 0.97f);
            behav = pnl.gameObject;
            Color head = watch ? Pal.LLight : new Color(0.91f, 0.93f, 0.96f), text = new Color(0.9f, 0.88f, 0.84f), dim = new Color(0.62f, 0.62f, 0.64f);
            Label(pnl, "Behaviour", 34, head, TextAnchor.UpperLeft, new Vector2(0, 1), new Vector2(0, 1), new Vector2(230, -40), new Vector2(400, 48), FontStyle.Bold);
            Label(pnl, "What your units decide on their own. Click an option to change it. Changes apply at once. [B] to close.", 17, dim, TextAnchor.UpperLeft,
                new Vector2(0, 1), new Vector2(0, 1), new Vector2(640, -50), new Vector2(900, 30));
            var close = Btn(pnl, "✕", new Vector2(1, 1), new Vector2(1, 1), new Vector2(1, 1), new Vector2(-18, -18), new Vector2(40, 40), ToggleBehaviour, 20);
            close.gameObject.name = "noskin close";

            // four columns, two rows of categories
            float colW = 350, x0 = 24, y0 = -96;
            var cats = Behaviour.CATS;
            for (int i = 0; i < cats.Length; i++)
            {
                var c = cats[i]; int col = i % 4, row = i / 4;
                float x = x0 + col * (colW + 12), y = y0 - row * 330;
                var box = Panel(pnl, "noskin cat " + c.key, new Vector2(0, 1), new Vector2(0, 1), new Vector2(0, 1), new Vector2(x, y), new Vector2(colW, 318), new Color(0, 0, 0, 0.28f));
                Label(box, c.name, 21, head, TextAnchor.UpperLeft, new Vector2(0, 1), new Vector2(0, 1), new Vector2(colW / 2 + 12, -20), new Vector2(colW, 28), FontStyle.Bold);
                Label(box, c.who, 13, dim, TextAnchor.UpperLeft, new Vector2(0, 1), new Vector2(0, 1), new Vector2(colW / 2 + 12, -52), new Vector2(colW - 24, 36));
                float ry = -82;
                foreach (var r in c.rules)
                {
                    Label(box, r.label, 15, text, TextAnchor.UpperLeft, new Vector2(0, 1), new Vector2(0, 1), new Vector2(colW / 2 + 12, ry - 10), new Vector2(colW - 24, 22));
                    var cat = c.key; var rule = r;
                    var btn = Btn(box, "", new Vector2(0, 1), new Vector2(0, 1), new Vector2(0, 1), new Vector2(12, ry - 24), new Vector2(colW - 24, 30), () => { CycleRule(cat, rule); }, 14);
                    btn.gameObject.name = "noskin rule " + r.key;
                    var bi = btn.GetComponent<Image>(); bi.sprite = PlateSprite(); bi.type = Image.Type.Sliced; bi.pixelsPerUnitMultiplier = 2f;
                    bi.color = watch ? new Color(0.45f, 0.31f, 0.18f, 0.95f) : new Color(0.36f, 0.37f, 0.4f, 0.95f);
                    var t = btn.GetComponentInChildren<Text>(); t.alignment = TextAnchor.MiddleLeft; t.rectTransform.offsetMin = new Vector2(10, 0);
                    behavRows.Add((t, cat, r.key));
                    ry -= 58;
                }
            }
            var reset = Btn(pnl, "Reset to defaults", new Vector2(1, 0), new Vector2(1, 0), new Vector2(1, 0), new Vector2(-24, 16), new Vector2(220, 36), () =>
            {
                foreach (var c in Behaviour.CATS) foreach (var r in c.rules) R.game.players[R.game.human].rules[c.key][r.key] = r.def;
                SaveRules(); RefreshBehaviour(); R.sound.Play("ui");
            }, 16);
            reset.gameObject.name = "noskin reset";
            behav.SetActive(false);
        }

        void CycleRule(string cat, RuleDef r)
        {
            var rules = R.game.players[R.game.human].rules[cat];
            int i = System.Array.FindIndex(r.opts, o => o.val == rules[r.key]);
            rules[r.key] = r.opts[(i + 1) % r.opts.Length].val;
            SaveRules(); RefreshBehaviour(); R.sound.Play("ui");
        }

        void RefreshBehaviour()
        {
            var rules = R.game.players[R.game.human].rules;
            foreach (var (t, cat, key) in behavRows)
            {
                RuleDef def = null; foreach (var c in Behaviour.CATS) if (c.key == cat) foreach (var r in c.rules) if (r.key == key) def = r;
                string v = rules[cat][key]; string label = v; foreach (var o in def.opts) if (o.val == v) label = o.label;
                t.text = label + "  ›";
            }
        }

        static void SaveRules()
        {
            var g = GameRunner.I.game; var parts = new List<string>();
            foreach (var c in g.players[g.human].rules) foreach (var kv in c.Value) parts.Add(c.Key + "." + kv.Key + "=" + kv.Value);
            PlayerPrefs.SetString(RulesPref, string.Join(";", parts)); PlayerPrefs.Save();
        }

        /// <summary>Applies the player's saved Behaviour choices to a new game. Unknown or stale values are ignored.</summary>
        public static void LoadRules(Game g)
        {
            var s = PlayerPrefs.GetString(RulesPref, ""); if (s == "") return;
            var rules = g.players[g.human].rules;
            foreach (var part in s.Split(';'))
            {
                var eq = part.IndexOf('='); var dot = part.IndexOf('.'); if (eq < 0 || dot < 0 || dot > eq) continue;
                string cat = part.Substring(0, dot), key = part.Substring(dot + 1, eq - dot - 1), val = part.Substring(eq + 1);
                foreach (var c in Behaviour.CATS) if (c.key == cat) foreach (var r in c.rules) if (r.key == key && System.Array.Exists(r.opts, o => o.val == val)) rules[cat][key] = val;
            }
        }

        /// <summary>Rebuilt for each game so its colours follow the player's side.</summary>
        public void ResetBehaviourPanel() { if (behav != null) { Destroy(behav); behav = null; behavRows.Clear(); } }
    }
}
