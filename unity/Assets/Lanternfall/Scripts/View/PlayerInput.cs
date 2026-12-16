using System;
using System.Collections.Generic;
using System.Linq;
using Lanternfall.Sim;
using UnityEngine;
using UnityEngine.EventSystems;
using UnityEngine.InputSystem;

namespace Lanternfall.View
{
    /// <summary>One command card button (ported from main.ts cardButtons).</summary>
    public class CardBtn
    {
        public string key, label, tip, icon; public bool dis; public float prog = -1; public Cost? cost; public Action act;
    }

    /// <summary>Mouse and keyboard control: selection, orders, build placement, abilities, firebreaks, control groups
    /// and command card hotkeys. Port of the input half of main.ts.</summary>
    public class PlayerInput : MonoBehaviour
    {
        GameRunner R;
        Game g => R.game;
        public bool amoveMode, patrolMode;
        float lastRightT = -1, redCursorT; Vector2 lastRightP; static Texture2D redCursorTex;

        /// <summary>A red crosshair cursor flashes to confirm a double right-click attack-move.</summary>
        static void SetRedCursor(bool on)
        {
            if (!on) { Cursor.SetCursor(null, Vector2.zero, CursorMode.Auto); return; }
            if (redCursorTex == null)
            {
                const int n = 32; redCursorTex = new Texture2D(n, n, TextureFormat.RGBA32, false);
                var px = new Color32[n * n];
                for (int y = 0; y < n; y++) for (int x = 0; x < n; x++)
                    {
                        float dx = x - 15.5f, dy = y - 15.5f, r = Mathf.Sqrt(dx * dx + dy * dy);
                        bool ring = Mathf.Abs(r - 9) < 1.4f, cross = (Mathf.Abs(dx) < 1.3f && Mathf.Abs(dy) > 5.5f && Mathf.Abs(dy) < 15) || (Mathf.Abs(dy) < 1.3f && Mathf.Abs(dx) > 5.5f && Mathf.Abs(dx) < 15);
                        bool edge = !ring && !cross && (Mathf.Abs(r - 9) < 2.4f);
                        px[y * n + x] = ring || cross ? new Color32(255, 60, 47, 255) : edge ? new Color32(20, 0, 0, 160) : new Color32(0, 0, 0, 0);
                    }
                redCursorTex.SetPixels32(px); redCursorTex.Apply();
            }
            Cursor.SetCursor(redCursorTex, new Vector2(16, 16), CursorMode.Auto);
        }
        public string placingKey; public int placeTx, placeTy; public bool placeOk;
        public string targeting; public Vector2? fbStart;
        readonly Dictionary<int, List<int>> groups = new();
        (int k, float t) lastGroupKey;
        (float t, int id) lastClick;
        Vector2 dragFrom; bool dragging, dragOn;
        public Rect? dragBox;            // screen rect (bottom-left origin) while box-selecting
        public Vector2 mouseMap;
        public Ent hover;

        GameObject ghost; Renderer ghostR; Material ghostOk, ghostBad;
        GameObject aim; Transform aimRange;
        LineRenderer fbLine;
        readonly List<GameObject> fbTiles = new();

        public void Init(GameRunner r)
        {
            R = r;
            ghostOk = Mats.NewGlow(new Color(0.3f, 1f, 0.4f, 0.38f));
            ghostBad = Mats.NewGlow(new Color(1f, 0.25f, 0.2f, 0.38f));
            ghost = Build.Part(transform, PrimitiveType.Cube, Vector3.zero, Vector3.one, ghostOk); ghostR = ghost.GetComponent<Renderer>(); ghostR.shadowCastingMode = UnityEngine.Rendering.ShadowCastingMode.Off; ghost.SetActive(false);
            aim = Build.Mesh(transform, Meshes.Ring, Vector3.zero, Vector3.one, Mats.NewGlow(new Color(1f, 0.85f, 0.4f, 0.8f), true), default, false); aim.SetActive(false);
            aimRange = Build.Mesh(transform, Meshes.Ring, Vector3.zero, Vector3.one, Mats.NewGlow(new Color(0.6f, 0.9f, 1f, 0.35f), true), default, false).transform; aimRange.gameObject.SetActive(false);
            var lgo = new GameObject("FirebreakPreview"); lgo.transform.SetParent(transform);
            fbLine = lgo.AddComponent<LineRenderer>(); fbLine.positionCount = 2; fbLine.widthMultiplier = 0.25f; fbLine.material = Mats.NewGlow(new Color(0.6f, 0.95f, 1f, 0.8f), true); fbLine.enabled = false;
        }

        public void Reset()
        {
            amoveMode = patrolMode = false; placingKey = null; targeting = null; fbStart = null; groups.Clear(); dragging = false; dragBox = null; hover = null;
        }

