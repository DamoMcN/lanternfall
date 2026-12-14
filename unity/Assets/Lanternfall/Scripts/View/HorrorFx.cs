using System.Collections.Generic;
using Lanternfall.Sim;
using UnityEngine;

namespace Lanternfall.View
{
    /// <summary>Dread-style atmosphere around the camera's view: rolling fog banks that thin out inside friendly light,
    /// embers rising from lanterns, ash drifting through the air, and dark wisps seeping up out of Gloam ground.</summary>
    public class HorrorFx : MonoBehaviour
    {
        Camera cam; MapView map; EntityView ents;
        ParticleSystem fog, fogHigh, embers, ash, wisps;
        ParticleSystem.Particle[] buf = new ParticleSystem.Particle[1200];
        readonly List<Vector3> lights = new();
        float emberT, wispT, lightScanT;

        public void Init(Camera c, MapView m, EntityView e)
        {
            cam = c; map = m; ents = e;
            var cloud = CloudTex(); var dot = DotTex();
            fog = Make("FogBank", cloud, false, 900, ParticleSystemRenderMode.Billboard);
            Configure(fog, life: (14, 22), size: (5, 10), color: new Color(0.42f, 0.46f, 0.44f, 0.2f), rate: 46, box: new Vector3(80, 1.2f, 80), speed: 0.25f, noise: 0.15f);
            fogHigh = Make("FogHigh", cloud, false, 300, ParticleSystemRenderMode.Billboard);
            Configure(fogHigh, life: (16, 24), size: (9, 16), color: new Color(0.3f, 0.33f, 0.33f, 0.1f), rate: 14, box: new Vector3(90, 2, 90), speed: 0.35f, noise: 0.1f);
            embers = Make("Embers", dot, true, 500, ParticleSystemRenderMode.Billboard);
            Configure(embers, life: (1.5f, 3.2f), size: (0.05f, 0.11f), color: new Color(1f, 0.55f, 0.2f, 1), rate: 0, box: Vector3.one * 0.4f, speed: 0, noise: 0.6f, gravity: -0.12f);
            ash = Make("Ash", dot, false, 600, ParticleSystemRenderMode.Billboard);
            Configure(ash, life: (8, 12), size: (0.04f, 0.09f), color: new Color(0.6f, 0.6f, 0.58f, 0.55f), rate: 45, box: new Vector3(55, 1, 55), speed: 0, noise: 0.35f, gravity: 0.015f);
            wisps = Make("GloamWisps", cloud, false, 400, ParticleSystemRenderMode.Billboard);
            Configure(wisps, life: (4, 7), size: (1.2f, 2.6f), color: new Color(0.16f, 0.05f, 0.22f, 0.55f), rate: 0, box: Vector3.one * 0.8f, speed: 0, noise: 0.4f, gravity: -0.05f);
        }

        ParticleSystem Make(string name, Texture2D tex, bool additive, int max, ParticleSystemRenderMode mode)
        {
            var go = new GameObject(name); go.transform.SetParent(transform, false);
            var ps = go.AddComponent<ParticleSystem>();
            ps.Stop(true, ParticleSystemStopBehavior.StopEmittingAndClear);
            var main = ps.main; main.maxParticles = max; main.simulationSpace = ParticleSystemSimulationSpace.World; main.playOnAwake = false;
            var pr = go.GetComponent<ParticleSystemRenderer>(); pr.renderMode = mode; pr.sortingFudge = additive ? -10 : 10;
            var tpl = Resources.Load<Material>("LanternfallMats/Particles");
            var m = tpl != null ? new Material(tpl) : new Material(Shader.Find("Universal Render Pipeline/Particles/Unlit"));
            m.SetTexture("_BaseMap", tex); m.SetColor("_BaseColor", Color.white);
            m.SetFloat("_Surface", 1); m.SetFloat("_Blend", additive ? 2 : 0);
            m.SetFloat("_SrcBlend", (float)UnityEngine.Rendering.BlendMode.SrcAlpha);
            m.SetFloat("_DstBlend", additive ? (float)UnityEngine.Rendering.BlendMode.One : (float)UnityEngine.Rendering.BlendMode.OneMinusSrcAlpha);
            m.SetFloat("_ZWrite", 0); m.EnableKeyword("_SURFACE_TYPE_TRANSPARENT"); m.renderQueue = 3000;
            pr.sharedMaterial = m;
            return ps;
        }

        static void Configure(ParticleSystem ps, (float a, float b) life, (float a, float b) size, Color color, float rate, Vector3 box, float speed, float noise, float gravity = 0)
        {
            var main = ps.main;
            main.startLifetime = new ParticleSystem.MinMaxCurve(life.a, life.b);
            main.startSize = new ParticleSystem.MinMaxCurve(size.a, size.b);
            main.startSpeed = speed; main.startColor = color; main.gravityModifier = gravity;
            main.startRotation = new ParticleSystem.MinMaxCurve(0, Mathf.PI * 2);
            var em = ps.emission; em.rateOverTime = rate;
            var sh = ps.shape; sh.shapeType = ParticleSystemShapeType.Box; sh.scale = box; sh.randomDirectionAmount = 1;
            var n = ps.noise; n.enabled = noise > 0; n.strength = noise; n.frequency = 0.25f; n.scrollSpeed = 0.1f;
            var col = ps.colorOverLifetime; col.enabled = true;
            var gr = new Gradient();
            gr.SetKeys(new[] { new GradientColorKey(Color.white, 0), new GradientColorKey(Color.white, 1) },
                new[] { new GradientAlphaKey(0, 0), new GradientAlphaKey(1, 0.25f), new GradientAlphaKey(1, 0.65f), new GradientAlphaKey(0, 1) });
            col.color = gr;
            var rot = ps.rotationOverLifetime; rot.enabled = true; rot.z = new ParticleSystem.MinMaxCurve(-0.15f, 0.15f);
            ps.Play();
        }

