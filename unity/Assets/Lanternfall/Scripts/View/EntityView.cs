using System.Collections.Generic;
using Lanternfall.Sim;
using UnityEngine;
using UnityEngine.Rendering;

namespace Lanternfall.View
{
    /// <summary>One GameObject per simulated unit, building, resource and objective, rebuilt from primitives.</summary>
    public class EntityView : MonoBehaviour
    {
        class Vis
        {
            public GameObject go; public Transform body; public Light light; public float baseIntensity;
            public Transform ring; public Transform hpBg, hpFill; public Renderer[] rends; public bool hidden;
            public Vector3 smooth; public float bob; public string sig; public Transform flame; public Vector3 flameBase;
        }

        Game g; MapView map; Camera cam;
        readonly Dictionary<int, Vis> vis = new();
        readonly List<int> dead = new();
        public HashSet<int> selection = new();
        public int hoverId;
        Material ringMat, ringEnemyMat, ringNeutralMat, hpBgMat, hpGoodMat, hpMidMat, hpBadMat;

        public void Init(Game game, MapView m, Camera c)
        {
            g = game; map = m; cam = c;
            ringMat = Mats.Glow(new Color(0.45f, 1f, 0.45f, 0.9f), true);
            ringEnemyMat = Mats.Glow(new Color(1f, 0.35f, 0.3f, 0.9f), true);
            ringNeutralMat = Mats.Glow(new Color(1f, 0.9f, 0.5f, 0.8f), true);
            hpBgMat = Mats.Glow(new Color(0, 0, 0, 0.75f));
            hpGoodMat = Mats.Glow(new Color(0.35f, 0.95f, 0.35f, 1f));
            hpMidMat = Mats.Glow(new Color(1f, 0.8f, 0.2f, 1f));
            hpBadMat = Mats.Glow(new Color(1f, 0.3f, 0.25f, 1f));
        }

        public Vector3 WorldPos(Ent e)
        {
            float h;
            if (e.kind == "unit")
            {
                if (e.u.domain == Domain.Air) h = Mathf.Max(0, map.GroundY(e.x, e.y)) + 2.6f + (e.u.size > 0.8f ? 0.8f : 0);
                else if (e.u.domain == Domain.Sea) h = MapView.WaterY;
                else h = map.GroundY(e.x, e.y);
            }
            else h = map.GroundY(e.x, e.y);
            return Iso.W(e.x, e.y, h);
        }

        public void Tick(float dt)
        {
            foreach (var kv in vis) if (g.Get(kv.Key) == null && !(g.ents.TryGetValue(kv.Key, out var ee) && !ee.dead)) dead.Add(kv.Key);
            foreach (var id in dead) { var v = vis[id]; Destroy(v.go); vis.Remove(id); selection.Remove(id); }
            dead.Clear();
            var camRot = cam.transform.rotation;
            float t = Time.time;
            foreach (var e in g.list)
            {
                if (e.dead) continue;
                if (!vis.TryGetValue(e.id, out var v)) { v = Create(e); if (v == null) continue; vis[e.id] = v; }
                bool show = IsShown(e);
                if (show == v.hidden) { v.go.SetActive(show); v.hidden = !show; }
                if (!show) continue;
                var target = WorldPos(e);
                if (e.kind == "unit")
                {
                    if ((v.smooth - target).sqrMagnitude > 9) v.smooth = target;
                    v.smooth = Vector3.Lerp(v.smooth, target, 1 - Mathf.Exp(-dt * 18));
                    var p = v.smooth;
                    if (e.u.domain == Domain.Air) p.y += Mathf.Sin(t * 2 + e.id) * 0.12f;
                    if (e.u.domain == Domain.Sea) p.y += Mathf.Sin(t * 1.6f + e.id) * 0.04f;
                    if (e.moving && e.u.domain == Domain.Ground) { v.bob += dt * e.u.speed * 6; p.y += Mathf.Abs(Mathf.Sin(v.bob)) * 0.06f; }
                    v.go.transform.position = p;
                    var want = Quaternion.Euler(0, Iso.Yaw(e.facing), 0);
                    v.body.rotation = Quaternion.Slerp(v.body.rotation, want, 1 - Mathf.Exp(-dt * 10));
                    // attack lunge
                    if (e.atkAnim > 0) v.body.localPosition = v.body.localRotation * Vector3.forward * Mathf.Sin(e.atkAnim / 0.25f * Mathf.PI) * 0.12f;
                    else v.body.localPosition = Vector3.zero;
                    if (e.blind > 0) v.body.localRotation *= Quaternion.Euler(0, Mathf.Sin(t * 20) * 4, 0);
                }
                else if (e.kind == "bldg")
                {
                    v.go.transform.position = target;
                    float k = e.built ? 1 : 0.25f + 0.75f * e.progress;
                    v.body.localScale = new Vector3(1, k, 1);
                    string sig = e.built ? "b" : "u";
                    if (sig != v.sig) { v.sig = sig; foreach (var r in v.rends) if (r != null) r.shadowCastingMode = ShadowCastingMode.On; }
                }
                else v.go.transform.position = target;

                if (v.light != null)
                {
                    float flick = 0.9f + 0.1f * Mathf.Sin(t * 7 + e.id) + (Random.value - 0.5f) * 0.05f;
                    float on = e.kind == "bldg" && !e.built ? 0.35f : 1;
                    float evm = g.ev?.kind == "eclipse" ? 0.75f : g.ev?.kind == "aurora" ? 1.25f : 1;
                    float gl = 0; if (VisualStyle.Horror) { int ti = Mathf.Clamp((int)e.y, 0, MapGen.N - 1) * MapGen.N + Mathf.Clamp((int)e.x, 0, MapGen.N - 1); gl = g.darkG[ti]; }
                    v.light.intensity = v.baseIntensity * flick * on * evm * VisualStyle.Flicker(t, e.id, gl);
                    if (e.kind == "obj") UpdateObjLight(e, v);
                }
                if (v.flame != null) { if (v.flameBase == Vector3.zero) v.flameBase = v.flame.localScale; v.flame.localScale = v.flameBase * (0.9f + 0.15f * Mathf.Sin(t * 11 + e.id)); }

                // selection ring + health bar
                bool sel = selection.Contains(e.id);
                bool showHp = (sel || e.id == hoverId || (e.hp < e.maxHp && e.kind != "res" && e.kind != "obj")) && e.kind != "res" && e.kind != "obj";
                float rad = Radius(e);
                if (sel || e.id == hoverId)
                {
                    if (v.ring == null) v.ring = Build.Mesh(v.go.transform, Meshes.Ring, Vector3.zero, Vector3.one, ringMat, default, false).transform;
                    v.ring.gameObject.SetActive(true);
                    v.ring.localScale = new Vector3(rad, 1, rad) * (sel ? 1 : 0.92f);
                    float ry = e.kind == "unit" && e.u.domain == Domain.Air ? -(v.go.transform.position.y - Mathf.Max(map.GroundY(e.x, e.y), MapView.WaterY)) + 0.04f : 0.05f;
                    v.ring.localPosition = new Vector3(0, ry, 0);
                    var rm = e.owner == g.human ? ringMat : g.IsEnemy(g.human, e.owner) ? ringEnemyMat : ringNeutralMat;
                    var rr = v.ring.GetComponent<Renderer>(); if (rr.sharedMaterial != rm) rr.sharedMaterial = rm;
                }
                else if (v.ring != null) v.ring.gameObject.SetActive(false);
                if (showHp)
                {
                    if (v.hpBg == null)
                    {
                        v.hpBg = Build.Part(v.go.transform, PrimitiveType.Quad, Vector3.zero, Vector3.one, hpBgMat).transform;
                        v.hpFill = Build.Part(v.hpBg, PrimitiveType.Quad, new Vector3(0, 0, -0.01f), Vector3.one, hpGoodMat).transform;
                        foreach (var r in new[] { v.hpBg.GetComponent<Renderer>(), v.hpFill.GetComponent<Renderer>() }) { r.shadowCastingMode = ShadowCastingMode.Off; r.receiveShadows = false; }
                    }
                    v.hpBg.gameObject.SetActive(true);
                    float w = Mathf.Clamp(rad * 1.6f, 0.7f, 3.5f);
                    v.hpBg.localPosition = new Vector3(0, Height(e) + 0.35f, 0);
                    v.hpBg.rotation = camRot;
                    v.hpBg.localScale = new Vector3(w, 0.13f, 1);
                    float f = Mathf.Clamp01(e.hp / e.maxHp);
                    v.hpFill.localScale = new Vector3(f, 0.7f, 1);
                    v.hpFill.localPosition = new Vector3(-(1 - f) / 2, 0, -0.01f);
                    var fm = f > 0.6f ? hpGoodMat : f > 0.3f ? hpMidMat : hpBadMat;
                    var fr = v.hpFill.GetComponent<Renderer>(); if (fr.sharedMaterial != fm) fr.sharedMaterial = fm;
                }
                else if (v.hpBg != null) v.hpBg.gameObject.SetActive(false);
            }
        }

