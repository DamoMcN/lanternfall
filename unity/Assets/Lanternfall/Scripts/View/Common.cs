using System.Collections.Generic;
using UnityEngine;
using UnityEngine.Rendering;

namespace Lanternfall.View
{
    /// <summary>Map space (x right-down, y left-down, as in the browser version) to Unity world space.
    /// World X = map x, world Z = -map y, so the camera can look along the map diagonal without mirroring it.</summary>
    public static class Iso
    {
        public static Vector3 W(float x, float y, float h = 0) => new Vector3(x, h, -y);
        public static Vector2 ToMap(Vector3 w) => new Vector2(w.x, -w.z);
        /// <summary>Map angle (atan2 in map space) to a Unity yaw in degrees.</summary>
        public static float Yaw(float facing) => 90f + facing * Mathf.Rad2Deg;
    }

    public static class Pal
    {
        public static Color Hex(string h) { ColorUtility.TryParseHtmlString(h, out var c); return c; }
        // The Last Watch: oilskins, brass and amber cage lanterns (concept-art/last-watch-roster.html)
        public static readonly Color LMain = Hex("#6b5a3e"), LDark = Hex("#3a2e22"), LLight = Hex("#ffb347"), LAccent = Hex("#8c2f1e");
        // The Taken: near-black bodies, bone-pale faces and cold white pinprick eyes (concept-art/gloam-rosters.html, direction B)
        public static readonly Color GMain = Hex("#3a3533"), GDark = Hex("#1b1817"), GLight = Hex("#cfc6b8"), GAccent = Hex("#f4f7ff");
        public static readonly Color Bone = Hex("#cfc6b8"), Oilskin = Hex("#4a3d2b");
        public static readonly Color NMain = Hex("#7a8a7a"), NDark = Hex("#303a30"), NLight = Hex("#b8c8b0");
        public static Color Main(char f) => f == 'L' ? LMain : f == 'G' ? GMain : NMain;
        public static Color Dark(char f) => f == 'L' ? LDark : f == 'G' ? GDark : NDark;
        public static Color Light(char f) => f == 'L' ? LLight : f == 'G' ? GLight : NLight;
        public static Color Team(char f) => f == 'L' ? Hex("#ffb347") : f == 'G' ? Hex("#e9eef5") : Hex("#b0b0a0");
    }

    /// <summary>Shared URP materials, built at runtime from the active pipeline's default material.</summary>
    public static class Mats
    {
        static readonly Dictionary<string, Material> cache = new();
        static Shader litShader, unlitShader;

        static Shader Lit
        {
            get
            {
                if (litShader == null)
                {
                    var def = GraphicsSettings.currentRenderPipeline != null ? GraphicsSettings.currentRenderPipeline.defaultMaterial : null;
                    litShader = def != null ? def.shader : Shader.Find("Universal Render Pipeline/Lit");
                }
                return litShader;
            }
        }
        static Shader Unlit => unlitShader != null ? unlitShader : (unlitShader = Shader.Find("Universal Render Pipeline/Unlit"));

        // Template materials in Resources/LanternfallMats keep the shaders and keyword variants (emission,
        // transparency) in player builds; materials made purely from code would have them stripped.
        static readonly Dictionary<string, Material> templates = new();
        static Material New(string template, Shader fallback)
        {
            if (!templates.TryGetValue(template, out var t)) templates[template] = t = Resources.Load<Material>("LanternfallMats/" + template);
            return t != null ? new Material(t) : new Material(fallback);
        }

