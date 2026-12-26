# Project log

Append-only. Newest entry at the bottom. Never rewrite or delete an entry; correct it with a new one.

Template:
```
## YYYY-MM-DD: short title
- **Asked:** what Damon asked for
- **Decided:** choices made, and why
- **Shipped:** commits, PRs, builds, links
```

## 2026-12-13: Design the game
- **Asked:** make an RTS game completely by yourself.
- **Decided:** Lanternfall: a dark world where light is territory (build only in light, units in darkness lose health and vision). Lamplighters vs Gloam, both playable and asymmetric. AoE / C&C style base building, angled isometric camera, long matches (40+ min, three tech tiers), Easy/Normal/Hard AI, ground + sea + air units, rock-paper-scissors damage vs armor, side objectives. Skirmish first, campaign later (one big persistent map, earlier bases run by AI allies). Browser (TypeScript + Canvas) so a playable build exists fast; Unity maybe later. Audio generated in code, no asset files.
- **Shipped:** design notes only.

## 2026-12-14: Build 2 "Wild" becomes the main game
- **Asked:** two builds, one to spec and one where Claude "goes crazy" with extras.
- **Decided:** Damon picked Wild as the main game; Build 1 dropped. Extras kept: heroes, superweapons, world events (Blood Eclipse, storm, aurora, fog), spreading wildfire, the Leviathan sea boss at 15:00, veterancy, mutators, announcer, end-of-game stats. Lamplighters got +20% damage in light because the Gloam kept winning AI-vs-AI tests.
- **Shipped:** 819445e, source on main, playable artifact.

## 2026-12-14: Firebreaks
- **Asked:** forests should stay blockers, but fire needs a counter.
- **Decided:** key G, drag a line fire can't cross. Fliers lay the strong version (16 tiles, 22 for tier-3 airships, 20s recharge), heroes a weak one (8 tiles, 50s). Lasts 3 min. Fire spread chance lowered to 0.025. AI doesn't use firebreaks yet.
- **Shipped:** 812ece8, artifact v5.

## 2026-12-14: Rename and Unity port
- **Asked:** call it just "Lanternfall"; port it to Unity.
- **Decided:** "Wild" dropped from all player-facing text (internal folder names keep it). Port to Unity 6.4 in `unity/`, run on Damon's computer "Pavilion".
- **Shipped:** b79d993 (rename). Unity port in progress.

## 2026-12-14: Project log, roadmap and brain
- **Asked:** apply the "agents forget why you built something" tip (two markdown files) to this project and to every future project.
- **Decided:** add BRAIN.md as the single front door, linked from CLAUDE.md and AGENTS.md; PROJECT-LOG.md append-only with asked/decided/shipped; ROADMAP.md as a markdown board with `[[briefs]]`. Backfilled this log from earlier sessions. Skipped the paid "Granular" app the video promotes; plain files in the repo do the same job for any agent. A reusable skill was proposed so new projects get the same setup.
- **Shipped:** this PR.