        bool IsShown(Ent e)
        {
            if (e.kind == "unit") return e.owner == g.human || g.vis[g.TileOf(e.x, e.y)] != 0;
            return g.explored[g.TileOf(e.x, e.y)] != 0;
        }

        public static float Radius(Ent e) => e.kind == "bldg" ? e.size * 0.72f : e.kind == "unit" ? Mathf.Max(0.42f, e.u.size * 1.25f) : e.objKind == "lighthouse" ? 1.4f : 0.8f;
        public static float Height(Ent e)
        {
            if (e.kind == "bldg") return e.b.role == "light" ? 2.2f : e.b.role == "hq" ? 4f : e.b.role == "tower" ? 3.6f : e.size * 0.7f + 0.6f;
            if (e.kind == "unit") return e.u.size * 2.4f + 0.5f;
            return 1.2f;
        }

        void UpdateObjLight(Ent e, Vis v)
        {
            if (e.objKind != "lighthouse") return;
            Color c = e.capOwner < 0 ? new Color(0.8f, 0.85f, 1f) : g.players[e.capOwner].faction == 'L' ? Pal.LLight : Pal.GAccent;
            v.light.color = c;
            v.light.range = e.capOwner < 0 ? 6 : 14;
        }

        // ------------------------------------------------------------------ model building
        char FactionOf(Ent e) => e.owner >= 0 && e.owner < 2 ? g.players[e.owner].faction : 'N';

        /// <summary>World positions of warm lights (lanterns, fires) within r of a point, for ember effects.</summary>
        public void LightSources(List<Vector3> into, Vector3 near, float r)
        {
            float r2 = r * r;
            foreach (var v in vis.Values)
            {
                var l = v.light; if (l == null || !l.enabled || !v.go.activeInHierarchy || l.intensity < 0.5f) continue;
                if (l.color.r < l.color.b) continue;
                var p = l.transform.position; if ((p - near).sqrMagnitude > r2) continue;
                into.Add(p);
            }
        }

        Vis Create(Ent e)
        {
            var v = new Vis { go = new GameObject(e.kind + ":" + e.key + "#" + e.id) };
            v.go.transform.SetParent(transform, false);
            v.body = new GameObject("body").transform; v.body.SetParent(v.go.transform, false);
            char f = FactionOf(e);
            if (e.kind == "unit") BuildUnit(e, v, f);
            else if (e.kind == "bldg") BuildBuilding(e, v, f);
            else if (e.kind == "res") BuildRes(e, v);
            else BuildObj(e, v);
            VisualStyle.AddOutlines(v.go);
            v.rends = v.go.GetComponentsInChildren<Renderer>();
            v.smooth = WorldPos(e);
            v.go.transform.position = v.smooth;
            return v;
        }

        Transform B => current;
        Transform current;
        GameObject P(PrimitiveType t, float x, float y, float z, float sx, float sy, float sz, Material m, float rx = 0, float ry = 0, float rz = 0)
            => Build.Part(current, t, new Vector3(x, y, z), new Vector3(sx, sy, sz), m, new Vector3(rx, ry, rz));
        GameObject M(Mesh mesh, float x, float y, float z, float sx, float sy, float sz, Material m, float rx = 0, float ry = 0, float rz = 0)
            => Build.Mesh(current, mesh, new Vector3(x, y, z), new Vector3(sx, sy, sz), m, new Vector3(rx, ry, rz));
        void Lamp(Vis v, float y, Color c, float range, float intensity, float bulb = 0.22f, float x = 0, float z = 0)
        {
            bulb *= 0.85f; var go = P(PrimitiveType.Sphere, x, y, z, bulb, bulb, bulb, Mats.Solid(c, 1.6f));
            go.GetComponent<Renderer>().shadowCastingMode = ShadowCastingMode.Off;
            v.flame = go.transform;
            v.light = Build.PointLight(v.go.transform, new Vector3(x, y + 0.2f, z), c, range, intensity);
            v.baseIntensity = intensity;
        }

        // ---- faction pieces for the Last Watch and the Taken
        /// <summary>A wide-brimmed watchman's hat.</summary>
        void WideHat(float x, float y, float z, float s, Material m)
        {
            var felt = Mats.Solid(Pal.Hex("#5c4b35"), 0, 0.3f);
            P(PrimitiveType.Cylinder, x, y, z, 0.38f * s, 0.012f, 0.38f * s, felt);
            P(PrimitiveType.Cylinder, x, y + 0.06f * s, z, 0.2f * s, 0.06f * s, 0.2f * s, felt);
            P(PrimitiveType.Cylinder, x, y + 0.02f * s, z, 0.205f * s, 0.012f, 0.205f * s, Mats.Solid(Pal.LAccent, 0, 0.3f)); // hat band
        }

        /// <summary>An iron cage lantern. Lit for the Watch (amber light), dead for the Taken (black core leaking darkness).</summary>
        void CageLantern(Vis v, float x, float y, float z, float s, bool lit)
        {
            var iron = Mats.Solid(Pal.Hex("#2a2622"), 0, 0.4f, 0.8f);
            float r = 0.06f * s, h = 0.16f * s;
            P(PrimitiveType.Cylinder, x, y + h * 0.55f, z, r * 2.3f, 0.012f, r * 2.3f, iron);
            P(PrimitiveType.Cylinder, x, y - h * 0.55f, z, r * 2.3f, 0.012f, r * 2.3f, iron);
            for (int k = 0; k < 4; k++) { float a = k * Mathf.PI / 2 + 0.785f; P(PrimitiveType.Cube, x + Mathf.Cos(a) * r, y, z + Mathf.Sin(a) * r, 0.012f, h * 1.1f, 0.012f, iron); }
            P(PrimitiveType.Cylinder, x, y + h * 0.8f, z, 0.008f, 0.04f * s, 0.008f, iron); // hook
            if (lit) Lamp(v, y, Pal.LLight, 1.8f * s + 0.6f, 0.3f + 0.2f * s, 0.09f * s, x, z);
            else
            {
                P(PrimitiveType.Sphere, x, y, z, r * 1.5f, r * 1.5f, r * 1.5f, Mats.Solid(Pal.Hex("#050404"), 0, 0.9f));
                var drip = Mats.Solid(Pal.Hex("#070606"), 0, 0.95f);
                for (int k = 0; k < 3; k++) P(PrimitiveType.Sphere, x + (k - 1) * 0.015f, y - h * (0.7f + k * 0.35f), z, r * (1.1f - k * 0.25f), r * (1.5f - k * 0.3f), r * (1.1f - k * 0.25f), drip);
            }
        }

        /// <summary>A Taken face: bone-pale and too long, two cold white pinprick eyes and a black grin.</summary>
        void TakenHead(float x, float y, float z, float s, float tilt, float jaw = 1)
        {
            var bone = Mats.Solid(Pal.Bone, 0, 0.35f);
            P(PrimitiveType.Sphere, x, y, z, 0.15f * s, 0.22f * s, 0.15f * s, bone, tilt, 0, 0);
            float fz = z + 0.13f * s * Mathf.Cos(tilt * Mathf.Deg2Rad), fy = y + 0.13f * s * Mathf.Sin(tilt * Mathf.Deg2Rad);
            var eye = Mats.Solid(Pal.GAccent, 5);
            P(PrimitiveType.Sphere, x - 0.045f * s, fy + 0.04f * s, fz, 0.028f * s, 0.028f * s, 0.028f * s, eye);
            P(PrimitiveType.Sphere, x + 0.045f * s, fy + 0.04f * s, fz, 0.028f * s, 0.028f * s, 0.028f * s, eye);
            P(PrimitiveType.Sphere, x, fy - 0.06f * s, fz - 0.005f, 0.11f * s, 0.035f * s * jaw, 0.04f * s, Mats.Solid(Color.black, 0, 0.1f)); // grin
        }