        public HashSet<int> Selection => R.ents.selection;
        public List<Ent> Selected() { var o = new List<Ent>(); foreach (var id in Selection) { var e = g.Get(id); if (e != null) o.Add(e); } return o; }
        List<Ent> OwnSelected() => Selected().Where(e => e.owner == g.human).ToList();

        // ------------------------------------------------------------------ picking
        float PxPerUnit(Vector3 w)
        {
            var cam = R.cam; float d = Vector3.Dot(w - cam.transform.position, cam.transform.forward);
            return Screen.height / (2 * Mathf.Max(1, d) * Mathf.Tan(cam.fieldOfView * 0.5f * Mathf.Deg2Rad));
        }
        Vector2 ScreenOf(Ent e, float hFrac = 0.5f)
        {
            var w = R.ents.WorldPos(e) + Vector3.up * EntityView.Height(e) * hFrac;
            return R.rig.WorldToScreen(w);
        }

        public Ent PickAt(Vector2 sp)
        {
            Ent best = null; float bd = 1e9f;
            var m = R.rig.ScreenToMap(sp);
            foreach (var e in g.list)
            {
                if (e.dead) continue; int ti = g.TileOf(e.x, e.y);
                if (e.kind == "unit")
                {
                    if (e.owner != g.human && g.vis[ti] == 0) continue;
                    var w = R.ents.WorldPos(e) + Vector3.up * EntityView.Height(e) * 0.45f;
                    var s = R.rig.WorldToScreen(w);
                    float r = Mathf.Max(14, EntityView.Radius(e) * PxPerUnit(w) * 1.2f);
                    float d = Vector2.Distance(sp, s);
                    if (d < r && d < bd) { bd = d; best = e; }
                }
                else
                {
                    if (g.explored[ti] == 0) continue;
                    float size = e.kind == "bldg" ? e.size : e.objKind == "lighthouse" ? 2 : 1.2f;
                    float x0 = e.kind == "bldg" ? e.tx : e.x - size / 2, y0 = e.kind == "bldg" ? e.ty : e.y - size / 2;
                    bool inFoot = m.x >= x0 && m.x <= x0 + size && m.y >= y0 && m.y <= y0 + size;
                    var w = R.ents.WorldPos(e) + Vector3.up * EntityView.Height(e) * 0.5f;
                    var s = R.rig.WorldToScreen(w);
                    float px = PxPerUnit(w);
                    bool inBody = Mathf.Abs(sp.x - s.x) < size * 0.55f * px && Mathf.Abs(sp.y - s.y) < (EntityView.Height(e) * 0.5f + 0.3f) * px;
                    if ((inFoot || inBody) && bd > 50) { bd = 50; best = e; }
                }
            }
            return best;
        }

        public void SelectEnts(IEnumerable<Ent> list, bool add)
        {
            if (!add) Selection.Clear();
            Ent first = null;
            foreach (var e in list) { Selection.Add(e.id); first ??= e; }
            if (first != null && first.owner == g.human) R.sound.Play("ui_select");
            R.hud.RefreshCard(true);
        }

        void BoxSelect(Rect r, bool add)
        {
            var hits = g.list.Where(e => !e.dead && e.kind == "unit" && e.owner == g.human && r.Contains(ScreenOf(e, 0.3f))).ToList();
            var army = hits.Where(e => !e.u.worker).ToList();
            SelectEnts(army.Count > 0 ? army : hits, add);
        }