        /// <summary>Opaque lit material. emission > 0 makes it glow in its own colour (picked up by bloom).</summary>
        public static Material Solid(Color c, float emission = 0, float smooth = 0.25f, float metal = 0)
        {
            string k = "s" + ColorUtility.ToHtmlStringRGB(c) + emission.ToString("0.00") + smooth.ToString("0.00") + metal.ToString("0.0");
            if (cache.TryGetValue(k, out var m)) return m;
            m = New(emission > 0 ? "LitEmissive" : "LitOpaque", Lit); m.name = k; m.enableInstancing = true;
            m.SetColor("_BaseColor", c);
            m.SetFloat("_Smoothness", smooth);
            m.SetFloat("_Metallic", metal);
            if (emission > 0)
            {
                m.EnableKeyword("_EMISSION");
                m.globalIlluminationFlags = MaterialGlobalIlluminationFlags.None;
                m.SetColor("_EmissionColor", c * emission);
            }
            cache[k] = m; return m;
        }

        /// <summary>Unlit see-through material for effects. Colour alpha is the opacity.</summary>
        public static Material Glow(Color c, bool additive = false)
        {
            string k = "g" + ColorUtility.ToHtmlStringRGBA(c) + additive;
            if (cache.TryGetValue(k, out var m)) return m;
            m = New(additive ? "UnlitAdditive" : "UnlitTransparent", Unlit); m.name = k;
            MakeTransparent(m, additive);
            m.SetColor("_BaseColor", c);
            cache[k] = m; return m;
        }

        public static Material NewGlow(Color c, bool additive = false)
        {
            var m = New(additive ? "UnlitAdditive" : "UnlitTransparent", Unlit); MakeTransparent(m, additive); m.SetColor("_BaseColor", c); return m;
        }

        public static void MakeTransparent(Material m, bool additive)
        {
            m.SetFloat("_Surface", 1);
            m.SetFloat("_Blend", additive ? 2 : 0);
            m.SetOverrideTag("RenderType", "Transparent");
            m.SetFloat("_SrcBlend", (float)BlendMode.SrcAlpha);
            m.SetFloat("_DstBlend", additive ? (float)BlendMode.One : (float)BlendMode.OneMinusSrcAlpha);
            m.SetFloat("_SrcBlendAlpha", (float)BlendMode.One);
            m.SetFloat("_DstBlendAlpha", (float)BlendMode.OneMinusSrcAlpha);
            m.SetFloat("_ZWrite", 0);
            m.EnableKeyword("_SURFACE_TYPE_TRANSPARENT");
            m.renderQueue = (int)RenderQueue.Transparent;
        }

        /// <summary>Lit transparent material (used for water).</summary>
        public static Material LitTransparent(Color c, float smooth)
        {
            var m = New("LitTransparent", Lit); m.name = "water";
            m.SetColor("_BaseColor", c); m.SetFloat("_Smoothness", smooth); m.SetFloat("_Metallic", 0);
            MakeTransparent(m, false);
            m.SetFloat("_ReceiveShadows", 1);
            return m;
        }

        public static Material Textured(Texture2D tex, Texture2D emissionTex)
        {
            var m = New("LitEmissive", Lit); m.name = "terrain";
            m.SetTexture("_BaseMap", tex); m.SetColor("_BaseColor", Color.white);
            m.SetFloat("_Smoothness", 0.08f);
            if (emissionTex != null) { m.EnableKeyword("_EMISSION"); m.SetTexture("_EmissionMap", emissionTex); m.SetColor("_EmissionColor", Color.white); }
            return m;
        }
    }

    /// <summary>Procedural meshes for things Unity has no primitive for.</summary>
    public static class Meshes
    {
        static readonly Dictionary<PrimitiveType, Mesh> prim = new();
        static Mesh cone, ring, disc;

        public static Mesh Prim(PrimitiveType t)
        {
            if (prim.TryGetValue(t, out var m)) return m;
            var go = GameObject.CreatePrimitive(t); m = go.GetComponent<MeshFilter>().sharedMesh; Object.DestroyImmediate(go);
            prim[t] = m; return m;
        }

