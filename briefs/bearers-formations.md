# Bearers, formations, Behaviour tab, building upgrades

Settled with Damon in a one-question-at-a-time grill on 2026-12-14.

## Bearers (both factions, mirrored)
- **Lantern Porter / Gloom Carrier** (tier 1, barracks/den): cheap, fragile, weak attack, carries light/darkness (radius 4.5). Can lead a formation.
- **Lantern Skiff / Eelrider** (sea, tier 1): the fleet bearers, light/dark 5, light attack. Ships right-clicked onto them follow.
- **Lightbearer / Shroudbearer** (tier 2): tanky (560/580 hp, heavy armour), weak attack, bigger light (6.5). Leads formations. **[D] Aegis / Carapace**: a 6s dome (radius 3.6) that follows the bearer; everyone of that owner inside takes 80% less combat damage. 40s cooldown.

## Formations
- Select units, right-click your bearer (or press J then click it). Followers take ring slots inside the bearer's safe radius (60% of its light radius).
- **M** toggles the formation: *Hold the Light/Dark* (followers only fight from inside) or *Engage* (chase up to ~7 tiles past the ring). **U** releases followers.
- A leading bearer on attack-move pauses while enemies are near so followers can fight (max ~10s, so out-of-reach enemies can't stall it) and never picks fights itself. A formation moves at its slowest follower's pace.
- Bearer dies: default followers run to the nearest strong light (or the nearest own building if none is close). Configurable.

## Behaviour tab (B or the gear button)
Rules per category: Workers, Infantry, Ranged, Bearers & formations, Siege, Ships, Air. Saved in localStorage.
- Workers: when attacked (keep working / flee to drop-off / fight back), when a job ends (gather / wait), damaged buildings nearby (repair / ignore), harmful ground (seek safety / stay).
- Military: chasing (never / short / normal / far), badly hurt (keep fighting / fall back), harmful ground (seek safety / stay).
- Bearers: new formation mode, when the bearer dies (run to light / join another bearer / hold), shield dome (auto when outnumbered / manual), badly hurt.
- The AI uses the same rules, with leaderDies = join and Engage mode on Normal/Hard.

## Buildings
- Square footprints of varied size: HQs 5x5, foundry/ossuary/superweapons 4x4, production 3x3, houses/drop-offs 2x2, lamps and **towers 1x1** (tall, narrow, drawn separately).
- **Levels I-III** (L): +25% hp, +15% light/dark radius, +20% production speed, towers +20% damage and +0.5 range. Level III needs tier 2. Shown as gold/violet pips; Lamplighter level III gets a gold roof.
- **Own upgrades** (K/J), each visible on the building: Hall Ballistae / Gnashing Maws (HQ fires twice as fast), Great Lamp / Deep Shadow (+40% radius), Hearthfire / Swollen Pod (+6 supply), Refinery / Fermenter (+20% oil/ichor delivered), Drill Yard / Blood Pit (new units start with a star), Dry Dock / Tide Pool (heal ships), Kite Winches / Thermals (+20% air speed), Great Bellows / Marrow Vats (+35% build speed), Burning Lens / Venom Barbs (+40% tower damage), Spyglass / Long Spine (+2 range, +3 sight), Sun Capacitor / Endless Hunger (superweapon charges 30% faster).
- **Army research** at the barracks/den (X/C/V): attack +10% x3, armour -8% damage taken x3, ground speed +10% x1. Level n needs tier n.

Code: `src/behaviour.ts` (rules), `src/data.ts` (units, BLDG_UPGS, RESEARCH), `src/game.ts` (doFollow, formationTick, ruleTick, castShield, improveInfo/queueImprove/finishImprove), `src/render.ts` (porter/bearer shapes, drawTower, buildingDecor, drawLevel, shield dome, formation rings), `src/main.ts` (card buttons, Behaviour panel), `src/ai.ts` (bearer production, formUp, improve).