        // ------------------------------------------------------------------ orders
        string ModeName(string m) => m == "engage" ? "Engage" : g.players[g.human].faction == 'L' ? "Hold the Light" : "Hold the Dark";
        void JoinFormation(List<int> ids, Ent leader)
        {
            int n = g.CmdFollow(ids, leader.id);
            if (n > 0) { Ping(leader.x, leader.y, Pal.Hex("#ffe08a")); R.sound.Play("ui_move"); R.hud.Announce(n + (n == 1 ? " unit follows " : " units follow ") + leader.u.name + " (" + ModeName(leader.fmode) + ")"); }
            else { R.hud.Announce("No units could join that formation", "err"); R.sound.Play("error"); }
        }
        public void CommandAt(float wx, float wy, Ent tgt, bool shift)
        {
            var sel = OwnSelected(); if (sel.Count == 0) return;
            var units = sel.Where(e => e.kind == "unit").ToList(); var ids = units.Select(u => u.id).ToList();
            if (units.Count == 0)
            {
                foreach (var b in sel) if (b.kind == "bldg") g.SetRally(b.id, wx, wy);
                Ping(wx, wy, Pal.Hex("#88ff88")); R.sound.Play("ui_move"); return;
            }
            if (tgt != null && tgt.kind == "unit" && tgt.owner == g.human && tgt.u.bearer && ids.Any(id => id != tgt.id)) { JoinFormation(ids, tgt); return; }
            var workers = units.Where(u => u.u.worker).ToList(); var others = units.Where(u => !u.u.worker).ToList();
            int ti = g.TileOf(wx, wy);
            if (tgt != null && g.IsEnemy(g.human, tgt.owner) && (tgt.kind == "unit" || tgt.kind == "bldg"))
            {
                g.CmdAttack(ids, tgt.id, shift); Ping(tgt.x, tgt.y, Pal.Hex("#ff5555")); R.sound.Play("ui_attack"); return;
            }
            if (workers.Count > 0)
            {
                var wids = workers.Select(w => w.id).ToList();
                if (tgt != null && tgt.kind == "res") { g.CmdGather(wids, tgt.id, 0); Ping(tgt.x, tgt.y, Pal.Hex("#3be8b0")); }
                else if (g.InMap(wx, wy) && g.trees[ti] > 0) { g.CmdGather(wids, 0, ti); Ping(wx, wy, Pal.Hex("#cc9966")); }
                else if (tgt != null && tgt.kind == "bldg" && tgt.owner == g.human && (!tgt.built || tgt.hp < tgt.maxHp)) g.CmdRepair(wids, tgt.id);
                else if (tgt != null && tgt.kind == "bldg" && tgt.owner == g.human && tgt.b.dropoff)
                {
                    foreach (var w in workers) { if (w.carry > 0) g.SetOrder(w, new Order("return")); else g.CmdMove(new[] { w.id }, wx, wy, false, shift); }
                }
                else g.CmdMove(wids, wx, wy, false, shift);
            }
            if (others.Count > 0) g.CmdMoveSquads(others.Select(u => u.id), wx, wy, false, shift);
            if (tgt == null || tgt.kind != "res") Ping(wx, wy, Pal.Hex("#88ff88"));
            R.sound.Play("ui_move");
        }

        void Ping(float x, float y, Color c) { R.fxv.Ping(new Vector2(x, y), c); }

        public void CancelModes() { placingKey = null; targeting = null; fbStart = null; amoveMode = patrolMode = false; }

