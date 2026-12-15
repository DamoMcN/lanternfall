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

## 2026-12-14: Light bearers, formations, Behaviour tab, building upgrades
- **Asked:** more units that bring light but can't fight much; building upgrades; unique building designs and sizes (towers were as wide as halls); a formation feature where a light bearer leads, units follow it to stay out of the damaging dark, and the bearer has a shield and takes a lot of damage. Later: a whole tab where the player decides all automated unit behaviour, workers included.
- **Decided (grill with Damon):** both factions, mirrored (Gloam get darkness bearers). Two units: a cheap tier-1 porter and a tanky tier-2 Lightbearer with a group shield dome; **both** can lead formations (Damon asked for tier 1 too). Join by right-clicking the bearer. Combat is a per-formation toggle (Hold the Light vs Engage) rather than one fixed rule. Bearer death defaults to "run to the nearest light" but every such choice lives in a new Behaviour tab, with rules per unit category (Damon picked per category over per type). Building upgrades: all three kinds (levels I-III, per-building upgrades, army research). Buildings: varied square footprints plus distinct silhouettes, no rectangles (keeps placement and pathing simple). AI uses bearers, formations and upgrades on every difficulty. Details: briefs/bearers-formations.md.
- **Also decided while building:** a leading bearer on attack-move pauses (max ~10s) while its followers fight instead of walking into the enemy; without this the AI's porters died first and the waves broke. AI only buys upgrades when it has spare money and an army, after it spent itself into a collapse in early sims. AI-vs-AI sims show the Lamplighter AI still starves of timber mid-game; that predates this work and is on the roadmap.
- **Shipped:** branch claude/project-thread-2hd19l (PR), play link updated.

## 2026-12-14: Ships get a light bearer
- **Asked:** ships need a light bearer too; it can be the Lantern Skiff.
- **Decided:** the Lantern Skiff becomes the fleet's bearer (light 3 to 5, which now actually lights the water; hp 170 to 220; damage 10 to 7 so it leads rather than fights). Mirror for the Gloam: the Eelrider carries darkness (dark 5, hp 210, damage 7). Ships right-clicked onto it follow in a ring; a leading bearer that pauses for a fight still shoots what is in range. Sea bearers keep the Ships behaviour rules. The AI's idle warships fall in behind the nearest sea bearer.
- **Shipped:** pushed to PR #3, play link updated.

## 2026-12-14: Gloam redesign, "Drowned Choir"
- **Asked:** playing as the Gloam the screen felt too bright; before changing it, show redesigns because their look wasn't working.
- **Decided:** three concept directions were drawn (Drowned Choir, Moth & Ash, Hollow Court); Damon picked **Drowned Choir**: the Gloam are deep-sea horrors (isopods, eels, anglers, hermit crabs, jellies) lit only by teal lures. Unit and building names stay as they are for now. Palette: ink-blue hide, teal lure `#3ff0d8`, deep violet only for ink orbs and the vortex.
- **Shipped:** new `src/gloam.ts` draws every Gloam unit and building (Pearl Heart clam, Brood Clam den, egg-sac pods, oyster cache, rock-arch grotto, coral roost, whale-skeleton ossuary, tooth-ring maw, coral lure spires and angler-headed Lurker towers). The Gloam player's view is much darker and blue-tinted, with a faint teal glow over their own dark. UI and glows switched from violet to teal.

## 2026-12-14: Map variety and bridges
- **Asked:** seeds all felt the same; more variation in where the water goes, and bridges.
- **Decided:** five layouts instead of one fixed diagonal strait: The Strait (width, wobble and corner seas now vary), Crossed Rivers (one or two meandering rivers through a central lake), Lakelands (scattered lakes, sometimes joined by a river), Shattered Isles (lots of water, bases on big islands) and Dry Highlands (one winding river, more rock and forest). The seed also rotates and flips the map, so bases start in different corners, and objectives are nudged per seed. Maps stay 180-degree symmetric so neither side is favoured. A Map picker (default Random) and a 🎲 new-seed button sit on the menu; the map name is announced at the start.
- **Bridges:** new terrain tile. Routes between the bases are traced and every water crossing gets a straight two-wide timber bridge (short crossings) or a ford (long ones), until the bases are linked by land. Ships sail under bridges; nothing can be built on them. Bases far from water get a winding creek so docks always have open water. The Leviathan now spawns in the deep water furthest from both bases.
- **Shipped:** pushed to PR #3; play link updated.

## 2026-12-14: Desktop app
- **Asked:** an export of the game "like an application".
- **Decided:** Electron wrapper in `desktop/` that loads the same `dist/index.html`, so the browser and desktop versions never drift apart. Packaged with @electron/packager (no installer yet; a zipped folder with Lanternfall.exe). F11 fullscreen, no menu bar. Checked that the Linux build launches and loads the game.
- **Shipped:** Windows x64 zip in project files (exports/Lanternfall-Windows-x64.zip).

## 2026-12-15: The Last Watch vs The Taken, snatchers in the dark
- **Asked:** after picking the faction redesigns (design thread), put them into the browser game as a new file; neutral wildlife should be the red eyes in the shadows; units and builders near the edge of the light can be snatched (builders die, units take damage scaled by experience and level); heavy units need a new material ("metal I suppose", dark side undecided).
- **Decided:** Lamplighters are drawn as **The Last Watch** (oilskins, wide hats, faces always dark with two amber glints, shuttered timber buildings) and Gloam as **The Taken** (people the dark took, back too tall and thin with wide grins, long fingers, white pinprick eyes and dead Watch lanterns; "wrong, not gory"). Lanterns and pinprick eyes are cosmetic; only units with a light or dark stat change territory. The in-game art reuses the concept SVGs from the roster sheets (`src/art/`, rasterised once in `src/sprites.ts`), so the game and sheets can't drift; anything without art falls back to the old drawing. Teal UI and glows became cold white. Heavy material: Watch heavies get riveted iron barding; Taken heavies get bone with rusted, scavenged Watch iron fused into the skin (Claude's pick, since Damon was unsure).
- **Snatchers:** ground units with supply under 3 in the twilight band at the edge of their side's territory (or out in the wild) are exposed. Once a second, per player, with a 40 to 65 s cooldown (first one after 2:30), an exposed unit may be picked: red eyes open beside it for 1.8 s (ping + alert), and if it hasn't got back into its territory it is dragged into the dark. Workers die; others take 50% max HP, minus 10% per veterancy rank and 8% per tier above 1, never below 12% (heroes 12%). Air and sea units and big units are never taken. Telegraphing plus a cooldown keeps it scary rather than unfair. AI sims: roughly one snatch a minute per side. Neutral "beasts" now draw as a black mass with red eyes, and ambient red eye pairs blink at the edge of claimed land.
- **Shipped:** branch claude/project-thread-qman3u (also merges PR #3 and main's squads); new play link https://claude.ai/artifact/MKKdATbZoZvjfqhPgBp4kU (old link untouched); file copy in project files `exports/lanternfall-watch-vs-taken.html`.