        public static Mesh Cone
        {
            get
            {
                if (cone != null) return cone;
                const int S = 10; var v = new List<Vector3>(); var t = new List<int>();
                v.Add(new Vector3(0, 1, 0)); v.Add(Vector3.zero);
                for (int i = 0; i <= S; i++) { float a = i / (float)S * Mathf.PI * 2; v.Add(new Vector3(Mathf.Cos(a) * 0.5f, 0, Mathf.Sin(a) * 0.5f)); }
                for (int i = 0; i < S; i++) { t.Add(0); t.Add(3 + i); t.Add(2 + i); t.Add(1); t.Add(2 + i); t.Add(3 + i); }
                cone = new Mesh { name = "cone" }; cone.SetVertices(v); cone.SetTriangles(t, 0); cone.RecalculateNormals(); cone.RecalculateBounds();
                return cone;
            }
        }

        /// <summary>Flat ring in the XZ plane, inner radius 0.82, outer 1.</summary>
        public static Mesh Ring
        {
            get
            {
                if (ring != null) return ring;
                const int S = 40; var v = new List<Vector3>(); var t = new List<int>();
                for (int i = 0; i <= S; i++) { float a = i / (float)S * Mathf.PI * 2; var d = new Vector3(Mathf.Cos(a), 0, Mathf.Sin(a)); v.Add(d * 0.82f); v.Add(d); }
                for (int i = 0; i < S; i++) { int k = i * 2; t.AddRange(new[] { k, k + 1, k + 3, k, k + 3, k + 2 }); }
                ring = new Mesh { name = "ring" }; ring.SetVertices(v); ring.SetTriangles(t, 0); ring.RecalculateNormals(); ring.RecalculateBounds();
                return ring;
            }
        }

        /// <summary>Flat disc in the XZ plane with radius 1.</summary>
        public static Mesh Disc
        {
            get
            {
                if (disc != null) return disc;
                const int S = 40; var v = new List<Vector3> { Vector3.zero }; var t = new List<int>();
                for (int i = 0; i <= S; i++) { float a = i / (float)S * Mathf.PI * 2; v.Add(new Vector3(Mathf.Cos(a), 0, Mathf.Sin(a))); }
                for (int i = 0; i < S; i++) { t.Add(0); t.Add(i + 2); t.Add(i + 1); }
                disc = new Mesh { name = "disc" }; disc.SetVertices(v); disc.SetTriangles(t, 0); disc.RecalculateNormals(); disc.RecalculateBounds();
                return disc;
            }
        }
    }

    /// <summary>Small helper to assemble models out of primitives with no colliders.</summary>
    public static class Build
    {
        public static GameObject Part(Transform parent, PrimitiveType t, Vector3 pos, Vector3 scale, Material m, Vector3 euler = default)
        {
            var go = new GameObject(t.ToString());
            go.AddComponent<MeshFilter>().sharedMesh = Meshes.Prim(t);
            var r = go.AddComponent<MeshRenderer>(); r.sharedMaterial = m;
            go.transform.SetParent(parent, false);
            go.transform.localPosition = pos; go.transform.localScale = scale; go.transform.localEulerAngles = euler;
            return go;
        }
        public static GameObject Mesh(Transform parent, Mesh mesh, Vector3 pos, Vector3 scale, Material m, Vector3 euler = default, bool shadows = true)
        {
            var go = new GameObject(mesh.name);
            go.AddComponent<MeshFilter>().sharedMesh = mesh;
            var r = go.AddComponent<MeshRenderer>(); r.sharedMaterial = m;
            if (!shadows) { r.shadowCastingMode = ShadowCastingMode.Off; r.receiveShadows = false; }
            go.transform.SetParent(parent, false);
            go.transform.localPosition = pos; go.transform.localScale = scale; go.transform.localEulerAngles = euler;
            return go;
        }
        public static Light PointLight(Transform parent, Vector3 pos, Color c, float range, float intensity)
        {
            var go = new GameObject("light"); go.transform.SetParent(parent, false); go.transform.localPosition = pos;
            var l = go.AddComponent<Light>(); l.type = LightType.Point; l.color = c; l.range = range; l.intensity = intensity; l.shadows = LightShadows.None;
            return l;
        }
    }
}