        // ------------------------------------------------------------------ command card
        public List<CardBtn> CardButtons()
        {
            var o = new List<CardBtn>();
            var sel = OwnSelected(); if (sel.Count == 0) return o;
            var p = g.players[g.human]; char f = p.faction; var rn = Data.RES_NAMES[f];
            string CostStr(Cost c) => $"{c.t} {rn[0]}" + (c.o > 0 ? $" · {c.o} {rn[1]}" : "");
            var units = sel.Where(e => e.kind == "unit").ToList();
            const string keys = "QWERTYUIOZ";
            if (units.Count > 0)
            {
                o.Add(new CardBtn { key = "A", label = "Attack", icon = "⚔", tip = "Attack-move: fight anything on the way [A]", act = () => { amoveMode = true; patrolMode = false; } });
                o.Add(new CardBtn { key = "S", label = "Stop", icon = "■", tip = "Stop [S]", act = () => g.CmdStop(units.Select(u => u.id)) });
                o.Add(new CardBtn { key = "H", label = "Hold", icon = "⛨", tip = "Hold position [H]", act = () => g.CmdHold(units.Select(u => u.id)) });
                o.Add(new CardBtn { key = "P", label = "Patrol", icon = "⇄", tip = "Patrol between here and a point [P]", act = () => { patrolMode = true; amoveMode = false; } });
                var hero = units.FirstOrDefault(u => u.u.hero);
                if (hero != null)
                    o.Add(new CardBtn { key = "F", label = hero.u.ability == "flare" ? "Flare" : "Swallow", icon = hero.u.ability == "flare" ? "☀" : "☾", tip = hero.u.desc + (p.heroCd > 0 ? $" (ready in {Mathf.CeilToInt(p.heroCd)}s)" : ""), dis = p.heroCd > 0, prog = p.heroCd > 0 ? 1 - p.heroCd / Data.ABILITY_CD : -1, act = () => { targeting = hero.u.ability; } });
                var fbs = units.Where(u => g.GetFbSpec(u) != null).ToList();
                if (fbs.Count > 0)
                {
                    var best = fbs.Aggregate((a, b) => a.fbCd <= b.fbCd ? a : b); var sp = g.GetFbSpec(best).Value; float cd = Mathf.Max(0, best.fbCd);
                    o.Add(new CardBtn
                    {
                        key = "G", label = "Firebreak", icon = "≋",
                        tip = $"<b>Firebreak</b> ({best.u.name})\nClick and drag to lay a line of cold water-light up to {sp.len} tiles long. Fire can't spread across it for 3 minutes.\nFliers lay longer lines and recharge faster ({sp.cd}s)." + (cd > 0 ? $"\nReady in {Mathf.CeilToInt(cd)}s" : ""),
                        dis = cd > 0, prog = cd > 0 ? 1 - cd / sp.cd : -1, act = () => { targeting = "firebreak"; fbStart = null; amoveMode = patrolMode = false; }
                    });
                }
                // bearers & formations
                var bearers = units.Where(u => u.u.bearer).ToList(); var shielders = bearers.Where(u => u.u.ability == "shield").ToList();
                bool anyNonLeader = units.Any(u => !(u.u.bearer && u.nFollow > 0));
                string lt = f == 'L' ? "light" : "darkness";
                if (anyNonLeader && !(units.Count == 1 && bearers.Count == 1))
                    o.Add(new CardBtn { key = "J", label = "Follow", icon = "⚑", tip = $"<b>Follow a bearer</b>\nClick one of your bearers: these units ring up inside its {lt} and move with it. Shortcut: right-click the bearer.", act = () => { targeting = "follow"; amoveMode = patrolMode = false; } });
                if (shielders.Count > 0)
                {
                    var best = shielders.Aggregate((a, b) => a.shieldCd <= b.shieldCd ? a : b); float cd = Mathf.Max(0, best.shieldCd); string nm = f == 'L' ? "Aegis" : "Carapace";
                    o.Add(new CardBtn { key = "D", label = nm, icon = "◎", tip = $"<b>{nm}</b>\nA dome around the bearer for 6s: everyone of yours inside takes 80% less damage. 40s cooldown." + (cd > 0 ? $"\nReady in {Mathf.CeilToInt(cd)}s" : ""), dis = cd > 0, prog = cd > 0 ? 1 - cd / 40 : -1, act = () => { foreach (var s in shielders) if (g.CastShield(s)) break; } });
                }
                if (bearers.Count > 0)
                {
                    string defMode = p.rules["bearers"]["fmode"];
                    bool engage = bearers.All(b => (b.fmode ?? defMode) == "engage");
                    o.Add(new CardBtn { key = "M", label = engage ? "Engage" : f == 'L' ? "Hold Light" : "Hold Dark", icon = engage ? "⚔" : f == 'L' ? "☼" : "☾",
                        tip = $"<b>Formation mode: {ModeName(engage ? "engage" : "hold")}</b>\n" + (engage ? $"Followers chase enemies a little way out of the {lt}, then come back." : $"Followers only fight from inside the {lt}, so the {(f == 'L' ? "dark" : "light")} never hurts them.") + "\nClick to switch [M].",
                        act = () => { g.SetFormationMode(bearers.Select(b => b.id), engage ? "hold" : "engage"); R.hud.Announce("Formation mode: " + ModeName(engage ? "hold" : "engage")); } });
                    if (bearers.Any(b => b.nFollow > 0)) o.Add(new CardBtn { key = "U", label = "Release", icon = "⤧", tip = "Release all followers of the selected bearers [U].", act = () => { foreach (var b in bearers) g.CmdRelease(b.id); } });
                }
                if (units.Any(u => u.u.worker))
                {
                    var list = Data.BUILD_LIST[f];
                    for (int i = 0; i < list.Length; i++)
                    {
                        var k = list[i]; var b = Data.BLDGS[k]; bool locked = b.tier > p.tier;
                        o.Add(new CardBtn { key = keys[i].ToString(), label = b.name, icon = "b:" + k, cost = b.cost, tip = $"<b>{b.name}</b> - {CostStr(b.cost)}\n{b.desc}" + (locked ? $"\n<color=#ff8080>Requires tier {b.tier}</color>" : ""), dis = locked || !g.Afford(p, b.cost), act = () => { if (!locked) { placingKey = k; amoveMode = patrolMode = false; targeting = null; } } });
                    }
                }
            }
            else
            {
                var b = sel[0];
                if (b.kind != "bldg") return o;
                if (!b.built) { o.Add(new CardBtn { key = "X", label = "Cancel", icon = "✕", tip = "Cancel construction (75% refund)", act = () => g.CancelBuilding(b.id) }); return o; }
                var tr = b.b.trains ?? new string[0];
                for (int i = 0; i < tr.Length; i++)
                {
                    var k = tr[i];
                    if (k.StartsWith("tier"))
                    {
                        int need = k == "tier2" ? 1 : 2; if (p.tier != need) continue; var c = Data.TIER_COST[k];
                        o.Add(new CardBtn { key = keys[i].ToString(), label = "Advance: " + Data.TIER_NAMES[f][need + 1], icon = "⬆", cost = c, tip = $"<b>Advance to tier {need + 1}</b> - {CostStr(c)}\nUnlocks new units and buildings.", dis = !g.Afford(p, c) || b.prod.Any(q => q.key.StartsWith("tier")), act = () => { g.Train(b.id, k); R.hud.RefreshCard(true); } });
                        continue;
                    }
                    var u = Data.UNITS[k]; bool locked = u.tier > p.tier;
                    string vs = u.attack != null ? $"\n<i>{u.attack.type}</i> attack · {u.armor} armour · {u.domain.ToString().ToLower()}" : $"\n{u.armor} armour · {u.domain.ToString().ToLower()}";
                    o.Add(new CardBtn { key = keys[i].ToString(), label = u.name, icon = "u:" + k, cost = u.cost, tip = $"<b>{u.name}</b> - {CostStr(u.cost)} · {u.supply} supply\n{u.desc}{vs}" + (locked ? $"\n<color=#ff8080>Requires tier {u.tier}</color>" : ""), dis = locked || !g.Afford(p, u.cost), act = () => g.Train(b.id, k) });
                }
                void Imp(string key, string hk, string icon, string desc)
                {
                    var info = g.GetImproveInfo(b, key); if (info == null) return;
                    if (!info.ok && (info.why == "Already done" || info.why == "Already level III" || info.why == "Fully researched")) return;
                    var q = b.prod.FirstOrDefault(x => x.key == key);
                    o.Add(new CardBtn { key = hk, label = info.name, icon = icon, cost = info.cost, tip = $"<b>{info.name}</b> - {CostStr(info.cost)} · {info.time}s\n{desc}" + (!info.ok ? $"\n<color=#ff8080>{info.why}</color>" : ""),
                        dis = !info.ok || !g.Afford(p, info.cost), prog = q != null ? q.t / q.total : -1, act = () => { g.Train(b.id, key); R.hud.RefreshCard(true); } });
                }
                Imp("lvl", "L", "★", $"Raise this {b.b.name} to the next level: +25% health, +15% {(f == 'L' ? "light" : "darkness")} radius, +20% production speed" + (b.b.attack != null ? ", +20% damage, +0.5 range." : "."));
                if (Data.BLDG_UPGS.TryGetValue(b.key, out var ups)) for (int i = 0; i < ups.Length; i++) Imp("upg:" + ups[i].key, "KJ"[i].ToString(), "⚒", ups[i].desc);
                if (b.b.role == "prod") for (int i = 0; i < Data.RESEARCH.Length; i++) { var r = Data.RESEARCH[i]; Imp("res:" + r.key, "XCV"[i].ToString(), "⚗", r.desc + $" (army-wide, level {p.Research(r.key) + 1} of {r.max})"); }
                if (b.b.super_ != null)
                    o.Add(new CardBtn { key = "F", label = "FIRE", icon = "☄", tip = $"<b>{b.b.name}</b>\n" + (b.charge >= Data.SUPER_CHARGE ? "Ready! Click a target." : "Charging: " + Mathf.FloorToInt(b.charge / Data.SUPER_CHARGE * 100) + "%"), dis = b.charge < Data.SUPER_CHARGE, prog = b.charge / Data.SUPER_CHARGE, act = () => { if (b.charge >= Data.SUPER_CHARGE) targeting = b.b.super_; } });
            }
            return o;
        }

