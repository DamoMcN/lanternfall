using System;
using System.Collections.Generic;
using UnityEngine;

namespace Lanternfall.View
{
    /// <summary>Procedural audio ported from audio.ts: every sound effect is synthesised once into an AudioClip at
    /// startup, and the generative music (drone, plucks, battle drums, echo) is synthesised live on the audio thread.</summary>
    public class SoundFx : MonoBehaviour
    {
        const int SR = 44100;
        const float SfxGain = 0.55f * 0.7f;
        readonly Dictionary<string, AudioClip> clips = new();
        readonly Dictionary<string, float> last = new();
        AudioSource[] pool; int poolIdx;
        public bool muted;
        public volatile string mood = "calm";
        Music music;

        void Awake()
        {
            pool = new AudioSource[16];
            for (int i = 0; i < pool.Length; i++) { pool[i] = gameObject.AddComponent<AudioSource>(); pool[i].playOnAwake = false; pool[i].spatialBlend = 0; }
            BuildClips();
            var mgo = new GameObject("Music"); mgo.transform.SetParent(transform);
            var src = mgo.AddComponent<AudioSource>(); src.playOnAwake = false; src.loop = true; src.spatialBlend = 0;
            music = mgo.AddComponent<Music>(); music.owner = this;
            src.Play();
        }

        public void SetFaction(char f) { music.faction = f; mood = "calm"; }
        public void SetMuted(bool m) { muted = m; AudioListener.volume = m ? 0 : 1; }
        public void Battle(float add) { music.battle = Mathf.Min(1, music.battle + add); }

        public void Play(string name, float vol = 1)
        {
            if (muted || !clips.TryGetValue(name, out var clip)) return;
            float now = Time.unscaledTime; float gap = name.StartsWith("ui") ? 0.03f : 0.07f;
            if (last.TryGetValue(name, out var t) && now - t < gap) return;
            last[name] = now;
            if (name == "hit" || name.StartsWith("shot")) Battle(0.05f);
            if (name == "alarm") music.battle = 1;
            var s = pool[poolIdx = (poolIdx + 1) % pool.Length];
            s.PlayOneShot(clip, Mathf.Clamp(vol, 0.05f, 1));
        }

        // ------------------------------------------------------------------ offline synthesis
        enum Wave { Sine, Square, Saw, Tri }
        enum Filt { Low, High, Band }
        class Buf
        {
            public float[] d = new float[0];
            public void Ensure(int n) { if (n > d.Length) Array.Resize(ref d, n); }
        }
        static readonly System.Random rnd = new(7);

        static float Osc(Wave w, float ph)
        {
            ph -= Mathf.Floor(ph);
            switch (w)
            {
                case Wave.Square: return ph < 0.5f ? 1 : -1;
                case Wave.Saw: return 2 * ph - 1;
                case Wave.Tri: return ph < 0.5f ? 4 * ph - 1 : 3 - 4 * ph;
                default: return Mathf.Sin(ph * 2 * Mathf.PI);
            }
        }

        static void Tone(Buf b, float freq, float dur, Wave w = Wave.Sine, float vol = 0.3f, float slide = 0, float when = 0, float attack = 0.005f)
        {
            int s0 = (int)(when * SR), n = (int)((dur + 0.05f) * SR); b.Ensure(s0 + n);
            double ph = 0; float fEnd = Mathf.Max(20, freq * slide);
            for (int i = 0; i < n; i++)
            {
                float t = i / (float)SR;
                float f = slide != 0 ? freq * Mathf.Pow(fEnd / freq, Mathf.Min(1, t / dur)) : freq;
                ph += f / SR;
                float g = t < attack ? Mathf.Lerp(0.0001f, vol, t / attack) : vol * Mathf.Pow(0.0001f / vol, Mathf.Min(1, (t - attack) / Mathf.Max(0.001f, dur - attack)));
                if (t > dur) g = 0;
                b.d[s0 + i] += Osc(w, (float)ph) * g;
            }
        }

        static void Noise(Buf b, float dur, float freq, float vol = 0.3f, Filt type = Filt.Low, float when = 0, float q = 1, float slide = 0)
        {
            int s0 = (int)(when * SR), n = (int)(dur * SR); b.Ensure(s0 + n);
            float x1 = 0, x2 = 0, y1 = 0, y2 = 0; float fEnd = Mathf.Max(30, freq * slide);
            for (int i = 0; i < n; i++)
            {
                float t = i / (float)SR;
                float f = slide != 0 ? freq * Mathf.Pow(fEnd / freq, t / dur) : freq;
                // RBJ biquad
                float w0 = 2 * Mathf.PI * Mathf.Min(f, SR * 0.45f) / SR, cs = Mathf.Cos(w0), al = Mathf.Sin(w0) / (2 * Mathf.Max(0.1f, q));
                float b0, b1, b2, a0 = 1 + al, a1 = -2 * cs, a2 = 1 - al;
                if (type == Filt.Low) { b0 = (1 - cs) / 2; b1 = 1 - cs; b2 = (1 - cs) / 2; }
                else if (type == Filt.High) { b0 = (1 + cs) / 2; b1 = -(1 + cs); b2 = (1 + cs) / 2; }
                else { b0 = al; b1 = 0; b2 = -al; }
                float x = (float)(rnd.NextDouble() * 2 - 1);
                float y = (b0 * x + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2) / a0;
                x2 = x1; x1 = x; y2 = y1; y1 = y;
                float g = vol * Mathf.Pow(0.0001f / vol, t / dur);
                b.d[s0 + i] += y * g;
            }
        }

