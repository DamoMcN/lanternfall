using System.Collections.Generic;
using System.Linq;
using Lanternfall.Sim;
using Lanternfall.View;
using UnityEngine;
using UnityEngine.EventSystems;
using UnityEngine.InputSystem.UI;
using UnityEngine.Rendering;
using UnityEngine.Rendering.Universal;

namespace Lanternfall
{
    /// <summary>Entry point: builds the scene (camera, lights, post-processing, UI), runs the simulation at a fixed
    /// 30 ticks per second and drives the views. Everything is created from code so the scene only needs this object.</summary>
    public class GameRunner : MonoBehaviour
    {
        public static GameRunner I;
        public Game game; public AI ai;
        public MapView map; public EntityView ents; public FxView fxv; public CameraRig rig; public Hud hud; public PlayerInput input; public SoundFx sound;
        public Camera cam; Light sun; Volume volume; ColorAdjustments colorAdj;
        public float speed = 1; public bool paused, running;
        public float slowmo;
        float acc;
        GameObject world;
        public Vector2? lastAlert; float lastAttackMsg = -99;
        int tipIdx;

        // menu choices
        public char menuFaction = 'L'; public string menuLayout = "random"; public string menuDifficulty = "normal"; public Mutators menuMut = new(); public int menuSeed;

        [RuntimeInitializeOnLoadMethod(RuntimeInitializeLoadType.AfterSceneLoad)]
        static void Boot()
        {
            if (FindAnyObjectByType<GameRunner>() == null) new GameObject("Lanternfall").AddComponent<GameRunner>();
        }

        void Awake()
        {
            I = this;
            Application.targetFrameRate = 120;
            QualitySettings.vSyncCount = 1;
            menuSeed = Random.Range(1, 99999);
            SetupScene();
            sound = gameObject.AddComponent<SoundFx>();
            hud = gameObject.AddComponent<Hud>(); hud.Init(this);
            input = gameObject.AddComponent<PlayerInput>(); input.Init(this);
            hud.ShowMenu();
            // "-quickstart" (optionally "-faction G") skips the menu, handy for launching straight into a match
            var args = System.Environment.GetCommandLineArgs();
            if (System.Array.IndexOf(args, "-quickstart") >= 0)
            {
                int fi = System.Array.IndexOf(args, "-faction");
                if (fi >= 0 && fi + 1 < args.Length && args[fi + 1].Length > 0) menuFaction = char.ToUpper(args[fi + 1][0]) == 'G' ? 'G' : 'L';
                StartGame();
            }
        }

        void SetupScene()
        {
            // remove the template's camera and light so ours are the only ones
            foreach (var c in FindObjectsByType<Camera>()) if (c.gameObject != gameObject) Destroy(c.gameObject);
            foreach (var l in FindObjectsByType<Light>()) Destroy(l.gameObject);
            foreach (var v in FindObjectsByType<Volume>()) Destroy(v.gameObject);

            var camGo = new GameObject("Main Camera") { tag = "MainCamera" };
            cam = camGo.AddComponent<Camera>();
            cam.fieldOfView = 36; cam.nearClipPlane = 0.5f; cam.farClipPlane = 420;
            cam.clearFlags = CameraClearFlags.SolidColor; cam.backgroundColor = Pal.Hex("#05050c");
            cam.allowHDR = true;
            var acd = camGo.AddComponent<UniversalAdditionalCameraData>();
            acd.renderPostProcessing = true; acd.antialiasing = AntialiasingMode.SubpixelMorphologicalAntiAliasing;
            camGo.AddComponent<AudioListener>();

            var sunGo = new GameObject("Moon");
            sun = sunGo.AddComponent<Light>(); sun.type = LightType.Directional;
            sun.color = new Color(0.62f, 0.68f, 0.95f); sun.intensity = 0.55f; sun.shadows = LightShadows.Soft; sun.shadowStrength = 0.75f;
            sunGo.transform.rotation = Quaternion.Euler(48, 20, 0);

            RenderSettings.ambientMode = AmbientMode.Flat;
            RenderSettings.ambientLight = new Color(0.16f, 0.16f, 0.24f);
            RenderSettings.fog = true; RenderSettings.fogMode = FogMode.Linear;
            RenderSettings.fogColor = Pal.Hex("#06060e"); RenderSettings.fogStartDistance = 70; RenderSettings.fogEndDistance = 170;
            RenderSettings.skybox = null;

            var volGo = new GameObject("Post Processing");
            volume = volGo.AddComponent<Volume>(); volume.isGlobal = true; volume.priority = 10;
            var prof = ScriptableObject.CreateInstance<VolumeProfile>();
            var bloom = prof.Add<Bloom>(true); bloom.threshold.Override(1.05f); bloom.intensity.Override(0.75f); bloom.scatter.Override(0.6f);
            var tm = prof.Add<Tonemapping>(true); tm.mode.Override(TonemappingMode.ACES);
            var vig = prof.Add<Vignette>(true); vig.intensity.Override(0.3f); vig.smoothness.Override(0.45f);
            colorAdj = prof.Add<ColorAdjustments>(true); colorAdj.postExposure.Override(0.35f); colorAdj.saturation.Override(12); colorAdj.contrast.Override(8);
            colorAdj.colorFilter.Override(Color.white);
            volume.sharedProfile = prof;

            if (FindAnyObjectByType<EventSystem>() == null)
            {
                var es = new GameObject("EventSystem"); es.AddComponent<EventSystem>(); es.AddComponent<InputSystemUIInputModule>();
            }
            rig = gameObject.AddComponent<CameraRig>();
            rig.Init(cam, null);
            rig.focus = new Vector2(64, 64); rig.dist = 60; rig.Apply();
        }

