using Lanternfall.Sim;
using UnityEngine;
using static Lanternfall.Sim.MapGen;

namespace Lanternfall.View
{
    /// <summary>Paints the static ground texture once per match: a hand-painted look per terrain type, with wobbly
    /// organic borders between types, wet shorelines and darker forest floors. Fog and light sit on a separate layer.</summary>
    public static class GroundPainter
    {
        public const int PX = 16;            // texture pixels per tile
        public const int Size = N * PX;

        // palettes: [dark, mid, light] per terrain, pushed through the style's colour tweak
        static Color[] grass, dirt, sand, rock, marsh, shallow, water, forest;
        static Color foam, wetSand, flower;

        static void Palettes()
        {
            Color[] P(string a, string b, string c) => new[] { VisualStyle.Ground(Pal.Hex(a)), VisualStyle.Ground(Pal.Hex(b)), VisualStyle.Ground(Pal.Hex(c)) };
            grass = P("#2f5a2a", "#4f7f36", "#7fa548");
            forest = P("#1f3a22", "#2d4a26", "#3f5a2c");
            dirt = P("#5a4030", "#7a5a3c", "#9c7a50");
            sand = P("#9c8a62", "#c2ab78", "#dcc89a");
            rock = P("#4a4858", "#6c6a7a", "#9894a4");
            marsh = P("#24402f", "#355a40", "#4f7050");
            shallow = P("#2a6a70", "#3a8a88", "#5aaa9c");
            water = P("#0e2440", "#163a5c", "#24557a");
            foam = VisualStyle.Ground(Pal.Hex("#d8e4dc"));
            wetSand = VisualStyle.Ground(Pal.Hex("#8a7a58"));
            flower = VisualStyle.Ground(Pal.Hex("#e8d890"));
        }

        // ---- cheap value noise
        static float Hash(int x, int y)
        {
            unchecked
            {
                uint h = (uint)(x * 374761393 + y * 668265263);
                h = (h ^ (h >> 13)) * 1274126177u; h ^= h >> 16;
                return (h & 0xffffff) / 16777215f;
            }
        }
        static float Noise(float x, float y)
        {
            int ix = Mathf.FloorToInt(x), iy = Mathf.FloorToInt(y); float fx = x - ix, fy = y - iy;
            fx = fx * fx * (3 - 2 * fx); fy = fy * fy * (3 - 2 * fy);
            float a = Hash(ix, iy), b = Hash(ix + 1, iy), c = Hash(ix, iy + 1), d = Hash(ix + 1, iy + 1);
            return a + (b - a) * fx + (c - a) * fy + (a - b - c + d) * fx * fy;
        }
        static float Fbm(float x, float y) => Noise(x, y) * 0.55f + Noise(x * 2.1f + 17, y * 2.1f + 3) * 0.3f + Noise(x * 4.3f + 41, y * 4.3f + 29) * 0.15f;

        static Color Ramp(Color[] p, float t)
        {
            t = Mathf.Clamp01(t);
            return t < 0.5f ? Color.LerpUnclamped(p[0], p[1], t * 2) : Color.LerpUnclamped(p[1], p[2], t * 2 - 1);
        }

        static bool IsWet(byte t) => t == T_WATER || t == T_SHALLOW || t == T_BRIDGE;

