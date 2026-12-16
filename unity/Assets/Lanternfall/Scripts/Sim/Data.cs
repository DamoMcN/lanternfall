// Lanternfall: unit and building definitions for both factions.
// Ported 1:1 from the browser version's src/data.ts so balance stays identical.
using System.Collections.Generic;

namespace Lanternfall.Sim
{
    public enum Domain { Ground, Sea, Air }

    public struct Cost
    {
        public float t, o;
        public Cost(float t, float o) { this.t = t; this.o = o; }
    }

    public class AttackDef
    {
        public string type; public float dmg, range, cd;
        public Domain[] targets; public float splash; public string proj; public float minRange; public float ignite;
        public bool Targets(Domain d) { foreach (var x in targets) if (x == d) return true; return false; }
    }

    public class UnitDef
    {
        public string key, name; public char faction = 'L'; public Domain domain = Domain.Ground; public string armor = "light";
        public float hp = 100, speed = 2; public Cost cost; public int supply = 1; public float time = 15; public int tier = 1;
        public AttackDef attack; public float sight = 7; public string shape = "infantry"; public bool worker, hero;
        public float light, dark; public float size = 0.3f; public string desc = ""; public string ability; public bool bearer;
    }

    public class BldgDef
    {
        public string key, name; public char faction = 'L'; public int size = 2; public float hp = 800; public Cost cost = new Cost(100, 0); public float time = 30;
        public int tier = 1; public float light, dark; public int supply; public string[] trains; public bool dropoff;
        public AttackDef attack; public float sight = 7; public string role = "misc"; public bool shore; public string desc = ""; public string super_;
    }

    public static class Data
    {
        // damage multiplier table: attack type vs armor type
        public static readonly Dictionary<string, Dictionary<string, float>> MULT = new()
        {
            ["blade"] = new() { ["light"] = 1.3f, ["heavy"] = 0.6f, ["air"] = 1, ["naval"] = 0.7f, ["building"] = 0.35f, ["hero"] = 0.9f, ["beast"] = 1.1f },
            ["pierce"] = new() { ["light"] = 1.0f, ["heavy"] = 0.5f, ["air"] = 1.75f, ["naval"] = 0.85f, ["building"] = 0.2f, ["hero"] = 0.8f, ["beast"] = 1.0f },
            ["siege"] = new() { ["light"] = 0.55f, ["heavy"] = 1.6f, ["air"] = 1, ["naval"] = 1.5f, ["building"] = 2.2f, ["hero"] = 0.8f, ["beast"] = 1.2f },
            ["magic"] = new() { ["light"] = 1.1f, ["heavy"] = 1.1f, ["air"] = 1.1f, ["naval"] = 1.0f, ["building"] = 0.6f, ["hero"] = 1.0f, ["beast"] = 1.4f },
        };

        public static readonly Dictionary<string, UnitDef> UNITS = new();
        public static readonly Dictionary<string, BldgDef> BLDGS = new();

        static readonly Domain[] G = { Domain.Ground, Domain.Sea };
        static readonly Domain[] ALL = { Domain.Ground, Domain.Sea, Domain.Air };

        static AttackDef A(string type, float dmg, float range, float cd, Domain[] targets, float splash = 0, string proj = null, float minRange = 0, float ignite = 0)
            => new AttackDef { type = type, dmg = dmg, range = range, cd = cd, targets = targets, splash = splash, proj = proj, minRange = minRange, ignite = ignite };

        static void U(UnitDef d) { if (d.name == null) d.name = d.key; UNITS[d.key] = d; }
        static void B(BldgDef d) { if (d.name == null) d.name = d.key; d.hp = UnityEngine.Mathf.Round(d.hp * 1.4f); BLDGS[d.key] = d; }