        public void StartGame()
        {
            if (world != null) Destroy(world);
            world = new GameObject("World");
            game = new Game(menuSeed, menuFaction, menuDifficulty, menuMut, menuLayout);
            ai = new AI(game, 1);
            Hud.LoadRules(game); hud.ResetBehaviourPanel();
            map = world.AddComponent<MapView>(); map.Init(game);
            ents = world.AddComponent<EntityView>(); ents.Init(game, map, cam);
            fxv = world.AddComponent<FxView>(); fxv.Init(game, map, ents);
            VisualStyle.ApplyPost(volume.sharedProfile, sun);
            world.AddComponent<Atmosphere>().Init(cam, map);
            if (VisualStyle.Horror) world.AddComponent<HorrorFx>().Init(cam, map, ents);
            rig.Init(cam, map);
            var s = game.starts[0]; rig.CenterOn(s.x + 2, s.y + 2); rig.dist = 34;
            game.OnEvent = OnGameEvent;
            speed = menuMut.turbo ? 1.5f : 1; paused = false; running = true; tipIdx = 0; slowmo = 0; acc = 0; lastAlert = null; lastAttackMsg = -99;
            input.Reset();
            hud.ShowGame();
            sound.SetFaction(menuFaction);
            hud.Announce(menuFaction == 'L' ? "Light the lanterns. Hold back the dark." : "Smother the light. The night is ours.", "");
            sound.Play("horn");
        }

        public void QuitToMenu()
        {
            running = false;
            if (world != null) Destroy(world);
            game = null;
            hud.ShowMenu();
        }

        void Update()
        {
            float dt = Mathf.Min(0.1f, Time.unscaledDeltaTime);
            if (!running || game == null) { rig.focus += new Vector2(dt * 1.5f, dt * 1.5f); if (rig.focus.x > 110) rig.focus = new Vector2(20, 20); rig.Apply(); return; }
            rig.shake = game.shake;
            rig.Tick(dt, !hud.TypingInField);
            if (!paused)
            {
                if (slowmo > 0) slowmo -= dt;
                acc += dt * speed * (slowmo > 0 ? 0.3f : 1);
                const float step = 1f / 30; int n = 0;
                while (acc >= step && n < 8) { game.Update(step); ai.Update(step); acc -= step; n++; }
                if (n >= 8) acc = 0;
            }
            input.Tick(dt);
            map.Tick(dt);
            ents.Tick(dt);
            fxv.Tick(dt);
            UpdateAtmosphere(dt);
            if (volume.sharedProfile.TryGet(out DepthOfField dof) && dof.active) dof.focusDistance.value = rig.dist;
            hud.Tick(dt);
            Tips();
        }