        public void Press(CardBtn b)
        {
            if (!b.dis || b.label == "FIRE") { b.act(); R.sound.Play("ui"); } else R.sound.Play("error");
        }

        public string ModeHint =>
            placingKey != null ? "Placing " + Data.BLDGS[placingKey].name + " · Shift to place several · Right-click to cancel" :
            targeting == "firebreak" ? "Firebreak: click and drag a line · Right-click to cancel" :
            targeting == "follow" ? "Follow: click one of your bearers · Right-click to cancel" :
            targeting != null ? "Choose a target · Right-click to cancel" :
            amoveMode ? "Attack-move: click a destination" : patrolMode ? "Patrol: click a point" : "";

        // ------------------------------------------------------------------ per frame
        public void Tick(float dt)
        {
            var mouse = Mouse.current; var kb = Keyboard.current; if (mouse == null || kb == null) return;
            var mp = mouse.position.ReadValue();
            bool overUi = EventSystem.current != null && EventSystem.current.IsPointerOverGameObject() || R.hud.PointerOverUi(mp);
            bool shift = kb.shiftKey.isPressed, ctrl = kb.ctrlKey.isPressed;
            mouseMap = R.rig.ScreenToMap(mp);
            float wx = mouseMap.x, wy = mouseMap.y;
            Selection.RemoveWhere(id => g.Get(id) == null);

            // firebreak bookkeeping (main.ts frame)
            Ent fbUnit = null;
            if (targeting == "firebreak")
            {
                fbUnit = OwnSelected().Where(u => g.GetFbSpec(u) != null).OrderBy(u => u.fbCd > 0 ? 1 : 0).ThenByDescending(u => g.GetFbSpec(u).Value.len).FirstOrDefault();
                if (fbUnit == null) { targeting = null; fbStart = null; }
            }
            if (placingKey != null)
            {
                var b = Data.BLDGS[placingKey];
                placeTx = Mathf.FloorToInt(wx - b.size / 2f + 0.5f); placeTy = Mathf.FloorToInt(wy - b.size / 2f + 0.5f);
                placeOk = g.CanPlace(g.human, placingKey, placeTx, placeTy) == null && g.Afford(g.players[g.human], b.cost);
            }
            hover = overUi ? null : PickAt(mp);
            R.ents.hoverId = hover?.id ?? 0;

            // ---- mouse buttons
            if (!overUi && mouse.rightButton.wasPressedThisFrame)
            {
                if (placingKey != null || targeting != null || amoveMode || patrolMode) CancelModes();
                else
                {
                    // right-clicking the same spot twice quickly turns the move into an attack-move
                    bool dbl = Time.unscaledTime - lastRightT < 0.35f && (mp - lastRightP).magnitude < 24;
                    lastRightT = dbl ? -1 : Time.unscaledTime; lastRightP = mp;
                    var amIds = Selection.Select(g.Get).Where(u => u != null && u.kind == "unit" && u.owner == g.human && !u.u.worker).Select(u => u.id).ToList();
                    if (dbl && amIds.Count > 0 && !(hover != null && g.IsEnemy(g.human, hover.owner)))
                    {
                        g.CmdMoveSquads(amIds, wx, wy, true, shift);
                        var red = new Color(1f, 0.25f, 0.18f); Ping(wx, wy, red); R.fxv.pings.Add((new Vector2(wx, wy), -0.15f, red));
                        R.sound.Play("ui_attack"); redCursorT = 0.5f; SetRedCursor(true);
                    }
                    else CommandAt(wx, wy, hover, shift);
                }
            }
            if (redCursorT > 0 && (redCursorT -= Time.unscaledDeltaTime) <= 0) SetRedCursor(false);
            if (!overUi && mouse.leftButton.wasPressedThisFrame) LeftDown(mp, wx, wy, shift);
            if (dragging)
            {
                if ((mp - dragFrom).magnitude > 6) dragOn = true;
                if (dragOn) dragBox = Rect.MinMaxRect(Mathf.Min(dragFrom.x, mp.x), Mathf.Min(dragFrom.y, mp.y), Mathf.Max(dragFrom.x, mp.x), Mathf.Max(dragFrom.y, mp.y));
            }
            if (mouse.leftButton.wasReleasedThisFrame) LeftUp(mp, wx, wy, shift);

            // ---- keys
            if (kb.escapeKey.wasPressedThisFrame)
            {
                if (placingKey != null || targeting != null || amoveMode || patrolMode) CancelModes();
                else if (R.hud.BehaviourOpen) R.hud.ToggleBehaviour();
                else if (R.hud.HelpOpen) R.hud.ToggleHelp();
                else { Selection.Clear(); R.hud.RefreshCard(true); }
            }
            if (kb.f10Key.wasPressedThisFrame || (ctrl && kb.pKey.wasPressedThisFrame)) { R.paused = !R.paused; return; }
            if (kb.spaceKey.wasPressedThisFrame && R.lastAlert.HasValue) R.rig.CenterOn(R.lastAlert.Value.x, R.lastAlert.Value.y);
            if (kb.bKey.wasPressedThisFrame && !ctrl) { R.hud.ToggleBehaviour(); return; }
            if (kb.homeKey.wasPressedThisFrame) { var s = g.starts[g.human]; R.rig.CenterOn(s.x, s.y); }
            if (kb.f1Key.wasPressedThisFrame || kb.backquoteKey.wasPressedThisFrame) SelectHero();
            if (kb.f2Key.wasPressedThisFrame) SelectEnts(g.list.Where(u => !u.dead && u.kind == "unit" && u.owner == g.human && !u.u.worker), false);
            if (kb.periodKey.wasPressedThisFrame)
            {
                var idle = IdleWorkers(); if (idle.Count > 0) { var w = idle[UnityEngine.Random.Range(0, idle.Count)]; SelectEnts(new[] { w }, false); R.rig.CenterOn(w.x, w.y); }
            }
            for (int d = 0; d <= 9; d++)
            {
                var key = kb[(Key)((int)Key.Digit1 + (d == 0 ? 9 : d - 1))];
                if (!key.wasPressedThisFrame) continue;
                if (ctrl) { groups[d] = Selection.ToList(); R.hud.Announce("Group " + d + " set"); continue; }
                if (!groups.TryGetValue(d, out var gl)) continue;
                var ents = gl.Select(id => g.Get(id)).Where(e => e != null).ToList();
                if (ents.Count == 0) continue;
                SelectEnts(ents, shift);
                if (lastGroupKey.k == d && Time.unscaledTime - lastGroupKey.t < 0.4f) R.rig.CenterOn(ents[0].x, ents[0].y);
                lastGroupKey = (d, Time.unscaledTime);
            }
            if (!ctrl)
            {
                foreach (var b in R.hud.CurrentButtons)
                {
                    var key = KeyFor(b.key); if (key == Key.None) continue;
                    if (kb[key].wasPressedThisFrame) { Press(b); R.hud.RefreshCard(true); break; }
                }
            }

            UpdatePreviews(wx, wy, fbUnit);
        }

