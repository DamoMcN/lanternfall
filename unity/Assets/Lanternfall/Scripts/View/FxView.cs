using System.Collections.Generic;
using Lanternfall.Sim;
using UnityEngine;
using UnityEngine.Rendering;

namespace Lanternfall.View
{
    /// <summary>Projectiles, hit effects, ability zones, weather and command pings.</summary>
    public class FxView : MonoBehaviour
    {
        class Item { public GameObject go; public Renderer r; public Light light; public MaterialPropertyBlock mpb; public Transform extra; }
        Game g; MapView map; EntityView ents;
        readonly Dictionary<object, Item> live = new();
        readonly HashSet<object> seen = new();
        readonly List<object> drop = new();
        readonly Dictionary<string, Stack<Item>> pool = new();
        public readonly List<(Vector2 p, float t, Color c)> pings = new();
        // red eyes in the shadows: the neutral things that wait just past the edge of the light (src/render.ts drawEyes)
        class AmbEye { public float x, y, t, life, ph; }
        readonly List<AmbEye> ambEyes = new(); float eyeSpawnT; int eyeSeq;
        static readonly Color EyeRed = new(1f, 0.23f, 0.16f);
        GameObject rainRoot; ParticleSystem rain;
        static readonly int BaseColor = Shader.PropertyToID("_BaseColor");

        public void Init(Game game, MapView m, EntityView e) { g = game; map = m; ents = e; }

        Item Get(object key, string kind)
        {
            seen.Add(key);
            if (live.TryGetValue(key, out var it)) return it;
            if (pool.TryGetValue(kind, out var st) && st.Count > 0) it = st.Pop();
            else it = Make(kind);
            it.go.SetActive(true);
            it.go.name = kind;
            live[key] = it;
            return it;
        }

        Item Make(string kind)
        {
            var it = new Item { mpb = new MaterialPropertyBlock() };
            it.go = new GameObject(kind); it.go.transform.SetParent(transform, false);
            Mesh mesh; Material mat; bool shadows = false;
            switch (kind)
            {
                case "proj_shell": case "proj_skull": case "proj_bomb": mesh = Meshes.Prim(PrimitiveType.Sphere); mat = Mats.Solid(kind == "proj_skull" ? Pal.Hex("#e8e0d0") : kind == "proj_bomb" ? Pal.Hex("#402060") : Pal.Hex("#ffb040"), kind == "proj_shell" ? 3 : 0.8f); shadows = true; break;
                case "proj_arrow": mesh = Meshes.Prim(PrimitiveType.Cube); mat = Mats.Solid(Pal.Hex("#ffe0a0"), 2.5f); break;
                case "proj_spit": mesh = Meshes.Prim(PrimitiveType.Sphere); mat = Mats.Solid(Pal.Hex("#7dffb0"), 3); break;
                case "proj_bolt": mesh = Meshes.Prim(PrimitiveType.Capsule); mat = Mats.Solid(Pal.Hex("#a0e8ff"), 3.5f); break;
                case "proj_flame": mesh = Meshes.Prim(PrimitiveType.Sphere); mat = Mats.Solid(Pal.Hex("#ff8020"), 5); break;
                case "proj_firebolt": mesh = Meshes.Prim(PrimitiveType.Sphere); mat = Mats.Solid(Pal.Hex("#ffd060"), 6); break;
                case "proj_voidbolt": mesh = Meshes.Prim(PrimitiveType.Sphere); mat = Mats.Solid(Pal.Hex("#a060ff"), 5); break;
                case "ring": mesh = Meshes.Ring; mat = Mats.NewGlow(Color.white, true); break;
                case "disc": mesh = Meshes.Disc; mat = Mats.NewGlow(Color.white, false); break;
                case "discAdd": mesh = Meshes.Disc; mat = Mats.NewGlow(Color.white, true); break;
                case "sphere": mesh = Meshes.Prim(PrimitiveType.Sphere); mat = Mats.NewGlow(Color.white, true); break;
                case "pillar": mesh = Meshes.Prim(PrimitiveType.Cylinder); mat = Mats.NewGlow(Color.white, true); break;
                case "cube": mesh = Meshes.Prim(PrimitiveType.Cube); mat = Mats.NewGlow(Color.white, true); break;
                case "darkcube": mesh = Meshes.Prim(PrimitiveType.Cube); mat = Mats.NewGlow(Color.white, false); break;
                default: mesh = Meshes.Prim(PrimitiveType.Sphere); mat = Mats.NewGlow(Color.white, true); break;
            }
            it.go.AddComponent<MeshFilter>().sharedMesh = mesh;
            it.r = it.go.AddComponent<MeshRenderer>(); it.r.sharedMaterial = mat;
            if (!shadows) { it.r.shadowCastingMode = ShadowCastingMode.Off; it.r.receiveShadows = false; }
            if (kind == "proj_firebolt" || kind == "proj_flame" || kind == "proj_voidbolt" || kind == "light")
            {
                it.light = it.go.AddComponent<Light>(); it.light.type = LightType.Point; it.light.shadows = LightShadows.None;
                it.light.range = 3; it.light.intensity = 2;
                it.light.color = kind == "proj_voidbolt" ? Pal.Hex("#a060ff") : Pal.Hex("#ffb050");
            }
            return it;
        }