        Color sunBase = new(0.62f, 0.68f, 0.95f);
        void UpdateAtmosphere(float dt)
        {
            string ek = game.ev?.kind;
            Color target = sunBase; float inten = 0.55f; Color filter = Color.white; Color amb = new(0.16f, 0.16f, 0.24f);
            if (game.mut.endlessNight) { inten = 0.35f; amb *= 0.7f; }
            switch (ek)
            {
                case "eclipse": target = new Color(0.9f, 0.3f, 0.25f); inten = 0.4f; filter = new Color(1f, 0.82f, 0.82f); amb = new Color(0.16f, 0.07f, 0.08f); break;
                case "aurora": target = new Color(0.55f, 1f, 0.8f); inten = 0.8f; filter = new Color(0.9f, 1f, 0.95f); amb = new Color(0.12f, 0.22f, 0.2f); break;
                case "storm": target = new Color(0.5f, 0.55f, 0.7f); inten = 0.3f; filter = new Color(0.85f, 0.9f, 1f); amb = new Color(0.1f, 0.11f, 0.15f); break;
                case "fog": inten = 0.4f; filter = new Color(0.9f, 0.92f, 0.95f); break;
            }
            inten *= VisualStyle.SunScale; amb *= VisualStyle.AmbientTint;
            float k = 1 - Mathf.Exp(-dt * 1.5f);
            sun.color = Color.Lerp(sun.color, target, k); sun.intensity = Mathf.Lerp(sun.intensity, inten, k);
            colorAdj.colorFilter.value = Color.Lerp(colorAdj.colorFilter.value, filter, k);
            RenderSettings.ambientLight = Color.Lerp(RenderSettings.ambientLight, amb, k);
            float fogEnd = ek == "fog" ? 70 : VisualStyle.FogEnd; float fogStart = ek == "fog" ? 20 : VisualStyle.FogStart;
            RenderSettings.fogEndDistance = Mathf.Lerp(RenderSettings.fogEndDistance, fogEnd, k);
            RenderSettings.fogStartDistance = Mathf.Lerp(RenderSettings.fogStartDistance, fogStart, k);
            RenderSettings.fogColor = ek == "fog" ? new Color(0.25f, 0.27f, 0.32f) : VisualStyle.FogTint;
        }

        static readonly (float t, string text, char f)[] TIPS =
        {
            (6, "Drag a box around your workers, then right-click a forest or a glowing seep to gather.", '*'),
            (30, "Select a worker to see the build menu. Lamp Posts push your light outward, and you can only build inside your light.", 'L'),
            (30, "Select a worker to see the build menu. Gloomspires push your darkness outward, and you can only build inside it.", 'G'),
            (70, "Your folk slowly lose health in darkness. Kitelights and Brazier Knights carry light with them.", 'L'),
            (70, "Your creatures burn in strong light but heal and hit harder in the dark. Murkmoths smother light.", 'G'),
            (110, "Train your hero from your hall. Press F with the hero selected to use their ability.", '*'),
            (160, "Yellow markers on the minimap are lighthouses, shrines and treasure caches worth capturing.", '*'),
            (190, "Wildfire spreading? Select a flier (best) or your hero and press G, then drag a firebreak line that fire cannot cross.", '*'),
            (220, "Advance tiers at your hall to unlock siege, heavy units and, at tier 3, your superweapon.", '*'),
        };
        void Tips()
        {
            char f = game.players[game.human].faction;
            while (tipIdx < TIPS.Length && game.time >= TIPS[tipIdx].t)
            {
                var t = TIPS[tipIdx++];
                if (t.f == '*' || t.f == f) { hud.Announce("Tip: " + t.text, "tip"); break; }
            }
        }

        bool InView(float x, float y)
        {
            var s = cam.WorldToViewportPoint(Iso.W(x, y, 0));
            return s.z > 0 && s.x > -0.1f && s.x < 1.1f && s.y > -0.1f && s.y < 1.1f;
        }