        public static Texture2D Paint(Game g)
        {
            Palettes();
            var px = new Color32[Size * Size];
            var terr = g.terrain; var trees = g.trees; var hm = g.heightMap;
            // forest floor is decided at match start, so cleared forests read as clearings
            var forestMask = new bool[N * N];
            for (int i = 0; i < N * N; i++) forestMask[i] = trees[i] > 0;
            for (int py = 0; py < Size; py++)
            {
                float v = (py + 0.5f) / PX;
                for (int pxx = 0; pxx < Size; pxx++)
                {
                    float u = (pxx + 0.5f) / PX;
                    // warp the lookup so borders between ground types wobble like brush edges
                    float wu = u + (Noise(u * 0.9f, v * 0.9f) - 0.5f) * 0.9f + (Noise(u * 3.1f + 7, v * 3.1f) - 0.5f) * 0.25f;
                    float wv = v + (Noise(u * 0.9f + 31, v * 0.9f + 11) - 0.5f) * 0.9f + (Noise(u * 3.1f, v * 3.1f + 5) - 0.5f) * 0.25f;
                    int tx = Mathf.Clamp((int)wu, 0, N - 1), ty = Mathf.Clamp((int)wv, 0, N - 1);
                    int ti = ty * N + tx; byte t = terr[ti];
                    float low = Fbm(u * 0.35f, v * 0.35f);
                    // diagonal brush strokes: stretched noise along the camera's view diagonal
                    float stroke = Noise((u + v) * 1.2f, (v - u) * 7f);
                    Color c;
                    switch (t)
                    {
                        case T_GRASS:
                            {
                                float h = Mathf.Max(0, hm[ti]);
                                c = Ramp(grass, 0.3f + low * 0.45f + h * 0.35f + (stroke - 0.5f) * 0.35f);
                                if (forestMask[ti]) c = Color.Lerp(c, Ramp(forest, low + (stroke - 0.5f) * 0.4f), 0.75f);
                                else if (Hash(pxx, py) > 0.996f) c = Color.Lerp(c, flower, 0.7f);
                                break;
                            }
                        case T_DIRT:
                            {
                                float blot = Fbm(u * 1.4f + 50, v * 1.4f);
                                c = Ramp(dirt, 0.25f + blot * 0.55f + (stroke - 0.5f) * 0.25f);
                                float peb = Hash(pxx >> 1, py >> 1);
                                if (peb > 0.985f) c = Color.Lerp(c, dirt[2], 0.6f); else if (peb < 0.012f) c = Color.Lerp(c, dirt[0], 0.6f);
                                if (forestMask[ti]) c = Color.Lerp(c, Ramp(forest, low), 0.55f);
                                break;
                            }
                        case T_SAND:
                            {
                                float rip = Mathf.Sin((u + v) * 5.5f + Fbm(u, v) * 6) * 0.5f + 0.5f;
                                c = Ramp(sand, 0.35f + rip * 0.3f + (low - 0.5f) * 0.4f);
                                break;
                            }
                        case T_ROCK:
                            {
                                float f = Fbm(u * 1.1f + 90, v * 1.1f + 90);
                                float band = Mathf.Floor(f * 5) / 5f;              // flat plates
                                c = Ramp(rock, 0.2f + band * 0.8f + (stroke - 0.5f) * 0.15f);
                                float edge = Mathf.Abs(f * 5 - Mathf.Round(f * 5));  // crack lines between plates
                                if (edge < 0.06f) c = Color.Lerp(c, rock[0] * 0.7f, 0.7f);
                                break;
                            }
                        case T_MARSH:
                            {
                                c = Ramp(marsh, 0.3f + low * 0.4f + (stroke - 0.5f) * 0.3f);
                                float pud = Fbm(u * 0.8f + 200, v * 0.8f);
                                if (pud > 0.6f) c = Color.Lerp(c, shallow[0], Mathf.Clamp01((pud - 0.6f) * 12) * 0.8f);
                                break;
                            }
                        case T_SHALLOW:
                        case T_BRIDGE:
                            c = Ramp(shallow, 0.3f + low * 0.5f + (stroke - 0.5f) * 0.2f);
                            break;
                        default: // deep water: darker in the middle
                            c = Ramp(water, 0.25f + Mathf.Max(0, hm[ti]) * 0.5f + (low - 0.5f) * 0.3f);
                            break;
                    }
                    // shorelines: a bright foam rim on the water side and wet sand on the land side
                    bool wet = IsWet(t);
                    float r = 0.38f; int near = 0;
                    for (int k = 0; k < 4; k++)
                    {
                        float ox = k == 0 ? r : k == 1 ? -r : 0, oy = k == 2 ? r : k == 3 ? -r : 0;
                        int nx = Mathf.Clamp((int)(wu + ox), 0, N - 1), ny = Mathf.Clamp((int)(wv + oy), 0, N - 1);
                        if (IsWet(terr[ny * N + nx]) != wet) near++;
                    }
                    if (near > 0)
                    {
                        if (wet) c = Color.Lerp(c, foam, 0.55f + Noise(u * 6, v * 6) * 0.25f);
                        else if (t != T_ROCK) c = Color.Lerp(c, wetSand, 0.5f);
                    }
                    // soft painted vignette inside each patch: lighter towards upper-left like a lit miniature
                    c *= 0.94f + (Noise(u * 0.6f + 300, v * 0.6f) - 0.5f) * 0.16f;
                    px[(Size - 1 - py) * Size + pxx] = (Color32)new Color(c.r, c.g, c.b, 1);
                }
            }
            var tex = new Texture2D(Size, Size, TextureFormat.RGBA32, true) { wrapMode = TextureWrapMode.Clamp, filterMode = FilterMode.Trilinear, anisoLevel = 8, name = "groundPaint" };
            tex.SetPixels32(px); tex.Apply(true, true);
            return tex;
        }
    }
}
