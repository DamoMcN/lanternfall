# Roadmap

Headings are columns, bullets are cards. `[[name]]` opens `briefs/name.md`.
Move cards as work starts and ships; log the reason in PROJECT-LOG.md.

## Doing

## Waiting for review
- Flat map fix: Basic graphics keeps hills and cliff walls (WebGL), warning when WebGL can't start
- Hide combat effects (arrows, impacts, glows) on unseen tiles (PR open)
- Snuffed buildings lose their glow (lit-looking but dark) (PR open)
- Rival HQs seen from afar: enemy HQ within 50 tiles of any of your units shows as a glowing last-seen spot (PR open, Tester pending)
- Missing resources shown in red in cost tooltips (incl. Pop) and in the error toast (PR open, Tester pending)
- Save and load: pause menu Save/Load (3 slots), main menu Load game, autosave every 5 min (PR open, Tester pending)
- Idle workers circle (under squads) + Workers tab in the outliner with job crews and per-worker pins
- Townsfolk everywhere: farm farmers, storehouse porters, more people at comfort buildings and infirmary, errands into comfort buildings and the HQ (PR open, Tester pending)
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
- v0.5.2 (2026-12-23): cancelled building sites leave the ground as it was; no drawn smoke/beam lines on building art; rocks and trees in front of a building draw over it
- v0.5.2: enemy bases frozen as last seen (no live intel), allies share vision
- v0.5.2: Pitchthrower and Hunters' Lodge (archers moved there), buildings burn, B = burn with Pitchthrowers selected
- v0.5.2: defeat = losing all your HQs (2 min grace to rebuild, countdown, minimap marks); lighthouse/shrine bonuses for players 3 and 4; AI army recall needs a real threat
- v0.5.2: right-side outliner (icon rail, towns with building drop-downs, squads, needs attention, production, heroes, alerts, enemy towns seen)
- v0.5.2: one fixed building card right of centre with Train/Upgrades/Info tabs (floating windows removed)
- v0.5.2: dark threat step 1: per-player raid clocks from unseen dark tiles, heat, calm/uneasy/hunted meter
- v0.5.2: dark roster first batch: Watcher (can't be killed, reports weak lamps), Mauler A (relic guard), Crawler A/B (swarm), ink-melt deaths. Supersedes the Lurkling (PR 54, closed)
- v0.5.2: metal no longer at start bases; AI scouts, saves, settles a vein with a new HQ and builds a Mine (settles in most large-map games, rarely on small maps)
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

- v0.5.3 (2026-12-23, PR 60 incl. PR 59): Smotherer darkness: creeping patches from late raids that dim lamps; units standing in them and flares burn them back; AI sends up to 8 idle fighters; HQs only dim to half
- v0.5.3: rest of dark roster art and units in the code (Mauler B/C, Crawler C, Smotherer flyer, Colossus A/B/C, Imitator), NOT spawned yet; spawn rules after Damon tests them
- v0.5.4 (2026-12-24, PRs 62-65): Watch Captain hero (replaces Sister Cinder) and take-three Watch units: Longbowman, Fire-arrow Man, Flintlock Rifleman (Lodge), Watchman, Trapper with harpoon pull (Barracks)
- v0.5.4: Maulers and Crawlers drawn smaller (Watcher unchanged)
- v0.5.4: cliffs are real vertical rock walls (shelves either side, rock texture, shading, no outline); ground mesh lifts correctly when the camera turns
- v0.5.4: no raid warnings at all; a Watcher standing at your edge is the only clue, and every Watcher brings a pack (from minute 5); Watchers never on the minimap; mood follows threat only
- v0.5.5 (2026-12-25, PRs 67-70): idle workers circle under the squads and a Workers tab with job crews (set counts per job, auto-refill, 'least stockpiled' default)
- v0.5.5: slower dark pacing (raid gap 10 -> 5 min, first raid at minute 10-12, events from minute 7 and 4-6 min apart)
- v0.5.5: the Watcher clue stands on the raid's side, in sight of the building the pack is heading for
- v0.5.5: townsfolk for farms and storehouses, more at comfort buildings, errands into comfort buildings and the HQ; stuck townsfolk fixed
- v0.5.5 (PR 71): hover a resource to see where it comes from and goes, per second (gathering, camps, lighthouses, spending, repairs, rewards, waste at full storage; food: farms vs who eats)
- v0.5.6 (2026-12-25, PRs 72-73): save and load games (3 slots + autosave every 5 min, pause menu and main menu; saves from another build warn first); right-click the idle-worker circle to cycle through idle workers
- v0.5.7 (2026-12-26, PRs 74-78): Basic graphics keeps hills and cliff walls (warning if WebGL can't start, no more black map); attack effects hidden in the dark; snuffed buildings lose their glow; Smotherer benched; rival HQ beacons seen from 50 tiles, outliner Known towns with Enemy/Ally; missing resources and Pop shown in red in cost tooltips