        void LateUpdate()
        {
            if (cam == null) return;
            var g = GameRunner.I != null ? GameRunner.I.game : null; if (g == null) return;
            var ray = new Ray(cam.transform.position, cam.transform.forward);
            new Plane(Vector3.up, Vector3.zero).Raycast(ray, out float t);
            var focus = ray.GetPoint(t);
            fog.transform.position = focus + Vector3.up * 0.7f;
            fogHigh.transform.position = focus + Vector3.up * 2.4f;
            ash.transform.position = focus + Vector3.up * 7f;
            float dt = Time.deltaTime;

            // fog thins out inside friendly light so the battlefield stays readable
            Thin(fog, g, 0.18f); Thin(fogHigh, g, 0.35f);

            // embers from lights around the view
            lightScanT -= dt;
            if (lightScanT <= 0) { lightScanT = 0.5f; lights.Clear(); ents.LightSources(lights, focus, 34); }
            emberT -= dt;
            if (lights.Count > 0 && emberT <= 0)
            {
                emberT = 0.04f;
                var ep = new ParticleSystem.EmitParams();
                for (int k = 0; k < 2; k++)
                {
                    var p = lights[Random.Range(0, lights.Count)];
                    ep.position = p + new Vector3(Random.Range(-0.25f, 0.25f), 0, Random.Range(-0.25f, 0.25f));
                    ep.velocity = new Vector3(Random.Range(-0.2f, 0.2f), Random.Range(0.4f, 1.1f), Random.Range(-0.2f, 0.2f));
                    embers.Emit(ep, 1);
                }
            }

            // dark wisps seep up out of Gloam ground near the view
            wispT -= dt;
            if (wispT <= 0)
            {
                wispT = 0.05f;
                var ep = new ParticleSystem.EmitParams();
                for (int tries = 0; tries < 6; tries++)
                {
                    float fx = focus.x + Random.Range(-28f, 28f), fy = -focus.z + Random.Range(-28f, 28f);
                    int tx = Mathf.FloorToInt(fx), ty = Mathf.FloorToInt(fy); if (tx < 0 || ty < 0 || tx >= MapGen.N || ty >= MapGen.N) continue;
                    int i = ty * MapGen.N + tx; if (g.darkG[i] < 0.3f || g.explored[i] == 0) continue;
                    ep.position = new Vector3(fx, map.GroundY(fx, fy) + 0.2f, -fy);
                    ep.velocity = new Vector3(Random.Range(-0.1f, 0.1f), Random.Range(0.25f, 0.6f), Random.Range(-0.1f, 0.1f));
                    wisps.Emit(ep, 1);
                    break;
                }
            }
        }

        /// <summary>Scale each fog particle's opacity by the darkness under it.</summary>
        void Thin(ParticleSystem ps, Game g, float litAlpha)
        {
            int n = ps.GetParticles(buf);
            var baseC = ps.main.startColor.color;
            for (int k = 0; k < n; k++)
            {
                var p = buf[k].position;
                int tx = Mathf.Clamp(Mathf.FloorToInt(p.x), 0, MapGen.N - 1), ty = Mathf.Clamp(Mathf.FloorToInt(-p.z), 0, MapGen.N - 1);
                float e = g.eff[ty * MapGen.N + tx];
                var c = baseC; c.a *= Mathf.Lerp(1, litAlpha, Mathf.Clamp01(e * 1.4f));
                var cur = (Color)buf[k].startColor; cur.a = Mathf.MoveTowards(cur.a, c.a, Time.deltaTime * 0.3f);
                if (buf[k].remainingLifetime > buf[k].startLifetime - 0.1f) cur.a = c.a;
                buf[k].startColor = new Color(c.r, c.g, c.b, cur.a);
            }
            ps.SetParticles(buf, n);
        }

        static Texture2D CloudTex()
        {
            const int S = 128; var t = new Texture2D(S, S, TextureFormat.RGBA32, true) { wrapMode = TextureWrapMode.Clamp };
            var px = new Color32[S * S];
            for (int y = 0; y < S; y++) for (int x = 0; x < S; x++)
                {
                    float u = x / (float)S, v = y / (float)S;
                    float d = Vector2.Distance(new Vector2(u, v), new Vector2(0.5f, 0.5f)) * 2;
                    float n = Mathf.PerlinNoise(u * 4 + 3, v * 4 + 7) * 0.6f + Mathf.PerlinNoise(u * 9, v * 9) * 0.4f;
                    float a = Mathf.Clamp01(1 - d); a = a * a * (3 - 2 * a);
                    a *= Mathf.Clamp01(n * 1.6f - 0.25f);
                    px[y * S + x] = new Color32(255, 255, 255, (byte)(a * 255));
                }
            t.SetPixels32(px); t.Apply(true); return t;
        }

        static Texture2D DotTex()
        {
            const int S = 32; var t = new Texture2D(S, S, TextureFormat.RGBA32, true) { wrapMode = TextureWrapMode.Clamp };
            var px = new Color32[S * S];
            for (int y = 0; y < S; y++) for (int x = 0; x < S; x++)
                {
                    float d = Vector2.Distance(new Vector2(x + 0.5f, y + 0.5f), new Vector2(S / 2f, S / 2f)) / (S / 2f);
                    float a = Mathf.Clamp01(1 - d); a *= a;
                    px[y * S + x] = new Color32(255, 255, 255, (byte)(a * 255));
                }
            t.SetPixels32(px); t.Apply(true); return t;
        }
    }
}