        void Release()
        {
            drop.Clear();
            foreach (var kv in live) if (!seen.Contains(kv.Key)) drop.Add(kv.Key);
            foreach (var k in drop)
            {
                var it = live[k]; live.Remove(k); it.go.SetActive(false);
                if (!pool.TryGetValue(it.go.name, out var st)) pool[it.go.name] = st = new Stack<Item>();
                st.Push(it);
            }
            seen.Clear();
        }

        void Tint(Item it, Color c) { it.mpb.SetColor(BaseColor, c); it.r.SetPropertyBlock(it.mpb); }
        float GY(float x, float y) => Mathf.Max(MapView.WaterY, map.GroundY(x, y));
        bool Seen(float x, float y) => g.vis[g.TileOf(x, y)] != 0;

        public void Tick(float dt)
        {
            float time = Time.time;
            // ---------------- projectiles
            foreach (var p in g.projs)
            {
                if (!Seen(p.x, p.y)) continue;
                var it = Get(p, "proj_" + p.kind);
                var pos = Iso.W(p.x, p.y, GY(p.x, p.y) + 0.4f + p.z * 1.4f);
                it.go.transform.position = pos;
                var dir = Iso.W(p.tx - p.sx, p.ty - p.sy, 0);
                if (dir.sqrMagnitude > 0.001f) it.go.transform.rotation = Quaternion.LookRotation(dir) * (p.kind == "bolt" ? Quaternion.Euler(90, 0, 0) : Quaternion.identity);
                float s = p.kind switch { "arrow" => 0.06f, "shell" => 0.28f, "skull" => 0.3f, "bomb" => 0.4f, "flame" => 0.45f, "firebolt" => 0.3f, "voidbolt" => 0.3f, "bolt" => 0.09f, _ => 0.18f };
                it.go.transform.localScale = p.kind == "arrow" ? new Vector3(0.05f, 0.05f, 0.5f) : p.kind == "bolt" ? new Vector3(s, 0.3f, s) : Vector3.one * s;
            }
            // ---------------- one-shot effects
            foreach (var f in g.fx)
            {
                if (f.t < 0) continue;
                if (!Seen(f.x, f.y)) continue;
                float k = Mathf.Clamp01(f.t / f.life);
                float gy = GY(f.x, f.y);
                switch (f.kind)
                {
                    case "nova":
                        {
                            var it = Get(f, "ring"); it.go.transform.position = Iso.W(f.x, f.y, gy + 0.15f);
                            float r = f.r * (0.2f + 0.8f * Mathf.Sqrt(k)); it.go.transform.localScale = new Vector3(r, 1, r);
                            Tint(it, Pal.Hex(f.c ?? "#ffe9a8") * new Color(1.6f, 1.6f, 1.6f, 1 - k));
                            var it2 = Get((f, 1), "discAdd"); it2.go.transform.position = Iso.W(f.x, f.y, gy + 0.12f); it2.go.transform.localScale = new Vector3(r, 1, r);
                            Tint(it2, Pal.Hex(f.c ?? "#ffe9a8") * new Color(1, 1, 1, (1 - k) * 0.35f));
                            break;
                        }
                    case "implode":
                        {
                            var it = Get(f, "ring"); it.go.transform.position = Iso.W(f.x, f.y, gy + 0.15f);
                            float r = f.r * (1 - k * 0.9f); it.go.transform.localScale = new Vector3(r, 1, r);
                            Tint(it, Pal.Hex(f.c ?? "#5a2a9a") * new Color(1.5f, 1.5f, 1.5f, 1 - k * 0.5f));
                            break;
                        }
                    case "boom":
                        {
                            var it = Get(f, "sphere"); it.go.transform.position = Iso.W(f.x, f.y, gy + 0.3f + k * 0.5f);
                            float r = f.r * (0.4f + k * 1.2f); it.go.transform.localScale = Vector3.one * r;
                            Tint(it, Color.Lerp(new Color(1, 0.75f, 0.3f, 0.9f), new Color(0.3f, 0.25f, 0.2f, 0), k) * new Color(2, 2, 2, 1));
                            break;
                        }
                    case "spark":
                        {
                            var it = Get(f, "sphere"); it.go.transform.position = Iso.W(f.x, f.y, gy + 0.6f + f.z * 2.6f);
                            it.go.transform.localScale = Vector3.one * (0.25f + k * 0.3f);
                            Tint(it, Pal.Hex(f.c ?? "#ffd27a") * new Color(2, 2, 2, 1 - k));
                            break;
                        }
                    case "death":
                        {
                            var it = Get(f, "disc"); it.go.transform.position = Iso.W(f.x, f.y, gy + 0.05f);
                            float r = (f.r > 0 ? f.r : 0.4f) * (1 + k); it.go.transform.localScale = new Vector3(r, 1, r);
                            Tint(it, (f.c == "L" ? Pal.LDark : f.c == "G" ? Pal.GMain : Pal.NDark) * new Color(1, 1, 1, (1 - k) * 0.6f));
                            break;
                        }
                    case "fall":
                        {
                            var it = Get(f, "sphere"); it.go.transform.position = Iso.W(f.x, f.y, gy + 2.6f * (1 - k * k));
                            it.go.transform.localScale = Vector3.one * Mathf.Max(0.2f, f.r) * (1 - k * 0.5f);
                            Tint(it, new Color(1, 0.5f, 0.2f, 1 - k));
                            break;
                        }
                    case "splash":
                        {
                            var it = Get(f, "ring"); it.go.transform.position = Iso.W(f.x, f.y, MapView.WaterY + 0.05f);
                            float r = Mathf.Max(0.5f, f.r) * (0.3f + k); it.go.transform.localScale = new Vector3(r, 1, r);
                            Tint(it, new Color(0.7f, 0.95f, 1f, (1 - k) * 0.9f));
                            break;
                        }
                    case "collapse":
                        {
                            var it = Get(f, "sphere"); it.go.transform.position = Iso.W(f.x, f.y, gy + 0.5f);
                            float r = f.r * (0.8f + k * 0.8f); it.go.transform.localScale = new Vector3(r, r * 0.5f, r);
                            Tint(it, new Color(0.45f, 0.4f, 0.35f, (1 - k) * 0.5f));
                            break;
                        }
                    case "rankup":
                        {
                            var it = Get(f, "ring"); it.go.transform.position = Iso.W(f.x, f.y, gy + 0.2f + k * 1.6f + f.z * 2.6f);
                            it.go.transform.localScale = new Vector3(0.6f, 1, 0.6f);
                            Tint(it, new Color(1, 0.88f, 0.4f, 1 - k) * new Color(2, 2, 2, 1));
                            break;
                        }
                    case "bolt":
                        {
                            var it = Get(f, "pillar"); it.go.transform.position = Iso.W(f.x, f.y, gy + 10);
                            it.go.transform.localScale = new Vector3(0.18f, 10, 0.18f);
                            Tint(it, new Color(0.85f, 0.9f, 1f, 1 - k) * new Color(3, 3, 3, 1));
                            var l = Get((f, 2), "light"); l.go.transform.position = Iso.W(f.x, f.y, gy + 3); l.go.transform.localScale = Vector3.zero;
                            l.light.color = new Color(0.8f, 0.85f, 1f); l.light.range = 22; l.light.intensity = 14 * (1 - k);
                            break;
                        }
                }
            }
            // ---------------- zones
            foreach (var z in g.zones)
            {
                float gy = GY(z.x, z.y);
                float k = z.life > 0 ? z.t / z.life : 0;
                float fade = Mathf.Clamp01((z.life - z.t) / 1.5f) * Mathf.Clamp01(z.t / 0.4f);
                switch (z.kind)
                {
                    case "flare":
                        {
                            var l = Get((z, 1), "light"); l.go.transform.position = Iso.W(z.x, z.y, gy + 4); l.go.transform.localScale = Vector3.zero;
                            l.light.color = Pal.Hex("#ffe9a8"); l.light.range = 13; l.light.intensity = 4.5f * fade;
                            break;
                        }
                    case "swallow":
                        {
                            var it = Get(z, "disc"); it.go.transform.position = Iso.W(z.x, z.y, gy + 0.1f); it.go.transform.localScale = new Vector3(z.r, 1, z.r);
                            Tint(it, new Color(0.08f, 0.0f, 0.15f, 0.55f * fade));
                            var it2 = Get((z, 1), "ring"); it2.go.transform.position = Iso.W(z.x, z.y, gy + 0.12f); it2.go.transform.localScale = new Vector3(z.r, 1, z.r);
                            it2.go.transform.rotation = Quaternion.Euler(0, time * 40, 0);
                            Tint(it2, new Color(0.6f, 0.3f, 1f, 0.8f * fade));
                            break;
                        }
                    case "shield":
                        {
                            // a bearer's dome: a faint shell with a bright rim, amber for the Watch, cold white for the Taken
                            bool watch = z.owner >= 0 && z.owner < 2 && g.players[z.owner].faction == 'L';
                            Color c = watch ? new Color(1f, 0.82f, 0.45f) : new Color(0.85f, 0.9f, 1f);
                            var dome = Get(z, "sphere"); dome.go.transform.position = Iso.W(z.x, z.y, gy); dome.go.transform.localScale = new Vector3(z.r * 2, z.r * 1.3f, z.r * 2);
                            Tint(dome, new Color(c.r, c.g, c.b, (0.09f + 0.03f * Mathf.Sin(time * 5)) * fade));
                            var rim = Get((z, 1), "ring"); rim.go.transform.position = Iso.W(z.x, z.y, gy + 0.08f); rim.go.transform.localScale = new Vector3(z.r, 1, z.r);
                            rim.go.transform.rotation = Quaternion.Euler(0, time * 30, 0);
                            Tint(rim, new Color(c.r * 1.6f, c.g * 1.6f, c.b * 1.6f, 0.85f * fade));
                            break;
                        }
                    case "lance":
                        {
                            bool firing = z.t > z.delay;
                            var it = Get(z, "ring"); it.go.transform.position = Iso.W(z.x, z.y, gy + 0.15f); it.go.transform.localScale = new Vector3(z.r, 1, z.r);
                            Tint(it, new Color(1, 0.85f, 0.4f, firing ? 0.9f * fade : 0.4f + 0.4f * Mathf.Sin(time * 12)));
                            if (firing && z.t < z.delay + 4.5f)
                            {
                                var p = Get((z, 1), "pillar"); p.go.transform.position = Iso.W(z.x, z.y, gy + 15); p.go.transform.localScale = new Vector3(z.r * 0.45f, 15, z.r * 0.45f);
                                Tint(p, new Color(1, 0.9f, 0.55f, 0.45f * fade) * new Color(1.6f, 1.6f, 1.6f, 1));
                                var l = Get((z, 2), "light"); l.go.transform.position = Iso.W(z.x, z.y, gy + 3); l.go.transform.localScale = Vector3.zero;
                                l.light.color = Pal.Hex("#fff0a0"); l.light.range = 16; l.light.intensity = 6;
                            }
                            break;
                        }
                    case "vortex":
                        {
                            bool on = z.t > z.delay;
                            var it = Get(z, "disc"); it.go.transform.position = Iso.W(z.x, z.y, gy + 0.12f); float r = z.r * (on ? 1 : z.t / Mathf.Max(0.1f, z.delay)); it.go.transform.localScale = new Vector3(r, 1, r);
                            Tint(it, new Color(0.04f, 0, 0.08f, 0.8f * fade));
                            for (int k2 = 0; k2 < 3; k2++)
                            {
                                var rr = Get((z, 10 + k2), "ring"); rr.go.transform.position = Iso.W(z.x, z.y, gy + 0.14f + k2 * 0.02f);
                                float rs = r * (1 - ((time * 0.6f + k2 / 3f) % 1f) * 0.85f);
                                rr.go.transform.localScale = new Vector3(rs, 1, rs); rr.go.transform.rotation = Quaternion.Euler(0, time * 90 * (k2 + 1), 0);
                                Tint(rr, new Color(0.6f, 0.3f, 1f, 0.9f * fade));
                            }
                            break;
                        }
                    case "meteor":
                        {
                            if (z.t < z.delay)
                            {
                                float mk = z.t / z.delay;
                                var it = Get(z, "sphere"); it.go.transform.position = Iso.W(z.x - (1 - mk) * 12, z.y - (1 - mk) * 12, gy + (1 - mk) * 30); it.go.transform.localScale = Vector3.one * 0.9f;
                                Tint(it, new Color(1, 0.7f, 0.3f, 1) * new Color(3, 3, 3, 1));
                                var l = Get((z, 2), "light"); l.go.transform.position = it.go.transform.position; l.go.transform.localScale = Vector3.zero;
                                l.light.color = Pal.Hex("#ffb060"); l.light.range = 12; l.light.intensity = 6;
                                var ring = Get((z, 1), "ring"); ring.go.transform.position = Iso.W(z.x, z.y, gy + 0.15f); ring.go.transform.localScale = new Vector3(2.5f, 1, 2.5f);
                                Tint(ring, new Color(1, 0.4f, 0.2f, 0.5f + 0.4f * Mathf.Sin(time * 15)));
                            }
                            break;
                        }
                }
            }
            // ---------------- firebreak lines (shown while active)
            foreach (var i in g.fbTiles)
            {
                if (g.explored[i] == 0) continue;
                var it = Get(("fb", i), "cube"); float x = i % MapGen.N + 0.5f, y = i / MapGen.N + 0.5f;
                it.go.transform.position = Iso.W(x, y, GY(x, y) + 0.05f); it.go.transform.localScale = new Vector3(0.9f, 0.06f, 0.9f);
                float life = g.firebreak[i] / 180f;
                Tint(it, new Color(0.55f, 0.9f, 1f, 0.35f + 0.25f * life + 0.1f * Mathf.Sin(time * 4 + i)));
            }
            // ---------------- command pings
            for (int i = pings.Count - 1; i >= 0; i--)
            {
                var pg = pings[i]; pg.t += dt; pings[i] = pg;
                if (pg.t > 0.8f) { pings.RemoveAt(i); continue; }
                var it = Get(("ping", i, pg.p), "ring");
                it.go.transform.position = Iso.W(pg.p.x, pg.p.y, GY(pg.p.x, pg.p.y) + 0.1f);
                float r = 0.9f * (1 - pg.t / 0.8f) + 0.2f; it.go.transform.localScale = new Vector3(r, 1, r);
                Tint(it, pg.c * new Color(1.5f, 1.5f, 1.5f, 1 - pg.t / 0.8f));
            }
            // ---------------- eyes in the shadows and snatchers
            UpdateEyes(dt, time);
            // ---------------- squads: a faint ring shows the light each selected squad keeps inside
            var shownSq = new HashSet<int>();
            foreach (var id in GameRunner.I.ents.selection)
            {
                var e = g.Get(id); if (e == null || e.bearer == 0 || !shownSq.Add(e.bearer)) continue;
                var b = g.Get(e.bearer); if (b == null || b.dead) continue;
                var it = Get(("squad", b.id), "ring"); float r = Game.SquadLight(b);
                it.go.transform.position = Iso.W(b.x, b.y, GY(b.x, b.y) + 0.06f); it.go.transform.localScale = new Vector3(r, 1, r);
                Tint(it, b.u.faction == 'G' ? new Color(1.1f, 0.8f, 1.5f, 0.8f) : new Color(1.5f, 1.15f, 0.6f, 0.8f));
            }
            // ---------------- formations: a ring shows the light a selected bearer's followers keep inside
            foreach (var id in GameRunner.I.ents.selection)
            {
                var e = g.Get(id); if (e == null || e.kind != "unit") continue;
                var b = e.u.bearer && e.nFollow > 0 ? e : e.order.type == "follow" ? g.Get(e.order.target) : null;
                if (b == null || b.dead || !shownSq.Add(-b.id)) continue;
                var it = Get(("form", b.id), "ring"); float r = Game.SafeR(b);
                it.go.transform.position = Iso.W(b.x, b.y, GY(b.x, b.y) + 0.07f); it.go.transform.localScale = new Vector3(r, 1, r);
                it.go.transform.rotation = Quaternion.Euler(0, time * 12, 0);
                bool engage = (b.fmode ?? "hold") == "engage";
                Tint(it, b.u.faction == 'G' ? new Color(1.2f, 1.25f, 1.4f, engage ? 0.5f : 0.9f) : new Color(1.6f, 1.2f, 0.6f, engage ? 0.5f : 0.9f));
            }
            UpdateRain();
            Release();
        }