        public static readonly Dictionary<string, Cost> TIER_COST = new() { ["tier2"] = new Cost(300, 200), ["tier3"] = new Cost(500, 450) };
        public static readonly Dictionary<string, float> TIER_TIME = new() { ["tier2"] = 50, ["tier3"] = 70 };
        public static readonly Dictionary<char, string[]> RES_NAMES = new() { ['L'] = new[] { "Timber", "Oil" }, ['G'] = new[] { "Rot", "Ichor" } };
        public static readonly Dictionary<char, string[]> TIER_NAMES = new() { ['L'] = new[] { "", "Smoulder", "Kindled", "Radiant" }, ['G'] = new[] { "", "Dusk", "Midnight", "Abyss" } };
        public static readonly Dictionary<char, string[]> BUILD_LIST = new()
        {
            ['L'] = new[] { "lamppost", "cottage", "barracks", "cistern", "dockyard", "aerie", "watchtower", "foundry", "beacon", "sunforge" },
            ['G'] = new[] { "gloomspire", "broodpod", "den", "rotcache", "grotto", "roost", "lurker", "ossuary", "heart", "maw" },
        };
        public const float SUPER_CHARGE = 180;
        public const float ABILITY_CD = 50;

        // ---------------- BUILDING UPGRADES & RESEARCH ----------------
        public class UpgDef { public string key, name; public Cost cost; public float time; public int tier; public string desc; }
        static UpgDef Up(string k, string n, int t, int o, float time, int tier, string desc) => new UpgDef { key = k, name = n, cost = new Cost(t, o), time = time, tier = tier, desc = desc };
        /// <summary>One or two specific upgrades per building; effects are read in Game via HasUpg.</summary>
        public static readonly Dictionary<string, UpgDef[]> BLDG_UPGS = new()
        {
            ["beacon"] = new[] { Up("ballistae", "Hall Ballistae", 150, 100, 35, 1, "The hall fires twice as fast.") },
            ["lamppost"] = new[] { Up("greatlamp", "Great Lamp", 40, 40, 15, 1, "A bigger lamp: +40% light radius, +50% health.") },
            ["cottage"] = new[] { Up("hearth", "Hearthfire", 60, 20, 18, 1, "+6 supply.") },
            ["cistern"] = new[] { Up("refinery", "Refinery", 100, 50, 30, 1, "Oil delivered here is worth 20% more.") },
            ["barracks"] = new[] { Up("drill", "Drill Yard", 150, 100, 40, 1, "Units trained here start with one veteran star.") },
            ["dockyard"] = new[] { Up("drydock", "Dry Dock", 120, 60, 30, 1, "Repairs your ships within 6 tiles.") },
            ["aerie"] = new[] { Up("winches", "Kite Winches", 120, 100, 30, 1, "Aircraft launched here fly 20% faster.") },
            ["foundry"] = new[] { Up("bellows", "Great Bellows", 150, 150, 40, 2, "Builds 35% faster.") },
            ["watchtower"] = new[] { Up("lens", "Burning Lens", 80, 80, 25, 1, "+40% damage."), Up("scope", "Spyglass", 60, 40, 20, 1, "+2 range and +3 sight.") },
            ["sunforge"] = new[] { Up("capacitor", "Sun Capacitor", 300, 300, 60, 3, "Charges 30% faster.") },
            ["heart"] = new[] { Up("ballistae", "Gnashing Maws", 150, 100, 35, 1, "The heart spits twice as fast.") },
            ["gloomspire"] = new[] { Up("greatlamp", "Deep Shadow", 40, 40, 15, 1, "Deeper dark: +40% darkness radius, +50% health.") },
            ["broodpod"] = new[] { Up("hearth", "Swollen Pod", 60, 20, 18, 1, "+6 supply.") },
            ["rotcache"] = new[] { Up("refinery", "Fermenter", 100, 50, 30, 1, "Ichor delivered here is worth 20% more.") },
            ["den"] = new[] { Up("drill", "Blood Pit", 150, 100, 40, 1, "Creatures spawned here start with one veteran star.") },
            ["grotto"] = new[] { Up("drydock", "Tide Pool", 120, 60, 30, 1, "Heals your sea beasts within 6 tiles.") },
            ["roost"] = new[] { Up("winches", "Thermals", 120, 100, 30, 1, "Fliers hatched here fly 20% faster.") },
            ["ossuary"] = new[] { Up("bellows", "Marrow Vats", 150, 150, 40, 2, "Grows 35% faster.") },
            ["lurker"] = new[] { Up("lens", "Venom Barbs", 80, 80, 25, 1, "+40% damage."), Up("scope", "Long Spine", 60, 40, 20, 1, "+2 range and +3 sight.") },
            ["maw"] = new[] { Up("capacitor", "Endless Hunger", 300, 300, 60, 3, "Charges 30% faster.") },
        };
        // levels I-III for every building: level n costs this share of the building's cost
        public static readonly float[] LEVEL_COST_MULT = { 0, 0, 0.5f, 0.9f };
        public static readonly float[] LEVEL_TIME = { 0, 0, 25, 40 };
        public static readonly int[] LEVEL_TIER = { 0, 0, 1, 2 }; // level 3 needs tier 2
        static float R5(float v) => UnityEngine.Mathf.Round(v / 5f) * 5f;
        public static Cost LevelCost(string key, int lvl)
        {
            var c = BLDGS[key].cost; float m = lvl < LEVEL_COST_MULT.Length && LEVEL_COST_MULT[lvl] != 0 ? LEVEL_COST_MULT[lvl] : 1;
            return new Cost(R5(c.t * m + 40), R5(c.o * m + 30 * lvl));
        }
        // army-wide research, done at the infantry building
        public class ResDef { public string key; public int max; public Dictionary<char, string[]> names; public string desc; }
        public static readonly ResDef[] RESEARCH =
        {
            new ResDef { key = "atk", max = 3, names = new() { ['L'] = new[] { "Tempered Blades", "Glass Arrowheads", "Sunsteel" }, ['G'] = new[] { "Sharpened Claws", "Acid Glands", "Voidfangs" } }, desc = "+10% damage for all your units." },
            new ResDef { key = "arm", max = 3, names = new() { ['L'] = new[] { "Padded Coats", "Brass Plate", "Lantern Mail" }, ['G'] = new[] { "Thick Hide", "Bone Plates", "Shadow Skin" } }, desc = "All your units take 8% less damage." },
            new ResDef { key = "spd", max = 1, names = new() { ['L'] = new[] { "Hobnail Boots" }, ['G'] = new[] { "Long Legs" } }, desc = "Ground units move 10% faster." },
        };
        public static Cost ResearchCost(int lvl) => new Cost(100 * lvl + 50, 100 * lvl);
        public static float ResearchTime(int lvl) => 30 + 15 * lvl;