## 2026-12-16: Unity paused, graphics move to PixiJS
- **Asked:** scrap the 3D version for now because it uses too many tokens; focus on the 2D version and find a nicer way to draw it.
- **Decided:** keep the game in the browser and swap only the drawing to PixiJS (WebGL). It reuses all the game code, so it's cheap, and it gives soft light, fog and room for effects. Godot and Unity 2D were rejected because they need a full rewrite. Step one moves the ground, darkness and lamp glows to the graphics card; units, trees and buildings still use the canvas code, drawn offscreen and uploaded each frame. The unfinished Unity port (bearers, formations, Behaviour panel, building upgrades) was saved to branch `claude/unity-bearers-port`. Damon allowed Claude to merge PRs on this repo; PR 1 (these brain files) was merged.
- **Shipped:** e8deeb8 on `claude/pixi-renderer` (built on PR 4's branch); 9c4ab3e on `claude/unity-bearers-port`.

## 2026-12-16: PixiJS round 2, effects
- **Asked:** "go ham" with what PixiJS can do.
- **Decided:** did the visible wins first (bloom, colour grade, lamp shadows, water, wind, embers) rather than moving units/trees/buildings onto the GPU, because that move changes nothing on screen and costs the most tokens; it stays next on the board for performance. Shadows point away from the nearest Watch lamp (beacons, lamp posts, bearers, captured lighthouses). `?nofx` turns off bloom and grade; `?canvas` turns off the GPU layer.
- **Shipped:** 4b92a57 on `claude/pixi-renderer`.

## 2026-12-16: Desktop game build
- **Asked:** make it an actual game rather than a webpage; do it now rather than at the end.
- **Decided:** use the Electron wrapper that already existed in `desktop/` (added on the PR 3 branch) instead of a new one. It now starts fullscreen, plays sound without a click and ignores the GPU blocklist. Steam hooks, signing and an installer are left for near the end. Also: glow brightness went back and forth with Damon; he wants the hero and beacon bright, so big glows sit between the first and second passes.
- **Shipped:** 49a74a6 on `claude/pixi-renderer`. The packaged exe ran at 60 fps with every effect on Damon's AMD Radeon laptop GPU.

## 2026-12-16: Menus and HUD from the mockups
- **Asked:** bring the UI and menus chosen earlier (for Unity) into the 2D version.
- **Decided:** used the HTML mockups directly. HUD = "A2 floating plates" (round minimap lens, resources tab, selection plate, command grid plate, rounded corners), brass/ember for the Watch and cold grey for the Taken. Main menu = Damon's minimal brief (title top left, Campaign/Skirmish/Settings bottom left, violet Choir mist). Skirmish follows the menu2 mockup with real generated map previews. Campaign shows "coming soon" because there's no campaign mode yet. New Settings screen (sound, announcer, graphics full/light/basic) saved in localStorage.
- **Shipped:** 32804ab on `claude/pixi-renderer`; desktop exe and the PixiJS preview artifact rebuilt.

## 2026-12-16: Game ideas kept out of the repo
- **Asked:** Damon's ideas list should live in the Claude project, not on GitHub.
- **Decided:** removed the Ideas column, its briefs and the idea log entries (an exception to the append-only rule, at Damon's request). The ideas list now lives in the project's files, outside the repo. Ideas only come onto the roadmap when Damon picks one to build.
- **Shipped:** this commit.
## 2026-12-16: Title mist, GPU sprites, weather
- **Asked:** better menu mist (picked mockup C, ground mist); then move units, trees and buildings onto the GPU, then weather. Damon said no day-night cycle.
- **Decided:** upright world objects became Pixi sprites in depth order (cached art as textures; animated one-offs like beasts and objectives get a small per-frame canvas). Flat things stay on the world canvas; building markers (banner, level pips, scaffolding) moved to the top canvas. Weather upgraded on the existing events rather than adding new ones: storm = GPU rain, splashes, wet grade, wind, lightning flash; fog = world-space fog-bank shader lit by lamps.
- **Shipped:** ebff71e (mist), 20394db (sprites; draw time about 25% lower with 250 units), 1ce5fab (weather) on `claude/pixi-renderer`; exe and preview rebuilt.

## 2026-12-16: v0.1
- **Asked:** Lady Wick should lead formations like a light-bearer; then export this build as v0.1 and put it on GitHub.
- **Decided:** Wick gets the bearer flag (Mother Murk left as is, offered). Version set to 0.1 everywhere (menu, package.json, desktop app). `claude/pixi-renderer` merged into main, tagged `v0.1`.
- **Shipped:** v0.1 on main, Windows zip `Lanternfall-v0.1-win64.zip` built locally.

## 2026-12-16: Balance, smooth movement, sandbox
- **Asked:** units die too fast; heroes hit too hard; bunched Brazier Knights blow out to white; horse and boat movement looks rough (wobble, not the flip); a test version with instant spawns.
- **Decided:** every unit's health x2 (`UNIT_HP_MULT`), with the light's heal and the dark's drain scaled to match; hero basic attacks cut about 40%. Lamp-carriers near each other share their glow. Units are drawn between 30 Hz sim steps (they froze every other frame at 60 fps); only foot soldiers sway. Sandbox is a Skirmish mutator, not a separate build, so it ships in the normal game: endless resources, no supply cap, instant training/building/upgrades/research for the player, spawn panel for any unit on any side, reveal map, pause enemy AI, kill/heal selected, max tier.
- **Shipped:** 13ce8ae, cf706a2, bb6b3d3, 379419a, 98b3fc2 and the sandbox commit on main; exe and preview rebuilt. Open question: the Watch lost 10-0 to the Taken in a mid-map test fight.

## 2026-12-16: Lantern Scout
- **Asked:** Damon drew a new unit, the Lantern Scout: trained at the HQ, fast, big light, cannot be used in squads.
- **Decided:** tier 1, Beacon Hall, 45 timber / 35 oil, speed 3.6 (fastest Watch foot unit), light 7 and sight 11, weak blade. "No squads" means it can neither lead a formation (not a bearer) nor follow one (new `solo` flag). Art drawn from his sketch: hooded runner, orange eyes, streaming coat, lantern on a long pole, short blade.
- **Shipped:** on main; exe and preview rebuilt.

## 2026-12-16: Auto-explore with a border
- **Asked:** an auto-explore, where Damon picks a border on the map the unit won't go past.
- **Decided:** new Explore command [E] for any non-worker unit. Drag a box on the map to set the border (click without dragging = whole map). The unit heads for the nearest unexplored ground inside the box, picks a new spot once it's been seen, and wanders inside the box when it's all explored. It doesn't stop to fight. The border shows as a dashed outline while the unit is selected. The Follow button is hidden for solo units like the Lantern Scout.
- **Shipped:** on main; in a 90 s test a scout uncovered a 20x20 box from 60% to 100% and never left it.

## 2026-12-16: Squad panel, Shift chaining, portraits, hero renamed
- **Asked:** a panel of squads next to the hero portrait (bearer + its units = a squad, loose army units grouped together), click a square to open it to the right, ▲/▼ arrows to move a unit to the squad above or below; chain commands with Shift and show a line between each queued order; update the portraits; rename the hero to something that fits the style.
- **Decided:** two mockups (left column vs top right); Damon picked the left column and asked for it higher, so it now starts at the top left with the hero's square first and a "Loose units" square last (always there once you have an army, so a unit can be sent out of its squad). Workers stay on the idle button. Moving a unit into a squad gives it a Follow order on that bearer; moving it to Loose stops it. A hero that can't lead (Mother Murk) takes no units, so no arrows point at her. Shift already queued moves, attacks and building; added gather, repair, patrol (starts from the last queued point), drop-off and joining a bearer, and following a bearer is now replaced rather than queued behind (it never ends). Queued orders draw a dashed line through every stop, coloured by order type; holding Shift shows the line for single orders too. Portraits everywhere (squad panel, selection, build buttons, queues, faction picker) now come from the concept-art sprites the units are drawn with, cropped to head and shoulders, instead of the old drawn icons. Lady Wick is now "Sister Cinder, the Last Flame" (placeholder; internal key stays `wick`). In sandbox mode the panel shifts right of the sandbox tools.
- **Shipped:** branch `claude/project-thread-ppugb4`, PR below.

## 2026-12-16: Softer Shift order lines
- **Asked:** make the queued-order lines blend in more.
- **Decided:** one dotted trail per squad or per group ordered together (averaged), instead of one per unit; muted lamp-lit colours (cool greys for the Taken) at low opacity; waypoints are small glowing rings lying on the ground instead of bright dots.
- **Shipped:** PR 8.

## 2026-12-16: Units know when they can't reach a spot
- **Asked:** pathing should be better at realising when a location can't be reached.
- **Decided:** the map is split into connected areas of land and of water (rebuilt at most once a second, under 1 ms, so falling trees and new buildings count). A move, attack-move or patrol to a spot in another area, or inside rock or forest, is redirected to the closest spot the unit can reach, for the player and the AI. When a search does run out with no way through, the unit stops at the end of its best path instead of retrying forever. The player sees a small pale ping where the units will stop and "Can't reach there, going as close as they can" (at most every 4 s).
- **Shipped:** PR 8.

## 2026-12-16: Building portraits, production queue cancel and reorder
- **Asked:** fix the UI in Damon's screenshot (Beacon Hall showed a cartoon castle emoji; the hero's train button name was cut off); let him cancel and reorder what a building is making.
- **Decided:** building pictures (selection panel, build buttons, multi-select) now come from the concept-art sprites at the building's level, with the old glyph only while art loads. Command-card labels use the short name before the comma ("Sister Cinder"). Queue: click an item to cancel it (refund), drag it onto another slot to reorder; partial progress stays with the item. Clicks used to get lost because the panel is rebuilt four times a second, so the queue now uses mousedown on the panel and pauses rebuilding during a drag.
- **Shipped:** PR 8.

## 2026-12-16: Scouts slip through forests
- **Asked:** should the Scout move through woods? Damon: yes.
- **Decided:** new `woods` unit flag (Lantern Scout only): its pathing ignores trees, and it moves at half speed on tree tiles so forests aren't a free highway. Other ground units still go round.
- **Shipped:** on main; a scout reached a tile 2 deep inside a forest in 5.5 s while a Lampguard stopped 6.6 tiles short.

## 2026-12-16: Dark threats (swarm, Blood Moon, Taken pits, Candle Saints)
- **Asked:** (enemy AI thread, built outside the repo first, then "export this version, merge it with main") make the Taken a separate, optional-feeling threat on the map; rival becomes a new light faction (Candle Saints); add a swarm dark faction, more prominent than the Taken, coming out of caves and holes; no constant waves, occasional raids and roaming packs; the Blood Eclipse becomes a Blood Moon (no daytime in this world) lasting 3 minutes, when the swarm comes out in force; caves attached to rock faces; snatchers lurk in shadows and follow light, stronger light attracts more, Kitelights get a strong light to lure the Taken; Solar Flare only damages dark things; anglers weak but in massive numbers.
- **Decided:** new `src/dark.ts` runs both dark factions as owner 2 (neutral, hostile to both players). Swarm uses the Drowned Choir angler drawing as a placeholder (Damon: change later). 1 great cave + 7 caves cut into rock faces + 3 open holes; lighting one seals it until the next Blood Moon. Raids target the nearest weak light, never the losing side. Taken: 3 pits far from bases (Grinner/Husk use Taken art via `artAs`), the Tall One at 25 min; killing it seals the pit. Snatches need a snatcher close by, so they're rarer. Candle Saints are the Watch art with a wax-red and bone palette (`'S'` in sprites.ts) until they get their own roster; both sides play Watch rules, so the Taken side is no longer playable. Kitelight light 7 -> 10. Parked in ideas (project files): AI using light bearers, better snatchers, remaining holes to caves.
- **Shipped:** this commit on main; 18-minute AI-vs-AI sim on merged main ran with no errors (peak ~180 anglers in the Blood Moon).

## 2026-12-16: Bigger maps (Large 384x384, Small kept as an option)
- **Asked:** (map thread) make the map much bigger, about 3x. Then: with only 2 sides, put the bases closer to the centre and not always in corners. Keep the small map as a Skirmish option.
- **Decided:** Large = 384x384 (3x each way, 9x the area) and is the default; Small = the old 128x128 with its old corner starts. `N` is now set per game (`setMapSize`, Map size buttons above the map grid). On Large, each base sits 70-95 tiles from the centre at a random angle (kept off the strait diagonal), so bases are 140-190 tiles apart instead of ~420 corner to corner. Large maps also get a wide extra noise layer, more rivers and lakes, the old objective set stretched plus ~22 extra mirrored objectives, ~18 swarm caves/holes and 6 Taken pits. Dock creeks go to the nearest big water instead of the biggest (which could be across the map). Pathfinding was 5x slower on the big map, mostly the heap: rewrote it on typed arrays and long searches weight the heuristic (1.6), now ~20x cheaper; a 30-min AI-vs-AI game costs about 2x the old small map. Zoom out goes to 0.3 (was 0.4). More than 2 sides (3-4 AIs) discussed: bigger job, for later.
- **Shipped:** PR on `claude/project-thread-vdfv6u`. 20-min AI-vs-AI on Large: both AIs attack across the map from ~8 min, no errors.

## 2026-12-16: Medium map size, Pixi texture warning
- **Asked:** a middle size between Small and Large; fix the console warning "PixiJS [BindGroup] a 'textureSource' was destroyed while still bound to a shader".
- **Decided:** Medium = 256x256; bases sit 47-63 tiles from the centre (scaled by map size), so about 95-125 apart, and it gets half of Large's extra objectives. The warning came from per-frame canvases (beasts, shrines, lighthouse) whose textures were destroyed while hidden pooled sprites still held them; those sprites now drop the texture first (`Gpu.freeTex`).
- **Shipped:** PR on `claude/project-thread-vdfv6u`. 12-min AI-vs-AI on Medium: kills 23/64, no errors; no texture warnings while panning across objectives.

## 2026-12-16: Units keep fighting; squads follow their bearer's attack
- **Asked:** (combat thread) units stand still after the unit they were ordered to attack dies; selecting a squad's lightbearer and ordering an attack should send the whole squad.
- **Decided:** Root cause of "standing still": the spatial lookup (`near`) used a fixed 16x16 grid of 8-tile buckets, so on Medium/Large maps any query past tile ~128 found nothing. Idle and attack-moving units there never spotted enemies, and unit separation crammed everything into the edge buckets. Buckets now cover the whole map (`BN = ceil(N/8)`). Also: when an attack target dies (or vanishes) with nothing queued, the unit attack-moves to where it was last seen and picks the next enemy. Attacking with a bearer gives its followers a `focus` target: they stay in the squad (order stays `follow`), chase that target, then go back to their slots. Attack orders on squad members themselves also focus instead of pulling them out of the squad (Shift-queued orders still do).
- **Shipped:** PR on `claude/project-thread-h7bvxj`. Scripted test on Large: 3 knights kill a group of 3 after one attack order; bearer attack sends all 3 followers, they kill both targets and stay in the squad. 12-min AI-vs-AI sim, no errors.

## 2026-12-20: Ink & Ember art style (first pass)
- **Asked:** lean the art towards a Don't Starve-like look; the horror of those games fits. Then: keep it vibrant, grass shouldn't be grey. Then: "first pass now". Also asked how to do modular buildings whose add-ons show on the building.
- **Decided:** an original style, "Ink & Ember": wobbly near-black ink outlines on everything, hatching instead of gradients, storybook-wrong proportions (stick legs, long faces, leaning patched buildings), vivid colour inside the light (green grass, flowers, mustard oilskins, slate roofs), and the dark drawn as scribbled ink hatching that light burns back. No Don't Starve characters or assets. Mockups first (canvas https://claude.ai/artifact/Fs5ni9TbrkHaiZxfYFv9RT, generators in the project files under concept-art/ink-ember/); Damon loved v2. Modular buildings: a core that changes per level plus sockets (tower top, tower side, back yard, wing, front yard), one add-on per socket, composited into one cached sprite; mocked up on the same canvas. First pass in the game is a Settings option (Art style: Ink & Ember / Classic, default Ink & Ember) so the old look stays one click away while the rest of the roster is redrawn. Candle Saints keep the classic art for now so they still look different from your Watch.
- **Shipped:** `src/art/ink.js` (Lampguard, Lightbearer, Sister Cinder, Grinner/shade, and the Beacon Hall built from parts: Levels I-III look clearly different and Hall Ballistae shows as a ballista deck on the tower); `sprites.ts` picks ink art when the style is on (sprite ids include level and add-ons); darkness shader draws broken ink hatching at the edge of the light; colour grade adds a fixed paper grain; brighter grass with ink ticks and small flowers; trees and rocks get an ink outline and livelier greens. Branch `claude/project-thread-5nijg4`, PR below.

## 2026-12-20: Tactics core (systems build, step 1 of 7)
- **Asked:** (Damon, via the Systems thread design doc) build what was agreed: simple flanking, melee cap with bodies blocking, line of fire for ranged.
- **Decided:** Flanking: a hit from the side does x1.25, from behind x1.5 (front 1.0), judged from the target's last heading (units already turn instantly, so no turn speed). Each flank also adds to `flankMorale` on the target and sets `flankedT`; they do nothing yet and are the hook for per-squad morale (step 3). Melee cap: 4 attackers per target (`MELEE_CAP`); extra melee units pick another enemy with room, or wait just outside. Line of fire: arrows, bolts, spit and firebolts are blocked by rock, buildings, and 2 tree tiles in a row (1 tree is thin cover); shells, skulls, bombs and flames arc and ignore it, air ignores it, own troops never block; no friendly fire. A shooter with a blocked line steps closer instead of firing.
- **Shipped:** PR on `claude/systems-tactics-core`. Test: 10 Lampguards on one target, max 4 in contact (was 10); flank multipliers 1 / 1.25 / 1.5 front/side/back; 8-min AI-vs-AI sim on the small map, no errors.

## 2026-12-20: People basics (systems build, step 2 of 7)
- **Asked:** names that can be renamed, ranks to 3, promotion to officer at rank 3, officers lead squads alongside or without a bearer.
- **Decided:** Ranks 1-3 already existed (XP from kills at 2 / 6 / 14), so no new rank system. Every player unit except heroes gets a generated name at spawn (from a counter, not the game RNG, so seeds stay reproducible); the selection panel has Rename. At rank 3 the panel offers "Promote to officer" (the player's choice, ground fighters only, not workers/heroes/scouts/bearers): +20% max HP, +10% damage, shown in the panel title. An officer counts as a squad leader everywhere a bearer does (right-click it with units selected to form up, Shift-orders, leaderDies rule), with no light of its own, so a squad with an officer plus a bearer works as two leaders; officers lead squads of any size, and followers deal +10% damage while following one. The selection panel no longer rebuilds each tick when nothing changed, so its buttons are clickable.
- **Not done yet:** officer art/outfit (art thread), AI never promotes, rank-based visible pieces.
- **Shipped:** PR on `claude/systems-people` (stacked on the tactics PR).
## 2026-12-20: Ink & Ember for the whole roster (automatic inking)
- **Asked:** after the first pass (PR 14, merged), "merge, then ink the rest".
- **Decided:** hand-redrawing ~45 more drawings would take many sessions, so every Watch, Candle Saints and Taken drawing that has no hand-inked version is now inked automatically when the style is on: Ink & Ember palette (brown timber, steel, rust, bone; Saints in wax red), a thick wobbly ink outline around the silhouette and every filled shape, and hatching on the shadow side; the Taken get a scribblier wobble and stay black. The five hand-drawn ones (Lampguard, Lightbearer, Sister Cinder, Grinner, Beacon Hall) still win. Candle Saints now get the inked look too, in wax red, so they stay distinct. Hand-redrawing more units (proportions, faces) can follow one by one.
- **Shipped:** `sprites.ts` (`autoInk`, ink palettes, filters); branch `claude/project-thread-5nijg4`, PR below.

## 2026-12-20: Whole Watch roster hand-drawn in Ink & Ember
- **Asked:** "just do all of the Watch's units and buildings for now" (hand-drawn, not just the automatic inking).
- **Decided:** one shared spindly Watch figure (slouch hat, hood or bucket helm) reused across units so the roster reads as one people; mustard oilskins, red hat bands, slate roofs, timber and dark stone; every light source is an amber cage lantern or flame. Lamp Post and Watchtower I-III each look clearly different. The Taken and Candle Saints keep the automatic inking for now.
- **Shipped:** 12 units (Wickling, Glassbow, Brazier Knight, Lantern Scout, Porter, Sunmortar, Colossus, Dawnbringer, Skiff, Ironclad, Kitelight, Flarewing) and 9 buildings (Lamp Post I-III, Watchtower I-III, Barracks, Cottage, Cistern, Dockyard, Aerie, Foundry, Sunforge) in `src/art/ink.js` (generated from concept-art/ink-ember/watch2.mjs in the project files). PR 15.

## 2026-12-20 02:15 · Ink & Ember: Watch hero + defensive watchtowers
- Asked: Damon said Sister Cinder no longer looked like part of the Watch, and that watchtowers should look bigger and like real (not too advanced) defences.
- Decided: Cinder redrawn in Watch kit (mustard oilskin, slouch hat with red band and a candle in it, crimson stole with amber stitching, iron pauldron, sword, tall lantern staff) instead of the dark candle-crowned robe that read as Candle Saints. Watchtowers redrawn: I = timber frame with ladder, merlon parapet and stake rows; II = plank-clad tower with arrow slits, hoarding, slate roof and palisade flanks; III = stone base with gate, timber upper, bigger roof, banner and a mounted crossbow. Drawn 40% larger in ink mode (render.ts drawBldgArt).
- Shipped: on PR #15 (concept-art/ink-ember/watch2.mjs regenerated into src/art/ink.js).

## 2026-12-20 02:30 · Ink & Ember: witch-hunter Sister Cinder
- Asked: Damon wanted the hero in a witch-hunter style like the other units; said "much better!" to the sketch and that Ink & Ember is the style from here on.
- Shipped: Cinder redrawn (tall buckled hat, dark long coat, mustard capelet, red bandolier with vials and stakes, crossbow, lantern on a hooked staff). On PR #15.

## 2026-12-20 23:40 · Explored dark land looks like Sandbox "Reveal map"
- **Asked:** Damon sent a Sandbox screenshot (Reveal map on) and wanted explored land that is currently dark or unseen to look like that.
- **Decided:** Reveal map just marks every tile as seen, so the look is the "seen but dark" darkness alpha (cap 0.62 for the Watch). Explored-but-unseen land now uses that same cap instead of the heavier old fade. Never-explored ground stays fully black. This is not the cancelled bone-ink map memory.
- **Shipped:** one-line change in `Renderer.updateOverlays` (`src/render.ts`), dist rebuilt. Branch `claude/project-thread-pqgv55`.
## 2026-12-20: Morale, routing and Rally (systems build, step 3 of 7)
- **Asked:** morale per squad (nudged by officers and traits), individuals can still bolt, routers vary (desert / follow squad to camp / go to base), slow recovery, officer Rally.
- **Decided:** every non-worker player or AI unit has morale 0-100 (start 70) and a hidden `nerve` 0.75-1.25 that scales how hard bad news hits. A squad's morale lives on its leader; lone units carry their own. Drains: flank hits (the step 1 counter, 4 each), a friend dying within 8 tiles (3, officer 8), being outnumbered 1.5:1 nearby, standing in the dark, HP under 30%. Recovery: 2/s when no enemy is near, +1/s with an officer. Below 25 the unit is "shaken" (-20% damage). At 20 or less the whole squad breaks, and each member rolls: ~15% desert for good (gone after 6s, rank and a nearby officer lower the odds), ~40% run with the squad to the nearest building, ~45% go back to base. Runners can't fight for ~8s, then calm at morale 35. A single badly hurt frightened soldier can bolt alone. An officer holds his ground (never routs) and keeps the squad steadier. Rally (R, officer only, 45s): morale to 70 for everyone near, recalls runners. Selection panel shows Morale for your own units.
- **Not done:** no morale visuals beyond floating text (lantern flicker, formation drift are for the art pass); no AI use of Rally.
- **Shipped:** PR on `claude/systems-morale` (stacked on the people PR). Scripted tests: a squad at morale 10 breaks into base/camp/desert mixes, one deserter gone after 12s; Rally restores morale 70 and stops a rout; 8-min AI-vs-AI sim, no errors.

## 2026-12-20: Lantern modes and stealth (systems build, step 4 of 7)
- **Asked:** three lantern modes (Open / Hooded / Out) and the agreed stealth rules, same rules for the AI.
- **Decided:** Lantern carriers (the units that stamp light: Lightbearer-type units, the Scout, heroes) get a mode, cycled with K or the command card, default Open. Open = full light. Hooded = 40% radius and a smaller glow. Out = no light at all, so the normal dark rules apply (health drain, snatchers); it only hides you while you stand in the dark. Stealth: a unit of either side standing in the dark (light under 0.25) is only spotted by enemies within 3 tiles (Scouts 4.5), or for 4s after it attacks; in any light it is seen as before. For the player this hides the unit and its health bar and stops your units auto-targeting it (`hid`, recomputed every 0.2s); for the AI it is the same check inside target finding (`spots`). Enemy lantern units in unexplored fog show as a faint amber glow (Open bigger, Hooded smaller, Out none), no count. Buildings are always seen. Air units and the dark factions are not affected.
- **Not done:** the AI never uses lantern modes; no rule for hooded units being spotted at a distance beyond their light; glow through fog only in the world view, not the minimap.
- **Shipped:** PR on `claude/systems-lantern` (stacked on the morale PR). Scripted: scout light Open 0.90, Hooded 0.19, Out 0; enemy in the dark 6 tiles away is hidden and not spotted, spotted at 2 tiles and while revealed; 8-min AI-vs-AI sim, no errors.

## 2026-12-20: Lantern modes review fixes
- Stealth now applies to Lamplighter (light faction) units only; the Gloam keep the old rules (they are creatures of the dark). Clicking no longer selects or attacks hidden enemies. The fog glow is snapped to a 6-tile grid so a lone scout is not pinpointed.

## 2026-12-20: Wounded, medics, infirmary (systems build, step 5 of 7)
- **Asked:** at 0 HP units usually go down (sometimes die outright), medics are dedicated wounded-carriers, an infirmary heals them, they die if left too long.
- **Decided:** New Lamplighter building Infirmary (3x3, 140 timber 40 oil, trains Lamp Medics) and unit Lamp Medic (no attack, fast). When a Lamplighter ground soldier (not hero, worker, summon or medic) would die and its side owns a built Infirmary, 70% of the time it goes down instead: 1 HP, helpless, lying down on screen, 90s to bleed out. Siege, fire, darkness and light damage kill outright, and enemies only finish the fallen when nothing else is in reach (any hit kills a downed unit). Idle medics find the nearest downed friend within 40 tiles by themselves, carry them to the nearest Infirmary, and they heal inside for 20s, coming out at 75% HP and 40 morale. The fallen take no darkness damage (the bleed-out timer replaces it). Without an Infirmary nobody goes down, so there is no pointless lingering. Gloam units still die outright; the AI has no Infirmary yet so its units die outright too.
- **Not done:** no art for Infirmary/Medic (they use the generic drawing until the art thread draws them), no infirmary capacity limit, no sanity treatment yet (step 7), AI does not build Infirmaries or medics, field camps are parked.
- **Shipped:** PR on `claude/systems-wounded` (stacked on the lantern PR). Scripted: 10 soldiers killed by blades -> 6-8 go down, rest die; siege kills outright; no infirmary -> dies; one medic carried and healed 2 of 6 downed within 60s (the others bled out), healed units came back at 75% HP; 8-min AI-vs-AI sim, no errors.

## 2026-12-20: Wounded review fixes
- Attackers drop a downed target for an upright one if any is in reach; damage and splash skip units that are being carried or healing; a patient whose Infirmary is destroyed comes out beside the ruins at 30% HP; any order to a medic cancels its errand and drops the patient.

## 2026-12-20: HQ levels, cottage housing, Stables (systems build, step 6a of 7)
- **Asked:** tiers become HQ levels, cottages house half (+5), the Brazier Knight leaves the barracks for a Stables. (Metal, barracks upgrade lines and farms follow in 6b / 7.)
- **Decided:** `player.tier` stays the single progression number everywhere (building and unit gates), but it is now the HQ's level: the old Advance button is "Level II: Kindled" / "Level III: Radiant", finishing it sets the HQ's building level to match (and the same +25% HP a level gives), and the HQ's separate Level button is gone, so there is one upgrade path (Beacon Hall art already shows levels I-III). Cottage +10 supply becomes +5 and its Hearthfire upgrade +6 becomes +3 (same ratio). New Lamplighter building Stables (tier 2, 180 timber 40 oil) trains the Brazier Knight; barracks no longer do. The AI builds a Stables at tier 2. Gloam side unchanged (the Brute stays in the Den) until Damon says otherwise.
- **Not done:** metal, barracks upgrade lines (6b); farms and food (with sanity, step 7); Stables has no art yet.
- **Shipped:** PR on `claude/systems-economy` (stacked on the wounded PR). Scripted: HQ level goes 1 to 2 with the tier, cottage gives 5 supply, HQ Level button hidden; 14-min AI-vs-AI sim: AI builds Stables and reaches tier 2, no errors.

## 2026-12-20: Metal and barracks upgrade lines (systems build, step 6b of 7)
- **Asked:** a new resource, metal, for later units; metal upgrades an existing unit INTO a new named unit (keeps name and rank); barracks upgrades unlock level 2 and 3 forms (coordinator's suggested lines: Lampguard > Warden > Lantern Knight, Glassbow > Lensbow > Arbalester, Porter > Wickrunner > Hearth Porter, Lightbearer > Lighthold > Lampfather).
- **Decided:** Metal is mined by workers like oil: Metal Veins (grey rock outcrops, 1800 near each base, 2500 out on the map in mirrored pairs placed with their own random stream so old seeds keep their layouts). Each base gets one vein on open ground with a cleared walkway back to the HQ so groves cannot wall workers out. Any drop-off takes metal; HUD shows Metal. Costs now have an optional `m`. Barracks get two upgrades: Veteran Lines (150 timber, 100 oil, 40 metal) unlocks level 2 forms, Master Lines (needs Veteran Lines, tier 2) unlocks level 3. With a line researched, selected units show an Upgrade button (key T): the person is turned into the next form on the spot, paying that form's upgrade cost (metal 20-90) per unit; name, rank, morale and health share carry over (+10% heal). The new forms are not trainable. Stats are first guesses: Warden 200 HP/15 dmg, Lantern Knight 320/21 with a lantern, Lensbow 95 HP/13 dmg/range 6.5, Arbalester 150/19/range 7, Wickrunner quicker with light 5.5, Hearth Porter light 7, Lighthold 700 HP with Aegis, Lampfather 900 HP light 9. They reuse their base unit's drawing until the art thread draws them.
- **Not done:** the AI neither mines metal nor upgrades; the Gloam side has no lines; no level 2/3 art; no sound for ore.
- **Shipped:** PR on `claude/systems-metal` (stacked on the economy PR). Scripted: 3 workers mined 240 metal in 90s on small and large maps (8 large maps in a row, after the walkway fix); Veteran Lines unlock a Warden upgrade that keeps name and rank; Master Lines blocked without Veteran Lines; 8-min Light and 6-min Gloam AI sims, no errors.

## 2026-12-20: Metal PR review fixes
- The level 3 Lampguard form is named Witchbreaker (key `witchbreaker`), not Lantern Knight: the art thread decided the Watch are crude witch hunters, not knights. It reuses the Lampguard drawing for now. Barracks upgrade hotkeys are K, J and G; a worker carrying metal reads "Metal"; the Upgrade button handles one unit kind at a time and shows the summed price; the Metal counter is hidden for the Gloam.
- Metal veins: each base's vein is now chosen only if a land route (not crossing water or rock) leads to the HQ, and that route is cleared of trees. A test on 12 small and 8 large random maps found no vein workers could not reach (before this, about 1 in 6 small maps had a vein cut off by water).

## 2026-12-20: Sanity, food and comfort (systems build, step 7 of 7)
- **Asked:** everyone (workers too) has sanity; the base drains it in proportion to its size; comfort buildings, different per faction, only help people nearby; zero sanity gives a breakdown, a lasting trait, or loss to the dark; food comes from farming; the infirmary treats bad sanity.
- **Decided:** Lamplighters only for now (the Gloam have no sanity, food or comfort yet). Each person has `san` 0-100 (start 80; heroes and medics have none). Drains per second, all multiplied by (1 + population/60): crowding above 92% of the supply cap (0.03), hunger when food is 0 (0.35), standing in the dark (0.12 with an ally within 4 tiles, 0.3 alone, doubled by "fears the dark", x1.5 with the lantern Out), working at the edge of the light (workers, 0.08), the Blood Moon (0.12), within 8 tiles of a Taken (0.8). One-off shocks: a friend dying within 8 tiles (2.5, officer 6), a snatch (5). Comfort restores, only within range and stacking up to 3.2/s: Hearth Tavern (+1.5, 9 tiles), Lamp Chapel (+1.0, 7 tiles), Hearth Hall (tier 2, +2.2, 12 tiles), Infirmary (+0.8, 6 tiles). Food: Lantern Farm +0.45/s, each person eats 0.03/s, start stock 150; the HUD shows Food, rate and average Mood. At zero sanity: 10% (35% for someone with two scars) lost to the dark (vanishes; about half of those become a Taken husk), otherwise a 12s breakdown (freeze, wander or flee to light), 60% of them leaving a lasting trait (fears the dark, or jumpy: drains faster and -nerve). Sanity resets to 35 after a breakdown. The AI builds farms and taverns/chapels and also gets some free food while it learns to farm.
- **Not done:** no breakdown art or sound; no hidden warning signs (parked); Saboteur/Murderer (parked); the Gloam side; Inquisitor.
- **Shipped:** PR on `claude/systems-sanity` (stacked on the metal PR). Scripted: a farm turns food from -0.21/s to +0.24/s; a person next to a Tavern climbs 20 to 47 in 20s while one far away falls 20 to 13; 30 people at zero sanity gave 25 breakdowns (all three kinds), 13 scars and 5 lost; zero food drains sanity; a 15-min AI-vs-AI sim ran with no errors and both AIs kept growing.

### 2026-12-20 Sanity review fixes (PR 23)
- Asked: coordinator review of step 7.
- Decided: breakdowns save and restore the person's order and queue; frozen people take no player orders; comfort buildings and farms are counted once per sanity tick; AI food floor removed (the AI builds farms); new drains for base under attack (raidT, 8s after a building or worker is hit) and for low oil (<25, stands in for lamps going out; there is no lamp fuel system yet); drain already scales with population.
- Shipped: fixes on claude/systems-sanity.

## 2026-12-20 11:45 · Ink & Ember art for the level 2/3 Watch units
- Asked: Damon OK'd adding the tier mockups (https://claude.ai/artifact/EqXmYyxkeCdBYgGb2QjjgW) to the game; he will draw his own changes later.
- Decided: the Watch are a crude witch-hunter order, not knights (see the art direction notes). Hand-inked art added for Warden, Witchbreaker, Lensbow, Arbalester, Wickrunner, Hearth Porter, Lighthold and Lampfather, keyed to the unit keys from the metal/upgrade-lines work. In ink mode the hand art wins over the UP_ART fallback; classic mode still reuses the base drawings.
- Shipped: stacked on claude/systems-sanity (src/art/ink.js regenerated from concept-art/ink-ember/mkink.mjs + tiers.part.js, small change in sprites.ts artFor).

## 2026-12-20 11:50 · Ink & Ember art for the new systems buildings
- Asked: Damon approved the new-building mockups (https://claude.ai/artifact/SNEeEY6ukF241o8RywY6xW) "for now"; he expects to redo them later.
- Shipped: hand art for Stables, Infirmary, Lantern Farm, Hearth Tavern, Lamp Chapel and Hearth Hall in src/art/ink.js (from concept-art/ink-ember/bld.part.js). The metal vein drawing exists on the sheet only; resource nodes still use their old drawing.
### 2026-12-20 Command card tabs, train from anywhere, small-window HUD
- Asked (Damon): category tabs for the buildings, a way to train units without selecting the building, and a HUD that fits small windows (his screenshot showed the card's 4th row cut off).
- Decided: tabs on the command card: Orders / Economy / Military / Defence / Support (workers only) and Train (no selection or units selected). Categories come from building role. Train picks the producer with the shortest queue. The bottom HUD scales down with the window (zoom, min 0.55).
- Shipped: branch claude/systems-ui-tabs, stacked on claude/systems-sanity.

### 2026-12-20 Full-match testing and tuning
- Asked (Damon): test the whole stack, play AI-vs-AI to the end once, keep a testing log, then merge and export if fine.
- Found: with the systems in, full matches stalled (collapsed economy, small armies, endless sanity breakdowns, AI never sending a small army in).
- Decided: halve dark sanity drain, reduce losses to the dark, reset sanity to 50 after a breakdown; AI gets 50 timber if it has no workers; AI attack waves capped and a small army still goes in after 10 minutes. Timber running out on small maps is a separate open issue.
- Shipped: branch claude/systems-tuning (PR 26). Log: /mnt/project-files/testing/2026-12-20-systems-stack-test-log.md.

### 2026-12-20 HQ Common Room
- Asked (Damon): why so many workers struggled with sanity; suggested the HQ gets comfort slots with a weaker built-in comfort building. Later idea (not built): comfort buildings get a capacity, military units prefer some types, workers accept any (recorded in ideas.md).
- Decided: Beacon Hall has a built-in Common Room (1.0 sanity, 10 tiles) and a Hearth Annex add-on (1.6, 13 tiles). Sanity numbers kept soft: the harsh numbers still gave 350 to 430 breakdowns per 30-minute match even with the Common Room.
- Shipped: on claude/systems-tuning (PR 26). Art for the Common Room/Annex on the hall is not drawn yet.

### 2026-12-20 Building windows (Stellaris-style)
- Asked (Damon): each building's UI should open as its own window on screen, like Stellaris, instead of everything sitting in the bottom panel. Mockups first.
- Decided: three layouts mocked up (https://claude.ai/artifact/YQh2m7Ty6c2XfKXrhoNPKB): docked left, floating windows, tabbed side drawer. Damon picked **floating windows**. Clicking one of your buildings opens its window (Train / Upgrades / Info tabs, queue at the bottom); drag by the title bar; several can be open; minimise to a tray under the resources; double-click the title bar to jump to the building; Esc closes the top window; a window remembers its spot per building type. The bottom info panel only shows for units and things you inspect (enemy buildings, resources, map objects). Resources moved to a bar at the top left. Building hotkeys go to the top window only while no units are selected, so unit keys never train by surprise.
- Shipped: branch claude/project-thread-wrbltz, stacked on claude/systems-tuning (PR 26).

### 2026-12-20 Scout auto-explore sweeps the box
- Asked (Damon): the scout on auto explore moved around in odd directions inside the box; make it efficient.
- Found: it picked random spots in the box and went to the nearest unexplored one, so it zigzagged and doubled back.
- Decided: explore now walks a lawnmower sweep (parallel lanes about 1.6x sight apart along the long side, starting at the corner nearest the scout), skips points whose surroundings are already seen, then visits any unexplored leftovers the lanes missed, and once everything is known patrols the sweep. A spot it can't reach is dropped after a timeout.
- Shipped: on claude/project-thread-wrbltz (PR 27). Scripted test in unexplored ground: a 60x30 box went from 93s / 300 tiles walked to 45s / 150; 24x24 and 40x40 about equal to before.

### 2026-12-20 Code map
- Asked (Damon): stop rereading the whole codebase every session.
- Decided: one CODE-MAP.md in the repo root (per system: files, key functions, where tuning numbers live, gotchas), linked from BRAIN.md. Built with grep and targeted reads against the systems stack plus PRs 27 and 28's base. Rule: whoever adds or moves a system updates it in the same PR.
- Shipped: CODE-MAP.md and a BRAIN.md link. FILE-MAP.md is not on this branch yet (still in PR 13), so it has no link to the code map; add one when PR 13 merges. Morale numbers are inline in moraleTick (not in tune); noted in the map.

### 2026-12-21 Merge and export
- Asked (Damon): "merge and export".
- Shipped: PRs 26 (systems 16-25 + tuning + HQ Common Room), 27 (building windows), 29 (CODE-MAP.md) and 28 (explored-land look, merge conflict resolved) merged into main; fresh exports in /mnt/project-files/exports/ (lanternfall-systems-2026-12-21.html and Windows zip). CODE-MAP fog entry updated.
- Known: melee cap can read 5 in contact for a moment in the 10-vs-1 test (usually 4); timber runs out in long matches (trees do not regrow yet).

### 2026-12-21 Elevation
- Asked (Damon): add elevation, "1000x better" than the ChatGPT build; use that build only as reference and write it myself.
- Decided: a continuous height field (0..3 levels) of terraces joined by slopes, cliffs are steep tiles that become impassable rock, so there are no vertical faces to get wrong. Steepest slope 0.6 levels per tile, which keeps the lifted ground from folding and makes clicking exact (screen position is monotone, so the inverse is a binary search). Bases sit on flat level-1 plateaus, shores slope to the water. Rules: slope speed, +10% / -5% damage per level (melee half), +0.5 sight per level, terrain blocks line of fire, high ground steadies morale, lamps reach a little further from height, buildings need flat ground (range <= 0.4; docks, lamp posts and watchtowers may stand on slopes).
- Shipped: branch claude/project-thread-vdfv6u. New src/relief.ts and src/surface.ts; the WebGL layer draws one displaced mesh for ground, darkness, water and fog; hillshade and ink contour lines baked into the ground texture; minimap shaded by height. Tested: click round-trip error under 0.0001 tiles over 6000 random points, 8-minute AI-vs-AI match with no errors.
- Known: the `?canvas` fallback draws flat (rules still use the hills); AI does not seek high ground yet; no cliff face art or sound yet; only checked on Medium maps in a headless browser.

### 2026-12-21 Resource buildings and a living town
- Asked (Damon, via the coordinator): officers should always carry a torch; one gathering building per resource (Lumber Camp, Oil Rendery, Mine) that only works near its resource; oil should look grimmer; trees should regrow; work and comfort buildings should spawn uncontrolled townsfolk who can die and slowly return. Farms and food left as they are (undecided). Metal placement unchanged.
- Decided: officers get `lightOf` (min radius 4) so they light the dark and obey lantern modes. Gathering buildings work by themselves (crews are not units): they take 0.9 timber, 0.7 oil or 0.5 metal per second from the nearest tree, seep or ore within 6-7 tiles, drain it, and also act as drop-offs for that resource. Placement needs the resource nearby, so location matters. Trees felled by workers or camps regrow after 6 minutes at half size (timber ran out in long AI matches). Townsfolk are light objects, not Ents, so they cost no supply and cannot break unit code; they come from the HQ only if there is food and housing, run for the HQ when raiders are near and die to raiders (replacement after 90s).
- Shipped: branch claude/project-thread-y8oliq, three commits (torch, resource buildings, townsfolk). New hand-inked art for the three buildings, black-tar seep, smoke/dust/chip effects. Tested headless: timber +0.83/s per camp, oil/metal rates, regrowth, townsfolk death and respawn, 6-minute AI-vs-AI with no errors.
- Known: AI does not build the new buildings; Gloam has none; townsfolk have no hand-inked art or sound; farmers are skipped until food is decided.

### 2026-12-21 Review of the resource buildings PR (Opus reviewer)
- Asked (coordinator): quality review of PR 32 before Damon sees it.
- Decided: one perf fix. `folkTick` scanned every building for the HQ for every townsperson every frame; now it only looks the HQ up while a townsperson is fleeing. No correctness bugs found in the torch, gathering, regrowth or drop-off changes; tsc clean.
- Shipped: fix pushed to claude/project-thread-y8oliq, dist rebuilt. Tested headless: camp/rendery rates (+101 timber, +78 oil in 2 min), townsfolk spawn, 7-minute run with no errors, folkTick 0.02 ms for 60 townsfolk.
- Known: gathering buildings need no workers and never stop while trees last (strong for 120 timber, check in playtest); regrown trees can close paths players cleared through woods.

### 2026-12-21 Crews, upkeep and doorways (feedback on PR 32)
- Asked (Damon): resource buildings should need workers like farms; workers should have food upkeep; people should enter and exit comfort buildings.
- Decided: a gathering building produces in proportion to its living crew (the townsfolk it keeps), so killing the crew stops output until the HQ sends replacements. Workers and soldiers already ate 0.03 each via supply; townsfolk now eat too. Comfort and infirmary townsfolk walk through the door, stay inside 6-16s (safe) and come back out.
- Not done: the player's own Wicklings and soldiers do not walk into comfort buildings (would need unit orders); parked unless Damon wants it.

### 2026-12-21 Housing gates townsfolk, food does not
- Asked (Damon): if housing is full new workers should not arrive; food should not stop them (as read by the coordinator).
- Decided: `folkSpawnTick` checks housing only; a building whose crew cannot arrive shows "No room: build cottages". Tested: with food 0 two arrive, with full housing none do.
## 2026-12-21 17:20 · Communal cottage art
- Asked: Damon wanted the Watch cottages to look like communal buildings where several families live together.
- Decided: one communal longhouse drawing replaces the single-family cottage. Three family doors (red, teal and a central hearth hall), three chimneys, an upper gallery with drying cloths and an outside stair, a bell, ward charms, a pot on a tripod and a well. Kept the 2x2 footprint; no gameplay change (still +5 housing).
- Shipped: `CMN.cottage` in `src/art/ink.js` (source `concept-art/ink-ember/cmn.part.js`), CODE-MAP.md line updated. Branched from main so it does not depend on the systems PR stack.

## 2026-12-21 17:30 · Cottage levels I-III art
- Asked: Damon liked the communal cottage (fixed the bell cupola overlapping a chimney) and wants it as the FINAL level, with two worse-to-live-in houses below it.
- Decided: level I hovel (mouldy thatch, wattle walls, boarded window), level II two-family timber house (patched roof, two doors, lean-to), level III communal longhouse. Cottage joins `LEVELLED` in `sprites.ts` so the art follows `e.level`, which the existing building level-up already sets. No gameplay change: +5 housing at every level.
- Shipped: on PR #33 (`src/art/ink.js`, `src/sprites.ts`). Classic art ignores levels.
### 2026-12-21 Several AI opponents
- Asked (Damon): "multiple AIs in the same game". Later: they can all look the same, told apart only by colour like today.
- Decided: Skirmish gets "Number of AIs" (1-3) and "Sides" (free-for-all, or teams: you + 1 AI vs 2 AIs, only with 3 AIs). Owner ids stay 0/1 for the old two players and 2 stays the dark, so the extra AIs are owners 3 and 4 (`isP()` replaces every `owner < 2` test; the dark keeps id 2 because swarm/Taken code is built on it). All AIs use the Saints art; rings and minimap dots are red for foes and blue for allies. Extra bases: a quarter turn round the centre from base 0, plus its mirror; the map stays half-turn symmetric only, so 3-4 player games are fair between the extra bases but not exact copies. Small maps stay 2 players. Nearest-enemy targeting for every AI; match ends when only one side is left.
- Shipped: branch claude/project-thread-gwg2s3. tools/sim-multi.mjs runs AI-vs-AI with any count. Known: AIs have no diplomacy (in free-for-all they all hate everyone, nearest first), extra bases may not have a dock channel if no large water is near, no per-AI names in the UI yet.

### 2026-12-21 Merge PRs 32, 33, 34 and export (Opus reviewer)
- Asked (Damon): "Once everything is done you can merge and export, I will try it when I'm home."
- Decided: reviewed PR 34 (several AIs): sound, no fixes needed. Merged 32 -> 33 -> 34 into main. Conflicts: `art/ink.js` INK_L (kept the cottage set and added lumbercamp/rendery/mine), `hasLantern`/`lightOf` and the lamp glow list (kept PR 32's officer torch, switched its `owner < 2` checks to PR 34's `isP`), `folkSpawnTick` owner check -> `isP` so AIs 3/4 get townsfolk, docs kept from both sides.
- Shipped: main updated; tested headless on the merged build: 1 AI, 3 AIs FFA and 3 AIs 2v2, 12-minute matches, no errors. Fresh export in /mnt/project-files/exports/.
- Known: all AI opponents share the Saints look (allies vs enemies only differ on rings/minimap); AI doesn't build the gathering buildings.

### 2026-12-21 Smarter free-for-all targeting
- Asked (Damon): factions will hate each other and may target each other more in future, but AI should already be more than "attack the closest".
- Decided: each AI scores every foe: closeness, weakness (finish the weak), threat (only if they outgun us), opportunism (they just fought a third party), revenge (damage they did us in the last ~90 s, strongest weight), plus a `GRUDGES` hook for faction hatred (empty until factions have personalities). Pick is kept ~25 s with a stickiness bonus so armies don't flip-flop; per-AI weights get +-30% random so AIs differ. Defence and super strikes still treat all foes alike. With one foe nothing changes.
- Shipped: branch claude/ai-targeting. 24-min 3-AI free-for-all: AIs picked different targets, dog-piled the weakest player and eliminated it at 19.6 min, no errors. Faction grudges and AI pacts added to the backlog.

### 2026-12-21 Merge PR 35 (AI target scoring) and export (Opus reviewer)
- Asked (Damon): "Sure" to merging PR 35 after review.
- Decided: merged as-is (fast-forward onto main) with the reviewer's fix (damage ledger counts damage after armour).
- Shipped: main updated, play link https://claude.ai/artifact/3MueTbMQ1i9kRFksav7nKV, exports lanternfall-ai-targeting-2026-12-21.html and Lanternfall-ai-targeting-2026-12-21-win64.zip in /mnt/project-files/exports/.
- Known: AI enemy picks rarely change (closeness + stickiness); tune if FFA feels static.

### 2026-12-22 Distinct Watch buildings
- Asked (Damon): the non-housing Watch buildings all looked alike; redraw them far more distinct (housing unchanged), mockups first. He liked the sheet, asked for the Aerie to be a kite-making building (Dye Works, after several rejected rounds), roof gaps filled, and the Cistern to be a storehouse for storage limits.
- Decided: one silhouette and material per building (palisade fort barracks, ochre barn stables, white hospice infirmary, leaning 3-storey tavern, needle-spire chapel, turf longhall, crate storehouse for the cistern key, ship-slip dockyard, dye works aerie with kite red and cream cloth, black forge foundry, brass mirror sunforge). Kept the same data keys so no gameplay changes.
- Shipped: art block appended to src/art/ink.js (Object.assign over INK_L), branch claude/distinct-watch-buildings. Build and tsc clean, test match shows all buildings with no page errors. HQ, lamp post, watchtower, cottage unchanged. Sources in concept-art/ink-ember/distinct, aerie8.
- Known: art block is appended, not generated (mkink.mjs does not include it). The cistern key now looks like a storehouse; its gameplay (storage limits) is Damon's intent but not changed here.

### 2026-12-22 Lamp pole levels from Damon's sketches
- Asked (Damon): lamp poles I and III drawn by him, a middle ground for II; metal hats and skirts, pole I all wood; thinner posts, joined parts, III taller, II its own look.
- Decided: trace his sketches closely; parts overlap so nothing floats (standing drawing rule saved to memory).
- Shipped: LP3 block appended to src/art/ink.js and INK_L.lamppost now picks pole I/II/III by level (lamppost was already in LEVELLED). Same branch as the distinct buildings (PR 37). Sources in concept-art/ink-ember/lamppole.

### 2026-12-22 Scale pass and ground marks (PR 37)
- Asked (Damon, pins on a screenshot): some new buildings too big or small; remove the black marks under buildings.
- Decided: per-building scale factors in an art block (barracks 1.15, stables 0.9, foundry 0.78, sunforge 0.65, footprints unchanged); strip the hatch ground-shadow ellipses from all building art; skip the dark footprint diamond in ink style (render.ts, drawBuilding shadow).
- Shipped: pushed to PR 37. Classic art style keeps the diamond.

### 2026-12-22 HQ tower and modules
- Asked (Damon): the HQ is just the middle tower with modules on top and on both sides: housing, comfort, defensive tower, extended tower, food, storage, plus my infirmary and armoury (keep the original white infirmary). Bell built in (not drawn), no kite mast. Tower levels: I all timber (no stone), II = old I, III = old II. Extended tower = normal tower with one more timber section (lens, mirror, telescope ideas all rejected). Defensive tower = plain stone battlement, no ballista.
- Decided: one top and two side sockets, enforced in improveInfo. Only effects that already existed are real (Defensive = ballistae x2 fire, Comfort = annex). Other module effects and costs are placeholders: effects proposed to Damon, not invented.
- Shipped: HQART block in src/art/ink.js, render.ts passes upgrades to the sprite, BLDG_UPGS.beacon module list, slot check in game.ts. Sources in concept-art/ink-ember/hq-modules. Build clean, test screenshots in reviews/hq-modules.
- Known: new modules say "Effect pending"; AI only buys ballistae. Level III used to be the balcony/turret tower (old III dropped).


### 2026-12-22 HQ module effects
- Asked (Damon, via coordinator): build the effects for the HQ tower modules (PR 39 has the art and sockets).
- Decided: Extended Tower = HQ sight +5 and enemy lantern glow felt from 32 tiles of the HQ (baseline now 16 tiles from any of your units or buildings; before it had no distance limit); Housing +5 supply; Food +0.25/s (about half a farm, stacks with farms); Infirmary Module = double health regen and +0.6 sanity (below 60) within 10 tiles of the HQ; Armoury = barracks train 15% faster. Costs set: Defensive 150t/100o, Extended 200t/120o, Comfort 120t/60o, Housing 100t, Food 70t/20o, Infirmary 140t/40o, Armoury 150t/80o/20 metal. Storage left as art only: no storage limits exist, so numbers need Damon.
- Shipped: branch claude/hq-modules, stacked on PR 39.

### 2026-12-22 Storage limits
- Asked (Damon): "start at 1000, increase by 1000 each building"; the HQ Storage Module adds 500.
- Decided: timber, oil and metal each cap at 1000 (`Game.tune.storeBase`), +1000 per Storehouse, +500 for the HQ Storage Module. Anything over the cap is lost. New Storehouse building (generic art for now). Sandbox human exempt. AI is capped too but does not build Storehouses yet.
- Shipped: on PR 40 (branch claude/hq-modules).

### 2026-12-22 Cistern becomes the Storehouse
- Asked (Damon, in the art thread): the cistern is just for raising resource storage limits.
- Decided: no separate Storehouse building. The existing `cistern` is renamed Storehouse, role 'storage', +1000 to each cap, still a worker drop-off; its old Refinery upgrade is gone. The AI builds it where it used to build the cistern.
- Shipped: on PR 40.

### 2026-12-22 Enemy light no longer remembered
- Asked (Damon, with screenshot): after exploring an enemy base and leaving, its light stays visible.
- Decided: in explored-but-unseen land, only your own light shows (`lightMine`); enemy light shows only while seen. Enemy lit buildings and lantern units keep a faint glow only under the 16-tile / Extended Tower rule. Buildings still appear as last seen.
- Shipped: on PR 40.

### 2026-12-22 Remembered light on unseen land
- Asked (Damon): keep some indication the area was lit when last seen; show buildings but no movement.
- Decided: `memLight` remembers each tile's light when last in view; unseen land draws it at half strength in a muted tone. Unseen enemy buildings are drawn frozen (no flicker), units are never drawn.
- Shipped: on PR 40.

### 2026-12-22 Review of merged PR 37 (building art, ground wear) (Opus reviewer)
- Asked (coordinator): check the final PR 37 state on main (scale, hatch and diamond removal, worn grass and shadows, farm plot, flags) and fix anything broken in a follow-up PR.
- Decided: everything renders and selection/placement still read clearly without the diamond. One perf fix: `drawGroundWear` built two radial gradients per building every frame (~0.23 ms each headless, ~23 ms for 100 buildings on screen); now cached per look (`drawGroundWearCached`, 0.007 ms each). Also moved a misplaced doc comment back onto `drawBldgArt`.
- Shipped: follow-up PR on branch claude/ground-wear-cache. 10-minute 3-AI headless match, no errors.
### 2026-12-21 Map improvements 1, 2, 3, 5
- Asked (Damon): cliff faces, chokepoints and ramps, AI using high ground, ground detail (picks 1, 2, 3, 5 from my list).
- Decided: cliff faces were drawn as ink-outlined rock walls but Damon preferred the old boulders, so those went back; ramps are dirt passes opened through each cliff band (mirrored so both sides match), and cliffs got denser (tried first at 0.44) because the ramps keep paths open; towers and lamps prefer high ground in AI placement (not yet: AI armies avoiding uphill fights); ground gets soft colour patches, a trodden yard and worn tracks round each base, fallen logs and stones.
- Shipped: branch claude/project-thread-vdfv6u. Tested: AI-vs-AI Small and Large, click round trip. Known: a cross-map move test leaves units short of their target on the old and new build alike (not caused by hills; not investigated).

### 2026-12-22 Real cliff edges
- Asked (Damon): an actual cliff edge, hills you can top out on and reach the bottom by another path; walkable in parts; stone, earth and chalk by biome. Sent a hand-drawn sketch (curving ridges, forks, curved stairs).
- Decided: cliffs are now thin lines at whole-level steps of the hills, with the face standing tall in the mesh itself (corners of the band pushed +/-0.55 levels apart, no 0.6 clamp across it). Mesh triangles are drawn back to front so a high shelf covers the low ground behind it; mouse picking scans from the near side. Material by region (hill height): stone, earth bluff, chalk. Ramps/passes from the earlier work stay the walkable gaps.
- Shipped: on PR 36's branch. Known: units on low ground right behind a cliff draw through the wall; darkness overlay can double up behind a cliff; edges are stair-stepped, not the smooth sweeps in the sketch; texture is busy at 8px per tile.
- 2026-12-22 later: cliff look redone: hand-inked face atlas (src/cliffart.ts) mapped onto the cliff tiles of the mesh; tips pruned and tapered; contour smoothed. Damon: textures must look much better in the game's ink style.
- 2026-12-22 later still: Damon said the cliff mesh stuck out. Dropped the separate cliff mesh and atlas; the face is now painted into the ground texture from the terrain colour (tinted, lit, foot shadow, soft lip line), so it blends. CODE-MAP updated.
- 2026-12-22: ground texture now drawn with linear filtering (was nearest): terrain, shore and cliff edges no longer show tile blocks; fine ground details are softer.
- 2026-12-22: cliff band edges now fade softly into the terrain (bilinear weight over tile centres; patch from the Visuals thread, reviewed and applied).
- 2026-12-22: terrain colours now blended with a cubic B-spline over 4x4 tiles (smooth colour changes, no visible tile pixels).
- 2026-12-22: shore fix: colour blend next to water is tighter (no muddy halo between water, sand and grass).
- 2026-12-22: cliff-edge corner heights smoothed (surface.ts) so diagonal ledges are not stair-stepped.

### 2026-12-22 Camera rotation and cliff cover
- Asked (Damon): move the camera to 4 angles 90 degrees apart, on Q and E; then also fix units showing through cliffs (all 4 angles), buildings not this time.
- Decided: flat sprites, only positions and ground rotate (Damon picked it over redrawing buildings four ways). Q/E taken from the command card: card keys now skip Q and E, Explore moved to C. Cliff faces are gentle mesh plus shading, so true occlusion never happens; units are hidden by walking toward the viewer through the cliff mask (own units ghosted at 30% so you can find them).
- Shipped: branch claude/project-thread-7za32h stacked on PR 36. Tested headless: click round trip exact at 4 angles, units hidden at each, no errors. Known: hillshade light direction turns with the map; sprites do not turn; partially hidden units vanish whole.

## 2026-12-22: Inked pines and boulders (Visuals thread)
- **Asked:** Damon picked items 1 and 6 from the visual polish list (painted trees and rocks, ground detail), saw mockups (project files `visuals/trees-rocks-ground.html`), chose trees A (inked pine) and rocks A (flat boulder), and said ground detail is not needed for now.
- **Decided:** in the Ink & Ember style, trees are hand-drawn pines (three variants: normal, short and broad, tall and slim; burning ones go brown) and rocks are flat grey boulders with a few hatch lines (one or two per tile). Classic style keeps the old art. Round oaks, dead trees, mossy rocks and all ground detail (tufts, bones, carts) were shown but not picked; they stay in the mockup as options. Kept simple on purpose (Damon prefers flat, low-detail looks, like the flattened cliffs).
- **Shipped:** PR on `claude/project-thread-izwsql`, not merged until Damon has seen it. New file `src/art/inkprops.ts`; `render.ts` swaps the sprite in `drawTree` / `drawRock` when `ink()`. Sprites are cached per variant, so no frame-rate cost.
- **Correction (same day, after Damon played it):** the first pass looked worse in the game: pines were small, thin and all one shape, so woods looked sparse, and the hatched boulders turned into a busy grey sheet. Fixed: pines scaled up about 1.5x, a round oak variant brought back (one in three trees), hatching only on the shaded side, each tree nudged off the tile grid so forests overlap into a mass. Rocks go back to the original art (Damon's call); `drawBoulders` removed.

## 2026-12-22 03:45: Combined merge of PRs 36, 38, 39, 40, 41, 42 (Tester thread)
- **Asked:** Damon: "once all is done get all the new systems and art work together and do a test and if all is good merge and export". Review PR 42 (camera turning) first.
- **Decided and why:** merged all six on one branch from main (39, 40, 38, 36, 42, 41), so conflicts are resolved once and the combined game is tested before main moves. Log/roadmap conflicts were kept from both sides and the built file was rebuilt. Two fixes during review: the ground bake is 2x faster with identical pixels (PR 36), and the building ground-wear patch now takes its size from the footprint, not from screen corners that flip when the view turns (PR 38 x PR 42).
- **Tested:** type check and build clean; a 22-minute 4-player Hard match on Large with no errors and resources never above the storage cap (AIs built Storehouses late and reached 2000); picking with 0 px error at all four angles, drag and click select, minimap clicks; Q/E don't clash with any command card key (Explore is now C); screenshots of cliffs, trees and the HQ with modules at every angle in /mnt/project-files/reviews/combined/.
- **Shipped:** all six PRs on main; export lanternfall-combined-2026-12-22.html + Lanternfall-combined-2026-12-22-win64.zip; play link updated.
- **Open:** AI never buys HQ modules; enemy buildings out of sight still show live level/upgrades/construction (no last-seen snapshot yet); a stray branch `claude/map-cliffs-ramps` (same fix commit as PR 36) can be deleted.

## 2026-12-22: Tighter building blocking (v0.5.1)
- **Asked:** Damon: units beside the HQ had to path round an invisible square bigger than the drawn building; they should walk straight past, for all buildings.
- **Decided and why:** kept `occ` as the full footprint (placement and line of fire need it) and added a `soft` mask for the empty corner tiles of footprints 3x3 and up, which ground units may cross. The diamond corners are where the art is narrowest, so this removes the worst detours without per-sprite masks.
- **Shipped:** `src/game.ts` (`soft`, `placeBuilding`, `passGround`, `passWoods`), CODE-MAP.md. Typecheck and build clean, 4 minute AI match no errors. PR open, not merged.
## 2026-12-22 13:30: Shrink the lamp posts (v0.5.1)
- **Asked:** Damon (screenshot): lamp posts from PR 37 are far too big, "these should be much smaller".
- **Decided:** lamp post sprite scale per level 0.16 / 0.25 / 0.36 (was 0.36 for all; Damon: level III should be about half a building), and the glow moved down onto the lamp head with a smaller radius, so the light blob stays in proportion. Gameplay light radius is unchanged.
- **Shipped:** PR on `claude/project-thread-a9ct2f` (`LAMP_SC` in `render.ts`, CODE-MAP updated). Before/after in `/mnt/project-files/lamp-fix/`.
- Also: Damon asked for the level I lamp post to build almost instantly: `time` 9 to 1.5 (data.ts).
## 2026-12-22 13:45: Units getting stuck near buildings (Tester thread)
- **Asked:** Damon: soldiers and wicklings get stuck between buildings (barracks, lamp posts, the HQ when training wicklings).
- **Decided and why:** found three real jams in headless tests. (1) Two units walking into each other in a 1-tile lane shoved back and forth forever; they now step to opposite sides and slide past. (2) The push between a walking and a standing unit was reversed, so idle units acted like walls; standing units now step aside. (3) A crowd sharing one path corner shoved round its exact centre; corners now count as reached within half a tile. Also, regrowing trees could seal a worker into a pocket; regrowth now waits if a unit is within 2.5 tiles or it would close off an open tile.
- **Shipped:** PR on branch claude/unit-unstick (not merged). Head-on lane test went from 0/10 through in 40 s to 10/10 in 5.5 s.
- **Follow-up (14:10):** Damon: stuck units ignored move and rally orders completely. Cause: the per-tick route budget (14) is spent in unit-list order, and from about 10 minutes in a busy match some units (Taken amove, followers with unreachable slots, blocked steps) re-routed every tick, so the budget ran out on every tick and the newest units never got a route. Fixed by letting any unit that has waited 0.5 s route anyway and stopping the every-tick re-routes. Test: 4-player Large match, 8 fresh units ordered to move at 3/6/9/12/15 min; before, some never moved at 12 and 15 min; after, all moved within 0.5 s. 18-min 4-player Hard sim: no errors.
## 2026-12-22: Pause button (v0.5.1)
- **Asked:** Damon: a pause button.
- **Decided and why:** a pause already existed (⏸ HUD button, F10, Ctrl+P; sim frozen, camera free) but was easy to miss. Added the Pause/Break key and a PAUSED banner; plain P stays Patrol.
- **Shipped:** PR on claude/project-thread-vdv1ug. Headless test: Pause key freezes game time, button resumes, banner toggles, no errors.
- **Follow-up (same day):** Damon meant a pause MENU. Added `#pausemenu` (Resume, Settings, Quit to main menu with confirm) in Ink & Ember colours, opened by Esc or the ⏸ button; Pause/F10 still freezes without the menu. Headless test: Esc freezes, settings toggle works, resume continues, quit confirm returns to main menu, no errors.

## 2026-12-22 23:40: v0.5.1 merged (Tester thread)
- **Asked:** Damon approved merging PRs 43, 44, 45 and 46 and exporting v0.5.1.
- **Decided and why:** merged in order 43, 44, 45, 46 onto main 3dab582; only PROJECT-LOG/ROADMAP/dist conflicted (union for docs, dist rebuilt). Combined check before pushing.
- **Shipped:** main = v0.5.1 (soft building corners, smaller lamp posts that grow per level + 1.5 s level I build, unit unsticking + fair route budget, Esc pause menu + Pause key). Combined check: type check, build, 20-min 4-player Hard Large sim with no errors, fresh units ordered at 3-15 min all moved within 0.9 s, pause menu test passed, lamp post screenshot fine. Exports lanternfall-v0.5.1.html and Lanternfall-v0.5.1-win64.zip; play link updated.
## 2026-12-23: Cancelled building restores the ground
- **Asked:** Damon: if I cancel a building, put the ground back to normal; any reason not to?
- **Decided and why:** no reason not to. The cause was `kill` marking every removed building's tiles as ruins (`burnt=2`) and repainting them, cancels included, and trees cleared for the site never came back. A cancelled site now leaves no ruin scar and the trees return (remembered in `Ent.prevTrees`). Destroyed buildings still leave ruins. Only caveat: a cancelled site had its trees cut for free, so cancelling restores them rather than leaving the wood, which is fine as no wood was gained.
- **Shipped:** `src/game.ts` (`placeBuilding`, `kill`), CODE-MAP.md. Headless check: tree tile 180 -> 0 on placing -> 180 after cancel, no burnt mark. Type check clean apart from pixi types missing in this container.

## 2026-12-23: Remove drawn smoke and glow lines
- **Asked:** Damon (screenshot of the rendery): remove drawn smoke trail lines and similar fake lines from all buildings and units (e.g. the amber lines off the level I lamp post lantern); line the animated smoke up properly.
- **Decided and why:** all baked smoke wisps removed (`smoke()` now empty, rendery wisp, ember dots, lamp post rays) since they looked like scribbles and clashed with the animated version. Animated rendery smoke now starts at the sprite's chimney top (it used to start from a guessed footprint corner).
- **Shipped:** PR on claude/project-thread-hm43q4 (`art/ink.js`, `render.ts` `drawWorkFx`, CODE-MAP.md). Headless screenshot confirms the drawn wisp is gone and the animated smoke rises from the chimney. Units had no drawn smoke lines.

## 2026-12-23: Buildings drawing over rocks
- **Asked:** Damon (screenshot): a building drew over the rock at its bottom right corner.
- **Decided and why:** building sprites are far wider than their footprints, so a rock/tree beside a front edge sorted behind them. Trees and rocks beyond a building's near edges (within 4 tiles, rotation aware) now draw after it. Smoke/line removal is in PR 48, not here.
- **Shipped:** PR 49, `Renderer.draw` post-pass, CODE-MAP updated.

## 2026-12-23: Freeze enemy bases as last seen
- **Asked:** Damon watched an enemy base being attacked through a scout, then lost sight: the base kept showing live changes (screenshot of the unseen base).
- **Decided:** unseen enemy buildings draw from a per-building snapshot taken while in view (level, upgrades, damage, construction). Never-seen enemy buildings are not drawn; ones destroyed out of sight stay as ghosts until the tile is viewed again. Snapshot lives on `Ent.seen`, ghosts in `Game.ghosts`. Renderer swaps the snapshot in during `drawBuilding` and restores live values.
- **Shipped:** PR on branch claude/project-thread-inozry. Headless check: snapshot holds after live level/hp change out of sight, ghost made on unseen kill, ghost cleared on re-sight.

## 2026-12-23: Shared vision with allies
- **Asked:** the attacked town in Damon's screenshot was his teammate's; allies should be visible.
- **Decided:** in Teams mode allies' units and buildings give you sight (computeVis), so you see their light, units and attackers. Ally buildings were already never frozen.
- **Shipped:** stacked on PR 50. Headless Teams game: a far ally building is in vision, an enemy base is not.

## 2026-12-23: Pitchthrower and Hunters' Lodge (fire thread)
- **Asked:** Damon: "is there a way to burn down forests?" then wants a ranged building for ranged units and a unit that throws fire bombs, to attack units and burn trees and towns. Answers: move all three archer forms to the new building, Watch only for now.
- **Decided and why:** reused the existing wildfire (tree spread, `igniteNear`) instead of a new system; the old G firebreak stays. Fire now also damages buildings (2.5% max HP/s for 14 s; HQ levels and stone resist; rain helps) because Damon asked for towns to burn. Pitchthrower uses siege damage (strong vs buildings and heavy armour, weak vs light) with splash. B orders a burn at a spot because auto-targeting alone never aims at forests.
- **Shipped:** `pitchthrower` and `lodge` in data.ts, flask/burn/building fire in game.ts, B card and targeting in main.ts, AI builds the Lodge and mixes in Pitchthrowers (not Easy), ink art for both, CODE-MAP.md, briefs/fire-bomb.md. Tested headless: burn order lights and burns trees, a lit barracks loses ~25% in 10 s, 10 minute Hard AI match builds a Lodge and trains archers and a Pitchthrower, no errors. PR open, not merged.
- **Open:** AI never picks forests to burn; fire does not jump building to building; no way to put fires out; classic art style uses the generic archer drawing for the Pitchthrower; numbers are first guesses.


## 2026-12-23: Losing all HQs ends the game
- **Asked:** make losing every HQ the defeat rule (FFA and Teams); show a nearly beaten player's HQs on the minimap; fix lighthouse oil and shrine bonus for players 3 and 4; Damon then asked for a little time to build a new HQ.
- **Decided:** like StarCraft/Warcraft the old rule counted any building or worker, so one stray worker kept a player alive. Now only a finished HQ counts. After the last one falls there is a 120 s grace period with a countdown; a new HQ must be FINISHED in time (a scaffold alone does not save you). 2 minutes is about one HQ build time (90 s) plus placing it. Minimap marks enemies in grace, on their last HQ after losing one, or the last enemy side. AI rebuilds immediately, keeps a spare HQ late, and recalls its whole army when an HQ is attacked. Lighthouse/shrine had a `capOwner < 2` check, now `isP()`.
- **Shipped:** PR from branch claude/project-thread-twmdlv. Headless tests: FFA and Teams (4 players) elimination, AI rebuilds inside the grace, human with no resources is out after 120 s, P3 gets oil and bonus.

## 2026-12-23: Outliner (right side)
- **Asked:** a Stellaris-style outliner on the right: towns (right-click to jump), squads, low-sanity people, whatever else is useful.
- **Decided:** Damon picked mockup B, a thin icon rail with badges that opens one list in a flyout (keeps the map clear). Needs attention is one list (low sanity, wounded waiting for a medic, cut off in the dark). A town is an HQ and its area with a name for now; the borders thread will replace that. Building windows now open left of the outliner so they do not cover it.
- **Shipped:** src/outliner.ts, `#outl` CSS, hooks in main.ts. PR on branch claude/project-thread-xpr5ja, not merged.

## 2026-12-23: Outliner town drop-downs
- **Asked:** towns should be a drop-down in the outliner that lists the buildings inside. Damon also confirmed we keep the chosen B icon rail (round 2 mockups D/E/F were dropped after a misread of "I don't like the tabs").
- **Decided:** an arrow on each town row opens a grouped building list (type, count, status). Open state is not saved.
- **Shipped:** added to PR 53 (not merged).

## 2026-12-23: Fixed building card replaces floating windows
- **Asked:** Damon: dislikes the floating draggable building windows (PR 27). Mockups of 3 options; he picked B (a card) but with tabs instead of "More", not attached to the building, fixed off-centre to the right.
- **Decided and why:** one card only, never draggable, no minimise/tray: selecting another own building swaps it, Esc or selecting anything that is not an own building closes it. Reused the existing `BWin` render code (tabs, queue, buttons) so only the window plumbing changed.
- **Shipped:** `src/main.ts` (openBWin/checkSelWindow/updateTray, drag and clamp removed), `index.html` CSS (fixed spot, tray removed), CODE-MAP. Headless test: card opens at x=784 on a 1400 wide screen, Train button queues a unit, tabs switch, Esc closes, selecting a unit closes it, no errors. Swapping between two different buildings not hand-tested (only the HQ exists at start).

## 2026-12-23 03:50: Dark threat step 1 (thread: Make the darkness a real threat)
- **Asked:** Damon: the dark is little to no threat, the game feels like a normal RTS. Agreed: the dark reacts to light, noise and edge outposts with a slow timer under it; one town on the whole map raided every 3-5 min late; raids spawn from any dark tile; a rough calm / uneasy / hunted meter.
- **Decided and why:** raids come from unseen dark tiles 15-25 tiles from the target, not only holes, so lighting the map shrinks the spawn area. Big units stay hole-only (assumed). Roster renames (Watcher, Mauler, Smotherer...) and the Creep/patrol ideas are later steps; art belongs to the Dark factions thread.
- **Shipped:** `THREAT` clock and dark-tile raids in `dark.ts`, mood text beside the clock. Headless 30 min test: 4 raids, no errors. No new art.

## 2026-12-23: Dark roster first batch in game (Watcher, Mauler A, Crawler A/B)
- **Asked:** Damon: redesign the dark enemies as one intelligence (not demons); build Watcher, Mauler, Crawler first, white eyes on all; the Watcher always gets away; deaths dissolve into ink. He loved the take-two designs (Opus redesign thread) and wants them all eventually.
- **Decided and why:** Mauler A (rootjaw) replaces the chest guard `hollow`; Crawler A (crack, waits as a ground crack) + Crawler B (haul walk) replace the swarm `angler`, so PR 54 (Lurklings) is superseded. The take-two drawings cost 25-30 ms a frame, so they are baked to an atlas (`tools/bake-dark`) and played back by unit state. Watcher is a new unit in its own file so it cannot clash with PR 56 (`dark.ts`). Sudden Mauler speed bursts are not built yet.
- **Shipped:** `src/watcher.ts`, `src/art/dark.ts`, generated `src/art/darkatlas.ts`, `drawShape` case `watcher`, `kill` ink fx, `creak` sound, 2 new events. Typecheck and build clean; 19-minute AI-vs-AI sim and Watcher test: no page errors. Screenshots in `/mnt/project-files/dark-ingame/`. PR open, not merged (Tester merges into v0.5.2).

## 2026-12-23: Rest of the dark roster prepared, switched off
- **Asked:** Damon: "prepare the mocked up enemies for the game", not in the game yet because the first three need testing.
- **Decided and why:** same baked-atlas approach as PR 58, from the take-two art plus `refinements.js` (Village, Arch and Smotherer second passes). Units defined and drawn but never spawned; stacked on PR 58 so its diff is only the new art and data. Imitator is render logic (a copy of a real unit, black, white eyes) rather than baked art. Colossus baked at half scene size so it is not clipped.
- **Shipped:** `src/art/dark2.ts`, `darkatlas2.ts`, `tools/bake-dark/bake2.mjs`, six units in data.ts, ink melt for all. Typecheck and build clean. Not merged: waits for the first batch to be tested.
## 2026-12-23: Metal away from start bases
- **Asked:** metal must not spawn at anyone's starting base; AI should eventually search for it and settle it.
- **Decided:** removed the per-base vein; only the mirrored far veins remain, at least 10% of map size from every base. AI probes with one fighter, saves up and founds an HQ beside a vein it has seen (reuses 'hq' role, HQs may go anywhere outside enemy territory). Damon also noted map generation will need a lot of work later (backlog).
- **Shipped:** PR from branch claude/project-thread-9l3jpr. Sims: AI settled in 1 of 2 16-minute test games; slow by design. AI still does not mine the metal (needs a mine building order).

## 2026-12-23 05:10: v0.5.2 merged (PRs 47-53, 55, 56, 57, 58)
- **Asked:** Damon (before sleeping): once everything is done, merge and get ready to export. Coordinator: v0.5.2 = 47-53, 55, 56, 57, 58; PR 58 supersedes 54.
- **Decided and why:** merged in order on one branch after each PR's Tester pass. Conflicts resolved: PR 50 vs 47/49 (kill() keeps 47's silent-cancel path plus 50's unseen check; render building draw keeps 50's fogged skip plus 49's depth bookkeeping), PR 51 CODE-MAP union, PR 55 vs 53 (55's fixed card, 53's outliner, old window-position line dropped), PR 56 vs 52 (HUD clock line keeps 52's HQ countdown and adds 56's mood), PR 58 vs 56 (swarmraid keeps 56's own/ally-only ping, adds 58's Watcher events). PR 54 left out (closed, replaced by 58). PR 57 went in although the AI settles metal only in about half of test games (3 of 4 on a large 4-player map, 1 of 4 on small maps): nothing breaks and Damon asked for metal away from bases.
- **Shipped:** main = v0.5.2. Combined checks: building card swap/hotkeys, outliner, HQ-loss rule, creature art and ink melt, 24-min Teams match with raids on every player, 25-min 4-player metal run, no errors. Known: abandoned AI HQ sites block further settling; Watcher is usually scared off by workers at the light's edge; the 360 swarm cap thins late raids.

## 2026-12-23 08:00: Smotherer darkness (thread: Make the darkness a real threat)
- **Asked:** Damon: the Smotherer should be a darkness that reaches in and tries to quench light, not a flying enemy; keep the flying unit in the game.
- **Decided and why:** patches of creeping darkness (not a unit) spawn from late raids (threat > 0.5), crawl to the nearest lit building, shrink its light, and are worn down by units standing in them and Solar Flare. Placeholder look: it is just the darkness field. Flying unit kept, not spawned.
- **Shipped:** PR on top of the dark roster branch (PR 59 art). Headless 4-player run: patches from minute 20, many lamps snuffed because the test AI does not defend; needs a human playtest.

## 2026-12-23 08:55: v0.5.3 merged (PR 60, which carries PR 59)
- **Asked:** Damon said "Go" on PR 60 (Smotherer darkness) after its Tester pass.
- **Decided and why:** PR 60 was stacked on the PR 59 branch, so merging it also brings in the rest of the dark roster art (drawn, not spawned), which is the "prepare the mocked up enemies for the game" ask. The arms art for the patch was tried and removed (Damon: not a fan), so patches stay a plain darkness field. Tester fixes on the way: warnings use the human player, AI sends a small detachment instead of stopping its other work.
- **Shipped:** main = v0.5.3. Type check and build clean. Exports lanternfall-v0.5.3.html and Lanternfall-v0.5.3-win64.zip; play link updated.

## 2026-12-23 12:57: Watch Captain replaces Sister Cinder (thread: Improve Watch art and add ranged units)
- **Asked:** Damon rejected the take-two Watch look, wants the current Ink & Ember style kept and improved, plus new ranged units; then asked for the hero to become the newer (Captain) version, name and all.
- **Decided and why:** only the hero goes into the game now (Damon's explicit ask); the unit mockups (https://claude.ai/artifact/1hh9vuv8PTweREKtmXRGaF) wait for his picks. Hero key stays `wick` so saves, AI and abilities keep working; only name and art change.
- **Shipped:** PR: `src/art/watch3.js` (Captain drawing, banner with pierced-eye mark, orange eyes), `INK_L.wick` uses it, name "Watch Captain" in data.ts/menu.ts/main.ts. Stats and Solar Flare unchanged.

## 2026-12-23 13:30: take-three Watch units added to the game (same thread)
- **Asked:** Damon: "great you can add them" after seeing the take-three mockup (improved units, bowmen, fire-arrow men, flintlock riflemen, hatchet/buckler, Warden shield, chain harpoon Trapper that drags enemies into the light).
- **Decided and why:** stacked on PR 62 (hero). Stats are placeholders in line with existing units; Trapper pull is a simple 0.4 s drag (not a full CC system). AI left alone so the tested AI behaviour does not change.
- **Shipped:** art swaps, 5 new units, Lodge/Barracks training lists, harpoon pull and fire-arrow ignite. Type check and build clean; headless check that units draw and a pull moves a target; not balanced or playtested.
## 2026-12-23 13:10: Shrink the dark creatures
- **Asked:** Damon's v0.5.3 screenshot: Maulers several times the size of a Watch unit, looks strange. Check Watcher and Crawler too.
- **Decided and why:** only draw scales changed (hit sizes untouched). Mauler A 0.3 to 0.15 (114 px wide to ~57), Mauler B 0.3 to 0.17, Mauler C 0.3 to 0.25, Crawler A 0.3 to 0.2, Crawler C 0.28 to 0.17, Watcher 0.7 to 0.5 (still the tallest thing, by design). Colossus left huge on purpose.
- **Shipped:** PR from branch claude/project-thread-pfs53h; before/after in /mnt/project-files/dark-scale/. Numbers are a first guess: Damon to say if still too big or too small.

- **Update 15:20:** Damon: Watcher goes back to the original size (0.7). Only Mauler and Crawler stay shrunk.
## 2026-12-23: Make cliffs look impassable
- **Asked:** Damon (v0.5.3 screenshot): some cliffs don't look impassable at all; they read as a soft path.
- **Decided:** The real cause was the shape, not only the paint: the ground kept sloping on both sides of the rock line, so a "cliff" was a gentle hill with a brown stripe. Now the ground either side settles onto flat shelves so the whole rise happens at the rock, and the cliff is inked each frame (thick black lip, thin foot line, uneven scratches down faces turned to the camera) over a dark rock face with a cast shadow. Stayed with "painted onto the ground" (no separate wall objects) because Damon rejected boxy wall sprites/meshes on 22 Dec. Tried and dropped: filled dark polygons over faces turned away (looked boxy). Tiny cliff scraps (under 6 tiles) became open ground, since they could only ever draw as a smudge. While checking all camera angles, found that after Q/E the hills were lifted in the wrong screen direction (the mesh lift was baked for angle 0), so ground and units didn't line up; fixed by re-lifting the mesh when the view turns.
- **Shipped:** PR on branch claude/project-thread-0uxtio (not merged). Before/after shots in project files maps/cliff-walls/.

## 2026-12-23: Cliffs: no outline, shading, then truly vertical walls
- **Asked:** Damon: get rid of the outline; add shading; "it isn't actually fully vertical is it?" then "let's do that" but "no sharp edges, it has to look natural".
- **Decided:** Removed the lip/foot outline. Shaded the face (lit top, dark foot, blotches, ledge). For true vertical faces added a separate wall mesh along each band's foot (one height per corner can't make a vertical drop): the line is rounded (Chaikin) so it doesn't follow the tile grid, the top is ragged, ends taper, and the strip in front of the wall is painted as scree so the band edge blends in. Kept it on the ground texture so it stays part of the terrain (Damon rejected separate boxy wall objects on 22 Dec).
- **Shipped:** more commits on PR 64.
## 2026-12-23 14:00: Watchers from the start, as raid warning (thread: Make the darkness a real threat)
- **Asked:** Damon: Watchers should spawn from the start and also act as a warning once attacks start coming, only if the player spots one.
- **Decided and why:** Watchers appear from 25 s (one per player, two after 15 min), but only relay a pack after minute 5 so they are a sight early on. A raid's warning (ping, message, 'hunted' mood) now only comes if the player has spotted a Watcher standing at their edge; otherwise the pack arrives unannounced. Workers no longer scare Watchers away.
- **Shipped:** changes in `watcher.ts`, `dark.ts` (`PendingRaid.warned`), a `watcherwarn` message in `main.ts`. Headless 20 min run: first Watcher at 0.9 min, reports from 5 min, unwarned raids seen, no errors.

## 2026-12-24 00:10: v0.5.4 merged (PRs 62, 63, 64, 65)
- **Asked:** Damon said "Go" after the last PR 64 pass; read as go for all four PRs then waiting for him (62, 63, 64, 65).
- **Decided and why:** merged in order onto main; all four merged cleanly (docs auto-joined). Combined checks: type check and build clean, 15-min 4-player Teams match on Large with no errors, new Watch art draws in game, 20-min 4-player raid run: the human got no raid pings or messages and had a Watcher at the edge before the raid. Known: some AI players' raids landed with no Watcher left at their edge (their soldiers scare it off first), not visible to the human.
- **Shipped:** main = v0.5.4. Exports lanternfall-v0.5.4.html and Lanternfall-v0.5.4-win64.zip; play link updated.
## 2026-12-25: Idle workers circle + Workers tab (thread: Fix how the UI works)
- **Asked:** Damon: an easy way to see idle workers (circle with a number under the squads, expands to names + sanity, click selects, right-click jumps), plus a Workers tab in the outliner for automating workers. Picked mockups 1 and 2B (job crews with wanted counts, per-worker override drop-down).
- **Decided and why:** crews are per-player headcounts (timber / oil / metal / repair) that the game fills from free workers and tops up when someone dies, so the player sets a plan once instead of 30 drop-downs. Per-worker pin overrides the crews. Leftover workers default to the old nearest-forest behaviour so nothing changes until the player sets crews. Food is left out because workers cannot farm yet. The AI does not use crews.
- **Shipped:** PR from branch claude/project-thread-empod2 (see PR). Headless check: crews fill 2/1/1, shrink, pins and UI clicks work.
## 2026-12-25: Resource hover breakdown (thread: Fix how the UI works)
- **Asked:** Damon: hovering a resource should show where it comes from and goes (upkeep, per-second income from passive buildings or workers chopping).
- **Decided and why:** timber/oil/metal show a 20 s average per source (workers, each gather building, lighthouses, repairs, spending, rewards) so bursty drop-offs read steadily; food is computed exactly (farms vs workers, soldiers and townsfolk eating). Only food has upkeep today; unit upkeep for other resources would need new mechanics.
- **Shipped:** added to PR 67 (same branch).


## 2026-12-25 20:30: Slower dark pacing (thread: Make the darkness a real threat)
- **Asked:** Damon found the raids too strong and wants longer games, so bigger gaps between attacks.
- **Decided and why:** threat clock full at 50 min (was 35), raid gap 10 -> 5 min (was 8 -> 3.5), first raid at minute 10-12, events (and so the Blood Moon) start at 7 min and come 4-6 min apart (was 5 min, 2.5-3.5). Blood Moon size and length left alone.
- **Shipped:** number changes in `dark.ts` and `game.ts`; PR below.

## 2026-12-25 21:00: Watcher clue placed where you can see it (thread: Make the darkness a real threat)
- **Asked:** Damon saw no Watchers before attacks (asked if they spawn at the edge of the town's light).
- **Decided and why:** the old lure put a Watcher on a random side of the HQ, so it was usually out of sight. Now it is placed on the side the pack comes from, at the dark edge 3-9 tiles from the building the raid is aimed at, inside that building's sight; up to 3 per player.
- **Shipped:** `Watchers.lure(owner, target, spawn)`. Headless: both of the human's lured Watchers in a 22 min run were inside the player's vision.

## 2026-12-25 20:30: Townsfolk for farms, storehouses, more at comfort buildings (thread: Bring building workers to life)
- **Asked:** Damon: the little workers of farms, refineries and other passive buildings are not around; they should walk about, use their buildings and go into comfort buildings or the HQ; wants to see more, the Infirmary has workers too.
- **Decided and why:** the townsfolk system already existed for camps, mine, rendery and comfort buildings, so extended it: farms (2 farmers), Storehouse (1 porter), more at tavern 3, chapel 2, hearth hall 3, infirmary 3. Added errands: 30% of the time a person walks to a comfort building, infirmary or HQ within 16 tiles and goes inside. Farm output is not crew-gated so the food economy is unchanged.
- **Shipped:** `data.ts` folk counts, `game.ts` `Folk.go` + `folkVisits`, `render.ts` farmer/porter look. 12-min headless AI match: 16 folk, errand visits seen, no errors.

## 2026-12-25 21:30: v0.5.5 merged (thread: Tester)
- **Asked:** Damon: once the current tasks are finished and tested, merge and export.
- **Decided and why:** merged PRs 67 (Workers tab, job crews), 68 (slower dark pacing), 69 (Watcher on the raid's side), 70 (townsfolk errands) plus PR 71 (resource hover breakdown, Damon's late add) as v0.5.5; no attack-alarm fix PR had arrived, so none included. Tester fixed stuck townsfolk on PR 70 (14 of 14 stuck on main in the test, 0 after).
- **Shipped:** main = v0.5.5. Combined test: type check, build, 12-min 4-player Teams match with no errors, worker crews (0 idle, 10/10 clicks during refresh), townsfolk (0 stuck after their errand buildings die), resource hover ledger matched the real change on every tick of a 30-min run (Tester added storage-full waste and the timber safety net), second 14-min match clean. Exports lanternfall-v0.5.5.html + Lanternfall-v0.5.5-win64.zip; play link updated.
## 2026-12-25: Right-click the idle circle to cycle idle workers (thread: Fix how the UI works)
- **Asked:** Damon: right-clicking the idle circle jumps to a random idle worker; clicking again goes to the next so you can cycle through them.
- **Decided and why:** first right-click picks a random idle worker, then each click moves to the next by id (stable order, wraps), and it starts random again once nobody is idle. It only moves the camera; left click on the list still selects.
- **Shipped:** PR from branch claude/project-thread-empod2 (restarted from main v0.5.5). Headless: 7 right-clicks cycled through all 5 idle workers and wrapped.

## 2026-12-25: Save and load games (thread: Add save and load games)
- **Asked:** Damon: "Let's add a save game too please".
- **Decided and why:** save the whole running match (not just seed and orders) as a generic object graph so new game fields are saved automatically with no per-field code; the map is rebuilt from its seed and the saved fields copied over it. Stored in IndexedDB (works in the browser and the Windows Electron app, no 5 MB localStorage cap), gzipped (~0.5 MB a save). 3 manual slots plus an autosave every 5 game minutes. Loading applies the state before the Renderer is built because the renderer reads ground and trees at construction.
- **Shipped:** PR (see GitHub): `src/save.ts`, pause menu Save/Load, main menu Load game, `tools/savetest.mjs`. Round trip checked: loaded state is byte-identical to the saved state (4 players, 4 min with AIs, meteors), then 120 s more ran with no errors.

## 2026-12-25 22:10: v0.5.6 merged (thread: Tester)
- **Asked:** Damon: "Go" on PRs 72 (right-click the idle circle cycles idle workers) and 73 (save and load).
- **Decided and why:** merged both as v0.5.6 and bumped `GAME_VERSION` to v0.5.6, since the save version warning depends on it being bumped every release.
- **Shipped:** main = v0.5.6. Combined test: type check, build, idle cycle with real right-clicks, save at minute 20 of a 4-player Large Teams match then load and 3 more minutes (no errors, no NaN), save from the pause menu, reload the page and load from the main menu, 12-min 4-player match. Exports lanternfall-v0.5.6.html + Lanternfall-v0.5.6-win64.zip; play link updated.

## 2026-12-26: "Are the cliffs and hills broken?" (v0.5.6)
- **Asked:** Damon's screenshot showed the whole map flat, with cliffs as smeared bands.
- **Decided:** Main renders hills and walls correctly in WebGL; the screenshot matches the canvas fallback, which never lifts the ground. That path runs on Graphics = Basic or when WebGL fails to start. Basic now uses WebGL too (only effects and unit shadows off), and a failed WebGL start shows a warning instead of silently going flat.
- **Shipped:** PR (see ROADMAP), Tester to check.
## 2026-12-26: Hide combat effects in darkness (thread: Hide combat effects in darkness)
- **Asked:** Damon (with a screenshot): attacking effects show through the darkness (white pinpricks of arrows and impacts floating in unseen black).
- **Decided and why:** arrows, bolts, impacts and projectile glows are only drawn when their tile is currently seen (`g.vis`), via `Renderer.fxSeen`. Allies' sight counts because `vis` includes it. Unseen fights give no clue, matching the rule that units never show in unseen land.
- **Shipped:** PR from branch claude/project-thread-csdykz: `render.ts` `fxSeen` guard in `drawProj`, `drawFx` and the projectile glow loop. Type check and build pass; not play-tested headless.

## 2026-12-26: Snuffed buildings kept their glow
- **Asked:** Damon sent a screenshot: "There are lights here but its still dark".
- **Decided:** Reproduced with a Smotherer patch sitting on a building: `computeLight` shrank its light (snuff) but the renderer still drew the full amber halo, lamp shadows and sparks, so it looked lit over dark ground. Relight after the patch dies was checked and works (10 s). Fix is visual: one helper `Game.litK`, used by light, halo, shadows and sparks. Not changed: the patch itself still stays until fighters burn it down.
- **Shipped:** PR on branch claude/project-thread-sbkq2s.

## 2026-12-26: Smotherer benched
- **Asked:** Damon wasn't sure what caused the dark lit building, and said the Smotherer putting lights out can be benched for now.
- **Decided:** one flag `THREAT.smothererOn=false` in dark.ts stops patches spawning; all code kept so it can return. The glow fix stays (harmless).
- **Shipped:** same PR 76.
## 2026-12-26: Rival HQs seen from afar (thread: Make rival AIs easier to find)
- **Asked:** Damon: since the dark increased we rarely see where the other AIs are.
- **Decided and why:** headless Large-map tests showed the dark is not what hides them (AI waves and AI-vs-AI contact at ~6-7 min; a scout sent at a base arrives; auto-explore covers only ~25% of the map in 14 min). Damon's idea: HQs are beacons, so show them once a unit is close enough. Rule: enemy HQ within `tune.beaconSense` 50 tiles of any of your units or buildings glows and is remembered as last seen.
- **Shipped:** PR (see GitHub): `computeVis` beacon sighting in `game.ts`, CODE-MAP updated. Checked: scout sees the rival HQ at 49 tiles. Needs Tester pass.

## 2026-12-26 (later): Known towns
- **Asked:** Damon: call the outliner's enemy list "Known towns" and show inside it whether each is an enemy or not; now all are enemies, but unknown, neutral, friendly etc. may come.
- **Decided and why:** section renamed; every other player's seen (or beacon-spotted) HQ is listed with an Enemy or Ally tag from one `relation()` helper in `outliner.ts`, so new relations only need a case there.
- **Shipped:** same PR 77.
## 2026-12-26: Missing resources in red (thread: Show missing resources in red)
- **Asked:** Damon: anything you can't afford should show the lacking resource in red (incl. Pop) so you needn't check the resource bar.
- **Decided and why:** tooltips only (command card and building windows share them), via one helper `costHtml` in `main.ts`; the "Not enough resources" toast now names the resource. Buttons themselves unchanged to keep them small. Quick Squad mockup is another thread.
- **Shipped:** PR from branch claude/project-thread-a685sm. Headless: with 0 timber / 5 oil, Wickling shows Timber red, Scout shows Timber and Oil red.

## 2026-12-26 15:45: v0.5.7 merged (thread: Tester)
- **Asked:** Damon: "you can merge and export" for PRs 74-78.
- **Decided and why:** merged 74 (Basic graphics on WebGL; Tester made Gpu.init refuse Pixi's canvas fallback, which drew a black map), 75 (combat fx hidden in fog), 76 (snuffed glow + Smotherer benched), 77 (HQ beacons from 50 tiles, Known towns), 78 (missing resources in red) as v0.5.7; `GAME_VERSION` bumped.
- **Shipped:** main = v0.5.7. Combined test: type check, build, 32-min Large Teams match (no errors, no Smotherer patches at threat 1.04), save/load, cost tooltips, beacon sighting + Known towns, forced WebGL failure (flat map + warning), snuffed lamps dark. Exports lanternfall-v0.5.7.html + Lanternfall-v0.5.7-win64.zip; play link updated.