        void OnGameEvent(string type, Ev d)
        {
            int me = game.human; char myF = game.players[me].faction;
            switch (type)
            {
                case "sfx": if (d.x == 0 || InView(d.x, d.y)) sound.Play(d.name, rig.dist > 55 ? 0.5f : 1); break;
                case "error": hud.Announce(d.msg, "err"); sound.Play("error"); break;
                case "built": hud.Announce(Data.BLDGS[d.key].name + " complete"); sound.Play("built"); break;
                case "trained": sound.Play("trained"); break;
                case "attacked":
                    if (game.time - lastAttackMsg > 15) { lastAttackMsg = game.time; hud.Announce(d.worker ? "Our workers are under attack!" : d.bldg ? "Our base is under attack!" : "Our forces are engaged!", "warn"); sound.Play("alarm"); fxv.Ping(new Vector2(d.x, d.y), Color.red); hud.MiniPing(d.x, d.y, Color.red); }
                    lastAlert = new Vector2(d.x, d.y); break;
                case "bldglost": hud.Announce(Data.BLDGS[d.key].name + " destroyed", "warn"); break;
                case "tier":
                    if (d.owner == me) { var n = Data.TIER_NAMES[myF][d.tier]; hud.Banner("Tier " + d.tier + ": " + n, "New units and buildings unlocked", Pal.Light(myF)); sound.Play("horn"); hud.RefreshCard(true); }
                    else hud.Announce("The enemy has advanced to tier " + d.tier, "warn");
                    break;
                case "eventwarn":
                    {
                        var t = new Dictionary<string, string> { ["eclipse"] = "A Blood Eclipse approaches...", ["storm"] = "Thunder rumbles on the horizon...", ["aurora"] = "The sky begins to shimmer...", ["fog"] = "A cold fog rolls in...", ["starfall"] = "Stars begin to fall from the sky..." };
                        hud.Announce(t[d.kind], "event"); break;
                    }
                case "eventstart":
                    {
                        var sub = new Dictionary<string, string> { ["eclipse"] = "Light shrinks. Darkness bites harder. The Gloam grow stronger.", ["storm"] = "Lightning strikes at random and sets forests alight. Rain douses fires.", ["aurora"] = "Light swells. Lamplighters fight harder. The Gloam burn.", ["fog"] = "Vision is cut short for everyone.", ["starfall"] = "Meteors rain down. Where they land, shards of star-oil can be harvested." };
                        var col = d.kind == "eclipse" ? Pal.Hex("#ff4040") : d.kind == "aurora" ? Pal.Hex("#80ffc0") : d.kind == "starfall" ? Pal.Hex("#ffc070") : Pal.Hex("#b0c0e0");
                        hud.Banner(d.ev.name.ToUpper(), sub[d.kind], col); sound.Play(d.kind == "storm" ? "thunder" : "horn"); sound.mood = d.kind; break;
                    }
                case "eventend": sound.mood = "calm"; hud.Announce(d.ev.name + " has passed."); break;
                case "leviathanwarn": hud.Announce("The sea churns... something ancient stirs beneath the strait.", "event"); break;
                case "leviathan": hud.Banner("THE LEVIATHAN RISES", "A sea god hunts the strait. Slay it for a vast bounty.", Pal.Hex("#66e0ff")); sound.Play("roar"); fxv.Ping(new Vector2(d.x, d.y), Pal.Hex("#66eeff")); lastAlert = new Vector2(d.x, d.y); break;
                case "leviathan_slain": hud.Banner("LEVIATHAN SLAIN", d.owner == me ? "Its hoard is yours: +600 / +1000" : "The enemy claims its hoard", Pal.Hex("#66e0ff")); sound.Play("win"); break;
                case "objcap":
                    {
                        string name = d.obj.objKind == "lighthouse" ? "Lighthouse" : "Ember Shrine";
                        hud.Announce((d.owner == me ? name + " captured! " : "The enemy captured a " + name + ". ") + (d.obj.objKind == "lighthouse" ? "" : "(+15% damage to holder)"), d.owner == me ? "good" : "warn");
                        sound.Play(d.owner == me ? "relic" : "alarm"); break;
                    }
                case "objlost": if (d.owner == me) hud.Announce("We are losing a " + d.obj.objKind + "!", "warn"); break;
                case "relic": if (d.owner == me) { hud.Announce(d.msg, "good"); sound.Play("relic"); } else hud.Announce("The enemy plundered a treasure.", "warn"); break;
                case "superready": if (d.owner == me) { hud.Announce(Data.BLDGS[d.key].name + " is ready. Press F with it selected.", "good"); hud.RefreshCard(true); } break;
                case "enemysuper": hud.Banner("WARNING", "Enemy superweapon detected: " + Data.BLDGS[d.key].name, Pal.Hex("#ff5050")); sound.Play("alarm"); break;
                case "super":
                    if (d.owner != me) { hud.Banner(d.kind == "lance" ? "SUNFORGE LANCE INBOUND" : "THE ABYSS OPENS", "Enemy superweapon launched!", Pal.Hex("#ff5050")); fxv.Ping(new Vector2(d.x, d.y), Color.red); lastAlert = new Vector2(d.x, d.y); sound.Play("alarm"); }
                    else sound.Play("horn");
                    break;
                case "herodied": hud.Announce(d.owner == me ? "Your hero has fallen! Revive at your hall in 60s." : "The enemy hero has fallen!", d.owner == me ? "warn" : "good"); break;
                case "heroready": if (d.owner == me) hud.Announce(Data.UNITS[d.key].name + " has arrived!", "good"); else hud.Announce("The enemy hero takes the field.", "warn"); break;
                case "ability": if (d.owner != me) hud.Announce(d.kind == "flare" ? "Solar Flare!" : "Mother Murk swallows the light!", "warn"); break;
                case "meteors": hud.Announce("Meteors streak across the sky!", "event"); break;
                case "snatchwarn": if (d.owner == me) { fxv.Ping(new Vector2(d.x, d.y), new Color(1f, 0.13f, 0.13f)); } break;
                case "snatched": if (d.owner == me) { hud.Announce(Data.UNITS[d.key].name + (d.worker ? " was taken by the dark." : " was dragged into the dark and clawed free."), "warn"); lastAlert = new Vector2(d.x, d.y); } break;
                case "bearerdown":
                    if (d.owner == me)
                    {
                        hud.Announce("A bearer has fallen! Its " + d.n + " followers " + (d.msg == "join" ? "look for another bearer." : d.msg == "hold" ? "hold position." : "run for the nearest light."), "warn");
                        fxv.Ping(new Vector2(d.x, d.y), new Color(1f, 0.8f, 0.4f)); lastAlert = new Vector2(d.x, d.y);
                    }
                    break;
                case "improved":
                    if (d.owner == me)
                    {
                        string k = d.key, nm;
                        if (k == "lvl") nm = Data.BLDGS[d.name].name + " reached a new level";
                        else if (k.StartsWith("upg:")) { nm = "Upgrade complete"; if (Data.BLDG_UPGS.TryGetValue(d.name, out var ups)) foreach (var u in ups) if (u.key == k.Substring(4)) nm = u.name + " complete"; }
                        else { var rd = System.Array.Find(Data.RESEARCH, r => r.key == k.Substring(4)); int lv = game.players[me].Research(rd.key); nm = "Research complete: " + rd.names[myF][Mathf.Clamp(lv - 1, 0, rd.max - 1)]; }
                        hud.Announce(nm, "good"); sound.Play("built"); hud.RefreshCard(true);
                    }
                    break;
                case "wave": if (game.difficulty != "hard") { hud.Announce("An enemy war party is on the move!", "warn"); sound.Play("horn"); } break;
                case "gameover":
                    {
                        slowmo = 3;
                        var lost = game.list.LastOrDefault(e => e.kind == "bldg" && e.dead && e.owner == 1 - d.winner);
                        if (lost != null) rig.CenterOn(lost.x, lost.y);
                        bool win = d.winner == me;
                        sound.Play(win ? "win" : "lose");
                        Invoke(win ? nameof(EndWin) : nameof(EndLose), 4f);
                        break;
                    }
            }
        }
        void EndWin() { running = false; hud.ShowEnd(true); }
        void EndLose() { running = false; hud.ShowEnd(false); }

        public void Surrender()
        {
            if (game == null || game.winner >= 0) return;
            game.players[game.human].alive = false; game.winner = 1;
            running = false; hud.ShowEnd(false);
        }
    }
}