        static Data()
        {
            // ---------------- LAMPLIGHTERS ----------------
            U(new UnitDef { key = "wickling", name = "Wickling", faction = 'L', hp = 50, speed = 2.3f, cost = new Cost(50, 0), time = 11, worker = true, shape = "worker", attack = A("blade", 4, 0.8f, 1.2f, G), sight = 6, desc = "Worker. Gathers timber and oil, builds lanterns and halls." });
            U(new UnitDef { key = "lampguard", name = "Lampguard", faction = 'L', hp = 120, speed = 2.1f, cost = new Cost(60, 20), time = 14, shape = "infantry", attack = A("blade", 11, 0.9f, 1.0f, G), desc = "Blade infantry. Strong vs light units." });
            U(new UnitDef { key = "glassbow", name = "Glassbow", faction = 'L', hp = 70, speed = 2.1f, cost = new Cost(50, 40), time = 15, shape = "archer", attack = A("pierce", 9, 5.5f, 1.3f, ALL, proj: "arrow"), desc = "Pierce ranged. Shreds air." });
            U(new UnitDef { key = "brazier", name = "Brazier Knight", faction = 'L', armor = "heavy", hp = 300, speed = 2.5f, cost = new Cost(100, 80), time = 22, tier = 2, shape = "knight", supply = 2, size = 0.4f, attack = A("blade", 22, 1, 1.4f, G), light = 3, desc = "Heavy cavalry carrying a burning brazier. Lights the way." });
            U(new UnitDef { key = "sunmortar", name = "Sunmortar", faction = 'L', armor = "heavy", hp = 150, speed = 1.4f, cost = new Cost(150, 120), time = 26, tier = 2, shape = "siege", supply = 2, size = 0.45f, attack = A("siege", 55, 8.5f, 4, G, splash: 1.3f, proj: "shell", minRange: 2, ignite: 0.5f), desc = "Siege. Crushes heavy armour, buildings and ships. Sets forests ablaze." });
            U(new UnitDef { key = "colossus", name = "Brass Colossus", faction = 'L', armor = "heavy", hp = 1400, speed = 1.2f, cost = new Cost(400, 400), time = 50, tier = 3, shape = "colossus", supply = 6, size = 0.8f, attack = A("siege", 65, 3.5f, 2.0f, G, splash: 1.6f, proj: "flame", ignite: 0.8f), light = 6, sight = 9, desc = "Late-game walking furnace. Flamethrower, huge light." });
            U(new UnitDef { key = "skiff", name = "Lantern Skiff", faction = 'L', domain = Domain.Sea, armor = "naval", speed = 3.2f, hp = 220, cost = new Cost(80, 40), time = 16, shape = "boat", size = 0.5f, bearer = true, attack = A("pierce", 7, 5.5f, 1.1f, ALL, proj: "arrow"), light = 5, desc = "The fleet's light-bearer: a tough little boat with a great lantern. Ships right-clicked onto it follow inside its light. Light attack on ships, shores and air." });
            U(new UnitDef { key = "ironclad", name = "Ironclad Barge", faction = 'L', domain = Domain.Sea, armor = "naval", hp = 520, speed = 2.0f, cost = new Cost(180, 160), time = 30, tier = 2, shape = "bigship", supply = 3, size = 0.75f, attack = A("siege", 45, 8, 3, G, splash: 1.1f, proj: "shell", ignite: 0.3f), desc = "Siege ship. Bombards coasts and fleets." });
            U(new UnitDef { key = "kitelight", name = "Kitelight", faction = 'L', domain = Domain.Air, armor = "air", hp = 70, speed = 4.2f, cost = new Cost(40, 50), time = 14, shape = "kite", size = 0.35f, light = 7, sight = 11, desc = "Flying lantern. No weapon. Projects light where it hovers." });
            U(new UnitDef { key = "flarewing", name = "Flarewing", faction = 'L', domain = Domain.Air, armor = "air", hp = 170, speed = 3.8f, cost = new Cost(100, 100), time = 22, tier = 2, shape = "flyer", supply = 2, size = 0.45f, attack = A("pierce", 15, 4, 1.0f, ALL, proj: "bolt"), desc = "Gyro-fighter. Air superiority." });
            U(new UnitDef { key = "dawnbringer", name = "Dawnbringer", faction = 'L', domain = Domain.Air, armor = "air", hp = 1000, speed = 1.6f, cost = new Cost(350, 450), time = 55, tier = 3, shape = "airship", supply = 6, size = 0.9f, attack = A("siege", 50, 2.5f, 2.3f, G, splash: 1.8f, proj: "bomb", ignite: 0.6f), light = 8, sight = 10, desc = "Sun-zeppelin bomber. A moving dawn." });
            U(new UnitDef { key = "wick", name = "Lady Wick, the Last Flame", faction = 'L', armor = "hero", hp = 950, speed = 2.6f, cost = new Cost(200, 200), time = 30, shape = "hero", supply = 0, size = 0.4f, hero = true, attack = A("magic", 34, 4.5f, 1.1f, ALL, proj: "firebolt"), light = 6, sight = 10, ability = "flare", desc = "Hero. [F] Solar Flare: blinding nova that burns the Gloam and lights the area." });

            U(new UnitDef { key = "porter", name = "Lantern Porter", faction = 'L', hp = 85, speed = 2.2f, cost = new Cost(40, 35), time = 13, shape = "porter", bearer = true, attack = A("blade", 3, 0.8f, 1.4f, G), light = 4.5f, sight = 8, desc = "Carries a big lantern. Barely fights. Leads a formation: right-click it with units selected and they follow inside its light." });
            U(new UnitDef { key = "lightbearer", name = "Lightbearer", faction = 'L', armor = "heavy", hp = 560, speed = 2.0f, cost = new Cost(120, 100), time = 24, tier = 2, shape = "bearer", supply = 2, size = 0.4f, bearer = true, attack = A("blade", 6, 0.9f, 1.5f, G), light = 6.5f, sight = 9, ability = "shield", desc = "Tough standard-bearer with a great lamp. Weak attack. [D] Aegis: a dome that blocks most damage for everyone near it. Leads formations." });

            // ---------------- GLOAM ----------------
            U(new UnitDef { key = "grub", name = "Grub", faction = 'G', hp = 55, speed = 2.3f, cost = new Cost(50, 0), time = 11, worker = true, shape = "worker", attack = A("blade", 4, 0.8f, 1.2f, G), sight = 6, desc = "Worker. Gnaws rot from trees, sips ichor from seeps." });
            U(new UnitDef { key = "shade", name = "Shade", faction = 'G', hp = 95, speed = 2.9f, cost = new Cost(55, 15), time = 12, shape = "infantry", attack = A("blade", 12, 0.9f, 1.0f, G), desc = "Fast blade swarmer. Strong vs light units." });
            U(new UnitDef { key = "spitter", name = "Spitter", faction = 'G', hp = 65, speed = 2.2f, cost = new Cost(50, 40), time = 15, shape = "archer", attack = A("pierce", 9, 5.5f, 1.3f, ALL, proj: "spit"), desc = "Pierce ranged. Shreds air." });
            U(new UnitDef { key = "brute", name = "Husk Brute", faction = 'G', armor = "heavy", hp = 340, speed = 1.9f, cost = new Cost(100, 80), time = 22, tier = 2, shape = "knight", supply = 2, size = 0.45f, attack = A("blade", 24, 1, 1.5f, G), dark = 3, desc = "Heavy bruiser that sheds darkness." });
            U(new UnitDef { key = "catapult", name = "Bone Catapult", faction = 'G', armor = "heavy", hp = 150, speed = 1.4f, cost = new Cost(150, 120), time = 26, tier = 2, shape = "siege", supply = 2, size = 0.45f, attack = A("siege", 55, 8.5f, 4, G, splash: 1.3f, proj: "skull", minRange: 2), desc = "Siege. Flings skulls at heavies, buildings and ships." });
            U(new UnitDef { key = "mawlord", name = "Mawlord", faction = 'G', armor = "heavy", hp = 1500, speed = 1.2f, cost = new Cost(400, 400), time = 50, tier = 3, shape = "colossus", supply = 6, size = 0.85f, attack = A("siege", 60, 2.2f, 1.8f, G, splash: 1.5f), dark = 7, sight = 9, desc = "Late-game horror. Devours light around it." });
            U(new UnitDef { key = "eelrider", name = "Eelrider", faction = 'G', domain = Domain.Sea, armor = "naval", speed = 3.5f, hp = 210, cost = new Cost(80, 40), time = 16, shape = "boat", size = 0.5f, bearer = true, attack = A("pierce", 7, 5.5f, 1.1f, ALL, proj: "spit"), dark = 5, desc = "The deep's darkness-bearer: a serpent trailing a cloud of night. Sea beasts right-clicked onto it follow inside its darkness. Light attack." });
            U(new UnitDef { key = "hulk", name = "Drowned Hulk", faction = 'G', domain = Domain.Sea, armor = "naval", hp = 540, speed = 1.9f, cost = new Cost(180, 160), time = 30, tier = 2, shape = "bigship", supply = 3, size = 0.75f, attack = A("siege", 45, 8, 3, G, splash: 1.1f, proj: "skull"), dark = 3, desc = "Rotting siege wreck that still sails." });
            U(new UnitDef { key = "moth", name = "Murkmoth", faction = 'G', domain = Domain.Air, armor = "air", hp = 70, speed = 4.4f, cost = new Cost(40, 50), time = 14, shape = "kite", size = 0.35f, dark = 6, sight = 11, desc = "Flying scout. Smothers light beneath its wings." });
            U(new UnitDef { key = "wraith", name = "Wraithwing", faction = 'G', domain = Domain.Air, armor = "air", hp = 165, speed = 3.9f, cost = new Cost(100, 100), time = 22, tier = 2, shape = "flyer", supply = 2, size = 0.45f, attack = A("pierce", 15, 4, 1.0f, ALL, proj: "bolt"), desc = "Shrieking flyer. Air superiority." });
            U(new UnitDef { key = "umbral", name = "Umbral Ray", faction = 'G', domain = Domain.Air, armor = "air", hp = 1000, speed = 1.7f, cost = new Cost(350, 450), time = 55, tier = 3, shape = "airship", supply = 6, size = 0.9f, attack = A("siege", 50, 2.5f, 2.3f, G, splash: 1.8f, proj: "bomb"), dark = 8, sight = 10, desc = "Vast sky-ray. Drops void-eggs and swallows the light." });
            U(new UnitDef { key = "murk", name = "Mother Murk", faction = 'G', armor = "hero", hp = 1000, speed = 2.6f, cost = new Cost(200, 200), time = 30, shape = "hero", supply = 0, size = 0.45f, hero = true, attack = A("magic", 32, 4.5f, 1.1f, ALL, proj: "voidbolt"), dark = 6, sight = 10, ability = "swallow", desc = "Hero. [F] Swallow the Light: a well of night that drains Lamplighters and births Shades." });

            U(new UnitDef { key = "gloomcarrier", name = "Gloom Carrier", faction = 'G', hp = 90, speed = 2.3f, cost = new Cost(40, 35), time = 13, shape = "porter", bearer = true, attack = A("blade", 3, 0.8f, 1.4f, G), dark = 4.5f, sight = 8, desc = "Hauls a sac of living night. Barely fights. Leads a formation: right-click it with units selected and they follow inside its darkness." });
            U(new UnitDef { key = "shroudbearer", name = "Shroudbearer", faction = 'G', armor = "heavy", hp = 580, speed = 2.0f, cost = new Cost(120, 100), time = 24, tier = 2, shape = "bearer", supply = 2, size = 0.4f, bearer = true, attack = A("blade", 6, 0.9f, 1.5f, G), dark = 6.5f, sight = 9, ability = "shield", desc = "Hulking horror wrapped in a shroud of night. Weak attack. [D] Carapace: a dome that blocks most damage for everyone near it. Leads formations." });

            // ---------------- NEUTRAL ----------------
            U(new UnitDef { key = "hollow", name = "Shadow Lurker", faction = 'N', armor = "beast", hp = 260, speed = 2.2f, shape = "beast", size = 0.5f, sight = 6, attack = A("blade", 16, 1.0f, 1.3f, G), desc = "Feral guardian of a relic cache." });
            U(new UnitDef { key = "leviathan", name = "The Leviathan", faction = 'N', domain = Domain.Sea, armor = "beast", hp = 6000, speed = 1.8f, shape = "leviathan", size = 1.6f, sight = 10, attack = A("siege", 70, 4.5f, 2.4f, ALL, splash: 1.6f), desc = "Ancient sea-god. Wakes at 15:00." });

            // ---------------- BUILDINGS ----------------
            B(new BldgDef { key = "beacon", name = "Beacon Hall", faction = 'L', size = 5, hp = 3000, cost = new Cost(450, 100), time = 90, light = 11, supply = 10, dropoff = true, role = "hq", sight = 11, trains = new[] { "wickling", "wick", "tier2", "tier3" }, attack = A("pierce", 14, 6.5f, 1.5f, ALL, proj: "arrow"), desc = "Headquarters. Trains Wicklings and your hero. Advance tiers here." });
            B(new BldgDef { key = "lamppost", name = "Lamp Post", faction = 'L', size = 1, hp = 260, cost = new Cost(30, 15), time = 9, light = 6.5f, role = "light", sight = 6, desc = "Spreads light. Build only in light, so chain them outward." });
            B(new BldgDef { key = "cottage", name = "Cottage", faction = 'L', size = 2, hp = 600, cost = new Cost(100, 0), time = 20, supply = 10, light = 2.5f, role = "supply", desc = "+10 supply." });
            B(new BldgDef { key = "cistern", name = "Oil Cistern", faction = 'L', size = 2, hp = 700, cost = new Cost(100, 0), time = 22, dropoff = true, light = 3, role = "dropoff", desc = "Resource drop-off." });
            B(new BldgDef { key = "barracks", name = "Ember Barracks", faction = 'L', size = 3, hp = 1400, cost = new Cost(160, 0), time = 40, light = 3, role = "prod", trains = new[] { "lampguard", "glassbow", "porter", "brazier", "lightbearer" }, desc = "Trains infantry and knights." });
            B(new BldgDef { key = "dockyard", name = "Dockyard", faction = 'L', size = 3, hp = 1300, cost = new Cost(150, 0), time = 40, light = 3, role = "dock", shore = true, dropoff = true, trains = new[] { "skiff", "ironclad" }, desc = "Shipyard. Must touch water." });
            B(new BldgDef { key = "aerie", name = "Kite Aerie", faction = 'L', size = 3, hp = 1200, cost = new Cost(180, 60), time = 45, light = 3, role = "air", trains = new[] { "kitelight", "flarewing", "dawnbringer" }, desc = "Launches kites, gyros and zeppelins." });
            B(new BldgDef { key = "foundry", name = "Brass Foundry", faction = 'L', size = 4, hp = 1500, cost = new Cost(220, 120), time = 50, tier = 2, light = 4, role = "siege", trains = new[] { "sunmortar", "colossus" }, desc = "Builds siege engines and Colossi." });
            B(new BldgDef { key = "watchtower", name = "Watchtower", faction = 'L', size = 1, hp = 800, cost = new Cost(100, 60), time = 30, light = 7, role = "tower", sight = 9, attack = A("pierce", 15, 7, 1.2f, ALL, proj: "arrow"), desc = "Defensive tower with a great lamp." });
            B(new BldgDef { key = "sunforge", name = "Sunforge Lance", faction = 'L', size = 4, hp = 2500, cost = new Cost(600, 700), time = 90, tier = 3, light = 6, role = "super", super_ = "lance", desc = "SUPERWEAPON. Calls down a pillar of sunfire every 3 minutes." });

            B(new BldgDef { key = "heart", name = "Heart of Murk", faction = 'G', size = 5, hp = 3000, cost = new Cost(450, 100), time = 90, dark = 11, supply = 10, dropoff = true, role = "hq", sight = 11, trains = new[] { "grub", "murk", "tier2", "tier3" }, attack = A("pierce", 14, 6.5f, 1.5f, ALL, proj: "spit"), desc = "Headquarters. Spawns Grubs and your hero. Advance tiers here." });
            B(new BldgDef { key = "gloomspire", name = "Gloomspire", faction = 'G', size = 1, hp = 260, cost = new Cost(30, 15), time = 9, dark = 6.5f, role = "light", sight = 6, desc = "Spreads the dark. Build only in your darkness, so chain them outward." });
            B(new BldgDef { key = "broodpod", name = "Brood Pod", faction = 'G', size = 2, hp = 600, cost = new Cost(100, 0), time = 20, supply = 10, dark = 2.5f, role = "supply", desc = "+10 supply." });
            B(new BldgDef { key = "rotcache", name = "Rot Cache", faction = 'G', size = 2, hp = 700, cost = new Cost(100, 0), time = 22, dropoff = true, dark = 3, role = "dropoff", desc = "Resource drop-off." });
            B(new BldgDef { key = "den", name = "Shade Den", faction = 'G', size = 3, hp = 1400, cost = new Cost(160, 0), time = 40, dark = 3, role = "prod", trains = new[] { "shade", "spitter", "gloomcarrier", "brute", "shroudbearer" }, desc = "Births infantry and brutes." });
            B(new BldgDef { key = "grotto", name = "Sunken Grotto", faction = 'G', size = 3, hp = 1300, cost = new Cost(150, 0), time = 40, dark = 3, role = "dock", shore = true, dropoff = true, trains = new[] { "eelrider", "hulk" }, desc = "Sea lair. Must touch water." });
            B(new BldgDef { key = "roost", name = "Moth Roost", faction = 'G', size = 3, hp = 1200, cost = new Cost(180, 60), time = 45, dark = 3, role = "air", trains = new[] { "moth", "wraith", "umbral" }, desc = "Hatches flying horrors." });
            B(new BldgDef { key = "ossuary", name = "Ossuary", faction = 'G', size = 4, hp = 1500, cost = new Cost(220, 120), time = 50, tier = 2, dark = 4, role = "siege", trains = new[] { "catapult", "mawlord" }, desc = "Grows siege beasts and Mawlords." });
            B(new BldgDef { key = "lurker", name = "Lurker Spine", faction = 'G', size = 1, hp = 800, cost = new Cost(100, 60), time = 30, dark = 7, role = "tower", sight = 9, attack = A("pierce", 15, 7, 1.2f, ALL, proj: "spit"), desc = "Defensive spine that fires barbs." });
            B(new BldgDef { key = "maw", name = "Abyssal Maw", faction = 'G', size = 4, hp = 2500, cost = new Cost(600, 700), time = 90, tier = 3, dark = 6, role = "super", super_ = "vortex", desc = "SUPERWEAPON. Opens a devouring void every 3 minutes." });
        }
    }
}
