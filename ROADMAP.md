# Roadmap

Headings are columns, bullets are cards. `[[name]]` opens `briefs/name.md`.
Move cards as work starts and ships; log the reason in PROJECT-LOG.md.

## Doing

## Waiting for review
- Cancelled building restores ground and trees (PR open, 2026-12-23)
- Remove drawn smoke and glow lines from building art; rendery animated smoke aligned to its chimney
- Trees/rocks in front of a building draw over its sprite (PR 49)
- Freeze enemy bases as last seen: unseen enemy buildings keep level, upgrades, damage and construction as last seen; unseen kills leave a ghost (branch claude/project-thread-inozry)
- Pitchthrower (fire flasks, B burn a spot) + Hunters' Lodge (archers move there) + buildings that burn [[fire-bomb]]
- Lose-all-HQs defeat rule (2 min grace to rebuild, countdown, minimap marks nearly beaten players' HQs), lighthouse/shrine bonuses for players 3 and 4, AI replaces lost HQs
- Outliner (right side, option B icon rail): towns with rename, squads, needs attention, production, heroes, alerts, known enemy towns; right-click jumps
- Fixed building card (tabs, right of centre) replacing the floating windows; branch claude/project-thread-hm234u
- Elevation: terraced hills + cliffs, high ground (speed, damage, sight, line of fire, morale), lifted drawing and exact clicking (own implementation; GPT build used as reference only)
- Explored-but-unseen land uses the Sandbox Reveal-map look (never-explored stays black)
- CODE-MAP.md: where every system lives, so threads stop rereading the code
- Building windows: each building opens its own floating, draggable window (Stellaris-style), tray of open windows, resources at the top
- Systems build step 1, tactics core: flanking, melee cap 4, line of fire [[systems-build]]
- Systems build step 7, sanity, food and comfort buildings [[systems-build]]
- Systems build steps 6a/6b, economy: HQ levels, Stables, metal, barracks upgrade lines [[systems-build]]
- Systems build step 5, wounded, medics, infirmary [[systems-build]]
- Systems build step 4, lantern modes and stealth [[systems-build]]
- Systems build step 3, morale and routing [[systems-build]]
- Systems build step 2, people basics: names, rename, officers [[systems-build]]
- Ink & Ember art style, first pass (Settings > Art style): 4 units + modular Beacon Hall redrawn, ink-hatched darkness, paper grain
- Ink & Ember: every Watch unit and building hand-drawn; Taken and Candle Saints inked automatically (wax red Saints)
- Combat: units keep fighting after their target dies (big-map enemy lookup fix); squads follow their bearer's attack order
- Map sizes: Large 384 (default), Medium 256, Small 128; bases nearer the centre at random angles
- Squad panel (top left), Shift command chaining with order lines, concept-art portraits, hero renamed to Sister Cinder

## Paused
- Port the game to Unity 6.4 in `unity/` [[unity-port]] (too many tokens; unfinished work on `claude/unity-bearers-port`)
- Pixel-art effects pass and Blender MCP setup for 3D assets

## Next
- Systems build steps 2-7 (people basics, morale, lantern modes, wounded/medics, economy, sanity) [[systems-build]]
- Ink & Ember: Watch buildings redrawn distinct and lamp poles from Damon's sketches (merged, PR 37); HQ tower modules art + sockets built (PR open); module effects pending Damon's numbers; cistern/storehouse storage-limit gameplay still to do. Redraw the rest of the Taken roster and buildings; modular add-ons for every building (pick add-ons and effects with Damon)
- Ink & Ember: hand-draw the Taken roster and the Candle Saints; modular add-ons for every building (pick add-ons and effects with Damon)
- Steam build: achievements, cloud saves, signed installer (near the end)
- AI learns to use firebreaks
- Balance pass: Watch vs Candle Saints win rates and swarm pressure across all three difficulties
- Candle Saints: their own roster art and units (now a recoloured Watch)
- Swarm: its own creature design (the Angler is a placeholder)

## Backlog
- Map generation overhaul (Damon, 2026-12-23: needs a lot of work). AI should also mine metal after settling it.
- Faction grudges: some factions hate others and target them more (hook exists: `GRUDGES` in ai.ts); needs faction personalities first
- AI diplomacy / temporary pacts in free-for-all
- Farmers as townsfolk / food redesign (waiting on Damon's food decision)
- AI builds Lumber Camp / Rendery / Mine
- Rocky badlands biome with metal, Outposts, charcoal faction (Damon's idea, later)
- Map look: animated water, ground detail; better terrain (cliffs, chokepoints); last swarm holes to caves
- Campaign: one persistent map across ~4 regions [[campaign]]

## Done
- v0.5.1: units can walk across the empty corners of big building footprints (no more detours round invisible squares)
- v0.5.1: Unit unsticking: walkers slide past each other in narrow lanes, idle units step aside, shared path corners, regrowth can't trap workers; late-game units no longer ignore orders (route budget shared fairly)
- v0.5.1: Pause menu (Esc: Resume, Settings, Quit with confirm) + Pause key freeze with PAUSED banner (v0.5.1)
- v0.5.1: lamp posts shrunk (grow per level I-III), level I builds in 1.5 s, glow kept in proportion
- Merged 2026-12-21 (PR 35): smarter AI targeting in free-for-all: weakest/threat/revenge/opportunism scoring instead of nearest
- Merged 2026-12-21 (PRs 32-34): resource buildings + townsfolk + officer torches; cottage levels (hovel, two-family house, communal longhouse); 1-3 AI opponents with free-for-all or 2v2 teams
- Ink & Ember art style, first pass (PR 14): Settings > Art style, 4 units + modular Beacon Hall hand-inked, ink-hatched darkness, paper grain
- Dark threats: swarm caves and holes (Angler placeholder), 3-minute Blood Moon, Taken as a small AI faction in pits, snatchers that follow light, Kitelight decoys, Candle Saints stand-in rival, flare spares light factions
- Explore command with a drag-a-box border
- Lantern Scout: fast HQ unit with a big light, works alone (from Damon's sketch)
- Sandbox test mode (Skirmish mutator), smooth unit movement, doubled unit health, softer heroes, shared crowd glow
- Pixel-art battle effects (PR 2) closed by Damon: didn't fit the smooth PixiJS look and clashed with v0.1
- v0.1 released (tag `v0.1`): PixiJS renderer, desktop .exe, floating-plates HUD and minimal menus, GPU sprites, storm and fog weather, Lady Wick leads formations
- Light bearers, formations, Behaviour tab, building upgrades; The Last Watch vs the Taken and snatchers (PRs 3 and 4, merged with v0.1)
- Design settled (light is territory, two asymmetric factions)
- Wild build chosen as the main game
- Firebreaks (key G)
- Renamed to Lanternfall
- Project log, roadmap and brain files
- Desktop .exe (Electron, fullscreen, GPU) on `claude/pixi-renderer`
- Merged 2026-12-22 (PR 37): distinct Watch building art, Dye Works aerie, lamp pole levels I-III, scale pass, worn-grass ground and soft shadows under buildings (ink style), no team flag on your own buildings
- Merged 2026-12-22 (PRs 36, 38, 39, 40, 41, 42 together, after a combined test): real cliff edges, ramps and smooth ground blending; cached building ground wear; HQ tower levels I-III with top/side module sockets and module effects; storage limits (1000 base, the Oil Cistern is now the Storehouse +1000, HQ Storage Module +500); explored land remembers light faintly and never shows enemy light; inked pines and round oaks; Q/E camera turning with cliff cover.

- Dark threat step 1 (threat clock, dark-tile raids, mood meter): built, awaiting Tester and Damon. Next: Smotherer light-snuffing, Patrol Light Edge with rest rotation, new dark roster.
- Dark roster first batch (Watcher, Mauler A, Crawler A/B) built, PR open for test. Next: Mauler burst speed, Smotherer, Imitator, Colossus A/B/C and Mauler/Crawler variants (branch, not wired into spawns)
