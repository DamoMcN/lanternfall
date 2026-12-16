// Behaviour rules: how units decide things on their own. One set per player, grouped by unit category.
// Ported from the browser version's src/behaviour.ts.
using System.Collections.Generic;

namespace Lanternfall.Sim
{
    public class RuleDef { public string key, label, def, help; public (string val, string label)[] opts; }
    public class CatDef { public string key, name, who; public RuleDef[] rules; }

    public static class Behaviour
    {
        static readonly RuleDef chase = new RuleDef { key = "chase", label = "Chasing enemies", def = "normal", help = "How far idle units go after enemies they spot.",
            opts = new[] { ("hold", "Never: only hit what is in range"), ("short", "Short: a few steps, then come back"), ("normal", "Normal: anything they can see"), ("far", "Far: hunt beyond sight") } };
        static readonly RuleDef lowhp = new RuleDef { key = "lowhp", label = "Badly hurt (under 25%)", def = "fight", help = "What a unit does when it is nearly dead and not under a direct order.",
            opts = new[] { ("fight", "Keep fighting"), ("retreat", "Fall back to the nearest base building") } };
        static readonly RuleDef unsafe_ = new RuleDef { key = "unsafe", label = "Standing in harmful ground", def = "seek", help = "The Watch is hurt by darkness, the Taken by light. What idle units do about it.",
            opts = new[] { ("seek", "Walk to the nearest safe ground"), ("stay", "Stay put") } };

        public static readonly CatDef[] CATS =
        {
            new CatDef { key = "workers", name = "Workers", who = "Wicklings, Grubs", rules = new[] {
                new RuleDef { key = "attacked", label = "When attacked", def = "keep", help = "What workers do when something hits them.",
                    opts = new[] { ("keep", "Keep working"), ("flee", "Run to the nearest drop-off, then go back to work"), ("fight", "Fight back, then go back to work") } },
                new RuleDef { key = "idle", label = "When a job ends", def = "gather", help = "After finishing a building or when newly trained without a rally point.",
                    opts = new[] { ("gather", "Gather from the nearest forest"), ("wait", "Wait for orders") } },
                new RuleDef { key = "repair", label = "Damaged buildings nearby", def = "near", help = "Idle or gathering workers repair your buildings within 8 tiles (costs a trickle of timber).",
                    opts = new[] { ("near", "Repair them"), ("off", "Ignore them") } },
                unsafe_ } },
            new CatDef { key = "infantry", name = "Infantry", who = "Melee soldiers and heavies", rules = new[] { chase, lowhp, unsafe_ } },
            new CatDef { key = "ranged", name = "Ranged", who = "Archers, spitters and heroes", rules = new[] { chase, lowhp, unsafe_ } },
            new CatDef { key = "bearers", name = "Bearers & formations", who = "Porters, Lightbearers, Carriers, Shroudbearers, and any formation (Lantern Skiffs and Eelriders lead ships)", rules = new[] {
                new RuleDef { key = "fmode", label = "New formations start in", def = "hold", help = "Hold the Light: followers only fight from inside the light. Engage: followers chase a little way out. Change it per formation with [M].",
                    opts = new[] { ("hold", "Hold the Light"), ("engage", "Engage") } },
                new RuleDef { key = "leaderDies", label = "When the bearer dies", def = "retreat", help = "What a formation does when it loses its bearer.",
                    opts = new[] { ("retreat", "Run to the nearest light"), ("join", "Join another bearer nearby"), ("hold", "Hold position") } },
                new RuleDef { key = "autoShield", label = "Shield dome", def = "danger", help = "Lightbearers and Shroudbearers can raise their dome on their own.",
                    opts = new[] { ("danger", "Raise it automatically when outnumbered"), ("off", "Only when I press D") } },
                lowhp } },
            new CatDef { key = "siege", name = "Siege", who = "Mortars, catapults, colossi", rules = new[] { chase, lowhp, unsafe_ } },
            new CatDef { key = "ships", name = "Ships", who = "All sea units", rules = new[] { chase, lowhp } },
            new CatDef { key = "air", name = "Air", who = "All fliers", rules = new[] { chase, lowhp } },
        };

        public static string CatOf(UnitDef u)
        {
            if (u.worker) return "workers";
            if (u.domain == Domain.Sea) return "ships";
            if (u.bearer) return "bearers";
            if (u.domain == Domain.Air) return "air";
            if (u.attack != null && u.attack.type == "siege") return "siege";
            if (u.attack != null && u.attack.range >= 2) return "ranged";
            return "infantry";
        }

        public static Dictionary<string, Dictionary<string, string>> DefaultRules()
        {
            var r = new Dictionary<string, Dictionary<string, string>>();
            foreach (var c in CATS) { r[c.key] = new(); foreach (var d in c.rules) r[c.key][d.key] = d.def; }
            return r;
        }
    }
}