        static Key KeyFor(string k) => k.Length == 1 && k[0] >= 'A' && k[0] <= 'Z' ? (Key)((int)Key.A + (k[0] - 'A')) : Key.None;

        public List<Ent> IdleWorkers() => g.list.Where(u => !u.dead && u.owner == g.human && u.kind == "unit" && u.u.worker && u.order.type == "idle").ToList();
        public void SelectHero()
        {
            var h = g.Get(g.players[g.human].heroId); if (h != null) { SelectEnts(new[] { h }, false); R.rig.CenterOn(h.x, h.y); }
        }
        public void SelectIdle()
        {
            var idle = IdleWorkers(); if (idle.Count > 0) { SelectEnts(new[] { idle[0] }, false); R.rig.CenterOn(idle[0].x, idle[0].y); }
        }

        void LeftDown(Vector2 mp, float wx, float wy, bool shift)
        {
            if (placingKey != null)
            {
                var ws = Selected().Where(u => u.kind == "unit" && u.u.worker && u.owner == g.human).Select(u => u.id).ToList();
                if (placeOk && g.CmdBuild(ws, placingKey, placeTx, placeTy, shift)) { R.sound.Play("place"); if (!shift) placingKey = null; R.hud.RefreshCard(true); }
                else if (!placeOk) { R.hud.Announce(g.CanPlace(g.human, placingKey, placeTx, placeTy) ?? "Cannot build there", "err"); R.sound.Play("error"); }
                return;
            }
            if (targeting == "firebreak") { fbStart = new Vector2(wx, wy); return; }
            if (targeting == "follow")
            {
                var t = PickAt(mp);
                if (t != null && t.kind == "unit" && t.owner == g.human && t.u.bearer) JoinFormation(Selected().Where(u => u.kind == "unit" && u.owner == g.human).Select(u => u.id).ToList(), t);
                else { R.hud.Announce("Click one of your bearers (Lantern Porter, Lightbearer, Gloom Carrier, Shroudbearer)", "err"); R.sound.Play("error"); }
                targeting = null; R.hud.RefreshCard(true); return;
            }
            if (targeting != null)
            {
                var sel = Selected();
                if (targeting == "flare" || targeting == "swallow") { var h = sel.FirstOrDefault(u => u.kind == "unit" && u.u.hero); if (h != null) g.UseAbility(h.id, wx, wy); }
                else { var b = sel.FirstOrDefault(u => u.kind == "bldg" && u.b.super_ != null); if (b != null) g.FireSuper(b.id, wx, wy); }
                targeting = null; R.hud.RefreshCard(true); return;
            }
            if (amoveMode || patrolMode)
            {
                var ids = Selected().Where(u => u.kind == "unit" && u.owner == g.human).Select(u => u.id).ToList();
                var tgt = PickAt(mp);
                if (amoveMode)
                {
                    if (tgt != null && g.IsEnemy(g.human, tgt.owner) && tgt.kind != "res" && tgt.kind != "obj") g.CmdAttack(ids, tgt.id, shift); else g.CmdMoveSquads(ids, wx, wy, true, shift);
                    Ping(wx, wy, Pal.Hex("#ff8844")); R.sound.Play("ui_attack");
                }
                else { g.CmdPatrol(ids, wx, wy); Ping(wx, wy, Pal.Hex("#88ccff")); }
                if (!shift) amoveMode = patrolMode = false;
                return;
            }
            dragging = true; dragOn = false; dragFrom = mp;
        }