        /// <summary>A Taken body: long thin legs and a narrow dark torso, carrying a dead lantern at the hip.</summary>
        void TakenBody(float s, Material limb, Material body)
        {
            P(PrimitiveType.Cylinder, -0.06f, 0.24f * s, 0, 0.045f, 0.24f * s, 0.045f, limb);
            P(PrimitiveType.Cylinder, 0.06f, 0.24f * s, 0, 0.045f, 0.24f * s, 0.045f, limb);
            P(PrimitiveType.Capsule, 0, 0.72f * s, 0, 0.2f, 0.26f * s, 0.15f, body);
        }

        void Fingers(float x, float y, float z)
        {
            var bone = Mats.Solid(Pal.Bone, 0, 0.35f);
            for (int k = 0; k < 3; k++) M(Meshes.Cone, x + (k - 1) * 0.02f, y, z, 0.012f, 0.12f, 0.012f, bone, 180, 0, (k - 1) * 12);
        }

        void BuildUnit(Ent e, Vis v, char f)
        {
            current = v.body;
            var u = e.u; float s = Mathf.Max(0.3f, u.size) / 0.3f * 0.55f;
            Material main = Mats.Solid(Pal.Main(f), 0, 0.35f), dark = Mats.Solid(Pal.Dark(f), 0, 0.2f), lite = Mats.Solid(Pal.Light(f), 0, 0.5f);
            Material skin = f == 'L' ? Mats.Solid(Pal.Hex("#e8c8a0")) : f == 'G' ? Mats.Solid(Pal.Hex("#6a4a90")) : Mats.Solid(Pal.Hex("#8a9080"));
            Material glow = f == 'L' ? Mats.Solid(Pal.LLight, 3) : f == 'G' ? Mats.Solid(Pal.GAccent, 2.5f) : Mats.Solid(Pal.Hex("#d0d060"), 2);
            Material metal = Mats.Solid(Pal.Hex("#9aa0a8"), 0, 0.6f, 0.7f);
            // heavies: riveted iron for the Watch; bone bound in rusted Watch iron for the Taken
            bool heavy = u.armor == "heavy";
            Material rivet = null;
            if (heavy && f == 'L') { main = Mats.Solid(Pal.Hex("#4a4e54"), 0, 0.5f, 0.85f); dark = Mats.Solid(Pal.Hex("#2b2d31"), 0, 0.35f, 0.8f); rivet = Mats.Solid(Pal.Hex("#8a8f96"), 0, 0.6f, 0.9f); }
            else if (heavy && f == 'G') { main = Mats.Solid(Pal.Hex("#d6ccba"), 0, 0.3f); dark = Mats.Solid(Pal.Hex("#6b3a22"), 0, 0.2f, 0.55f); rivet = Mats.Solid(Pal.Hex("#4a2a18"), 0, 0.25f, 0.6f); }
            switch (u.shape)
            {
                case "worker":
                    if (f == 'G')
                    {
                        // a Taken crawler: low pale body on long spider-thin limbs, face turned up
                        P(PrimitiveType.Sphere, 0, 0.32f, -0.05f, 0.34f, 0.16f, 0.42f, dark);
                        for (int k = 0; k < 4; k++) P(PrimitiveType.Cylinder, k < 2 ? -0.2f : 0.2f, 0.18f, k % 2 == 0 ? -0.18f : 0.16f, 0.035f, 0.2f, 0.035f, main, k % 2 == 0 ? -25 : 25, 0, k < 2 ? 35 : -35);
                        TakenHead(0, 0.42f, 0.2f, 0.8f, 70);
                    }
                    else
                    {
                        // a Watch hand: oilskin coat, wide hat, pack, and a small cage lantern
                        P(PrimitiveType.Capsule, 0, 0.27f, 0, 0.24f, 0.27f, 0.22f, main);
                        P(PrimitiveType.Sphere, 0, 0.6f, 0, 0.17f, 0.18f, 0.17f, skin);
                        WideHat(0, 0.68f, 0, 0.8f, dark);
                        P(PrimitiveType.Cube, 0, 0.3f, -0.14f, 0.2f, 0.22f, 0.1f, dark); // pack
                        CageLantern(v, 0.17f, 0.3f, 0.12f, 0.6f, true);
                    }
                    break;
                case "infantry":
                    if (f == 'G')
                    {
                        // a Shade: tall and thin, arms hanging past its knees, fingers too long
                        TakenBody(1f, main, dark);
                        P(PrimitiveType.Cylinder, 0.13f, 0.62f, 0.06f, 0.035f, 0.36f, 0.035f, main, 12, 0, -8);
                        P(PrimitiveType.Cylinder, -0.13f, 0.62f, 0.06f, 0.035f, 0.36f, 0.035f, main, 12, 0, 8);
                        Fingers(0.17f, 0.27f, 0.14f); Fingers(-0.17f, 0.27f, 0.14f);
                        TakenHead(0, 1.12f, 0.02f, 1f, 0);
                    }
                    else
                    {
                        // a Watchman: long oilskin, wide hat, halberd and cage lantern
                        P(PrimitiveType.Capsule, 0, 0.36f, 0, 0.27f, 0.36f, 0.25f, main);
                        P(PrimitiveType.Cylinder, 0, 0.16f, 0, 0.3f, 0.12f, 0.28f, main); // coat skirt
                        P(PrimitiveType.Sphere, 0, 0.76f, 0, 0.18f, 0.19f, 0.18f, skin);
                        WideHat(0, 0.85f, 0, 1f, dark);
                        P(PrimitiveType.Cylinder, 0.2f, 0.55f, 0.12f, 0.025f, 0.5f, 0.025f, Mats.Solid(Pal.Hex("#4a3a28"))); // halberd shaft
                        P(PrimitiveType.Cube, 0.2f, 1.06f, 0.14f, 0.03f, 0.14f, 0.1f, metal);
                        CageLantern(v, -0.2f, 0.42f, 0.12f, 0.75f, true);
                    }
                    break;
                case "archer":
                    if (f == 'G')
                    {
                        // a Spitter: thin body under a long pale head with a split jaw
                        TakenBody(0.9f, main, dark);
                        P(PrimitiveType.Cylinder, 0.12f, 0.6f, 0.05f, 0.03f, 0.3f, 0.03f, main, 20, 0, -10);
                        P(PrimitiveType.Cylinder, -0.12f, 0.6f, 0.05f, 0.03f, 0.3f, 0.03f, main, 20, 0, 10);
                        TakenHead(0, 1.08f, 0.04f, 1.15f, 0, 1.5f);
                    }
                    else
                    {
                        // a Glassbow: oilskin, wide hat and a crossbow with a glass lens
                        P(PrimitiveType.Capsule, 0, 0.34f, 0, 0.24f, 0.34f, 0.22f, main);
                        P(PrimitiveType.Sphere, 0, 0.72f, 0, 0.17f, 0.18f, 0.17f, skin);
                        WideHat(0, 0.8f, 0, 0.95f, dark);
                        P(PrimitiveType.Cube, 0.08f, 0.5f, 0.22f, 0.36f, 0.04f, 0.05f, Mats.Solid(Pal.Hex("#4a3a28")));
                        P(PrimitiveType.Cube, 0.08f, 0.5f, 0.18f, 0.05f, 0.05f, 0.3f, Mats.Solid(Pal.Hex("#4a3a28")));
                        P(PrimitiveType.Sphere, 0.08f, 0.52f, 0.34f, 0.07f, 0.07f, 0.04f, Mats.Solid(Pal.Hex("#c8e8ff"), 1.2f, 0.95f));
                        CageLantern(v, -0.18f, 0.4f, 0.05f, 0.6f, true);
                    }
                    break;
                case "knight":
                    P(PrimitiveType.Cube, 0, 0.38f, 0, 0.36f, 0.34f, 0.8f, f == 'G' ? dark : Mats.Solid(Pal.Hex("#5a4030")));
                    P(PrimitiveType.Cube, 0, 0.55f, 0.42f, 0.22f, 0.3f, 0.22f, f == 'G' ? dark : Mats.Solid(Pal.Hex("#5a4030")));
                    P(PrimitiveType.Capsule, 0, 0.85f, -0.05f, 0.32f, 0.3f, 0.32f, f == 'G' ? main : metal);
                    P(PrimitiveType.Sphere, 0, 1.15f, -0.05f, 0.22f, 0.22f, 0.22f, f == 'G' ? main : metal);
                    for (int k = 0; k < 4; k++) P(PrimitiveType.Cylinder, k < 2 ? -0.13f : 0.13f, 0.14f, k % 2 == 0 ? -0.28f : 0.28f, 0.08f, 0.14f, 0.08f, dark);
                    if (f == 'L') { P(PrimitiveType.Cylinder, 0.24f, 1.05f, 0.1f, 0.03f, 0.3f, 0.03f, metal); Lamp(v, 1.42f, Pal.Hex("#ffb050"), 6.5f, 3.2f, 0.2f, 0.24f, 0.1f); }
                    else { P(PrimitiveType.Cube, 0, 0.85f, -0.25f, 0.5f, 0.1f, 0.1f, Mats.Solid(Pal.GAccent, 1.4f)); }
                    break;
                case "siege":
                    P(PrimitiveType.Cube, 0, 0.25f, 0, 0.6f, 0.22f, 0.8f, dark);
                    for (int k = 0; k < 4; k++) P(PrimitiveType.Cylinder, k < 2 ? -0.33f : 0.33f, 0.16f, k % 2 == 0 ? -0.28f : 0.28f, 0.28f, 0.04f, 0.28f, Mats.Solid(Pal.Hex("#3a2a1a")), 0, 0, 90);
                    if (f == 'L') { P(PrimitiveType.Cylinder, 0, 0.55f, 0.1f, 0.26f, 0.35f, 0.26f, Mats.Solid(Pal.Hex("#c89040"), 0, 0.7f, 0.8f), 50, 0, 0); P(PrimitiveType.Sphere, 0, 0.78f, 0.33f, 0.18f, 0.18f, 0.18f, glow); }
                    else { P(PrimitiveType.Cylinder, 0, 0.7f, -0.1f, 0.08f, 0.45f, 0.08f, Mats.Solid(Pal.Hex("#d8d0c0")), 40, 0, 0); P(PrimitiveType.Sphere, 0, 1.0f, 0.18f, 0.22f, 0.22f, 0.22f, Mats.Solid(Pal.Hex("#e8e0d0"))); }
                    break;
                case "colossus":
                    if (f == 'L')
                    {
                        var brass = Mats.Solid(Pal.Hex("#c89040"), 0, 0.65f, 0.85f);
                        P(PrimitiveType.Cylinder, -0.35f, 0.5f, 0, 0.32f, 0.5f, 0.32f, brass); P(PrimitiveType.Cylinder, 0.35f, 0.5f, 0, 0.32f, 0.5f, 0.32f, brass);
                        P(PrimitiveType.Cube, 0, 1.45f, 0, 1.2f, 0.95f, 0.8f, brass);
                        P(PrimitiveType.Sphere, 0, 1.55f, 0.36f, 0.42f, 0.42f, 0.2f, Mats.Solid(Pal.Hex("#ffa040"), 5));
                        P(PrimitiveType.Cylinder, 0, 2.2f, -0.2f, 0.2f, 0.35f, 0.2f, dark);
                        P(PrimitiveType.Cylinder, 0.75f, 1.4f, 0.3f, 0.18f, 0.45f, 0.18f, brass, 80, 0, 0);
                        Lamp(v, 2.0f, Pal.Hex("#ffa040"), 9, 4.5f, 0.3f, 0, 0.3f);
                    }
                    else
                    {
                        P(PrimitiveType.Sphere, 0, 1.2f, 0, 1.7f, 1.6f, 1.7f, dark);
                        P(PrimitiveType.Sphere, 0, 1.3f, 0.55f, 1.1f, 0.6f, 0.9f, Mats.Solid(Pal.Hex("#120818")));
                        for (int k = 0; k < 6; k++) P(PrimitiveType.Cube, (k - 2.5f) * 0.16f, 1.05f, 1.0f, 0.06f, 0.22f, 0.06f, Mats.Solid(Pal.Hex("#e8e0d0")));
                        P(PrimitiveType.Sphere, 0.3f, 1.8f, 0.6f, 0.14f, 0.14f, 0.14f, glow); P(PrimitiveType.Sphere, -0.3f, 1.8f, 0.6f, 0.14f, 0.14f, 0.14f, glow);
                        for (int k = 0; k < 5; k++) M(Meshes.Cone, (k - 2) * 0.35f, 1.9f, -0.3f, 0.25f, 0.7f, 0.25f, dark, -20, 0, 0);
                    }
                    break;
                case "boat":
                    P(PrimitiveType.Cube, 0, 0.1f, 0, 0.45f, 0.24f, 1.0f, f == 'G' ? dark : Mats.Solid(Pal.Hex("#6a4a2a")));
                    P(PrimitiveType.Cube, 0, 0.12f, 0.5f, 0.3f, 0.22f, 0.3f, f == 'G' ? dark : Mats.Solid(Pal.Hex("#6a4a2a")), 0, 45, 0);
                    if (f == 'L') { P(PrimitiveType.Cylinder, 0, 0.6f, -0.05f, 0.04f, 0.5f, 0.04f, Mats.Solid(Pal.Hex("#4a3424"))); P(PrimitiveType.Cube, 0, 0.7f, -0.05f, 0.02f, 0.55f, 0.45f, lite); Lamp(v, 0.45f, Pal.LLight, 5, 2.2f, 0.12f, 0, 0.42f); }
                    else { P(PrimitiveType.Capsule, 0, 0.45f, 0.1f, 0.22f, 0.3f, 0.22f, main); P(PrimitiveType.Sphere, 0, 0.2f, 0.85f, 0.25f, 0.22f, 0.45f, Mats.Solid(Pal.Hex("#2a6a5a"))); }
                    break;
                case "bigship":
                    P(PrimitiveType.Cube, 0, 0.2f, 0, 0.9f, 0.4f, 2.0f, f == 'G' ? Mats.Solid(Pal.Hex("#2a3a30")) : Mats.Solid(Pal.Hex("#5a5a60"), 0, 0.5f, 0.6f));
                    P(PrimitiveType.Cube, 0, 0.55f, -0.2f, 0.6f, 0.35f, 0.9f, dark);
                    P(PrimitiveType.Cylinder, 0, 0.75f, 0.55f, 0.16f, 0.25f, 0.16f, metal, 60, 0, 0);
                    if (f == 'L') { P(PrimitiveType.Cylinder, 0, 1.0f, -0.4f, 0.12f, 0.35f, 0.12f, Mats.Solid(Pal.Hex("#3a3a40"))); Lamp(v, 0.9f, Pal.Hex("#ffa040"), 5.5f, 2.5f, 0.12f, 0, 0.8f); }
                    else { P(PrimitiveType.Cylinder, 0.2f, 1.0f, -0.3f, 0.05f, 0.5f, 0.05f, Mats.Solid(Pal.Hex("#2a2a24")), 0, 0, 12); P(PrimitiveType.Sphere, 0, 0.7f, 0.9f, 0.2f, 0.2f, 0.2f, glow); }
                    break;
                case "kite":
                    if (f == 'L')
                    {
                        P(PrimitiveType.Cube, 0, 0.4f, 0, 0.7f, 0.04f, 0.7f, Mats.Solid(Pal.Hex("#e8d8b0")), 0, 45, 0);
                        P(PrimitiveType.Cylinder, 0, 0.1f, 0, 0.012f, 0.3f, 0.012f, dark);
                        Lamp(v, -0.2f, Pal.Hex("#ffd27a"), 8, 4.2f, 0.22f);
                    }
                    else
                    {
                        P(PrimitiveType.Sphere, 0, 0.2f, 0, 0.18f, 0.18f, 0.4f, dark);
                        P(PrimitiveType.Sphere, -0.35f, 0.25f, 0, 0.55f, 0.04f, 0.4f, main, 0, 0, 15);
                        P(PrimitiveType.Sphere, 0.35f, 0.25f, 0, 0.55f, 0.04f, 0.4f, main, 0, 0, -15);
                        P(PrimitiveType.Sphere, -0.35f, 0.27f, 0.05f, 0.14f, 0.02f, 0.14f, glow); P(PrimitiveType.Sphere, 0.35f, 0.27f, 0.05f, 0.14f, 0.02f, 0.14f, glow);
                    }
                    break;
                case "flyer":
                    P(PrimitiveType.Sphere, 0, 0.2f, 0, 0.32f, 0.28f, 0.7f, f == 'G' ? dark : Mats.Solid(Pal.Hex("#c89040"), 0, 0.6f, 0.7f));
                    if (f == 'L') { P(PrimitiveType.Cube, 0, 0.42f, 0, 1.3f, 0.03f, 0.12f, dark); P(PrimitiveType.Cylinder, 0, 0.42f, 0, 0.04f, 0.08f, 0.04f, metal); P(PrimitiveType.Sphere, 0, 0.18f, 0.36f, 0.12f, 0.12f, 0.12f, glow); }
                    else { P(PrimitiveType.Cube, -0.55f, 0.25f, -0.05f, 0.8f, 0.03f, 0.4f, main, 0, -20, 20); P(PrimitiveType.Cube, 0.55f, 0.25f, -0.05f, 0.8f, 0.03f, 0.4f, main, 0, 20, -20); P(PrimitiveType.Sphere, 0, 0.26f, 0.32f, 0.1f, 0.1f, 0.1f, glow); }
                    break;
                case "airship":
                    if (f == 'L')
                    {
                        P(PrimitiveType.Sphere, 0, 0.8f, 0, 1.2f, 1.0f, 2.6f, Mats.Solid(Pal.Hex("#e8c890"), 0, 0.3f));
                        P(PrimitiveType.Cube, 0, 0.05f, 0, 0.5f, 0.3f, 1.1f, Mats.Solid(Pal.Hex("#6a4a2a")));
                        P(PrimitiveType.Cube, 0, 0.9f, -1.25f, 0.05f, 0.7f, 0.5f, main);
                        Lamp(v, -0.25f, Pal.Hex("#ffe0a0"), 10, 5, 0.3f);
                    }
                    else
                    {
                        P(PrimitiveType.Sphere, 0, 0.5f, 0, 3.0f, 0.35f, 2.2f, dark);
                        P(PrimitiveType.Sphere, 0, 0.6f, 0.4f, 1.0f, 0.4f, 1.0f, main);
                        P(PrimitiveType.Cylinder, 0, 0.45f, -1.6f, 0.06f, 0.9f, 0.06f, dark, 90, 0, 0);
                        P(PrimitiveType.Sphere, 0.3f, 0.75f, 0.85f, 0.14f, 0.14f, 0.14f, glow); P(PrimitiveType.Sphere, -0.3f, 0.75f, 0.85f, 0.14f, 0.14f, 0.14f, glow);
                    }
                    break;
                case "hero":
                    if (f == 'L')
                    {
                        P(PrimitiveType.Capsule, 0, 0.45f, 0, 0.34f, 0.45f, 0.34f, Mats.Solid(Pal.Hex("#f0e0c0"), 0, 0.4f));
                        M(Meshes.Cone, 0, 0.0f, 0, 0.6f, 0.75f, 0.6f, Mats.Solid(Pal.Hex("#c0392b"), 0, 0.3f));
                        P(PrimitiveType.Sphere, 0, 1.0f, 0, 0.26f, 0.26f, 0.26f, skin);
                        P(PrimitiveType.Cylinder, 0.25f, 0.65f, 0.1f, 0.03f, 0.55f, 0.03f, Mats.Solid(Pal.Hex("#6a4a2a")));
                        Lamp(v, 1.3f, Pal.Hex("#ffd27a"), 8, 4, 0.18f, 0.25f, 0.1f);
                        M(Meshes.Ring, 0, 1.22f, 0, 0.2f, 1, 0.2f, Mats.Solid(Pal.LLight, 3));
                    }
                    else
                    {
                        P(PrimitiveType.Sphere, 0, 0.55f, 0, 0.8f, 1.1f, 0.8f, dark);
                        M(Meshes.Cone, 0, 0.0f, 0, 0.9f, 0.9f, 0.9f, Mats.Solid(Pal.Hex("#1a0a28")));
                        P(PrimitiveType.Sphere, 0, 1.12f, 0.05f, 0.34f, 0.3f, 0.34f, main);
                        P(PrimitiveType.Sphere, 0.09f, 1.15f, 0.2f, 0.07f, 0.07f, 0.07f, glow); P(PrimitiveType.Sphere, -0.09f, 1.15f, 0.2f, 0.07f, 0.07f, 0.07f, glow);
                        P(PrimitiveType.Sphere, 0, 0.7f, 0.4f, 0.22f, 0.22f, 0.22f, Mats.Solid(Pal.Hex("#9a5aff"), 3));
                    }
                    break;
                case "beast":
                    {
                        // a thing from the shadows: an almost invisible hunched shape on long legs; only its red eyes show
                        var shade = Mats.Solid(Pal.Hex("#0a0707"), 0, 0.1f, 0.05f);
                        P(PrimitiveType.Sphere, 0, 0.7f, -0.05f, 0.6f, 0.55f, 1.05f, shade);
                        P(PrimitiveType.Sphere, 0, 0.82f, 0.48f, 0.38f, 0.34f, 0.42f, shade);
                        for (int k = 0; k < 4; k++) P(PrimitiveType.Cylinder, k < 2 ? -0.26f : 0.26f, 0.32f, k % 2 == 0 ? -0.3f : 0.3f, 0.06f, 0.34f, 0.06f, shade, 0, 0, k < 2 ? 12 : -12);
                        for (int k = 0; k < 3; k++) M(Meshes.Cone, -0.1f + k * 0.1f, 0.7f, 0.72f, 0.03f, 0.3f, 0.03f, shade, 80, 0, 0); // long fingers reaching forward
                        var red = Mats.Solid(Pal.Hex("#ff3a2a"), 5);
                        P(PrimitiveType.Sphere, 0.1f, 0.9f, 0.66f, 0.07f, 0.045f, 0.05f, red); P(PrimitiveType.Sphere, -0.1f, 0.9f, 0.66f, 0.07f, 0.045f, 0.05f, red);
                        v.light = Build.PointLight(v.go.transform, new Vector3(0, 0.95f, 0.8f), Pal.Hex("#ff2a1a"), 1.6f, 0.6f); v.baseIntensity = 0.6f;
                    }
                    break;
                case "porter":
                    if (f == 'G')
                    {
                        // a Gloom Carrier: a thin Taken thing stooped under a sac of living night
                        TakenBody(0.95f, main, dark);
                        P(PrimitiveType.Sphere, 0, 0.92f, -0.22f, 0.5f, 0.55f, 0.46f, Mats.Solid(Pal.Hex("#040404"), 0, 0.85f)); // the sac
                        P(PrimitiveType.Sphere, 0, 0.98f, -0.22f, 0.56f, 0.6f, 0.52f, Mats.Glow(new Color(0, 0, 0, 0.35f)));
                        P(PrimitiveType.Cylinder, 0.12f, 0.75f, -0.05f, 0.03f, 0.25f, 0.03f, main, -40, 0, -10);
                        P(PrimitiveType.Cylinder, -0.12f, 0.75f, -0.05f, 0.03f, 0.25f, 0.03f, main, -40, 0, 10);
                        TakenHead(0, 1.02f, 0.14f, 0.85f, 30);
                    }
                    else
                    {
                        // a Lantern Porter: oilskin, wide hat, and a great cage lantern on a back-pole held out in front
                        P(PrimitiveType.Capsule, 0, 0.3f, 0, 0.26f, 0.3f, 0.24f, main);
                        P(PrimitiveType.Sphere, 0, 0.66f, 0, 0.17f, 0.18f, 0.17f, skin);
                        WideHat(0, 0.74f, 0, 0.9f, dark);
                        P(PrimitiveType.Cube, 0, 0.36f, -0.15f, 0.22f, 0.26f, 0.1f, dark); // frame pack
                        P(PrimitiveType.Cylinder, 0, 0.95f, -0.08f, 0.02f, 0.55f, 0.02f, Mats.Solid(Pal.Hex("#4a3a28")), 35, 0, 0); // pole over the shoulder
                        CageLantern(v, 0, 1.25f, 0.24f, 1.6f, true);
                    }
                    break;
                case "bearer":
                    if (f == 'G')
                    {
                        // a Shroudbearer: a hulking shape wrapped in a shroud of night, a pale mask high in the dark
                        var shroud = Mats.Solid(Pal.Hex("#070606"), 0, 0.15f);
                        M(Meshes.Cone, 0, 0, 0, 0.75f, 1.45f, 0.65f, shroud);
                        P(PrimitiveType.Sphere, 0, 1.05f, 0, 0.62f, 0.4f, 0.5f, shroud);
                        for (int k = 0; k < 4; k++) P(PrimitiveType.Cylinder, k < 2 ? -0.42f : 0.42f, 0.9f, k % 2 == 0 ? 0.1f : -0.15f, 0.03f, 0.42f, 0.03f, Mats.Solid(Pal.Bone, 0, 0.35f), k % 2 == 0 ? 20 : -15, 0, k < 2 ? 50 : -50);
                        TakenHead(0, 1.42f, 0.12f, 0.9f, 10);
                        CageLantern(v, 0.48f, 0.7f, 0.18f, 1.2f, false);
                    }
                    else
                    {
                        // a Lightbearer: riveted iron over an oilskin, holding a great lamp high on a standard
                        P(PrimitiveType.Capsule, 0, 0.42f, 0, 0.36f, 0.42f, 0.32f, main);
                        P(PrimitiveType.Cylinder, 0, 0.2f, 0, 0.38f, 0.16f, 0.34f, Mats.Solid(Pal.Oilskin, 0, 0.35f));
                        P(PrimitiveType.Sphere, 0, 0.9f, 0, 0.2f, 0.21f, 0.2f, metal); // helm
                        P(PrimitiveType.Cylinder, 0, 0.98f, 0, 0.3f, 0.012f, 0.3f, dark); // helm brim
                        P(PrimitiveType.Cube, -0.26f, 0.48f, 0.1f, 0.08f, 0.5f, 0.38f, dark); // tower shield
                        P(PrimitiveType.Cylinder, 0.24f, 1.0f, 0.06f, 0.03f, 1.0f, 0.03f, Mats.Solid(Pal.Hex("#3a2e22"))); // standard
                        P(PrimitiveType.Cube, 0.24f, 1.95f, 0.06f, 0.3f, 0.025f, 0.025f, Mats.Solid(Pal.Hex("#2a2622"), 0, 0.4f, 0.8f)); // crossbar
                        CageLantern(v, 0.24f, 1.82f, 0.06f, 1.9f, true);
                    }
                    break;
                case "leviathan":
                    var scale = Mats.Solid(Pal.Hex("#1e5a6a"), 0, 0.7f, 0.2f);
                    for (int k = 0; k < 6; k++) P(PrimitiveType.Sphere, 0, 0.3f - k * 0.04f, 1.2f - k * 0.9f, 1.6f - k * 0.16f, 1.2f - k * 0.12f, 1.4f - k * 0.12f, scale);
                    P(PrimitiveType.Sphere, 0, 0.9f, 2.0f, 1.3f, 1.1f, 1.6f, scale);
                    P(PrimitiveType.Sphere, 0.45f, 1.25f, 2.6f, 0.22f, 0.22f, 0.22f, Mats.Solid(Pal.Hex("#66e0ff"), 4)); P(PrimitiveType.Sphere, -0.45f, 1.25f, 2.6f, 0.22f, 0.22f, 0.22f, Mats.Solid(Pal.Hex("#66e0ff"), 4));
                    for (int k = 0; k < 5; k++) M(Meshes.Cone, 0, 0.8f, 1.2f - k * 0.9f, 0.3f, 0.9f - k * 0.1f, 0.5f, Mats.Solid(Pal.Hex("#0e3a48")), -15, 0, 0);
                    v.light = Build.PointLight(v.go.transform, new Vector3(0, 2, 1.5f), Pal.Hex("#66e0ff"), 7, 2.5f); v.baseIntensity = 2.5f;
                    break;
                default:
                    P(PrimitiveType.Capsule, 0, 0.35f, 0, 0.3f, 0.35f, 0.3f, main); break;
            }
            // small team-coloured base disc so you can tell sides apart at a glance
            if (u.domain == Domain.Ground && f != 'N')
                Build.Mesh(v.go.transform, Meshes.Disc, new Vector3(0, 0.03f, 0), Vector3.one * Mathf.Max(0.28f, u.size * 0.9f), Mats.Glow(Pal.Team(f) * new Color(1, 1, 1, f == 'G' ? 0.07f : 0.2f)), default, false);
            v.body.localScale = Vector3.one * (u.shape == "colossus" || u.shape == "airship" || u.shape == "bigship" || u.shape == "leviathan" ? s * 0.55f : s);
            if (u.shape == "worker" || u.shape == "infantry" || u.shape == "archer" || u.shape == "hero") v.body.localScale = Vector3.one * 0.95f;
            if (rivet != null)
            {
                // a band of rivets round the hull, placed from the built model's bounds so it fits any shape
                var rs = v.body.GetComponentsInChildren<Renderer>(); if (rs.Length > 0)
                {
                    var b = rs[0].bounds; foreach (var r in rs) b.Encapsulate(r.bounds);
                    var c = v.body.InverseTransformPoint(b.center); var ext = v.body.InverseTransformVector(b.extents);
                    float rx = Mathf.Abs(ext.x) * 0.92f, rz = Mathf.Abs(ext.z) * 0.92f, y = c.y - Mathf.Abs(ext.y) * 0.15f;
                    for (int k = 0; k < 10; k++) { float a = k / 10f * Mathf.PI * 2; P(PrimitiveType.Sphere, c.x + Mathf.Cos(a) * rx, y, c.z + Mathf.Sin(a) * rz, 0.045f, 0.045f, 0.045f, rivet); }
                }
            }
            if (u.shape == "knight" || u.shape == "siege" || u.shape == "beast") v.body.localScale = Vector3.one * 0.85f;
            if (u.shape == "boat" || u.shape == "kite" || u.shape == "flyer") v.body.localScale = Vector3.one;
            if (u.shape == "colossus" || u.shape == "airship") v.body.localScale = Vector3.one * 1.1f;
            if (u.shape == "bigship") v.body.localScale = Vector3.one * 0.85f;
            if (u.shape == "leviathan") v.body.localScale = Vector3.one * 1.0f;
            if (e.rank > 0 || e.summoned) P(PrimitiveType.Sphere, 0, 1.3f, 0, 0.08f, 0.08f, 0.08f, Mats.Solid(Pal.Hex("#ffe066"), 3));
        }