        void Make(string name, Action<Buf> fn)
        {
            var b = new Buf(); fn(b);
            float peak = 0; for (int i = 0; i < b.d.Length; i++) { b.d[i] *= SfxGain; peak = Mathf.Max(peak, Mathf.Abs(b.d[i])); }
            if (peak > 0.98f) for (int i = 0; i < b.d.Length; i++) b.d[i] = (float)Math.Tanh(b.d[i]); // soft limiter stands in for the compressor
            var c = AudioClip.Create(name, Mathf.Max(1, b.d.Length), 1, SR, false); c.SetData(b.d, 0); clips[name] = c;
        }

        void BuildClips()
        {
            Make("ui", b => Tone(b, 880, 0.06f, Wave.Square, 0.06f));
            Make("ui_select", b => { Tone(b, 660, 0.05f, Wave.Tri, 0.12f); Tone(b, 990, 0.06f, Wave.Tri, 0.08f, 0, 0.04f); });
            Make("ui_move", b => Tone(b, 520, 0.06f, Wave.Sine, 0.12f, 1.3f));
            Make("ui_attack", b => Tone(b, 300, 0.1f, Wave.Saw, 0.08f, 0.6f));
            Make("error", b => { Tone(b, 180, 0.15f, Wave.Square, 0.08f, 0.8f); Tone(b, 150, 0.2f, Wave.Square, 0.08f, 0.8f, 0.1f); });
            Make("place", b => { Noise(b, 0.15f, 600, 0.3f); Tone(b, 140, 0.15f, Wave.Sine, 0.3f, 0.5f); });
            Make("hammer", b => { Noise(b, 0.05f, 2500, 0.12f, Filt.Band, 0, 4); Tone(b, 1000, 0.04f, Wave.Square, 0.03f); });
            Make("chop", b => Noise(b, 0.06f, 1200, 0.1f, Filt.Band, 0, 3));
            Make("slurp", b => Tone(b, 300, 0.12f, Wave.Sine, 0.06f, 2));
            Make("built", b => { Tone(b, 523, 0.15f, Wave.Tri, 0.15f); Tone(b, 659, 0.15f, Wave.Tri, 0.15f, 0, 0.1f); Tone(b, 784, 0.3f, Wave.Tri, 0.15f, 0, 0.2f); });
            Make("trained", b => { Tone(b, 440, 0.1f, Wave.Tri, 0.12f); Tone(b, 660, 0.18f, Wave.Tri, 0.12f, 0, 0.08f); });
            Make("hit", b => { Noise(b, 0.08f, 3000, 0.18f, Filt.Band, 0, 2); Tone(b, 350, 0.05f, Wave.Square, 0.04f, 0.5f); });
            Make("smash", b => Noise(b, 0.25f, 400, 0.35f));
            Make("shot_arrow", b => { Noise(b, 0.08f, 4000, 0.07f, Filt.High); Tone(b, 900, 0.05f, Wave.Tri, 0.03f, 0.5f); });
            clips["shot_bolt"] = clips["shot_arrow"];
            Make("shot_spit", b => { Tone(b, 200, 0.12f, Wave.Sine, 0.1f, 2.5f); Noise(b, 0.06f, 1500, 0.05f, Filt.Band, 0, 3); });
            Make("shot_shell", b => { Noise(b, 0.4f, 300, 0.4f); Tone(b, 80, 0.3f, Wave.Sine, 0.35f, 0.5f); });
            clips["shot_skull"] = clips["shot_shell"];
            Make("shot_bomb", b => Tone(b, 800, 0.6f, Wave.Sine, 0.05f, 0.3f));
            Make("shot_flame", b => Noise(b, 0.3f, 900, 0.15f, Filt.Band, 0, 1));
            Make("shot_firebolt", b => { Tone(b, 400, 0.2f, Wave.Saw, 0.06f, 2); Noise(b, 0.2f, 2000, 0.08f, Filt.Band); });
            Make("shot_voidbolt", b => Tone(b, 150, 0.3f, Wave.Saw, 0.07f, 0.4f));
            Make("die", b => Tone(b, 300, 0.25f, Wave.Saw, 0.06f, 0.4f));
            Make("boom", b => { Noise(b, 0.8f, 500, 0.5f, Filt.Low, 0, 1, 0.2f); Tone(b, 70, 0.6f, Wave.Sine, 0.4f, 0.5f); });
            Make("fall", b => { Tone(b, 600, 0.8f, Wave.Sine, 0.08f, 0.2f); Noise(b, 0.6f, 400, 0.4f, Filt.Low, 0.6f); });
            Make("collapse", b => { Noise(b, 1.6f, 300, 0.6f, Filt.Low, 0, 1, 0.3f); Tone(b, 50, 1.2f, Wave.Sine, 0.4f, 0.6f); });
            Make("thunder", b => { Noise(b, 0.15f, 6000, 0.5f, Filt.High); Noise(b, 2.5f, 200, 0.7f, Filt.Low, 0.1f, 1, 0.4f); });
            Make("flare", b => { Tone(b, 300, 1.2f, Wave.Saw, 0.12f, 6); Noise(b, 1.0f, 3000, 0.25f, Filt.Band, 0, 0.7f); Tone(b, 1200, 1.5f, Wave.Sine, 0.1f, 1.5f, 0.2f); });
            Make("swallow", b => { Tone(b, 400, 1.6f, Wave.Saw, 0.15f, 0.1f); Noise(b, 1.5f, 300, 0.3f, Filt.Low, 0, 2, 0.3f); });
            Make("firebreak", b => { Noise(b, 0.7f, 5000, 0.18f, Filt.High, 0, 1, 0.1f); float[] fs = { 1047, 1319, 1568 }; for (int i = 0; i < 3; i++) Tone(b, fs[i], 0.35f, Wave.Sine, 0.07f, 0.9f, i * 0.06f); });
            Make("lance", b => { Noise(b, 0.5f, 1500, 0.4f, Filt.Band, 0, 0.5f); Tone(b, 110, 0.6f, Wave.Saw, 0.2f, 0.7f); });
            Make("vortexboom", b => { Noise(b, 2, 150, 0.8f); Tone(b, 40, 2, Wave.Sine, 0.6f, 0.5f); });
            Make("rankup", b => { Tone(b, 784, 0.1f, Wave.Square, 0.06f); Tone(b, 1047, 0.1f, Wave.Square, 0.06f, 0, 0.08f); Tone(b, 1319, 0.2f, Wave.Square, 0.06f, 0, 0.16f); });
            Make("alarm", b => { Tone(b, 440, 0.25f, Wave.Square, 0.1f); Tone(b, 330, 0.3f, Wave.Square, 0.1f, 0, 0.25f); });
            Make("horn", b => { Tone(b, 110, 1.4f, Wave.Saw, 0.15f, 1, 0, 0.2f); Tone(b, 165, 1.4f, Wave.Saw, 0.1f, 1, 0, 0.2f); });
            Make("relic", b => { float[] fs = { 523, 659, 784, 1047 }; for (int i = 0; i < 4; i++) Tone(b, fs[i], 0.3f, Wave.Tri, 0.12f, 1, i * 0.08f); });
            Make("roar", b => { Noise(b, 2.5f, 250, 0.7f, Filt.Low, 0, 3, 0.4f); Tone(b, 55, 2.5f, Wave.Saw, 0.3f, 0.6f); Tone(b, 82, 2.5f, Wave.Saw, 0.2f, 0.5f); });
            Make("win", b => { float[] fs = { 392, 523, 659, 784, 1047 }; for (int i = 0; i < 5; i++) Tone(b, fs[i], 0.6f, Wave.Tri, 0.15f, 1, i * 0.15f); });
            Make("lose", b => { float[] fs = { 392, 349, 311, 262 }; for (int i = 0; i < 4; i++) Tone(b, fs[i], 0.8f, Wave.Saw, 0.08f, 1, i * 0.3f); });
        }