        void LeftUp(Vector2 mp, float wx, float wy, bool shift)
        {
            if (targeting == "firebreak" && fbStart.HasValue)
            {
                var s = fbStart.Value; fbStart = null;
                float mx = (s.x + wx) / 2, my = (s.y + wy) / 2;
                var cands = OwnSelected().Where(u => g.GetFbSpec(u) != null && !(u.fbCd > 0))
                    .OrderByDescending(u => g.GetFbSpec(u).Value.len).ThenBy(u => Mathf.Sqrt((u.x - mx) * (u.x - mx) + (u.y - my) * (u.y - my))).ToList();
                var u0 = cands.FirstOrDefault(c => Mathf.Sqrt((c.x - mx) * (c.x - mx) + (c.y - my) * (c.y - my)) <= g.GetFbSpec(c).Value.reach) ?? cands.FirstOrDefault();
                if (u0 != null && g.CmdFirebreak(u0.id, s.x, s.y, wx, wy)) { targeting = null; R.hud.RefreshCard(true); }
                else if (u0 == null) { R.hud.Announce("Firebreak recharging", "err"); R.sound.Play("error"); }
                return;
            }
            if (!dragging) return;
            dragging = false;
            if (dragOn && dragBox.HasValue) BoxSelect(dragBox.Value, shift);
            else
            {
                var t = PickAt(mp); float now = Time.unscaledTime;
                if (t != null && t.kind == "unit" && t.owner == g.human && lastClick.id == t.id && now - lastClick.t < 0.35f)
                {
                    var same = g.list.Where(o => !o.dead && o.owner == g.human && o.key == t.key && OnScreen(ScreenOf(o, 0.3f))).ToList();
                    SelectEnts(same, false);
                }
                else if (t != null) SelectEnts(new[] { t }, shift && t.owner == g.human);
                else if (!shift) { Selection.Clear(); R.hud.RefreshCard(true); }
                lastClick = (now, t?.id ?? 0);
            }
            dragBox = null; dragOn = false;
        }