        void BuildBuilding(Ent e, Vis v, char f)
        {
            current = v.body;
            float S = e.size; float hs = S / 2f;
            bool L = f == 'L';
            Material wall = L ? Mats.Solid(Pal.Hex("#b8a888"), 0, 0.2f) : Mats.Solid(Pal.Hex("#3a2450"), 0, 0.4f);
            Material wood = L ? Mats.Solid(Pal.Hex("#6a4a2a")) : Mats.Solid(Pal.Hex("#24142e"), 0, 0.5f);
            Material roof = L ? Mats.Solid(Pal.Hex("#a04030"), 0, 0.3f) : Mats.Solid(Pal.Hex("#5a3a8a"), 0, 0.6f);
            Material glowM = L ? Mats.Solid(Pal.Hex("#ffc060"), 4f) : Mats.Solid(Pal.GAccent, 3f);
            Material flesh = Mats.Solid(Pal.Hex("#5a2a6a"), 0, 0.7f);
            Material bone = Mats.Solid(Pal.Hex("#d8d0c0"), 0, 0.3f);
            Material stone = Mats.Solid(Pal.Hex("#7a7a80"), 0, 0.2f);
            Color lightC = Pal.Hex("#ffb860");
            float fp = S - 0.2f;
            // foundation
            P(PrimitiveType.Cube, 0, 0.05f, 0, fp, 0.1f, fp, L ? stone : Mats.Solid(Pal.Hex("#1a1020")));
            switch (e.key)
            {
                case "beacon":
                    P(PrimitiveType.Cube, 0, 0.8f, 0, 3.2f, 1.5f, 3.2f, wall);
                    M(Meshes.Cone, 0, 1.55f, 0, 4.6f, 1.2f, 4.6f, roof, 0, 45, 0);
                    P(PrimitiveType.Cylinder, 0.8f, 2.4f, 0.8f, 0.8f, 1.6f, 0.8f, stone);
                    P(PrimitiveType.Cylinder, 0.8f, 4.0f, 0.8f, 1.0f, 0.06f, 1.0f, wood);
                    Lamp(v, 4.3f, lightC, 16, 9, 0.6f, 0.8f, 0.8f);
                    P(PrimitiveType.Cube, 0, 0.5f, 1.62f, 0.7f, 0.9f, 0.05f, wood);
                    break;
                case "lamppost":
                    P(PrimitiveType.Cylinder, 0, 0.9f, 0, 0.1f, 0.9f, 0.1f, Mats.Solid(Pal.Hex("#2a2a30"), 0, 0.6f, 0.8f));
                    P(PrimitiveType.Cube, 0, 1.9f, 0, 0.3f, 0.32f, 0.3f, Mats.Solid(Pal.Hex("#2a2a30"), 0, 0.6f, 0.8f));
                    Lamp(v, 1.9f, lightC, 9, 4.2f, 0.24f);
                    break;
                case "cottage":
                    P(PrimitiveType.Cube, 0, 0.45f, 0, 1.5f, 0.8f, 1.3f, wall);
                    M(Meshes.Cone, 0, 0.85f, 0, 2.2f, 0.9f, 2.0f, roof, 0, 45, 0);
                    P(PrimitiveType.Cube, 0.4f, 0.45f, 0.66f, 0.28f, 0.28f, 0.03f, glowM);
                    v.light = Build.PointLight(v.go.transform, new Vector3(0.4f, 0.6f, 1.1f), lightC, 4, 1.4f); v.baseIntensity = 1.4f;
                    break;
                case "cistern":
                    P(PrimitiveType.Cylinder, 0, 0.6f, 0, 1.5f, 0.55f, 1.5f, Mats.Solid(Pal.Hex("#7a6040"), 0, 0.5f, 0.5f));
                    P(PrimitiveType.Cylinder, 0, 1.17f, 0, 1.3f, 0.03f, 1.3f, Mats.Solid(Pal.Hex("#1a1008"), 0, 0.95f));
                    Lamp(v, 1.6f, lightC, 5, 2, 0.15f, 0.6f, 0.6f);
                    break;
                case "barracks":
                    P(PrimitiveType.Cube, 0, 0.7f, 0, 2.6f, 1.3f, 2.2f, wall);
                    M(Meshes.Cone, 0, 1.35f, 0, 3.8f, 0.8f, 3.3f, roof, 0, 45, 0);
                    P(PrimitiveType.Cylinder, -1.2f, 1.6f, 1.0f, 0.05f, 0.9f, 0.05f, wood); P(PrimitiveType.Cube, -1.0f, 2.2f, 1.0f, 0.4f, 0.3f, 0.02f, Mats.Solid(Pal.LAccent));
                    Lamp(v, 1.0f, lightC, 6, 2.5f, 0.16f, 0, 1.15f);
                    break;
                case "dockyard":
                    P(PrimitiveType.Cube, 0, 0.6f, -0.3f, 2.6f, 1.1f, 1.8f, wood);
                    M(Meshes.Cone, 0, 1.15f, -0.3f, 3.6f, 0.7f, 2.6f, roof, 0, 45, 0);
                    P(PrimitiveType.Cube, 0, 0.25f, 1.1f, 2.2f, 0.1f, 0.8f, wood);
                    Lamp(v, 1.1f, lightC, 6, 2.5f, 0.15f, 1.1f, 1.3f);
                    break;
                case "aerie":
                    P(PrimitiveType.Cylinder, 0, 1.2f, 0, 1.2f, 1.2f, 1.2f, wall);
                    P(PrimitiveType.Cylinder, 0, 2.45f, 0, 2.6f, 0.06f, 2.6f, wood);
                    P(PrimitiveType.Cube, 0, 2.7f, 0, 0.9f, 0.02f, 0.9f, Mats.Solid(Pal.Hex("#e8d8b0")), 0, 45, 0);
                    Lamp(v, 2.6f, lightC, 7, 3, 0.18f, 1.0f, 0);
                    break;
                case "foundry":
                    P(PrimitiveType.Cube, 0, 0.75f, 0, 2.6f, 1.4f, 2.4f, Mats.Solid(Pal.Hex("#6a5a50")));
                    P(PrimitiveType.Cylinder, -0.8f, 2.0f, -0.6f, 0.4f, 0.9f, 0.4f, Mats.Solid(Pal.Hex("#4a3a30")));
                    P(PrimitiveType.Cylinder, 0.6f, 1.9f, -0.6f, 0.35f, 0.8f, 0.35f, Mats.Solid(Pal.Hex("#4a3a30")));
                    P(PrimitiveType.Cube, 0, 0.6f, 1.22f, 1.0f, 0.7f, 0.04f, Mats.Solid(Pal.Hex("#ff7a20"), 4));
                    v.light = Build.PointLight(v.go.transform, new Vector3(0, 0.8f, 1.8f), Pal.Hex("#ff8a30"), 7, 3); v.baseIntensity = 3;
                    break;
                case "watchtower":
                    P(PrimitiveType.Cylinder, 0, 1.4f, 0, 1.0f, 1.4f, 1.0f, stone);
                    P(PrimitiveType.Cylinder, 0, 2.85f, 0, 1.4f, 0.08f, 1.4f, wood);
                    M(Meshes.Cone, 0, 3.4f, 0, 1.5f, 0.8f, 1.5f, roof);
                    Lamp(v, 3.15f, lightC, 11, 5, 0.3f);
                    break;
                case "sunforge":
                    P(PrimitiveType.Cylinder, 0, 0.3f, 0, 3.4f, 0.25f, 3.4f, stone);
                    for (int k = 0; k < 4; k++) { float a = k * Mathf.PI / 2 + Mathf.PI / 4; P(PrimitiveType.Cylinder, Mathf.Cos(a) * 1.3f, 1.5f, Mathf.Sin(a) * 1.3f, 0.35f, 1.3f, 0.35f, Mats.Solid(Pal.Hex("#c89040"), 0, 0.7f, 0.8f)); }
                    P(PrimitiveType.Cylinder, 0, 2.2f, 0, 0.5f, 2.0f, 0.5f, Mats.Solid(Pal.Hex("#d8c890"), 0, 0.6f, 0.6f));
                    Lamp(v, 4.6f, Pal.Hex("#fff0a0"), 12, 6, 0.7f);
                    break;

                case "heart":
                    P(PrimitiveType.Sphere, 0, 1.2f, 0, 3.2f, 2.4f, 3.2f, flesh);
                    for (int k = 0; k < 6; k++) { float a = k / 6f * Mathf.PI * 2; M(Meshes.Cone, Mathf.Cos(a) * 1.5f, 0.6f, Mathf.Sin(a) * 1.5f, 0.6f, 2.6f, 0.6f, wood, Mathf.Sin(a) * 18, 0, -Mathf.Cos(a) * 18); }
                    P(PrimitiveType.Sphere, 0, 2.0f, 0, 1.1f, 1.1f, 1.1f, Mats.Solid(Pal.Hex("#9a5aff"), 3.5f));
                    v.flame = v.body.GetChild(v.body.childCount - 1);
                    v.light = Build.PointLight(v.go.transform, new Vector3(0, 2.6f, 0), Pal.Hex("#7a40ff"), 7, 2.5f); v.baseIntensity = 2.5f;
                    break;
                case "gloomspire":
                    M(Meshes.Cone, 0, 0, 0, 0.6f, 2.4f, 0.6f, wood);
                    P(PrimitiveType.Sphere, 0, 1.7f, 0, 0.3f, 0.3f, 0.3f, Mats.Solid(Pal.Hex("#5a2a9a"), 2.5f));
                    break;
                case "broodpod":
                    P(PrimitiveType.Sphere, 0, 0.6f, 0, 1.6f, 1.2f, 1.6f, flesh);
                    P(PrimitiveType.Sphere, 0.4f, 0.75f, 0.5f, 0.3f, 0.3f, 0.3f, glowM);
                    break;
                case "rotcache":
                    P(PrimitiveType.Sphere, -0.3f, 0.45f, 0, 1.1f, 0.8f, 1.1f, Mats.Solid(Pal.Hex("#3a3020")));
                    P(PrimitiveType.Sphere, 0.45f, 0.35f, 0.3f, 0.8f, 0.6f, 0.8f, Mats.Solid(Pal.Hex("#4a3a24")));
                    P(PrimitiveType.Sphere, 0.2f, 0.75f, -0.2f, 0.25f, 0.25f, 0.25f, glowM);
                    break;
                case "den":
                    P(PrimitiveType.Sphere, 0, 0.7f, 0, 2.7f, 1.6f, 2.4f, Mats.Solid(Pal.Hex("#2e1c3a"), 0, 0.4f));
                    P(PrimitiveType.Sphere, 0, 0.5f, 1.05f, 0.9f, 0.8f, 0.4f, Mats.Solid(Pal.Hex("#08040c")));
                    for (int k = 0; k < 4; k++) M(Meshes.Cone, (k - 1.5f) * 0.6f, 1.2f, -0.3f, 0.35f, 1.2f, 0.35f, bone, -15, 0, 0);
                    P(PrimitiveType.Sphere, 0.2f, 0.65f, 1.15f, 0.12f, 0.12f, 0.12f, glowM); P(PrimitiveType.Sphere, -0.2f, 0.65f, 1.15f, 0.12f, 0.12f, 0.12f, glowM);
                    break;
                case "grotto":
                    P(PrimitiveType.Sphere, 0, 0.6f, -0.3f, 2.6f, 1.4f, 2.0f, Mats.Solid(Pal.Hex("#263a3a"), 0, 0.5f));
                    P(PrimitiveType.Sphere, 0, 0.5f, 0.6f, 1.2f, 0.9f, 0.5f, Mats.Solid(Pal.Hex("#04080a")));
                    P(PrimitiveType.Sphere, 0, 1.4f, -0.3f, 0.3f, 0.3f, 0.3f, glowM);
                    break;
                case "roost":
                    M(Meshes.Cone, 0, 0, 0, 1.6f, 3.2f, 1.6f, Mats.Solid(Pal.Hex("#2e1c3a")));
                    P(PrimitiveType.Cylinder, 0, 2.0f, 0, 2.2f, 0.05f, 2.2f, flesh);
                    P(PrimitiveType.Sphere, 0.6f, 2.1f, 0.3f, 0.3f, 0.2f, 0.3f, glowM);
                    break;
                case "ossuary":
                    P(PrimitiveType.Cube, 0, 0.6f, 0, 2.4f, 1.1f, 2.2f, Mats.Solid(Pal.Hex("#3a3040")));
                    for (int k = 0; k < 4; k++) { float a = k * Mathf.PI / 2 + Mathf.PI / 4; P(PrimitiveType.Cylinder, Mathf.Cos(a) * 1.2f, 1.2f, Mathf.Sin(a) * 1.2f, 0.25f, 1.2f, 0.25f, bone); P(PrimitiveType.Sphere, Mathf.Cos(a) * 1.2f, 2.5f, Mathf.Sin(a) * 1.2f, 0.4f, 0.4f, 0.4f, bone); }
                    P(PrimitiveType.Sphere, 0, 1.4f, 0, 0.4f, 0.4f, 0.4f, glowM);
                    break;
                case "lurker":
                    P(PrimitiveType.Sphere, 0, 0.4f, 0, 1.5f, 0.8f, 1.5f, flesh);
                    for (int k = 0; k < 5; k++) { float a = k / 5f * Mathf.PI * 2; M(Meshes.Cone, Mathf.Cos(a) * 0.4f, 0.5f, Mathf.Sin(a) * 0.4f, 0.3f, 2.6f, 0.3f, bone, Mathf.Sin(a) * 14, 0, -Mathf.Cos(a) * 14); }
                    P(PrimitiveType.Sphere, 0, 1.0f, 0, 0.3f, 0.3f, 0.3f, glowM);
                    break;
                case "maw":
                    P(PrimitiveType.Cylinder, 0, 0.25f, 0, 3.6f, 0.2f, 3.6f, Mats.Solid(Pal.Hex("#1a1020")));
                    for (int k = 0; k < 10; k++) { float a = k / 10f * Mathf.PI * 2; M(Meshes.Cone, Mathf.Cos(a) * 1.5f, 0.3f, Mathf.Sin(a) * 1.5f, 0.5f, 2.4f, 0.5f, bone, Mathf.Sin(a) * 25, 0, -Mathf.Cos(a) * 25); }
                    M(Meshes.Disc, 0, 0.38f, 0, 1.3f, 1, 1.3f, Mats.Solid(Pal.Hex("#000000")));
                    P(PrimitiveType.Sphere, 0, 1.4f, 0, 0.8f, 0.8f, 0.8f, Mats.Solid(Pal.Hex("#5a20b0"), 3));
                    v.light = Build.PointLight(v.go.transform, new Vector3(0, 2, 0), Pal.Hex("#7a40ff"), 8, 3); v.baseIntensity = 3;
                    break;
                default:
                    P(PrimitiveType.Cube, 0, 0.5f, 0, fp, 1, fp, wall); break;
            }
        }