        public void Ping(Vector2 p, Color c) { pings.Add((p, 0, c)); }

        /// <summary>A pair of red eyes floating a little above the ground, with a faint halo.</summary>
        void EyePair(object key, float x, float y, float a, float s, float facing)
        {
            // eyes sit side by side as seen from the camera, whatever way the map is turned
            float gy = GY(x, y) + 0.75f * s; var cam = Camera.main; var cr = cam != null ? cam.transform.right : Vector3.right; cr.y = 0;
            var right = cr.normalized * 0.11f * s;
            var c = Iso.W(x, y, gy);
            for (int k = 0; k < 2; k++)
            {
                var eye = Get((key, "eye", k), "sphere"); eye.go.transform.position = c + right * (k == 0 ? -1 : 1);
                eye.go.transform.localScale = new Vector3(0.06f, 0.035f, 0.06f) * s; Tint(eye, new Color(1f, 0.32f, 0.22f, a) * new Color(4f, 4f, 4f, 1));
                var halo = Get((key, "halo", k), "sphere"); halo.go.transform.position = eye.go.transform.position;
                halo.go.transform.localScale = Vector3.one * 0.18f * s; Tint(halo, new Color(1f, 0.1f, 0.06f, 0.12f * a));
            }
        }

        void UpdateEyes(float dt, float time)
        {
            bool Wild(int i) => g.eff[i] < 0.12f && g.darkG[i] < 0.12f;
            bool Claimed(int i) => g.eff[i] >= 0.42f || g.darkG[i] >= 0.42f;
            int N = MapGen.N; var f = GameRunner.I.rig.focus;
            eyeSpawnT -= dt;
            if (eyeSpawnT <= 0 && ambEyes.Count < 9)
            {
                eyeSpawnT = 0.4f;
                for (int k = 0; k < 6; k++)
                {
                    float x = f.x + Random.Range(-22f, 22f), y = f.y + Random.Range(-22f, 22f);
                    if (x < 2 || y < 2 || x >= N - 2 || y >= N - 2) continue; int i = g.TileOf(x, y);
                    if (!Wild(i) || g.terrain[i] == MapGen.T_WATER || g.explored[i] == 0) continue;
                    bool near = false;
                    for (int a = 0; a < 8 && !near; a++) { float ang = a * Mathf.PI / 4; int j = g.TileOf(Mathf.Clamp(x + Mathf.Cos(ang) * 3, 0, N - 1), Mathf.Clamp(y + Mathf.Sin(ang) * 3, 0, N - 1)); if (Claimed(j)) near = true; }
                    if (!near) continue;
                    ambEyes.Add(new AmbEye { x = x, y = y, life = 4 + Random.value * 6, ph = Random.value * 10 + (eyeSeq++) * 100 }); break;
                }
            }
            for (int n = ambEyes.Count - 1; n >= 0; n--)
            {
                var e = ambEyes[n]; e.t += dt;
                if (e.t >= e.life || g.eff[g.TileOf(e.x, e.y)] >= 0.2f) { ambEyes.RemoveAt(n); continue; }
                float fade = Mathf.Min(1, Mathf.Min(e.t / 1.2f, (e.life - e.t) / 1.2f)), blink = Mathf.Sin(time * 0.9f + e.ph) > 0.97f ? 0.1f : 1;
                EyePair(("amb", e.ph), e.x, e.y, fade * blink * 0.85f, 0.9f, -0.785f);
            }
            // snatchers that have picked a victim: eyes first, then dark arms dragging it away
            foreach (var s in g.snatches)
            {
                if (s.phase == "gone") continue; var v = g.Get(s.id); if (v == null) continue;
                if (s.phase == "watch") { EyePair(("sn", s.id), s.ex, s.ey, Mathf.Min(1, s.t / 0.7f), 1.3f, Mathf.Atan2(v.y - s.ey, v.x - s.ex) + Mathf.PI / 2); continue; }
                EyePair(("sn", s.id), s.ex, s.ey, 1, 1.5f, Mathf.Atan2(v.y - s.ey, v.x - s.ex) + Mathf.PI / 2);
                var a0 = Iso.W(s.ex, s.ey, GY(s.ex, s.ey) + 0.9f); var a1 = Iso.W(v.x, v.y, GY(v.x, v.y) + 0.4f);
                for (int k = 0; k < 3; k++)
                {
                    // each arm is a few dark segments bowing upward between the eyes and the victim
                    var side = Vector3.Cross(a1 - a0, Vector3.up).normalized * (k - 1) * 0.18f;
                    Vector3 prev = a0 + side * 0.5f;
                    for (int q = 1; q <= 5; q++)
                    {
                        float u = q / 5f; var pt = Vector3.Lerp(a0, a1, u) + side * (1 - Mathf.Abs(u - 0.5f)) + Vector3.up * Mathf.Sin(u * Mathf.PI) * 0.5f;
                        var seg = Get(("arm", s.id, k, q), "darkcube"); var mid = (prev + pt) / 2; var d = pt - prev;
                        seg.go.transform.position = mid; seg.go.transform.rotation = Quaternion.LookRotation(d.normalized + new Vector3(0, 1e-4f, 0));
                        seg.go.transform.localScale = new Vector3(0.09f - k * 0.02f, 0.09f - k * 0.02f, d.magnitude + 0.04f);
                        Tint(seg, new Color(0.016f, 0.008f, 0.008f, 0.95f)); prev = pt;
                    }
                }
            }
        }