        static bool OnScreen(Vector2 s) => s.x > 0 && s.y > 0 && s.x < Screen.width && s.y < Screen.height;

        void UpdatePreviews(float wx, float wy, Ent fbUnit)
        {
            // building ghost
            if (placingKey != null)
            {
                var b = Data.BLDGS[placingKey];
                float cx = placeTx + b.size / 2f, cy = placeTy + b.size / 2f;
                ghost.SetActive(true);
                ghost.transform.position = Iso.W(cx, cy, Mathf.Max(R.map.GroundY(cx, cy), MapView.WaterY) + 0.4f);
                ghost.transform.localScale = new Vector3(b.size * 0.98f, 0.8f, b.size * 0.98f);
                ghostR.sharedMaterial = placeOk ? ghostOk : ghostBad;
            }
            else ghost.SetActive(false);

            // ability / superweapon aim ring
            float r = targeting == "flare" || targeting == "swallow" ? 7 : targeting == "lance" ? 5 : targeting == "vortex" ? 6.5f : 0;
            if (r > 0)
            {
                aim.SetActive(true);
                aim.transform.position = Iso.W(wx, wy, Mathf.Max(R.map.GroundY(wx, wy), MapView.WaterY) + 0.08f);
                aim.transform.localScale = new Vector3(r, 1, r);
            }
            else aim.SetActive(false);

            // firebreak preview: reach circle around the unit plus the line being drawn
            if (targeting == "firebreak" && fbUnit != null)
            {
                var sp = g.GetFbSpec(fbUnit).Value;
                aimRange.gameObject.SetActive(true);
                aimRange.position = Iso.W(fbUnit.x, fbUnit.y, Mathf.Max(R.map.GroundY(fbUnit.x, fbUnit.y), MapView.WaterY) + 0.06f);
                aimRange.localScale = new Vector3(sp.reach, 1, sp.reach);
                var a = fbStart ?? new Vector2(wx, wy);
                var tiles = g.FbLine(a.x, a.y, wx, wy, sp.len);
                while (fbTiles.Count < tiles.Count) { var t = Build.Part(transform, PrimitiveType.Cube, Vector3.zero, new Vector3(0.9f, 0.12f, 0.9f), Mats.Glow(new Color(0.55f, 0.9f, 1f, 0.45f), true)); t.GetComponent<Renderer>().shadowCastingMode = UnityEngine.Rendering.ShadowCastingMode.Off; fbTiles.Add(t); }
                for (int i = 0; i < fbTiles.Count; i++)
                {
                    bool on = i < tiles.Count && fbStart.HasValue; fbTiles[i].SetActive(on);
                    if (on) { int ti = tiles[i]; float tx = ti % MapGen.N + 0.5f, ty = ti / MapGen.N + 0.5f; fbTiles[i].transform.position = Iso.W(tx, ty, Mathf.Max(R.map.GroundY(tx, ty), MapView.WaterY) + 0.1f); }
                }
                fbLine.enabled = false;
            }
            else
            {
                aimRange.gameObject.SetActive(false);
                foreach (var t in fbTiles) t.SetActive(false);
                fbLine.enabled = false;
            }
        }
    }
}