        void BuildRes(Ent e, Vis v)
        {
            current = v.body;
            Color c = e.star ? Pal.Hex("#ffd870") : Pal.Hex("#3be8b0");
            M(Meshes.Disc, 0, 0.04f, 0, 0.55f, 1, 0.55f, Mats.Solid(new Color(0.05f, 0.08f, 0.08f), 0, 0.95f));
            M(Meshes.Disc, 0, 0.06f, 0, 0.38f, 1, 0.38f, Mats.Solid(c, 1.3f, 0.95f));
            for (int k = 0; k < 3; k++) { float a = k * 2.1f; P(PrimitiveType.Cube, Mathf.Cos(a) * 0.45f, 0.12f, Mathf.Sin(a) * 0.45f, 0.18f, 0.22f, 0.18f, Mats.Solid(Pal.Hex("#4a4a50")), 10, k * 30, 5); }
            if (e.star) P(PrimitiveType.Cube, 0, 0.35f, 0, 0.22f, 0.5f, 0.22f, Mats.Solid(c, 3f), 20, 45, 10);
            v.light = Build.PointLight(v.go.transform, new Vector3(0, 0.6f, 0), c, 3.2f, 1.6f); v.baseIntensity = 1.6f;
        }

        void BuildObj(Ent e, Vis v)
        {
            current = v.body;
            switch (e.objKind)
            {
                case "lighthouse":
                    P(PrimitiveType.Cylinder, 0, 0.2f, 0, 2.0f, 0.2f, 2.0f, Mats.Solid(Pal.Hex("#6a6a70")));
                    P(PrimitiveType.Cylinder, 0, 1.9f, 0, 0.9f, 1.6f, 0.9f, Mats.Solid(Pal.Hex("#e8e0d0")));
                    P(PrimitiveType.Cylinder, 0, 1.4f, 0, 0.93f, 0.2f, 0.93f, Mats.Solid(Pal.Hex("#a03030")));
                    P(PrimitiveType.Cylinder, 0, 2.6f, 0, 0.94f, 0.2f, 0.94f, Mats.Solid(Pal.Hex("#a03030")));
                    Lamp(v, 3.75f, Color.white, 6, 5, 0.55f);
                    M(Meshes.Cone, 0, 4.05f, 0, 1.2f, 0.7f, 1.2f, Mats.Solid(Pal.Hex("#303038")));
                    break;
                case "shrine":
                    P(PrimitiveType.Cylinder, 0, 0.15f, 0, 2.2f, 0.15f, 2.2f, Mats.Solid(Pal.Hex("#6a6a70")));
                    for (int k = 0; k < 4; k++) { float a = k * Mathf.PI / 2; P(PrimitiveType.Cube, Mathf.Cos(a) * 0.85f, 0.7f, Mathf.Sin(a) * 0.85f, 0.25f, 1.1f, 0.25f, Mats.Solid(Pal.Hex("#8a8070"))); }
                    P(PrimitiveType.Cylinder, 0, 0.55f, 0, 0.5f, 0.3f, 0.5f, Mats.Solid(Pal.Hex("#4a4040")));
                    Lamp(v, 1.05f, Pal.Hex("#ff7030"), 6, 3, 0.4f);
                    break;
                case "cache":
                    P(PrimitiveType.Cube, 0, 0.3f, 0, 0.9f, 0.55f, 0.6f, Mats.Solid(Pal.Hex("#6a4a2a")));
                    P(PrimitiveType.Cube, 0, 0.62f, 0, 0.92f, 0.12f, 0.62f, Mats.Solid(Pal.Hex("#d8b040"), 0.6f, 0.8f, 0.9f));
                    P(PrimitiveType.Sphere, 0, 0.75f, 0, 0.3f, 0.3f, 0.3f, Mats.Solid(Pal.Hex("#ffe066"), 2.5f));
                    v.light = Build.PointLight(v.go.transform, new Vector3(0, 1.0f, 0), Pal.Hex("#ffe066"), 3.5f, 1.6f); v.baseIntensity = 1.6f;
                    break;
                case "wreck":
                    P(PrimitiveType.Cube, 0, 0.0f, 0, 0.8f, 0.4f, 2.0f, Mats.Solid(Pal.Hex("#3a2a1a")), 14, 30, 20);
                    P(PrimitiveType.Cylinder, 0.2f, 0.6f, 0.2f, 0.06f, 0.6f, 0.06f, Mats.Solid(Pal.Hex("#2a2018")), 30, 0, 25);
                    P(PrimitiveType.Sphere, -0.1f, 0.25f, -0.4f, 0.25f, 0.25f, 0.25f, Mats.Solid(Pal.Hex("#66e0ff"), 2.5f));
                    v.light = Build.PointLight(v.go.transform, new Vector3(0, 0.8f, 0), Pal.Hex("#66e0ff"), 3, 1.2f); v.baseIntensity = 1.2f;
                    break;
            }
        }
    }
}