        void UpdateRain()
        {
            bool storm = g.ev?.kind == "storm";
            if (storm && rain == null)
            {
                rainRoot = new GameObject("Rain"); rainRoot.transform.SetParent(transform, false);
                rain = rainRoot.AddComponent<ParticleSystem>();
                var main = rain.main; main.startSpeed = 22; main.startLifetime = 1.2f; main.startSize = 0.06f; main.maxParticles = 4000; main.simulationSpace = ParticleSystemSimulationSpace.World;
                main.startColor = new Color(0.7f, 0.8f, 1f, 0.5f);
                var em = rain.emission; em.rateOverTime = 2500;
                var sh = rain.shape; sh.shapeType = ParticleSystemShapeType.Box; sh.scale = new Vector3(70, 1, 70);
                rainRoot.transform.rotation = Quaternion.Euler(95, 0, 0);
                var pr = rainRoot.GetComponent<ParticleSystemRenderer>(); pr.renderMode = ParticleSystemRenderMode.Stretch; pr.lengthScale = 6;
                pr.sharedMaterial = Mats.Glow(new Color(0.7f, 0.8f, 1f, 0.45f), true);
            }
            if (rain != null)
            {
                if (storm && !rain.isPlaying) rain.Play();
                if (!storm && rain.isPlaying) rain.Stop();
                var cam = Camera.main; if (cam != null) rainRoot.transform.position = new Vector3(cam.transform.position.x, 25, cam.transform.position.z) + Vector3.ProjectOnPlane(cam.transform.forward, Vector3.up).normalized * 20;
            }
        }
    }
}