        // ------------------------------------------------------------------ generative music (audio thread)
        class Music : MonoBehaviour
        {
            public SoundFx owner;
            public volatile char faction = 'L';
            public float battle;
            int rate;
            readonly System.Random r = new();
            double time;                // seconds since start
            double nextChord, nextNote = 1;
            int chordIdx;
            float droneTarget = 55, droneFreq = 55;
            readonly double[] dph = new double[4];
            readonly float[] detune = { Mathf.Pow(2, -7 / 1200f), 1, Mathf.Pow(2, 7 / 1200f), 2 };
            float lp1, lp2, bp; // drone filter state (state-variable filter)
            float[] delay; int dIdx; float dLp;
            struct Voice { public float f, t, amp, decay; public bool drum, sine; public double ph; }
            readonly List<Voice> voices = new();
            string moodCache = "calm"; char facCache = 'L';

            void Awake() { rate = AudioSettings.outputSampleRate; delay = new float[(int)(rate * 0.42f)]; }
            void Update() { moodCache = owner.mood; facCache = faction; battle = Mathf.Max(0, battle - Time.unscaledDeltaTime * 0.083f); bCache = battle; mutedCache = owner.muted; }
            volatile float bCache; volatile bool mutedCache;

            void OnAudioFilterRead(float[] data, int channels)
            {
                float dt = 1f / rate;
                string mood = moodCache; bool L = facCache == 'L'; float bat = bCache;
                int[] progs = mood == "eclipse" ? new[] { 0, 1, 0, -2 } : L ? new[] { 0, -4, -2, -5 } : new[] { 0, 1, -2, 1 };
                int[] scale = mood == "eclipse" ? new[] { 0, 1, 3, 6, 7, 8, 11 } : L ? new[] { 0, 2, 3, 5, 7, 9, 10 } : new[] { 0, 1, 3, 5, 7, 8, 10 };
                float spacing = bat > 0.5f ? 0.25f : 0.6f;
                int frames = data.Length / channels;
                for (int i = 0; i < frames; i++)
                {
                    time += dt;
                    if (time >= nextChord)
                    {
                        droneTarget = 55 * Mathf.Pow(2, progs[chordIdx++ % progs.Length] / 12f) * (mood == "eclipse" ? 0.94f : 1);
                        nextChord += 8;
                    }
                    if (time >= nextNote)
                    {
                        if (r.NextDouble() < (bat > 0.5f ? 0.55 : 0.35))
                        {
                            float root = 220 * Mathf.Pow(2, progs[(chordIdx - 1 + progs.Length * 100) % progs.Length] / 12f);
                            int n = scale[r.Next(scale.Length)] + (r.NextDouble() < 0.3 ? 12 : 0);
                            voices.Add(new Voice { f = root * Mathf.Pow(2, n / 12f), amp = 0.09f, decay = 1.8f, sine = mood == "aurora" || !L });
                        }
                        if (bat > 0.5f && Math.Round(nextNote / spacing) % 4 == 0) voices.Add(new Voice { drum = true, amp = 0.4f, decay = 0.4f, f = 120 });
                        nextNote += spacing;
                    }
                    // drone: 4 detuned saws through a resonant lowpass swept by a slow LFO
                    droneFreq += (droneTarget - droneFreq) * (dt / 1.5f);
                    float ds = 0;
                    for (int k = 0; k < 4; k++) { float f = droneFreq * detune[k] * (k == 3 ? 1.5f : 1); dph[k] += f * dt; if (dph[k] > 1) dph[k] -= 1; ds += (float)(2 * dph[k] - 1); }
                    float cut = 400 + 220 * Mathf.Sin((float)(time * 0.07 * 2 * Math.PI));
                    float fc = 2 * Mathf.Sin(Mathf.PI * Mathf.Clamp(cut, 60, 4000) / rate), qd = 1f / 3;
                    lp1 += fc * bp; float hp = ds - lp1 - qd * bp; bp += fc * hp;
                    float drone = lp1 * 0.12f * 0.25f;
                    // plucks and drums
                    float pl = 0, dr = 0;
                    for (int v = voices.Count - 1; v >= 0; v--)
                    {
                        var vo = voices[v]; vo.t += dt;
                        if (vo.t > vo.decay) { voices.RemoveAt(v); continue; }
                        float env = vo.t < 0.01f ? vo.t / 0.01f * vo.amp : vo.amp * Mathf.Pow(0.0001f / vo.amp, (vo.t - 0.01f) / (vo.decay - 0.01f));
                        if (vo.drum) { float f = 120 * Mathf.Pow(40f / 120, Mathf.Min(1, vo.t / 0.3f)); vo.ph += f * dt; dr += Mathf.Sin((float)(vo.ph * 2 * Math.PI)) * vo.amp * Mathf.Pow(0.0001f / vo.amp, vo.t / vo.decay); }
                        else { vo.ph += vo.f * dt; float p = (float)(vo.ph - Math.Floor(vo.ph)); pl += (vo.sine ? Mathf.Sin(p * 2 * Mathf.PI) : (p < 0.5f ? 4 * p - 1 : 3 - 4 * p)) * env; }
                        voices[v] = vo;
                    }
                    // echo: 0.42s delay, lowpassed feedback 0.38
                    float dOut = delay[dIdx];
                    dLp += (dOut - dLp) * 0.27f;
                    delay[dIdx] = pl + dLp * 0.38f; dIdx = (dIdx + 1) % delay.Length;
                    float s = (drone + pl + dr + dLp) * 0.32f * 0.7f;
                    if (mutedCache) s = 0;
                    for (int c = 0; c < channels; c++) data[i * channels + c] = s;
                }
            }
        }
    }
}
