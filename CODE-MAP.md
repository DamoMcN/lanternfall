# Code map

Read this instead of the source. Open only the function you need (`grep -n "name(" src/file.ts`). Never read `game.ts`, `render.ts` or `main.ts` top to bottom.
Checked 2026-12-20 against the systems stack (PRs 16-27, branch `claude/project-thread-wrbltz`). Line numbers drift; function names don't. If you add or move a system, update this file in the same PR.

## Files at a glance
| File | What it is |
|---|---|
| `src/game.ts` (~2000 lines) | The whole simulation: one `Game` class. No drawing. `Ent` (unit/bldg/res/obj) and `Player` interfaces at the top. |
| `src/data.ts` | `UNITS`, `BLDGS`, damage table `MULT`, `BLDG_UPGS`, HQ level costs, research, `BUILD_LIST`. Unit/building stats and descriptions. |
| `src/ai.ts` | Computer opponent (`AI` class, `DIFFS` table); one instance per AI player. |
| `src/dark.ts` | The Gloam/Taken side: holes, swarms, stalkers, pits (`Dark` class). |
| `src/behaviour.ts` | Behaviour tab: per-category unit rules (`CATS`, `catOf`, `defaultRules`). |
| `src/relief.ts`, `src/surface.ts` | Elevation: `makeRelief` builds the hills and cliffs at map generation; `Surface` is the height field shared by rules and drawing. |
| `src/map.ts`, `src/path.ts` | Map generation (`MAP_SIZES`, `LAYOUTS`, tile types) and pathfinding. |
| `src/render.ts` | All canvas drawing (`Renderer.draw()`), `drawShape()` for classic unit art, `bldgPic/unitPic` for UI portraits. |
| `src/gpu.ts` | PixiJS layer (ground, fog/darkness shaders, glows). `?canvas` turns it off. |
| `src/sprites.ts` + `src/art/*.js` | Ink & Ember SVG art pipeline (`ink.js` new, `watch.js` / `taken.js` older). |
| `src/art/inkprops.ts` | Ink & Ember trees: `drawPine(c, kind, burning)` (kinds 0-1 pines, 2 round oak), called from `render.ts` `drawTree` when the ink style is on (sprite keys `tree_p*`, which skip the automatic `inkOutline`). Rocks keep the original art. Classic style keeps the old triangle trees. |
| `src/watcher.ts`, `src/art/dark.ts` | Watcher director; baked Mauler/Crawler art and ink-melt death (see Dark roster). |
| `src/gloam.ts` | Hand-drawn Gloam shapes (`drawGloam`, `drawGloamBldg`). |
| `src/main.ts` | Menus, HUD, input, command card, building windows, game loop. `window.__lw` exposes game/AI for tests. |
| `src/menu.ts` | Menu screens, `SETTINGS` (gfx, `style: 'ink'|'classic'`). |
| `tools/*.mjs` | Playwright test scripts (see Tests). |

## Systems
Tuning numbers: "tune" means `Game.tune` (an object at ~line 1329 of game.ts).

**Combat / tactics**
- `game.ts`: `findTarget`, `engage`, `attack`, `lineOfFire`, `flankMult`, `splash`, `damage` (armour via `MULT` in data.ts), `kill`, `separate`.
- Numbers: `MELEE_CAP=4`, `FLANK_SIDE=1.25`, `FLANK_BACK=1.5` (exported consts near top of game.ts). Damage/range/cooldown live per unit in `data.ts` (`attack:{...}`). `UNIT_HP_MULT=2` scales all unit HP.
- Gotchas: units cap at 4 melee attackers per target, line of fire is blocked by cliffs/buildings/forest, no friendly fire. `dmgBonus`/research are on `Player`.

**Squads, formations, orders**
- `cmdMove/cmdMoveSquads/cmdAttack/cmdFollow/cmdPatrol/cmdExplore`, `setOrder`, `formationTick`, `squadPace`, `doFollow`, `leaderLost`; `slotOffset`/`formation` at file end.
- A squad = units following a leader's id (`Ent.squad`). Either an officer or a light bearer can lead. Scout auto-explore: `exploreRoute/exploreGoal`.

**Morale**
- `moraleTick`, `breakUnit`, `cmdRally` (Rally = key R), `moraleAdd/moraleOf` (squad value, individuals can bolt).
- Numbers are inline in `moraleTick` (outnumbered 1.5/s, dark 0.8/s, wounded 0.8/s, calm recovery 2/s, officer +1/s, squad breaks at 20, lone runner under 40). Not in `tune` yet.
- Fields: `Ent.morale, nerve, routT, routKind ('desert'|...), rallyCd, flankMorale`.

**Sanity / comfort / food**
- `sanityTick` (every 0.5s), `comfortAt`, `breakdown`; comfort buildings are `role: 'comfort' | 'comfort2' | 'comfort3'` (Tavern, Chapel, Hearth Hall) plus the HQ Common Room (Comfort Module upgrade, key `annex`).
- Numbers: `Game.tune` (dark, ally, edge, scaleDiv, lostA/B, turnA/B, reset, commons, annex...). Comfort strength/radius for tavern/chapel/hall are hard-coded inside `comfortAt`; their descriptions in `data.ts` must match. Comfort total caps at 3.2.
- Food: farm `+0.45/s`, people eat `0.03/s` each (`Player.food/foodRate`). Drain scales with `supply / tune.scaleDiv`. Breakdown outcomes: lasting trait, lost (desert), or becomes a Taken (`tkhusk`).

**Wounded / medics / infirmary**
- `goesDown`, `goDown`, `downedTick`, `medicTick`; building key `infirmary`.
- Numbers: `DOWN_CHANCE=0.7`, `DOWN_TIME=90` (bleed-out seconds), `HEAL_TIME=20` (exported consts, top of game.ts). Medics are dedicated carriers.

**People, ranks, officers**
- `Ent.name/rank/xp/officer`; `promote`, `canPromote`, `upgradeUnits` (barracks upgrade into level 2/3 forms, keeps name and rank).
- Officers always carry a torch: `lightOf(e)` (min radius `OFFICER_LIGHT=4`, exported const near top of game.ts) is used by `computeLight`, `hasLantern`, and the render glow/shadow code, so lantern modes (open/hooded/out) apply to them too.
- `PROMOTE_RANK=3` (officer needs rank 3). XP/rank gain is in `kill`.

**Lantern modes / stealth**
- `lanternK` (open 1, hooded 0.4, out 0), `setLantern`; stealth feeds `computeLight`/`computeVis` and enemy acquisition in `findTarget`. Field `Ent.lmode`.

**Dark roster (take-two art): Watcher, Mauler, Crawler**
- `src/watcher.ts` (`Watchers`, `WATCHER` consts): one Watcher at a time per town edge. It walks to the twilight band, stands still, turns its head; after 40 s unseen it reports and a swarm pack goes for the weakest lamp. It is `untouchable` (`Game.damage` returns early, and `canTarget` refuses it, so towers and units never waste shots on it); its report pack respects the swarm cap of 360, flees (speed x2.4) when a player unit is within 7 tiles or after 2 reports, and despawns out of sight. Events `watcherspot`, `watcherreport` (handled in `main.ts`). Unit `watcher` in data.ts, drawn by `case 'watcher'` in `drawShape`. Does not touch `dark.ts`.
- `src/art/dark.ts` (`drawDark`, `drawInkMelt`): draws Mauler (unit key `hollow`) and Crawler (key `angler`) from `src/art/darkatlas.ts`, a GENERATED atlas of pre-baked frames (webp data URL + frame table). Called first thing in `drawShape`; falls back to the old art until the atlas loads. Per-unit state lives on `e.ds` (idle timer, rise, lunge, last frame). Mauler: puddle when idle 4 s, rise, lunge on `atkAnim`. Crawler: flat crack when idle 2 s, long-armed haul walk when moving.
- Death: `Game.kill` pushes an `ink` fx (frame, scale, flip) for owner-2 `angler`/`hollow`; `Renderer.drawFx` melts it with `drawInkMelt`. Eyes are white pinpricks.
- Rebake: `tools/bake-dark/bake.mjs` (Playwright) runs the take-two `engine.js`+`creatures.js` from `/mnt/project-files/concept-art/dark-roster-2/` and writes `atlas.webp` + `atlas.json`; the generator snippet that makes `darkatlas.ts` is in PROJECT-LOG 2026-12-23. Frames are 0.6 scale, creatures face left.

**Dark roster, rest (prepared, NOT spawned)**
- `src/art/dark2.ts` + generated `src/art/darkatlas2.ts` (rebake: `tools/bake-dark/bake2.mjs`, uses take-two `engine.js`, `creatures.js`, `refinements.js`). Unit keys in data.ts: `maulerb` (Dredge), `maulerc` (Hinge), `crawlerc` (Hoop), `smotherer`, `colossus` (set `e.cvar` 0 Gathering / 1 Village / 2 Arch), `imitator` (set `e.copy` = unit key it copies; `drawImitator` in render.ts draws that unit pure black with white eyes). Nothing in `dark.ts`, `watcher.ts` or `game.ts` spawns them; test by hand: `__lw.game.spawnUnit(2, 'colossus', x, y)`.
- Missing on purpose: spawn rules, Smotherer light-eating, Colossus siege/panic, Imitator copy-selection and reveal, Mauler burst. Deaths already melt into ink (fx `ink`, `a2` flag).
- Bundle grows by about 0.9 MB (atlas as data URL; small creatures baked at 0.3 scale, 8 frames, WebP q0.7; Colossus kept at 0.9 on a half-size scene); lazy-load it if size matters before switching these on.

**Light, fog, vision**
- `computeLight` (light/dark field `eff[]`; `lightMine[]` = light from the human's own sources only), `computeVis` (`vis[]`, `explored[]`, both `Uint8Array(N*N)`), `isSafeTile`, `territoryOk` (build placement needs light and explored ground), `areaSeen`.
- Enemy light is not remembered: `updateOverlays` lights a tile from `eff` only while it is currently seen (`vis`), otherwise from `min(eff, lightMine)`. Enemy lit buildings and lantern units glow in unseen land only when `Ent.glow` (16-tile / Extended Tower rule, set in `computeVis`). Enemy buildings still show (drawn frozen: `drawBuilding` sets `this.t = 0` for unseen enemy buildings), units never do; `Renderer.frozenB` hides their work effects and superweapon charge ring. Still live while unseen: level, upgrades, construction stage, and buildings built or destroyed out of sight (no last-seen snapshot yet). `memLight[]` (set in `computeVis` for tiles in view) is drawn at half strength in a muted tone on unseen land as a memory of how lit it was.
- Gotcha: `reveal` (sandbox) fills vis+explored. Render side: `updateOverlays` and `gpu.ts` FOG shader; explored-but-unlit land uses the Sandbox reveal look (merged, PR 28).

**HQ module effects (2026-12-22)** (module slots/art are PR 39; effects are in `game.ts`, numbers in `Game.tune`: extSight, senseBase/senseExt, housing, foodMod, wardR/wardHp/wardSan/wardSanBelow, armoury)
- `hqMods` / `refreshMods()` / `hqMod(owner, key)`: which modules each player's HQ has finished, indexed by owner id 0-4 (AIs can be 1, 3, 4; refreshed every slow tick and in `finishImprove`). `computeVis` looks up Extended Tower halls once per call (`extHalls`).
- Extended Tower (`extended`): HQ sight +5 in `computeVis`; enemy lantern glow range. `Ent.glow` is set in `computeVis` for unseen enemy lantern units within `senseBase` (16) of any of your units/buildings, or `senseExt` (32) of an HQ with the module; `render.ts` draws the faint amber glow only when `e.glow`.
- Housing (`housing`): +5 supply in `recalcSupply`. Food (`food`): +0.25/s, added to the farm count in `sanityTick` (the HQ still counts as a comfort building).
- Infirmary Module (`ward`): `nearWard(e)` (within `wardR`=10 of that HQ): double health regen in the light (slowTick) and +0.6 sanity restore below 60 sanity (`comfortAt`, added after the normal 3.2 comfort cap, so only the ward goes above it).
- Armoury (`armoury`): barracks production speed x1.15 (production tick). Storage limits (Damon, 2026-12-22): `Game.storeCap[owner]` = `tune.storeBase` 1000 + `storeAdd` 1000 per built Storehouse (the `cistern` building renamed Storehouse, `role:'storage'`, still a drop-off; no oil role or Refinery upgrade any more; the AI builds one near a seep like it used to build the cistern) + `storeMod` 500 per HQ Storage Module; computed in `refreshMods`, enforced by `clampRes()` every update (overflow is lost; sandbox human is exempt). HUD shows `x / cap` (red when full).

**Economy / metal / HQ levels / barracks lines**
- `train`, `queueImprove`, `finishImprove`, `itemCost`, `recalcSupply`, `syncHqLevel`, `doGather/doReturn`.
- Resources `Player.res {t,o,m}` (timber, oil, metal). Metal comes from `ore` entities (`kind:'res'`). Costs in `data.ts`: `TIER_COST`, `levelCost` with `LEVEL_COST_MULT/LEVEL_TIME/LEVEL_TIER`, `BLDG_UPGS` (barracks `line2/line3`, beacon annex...), `RESEARCH/researchCost`.
- HQ level IS the tier (`Player.tier`); the Advance button raises it, cottages give housing, stables is a mounted line.

**Gathering buildings and townsfolk (PR for thread "resource buildings and a living town")**
- Gathering buildings (`data.ts`: `lumbercamp`, `rendery`, `mine`, role `'gather'`, fields `gather` ('t'|'o'|'m'), `rate`, `reach`) need their crew (the townsfolk below, 2 each): `gatherTick` (called from `slowTick`, every 0.5s) takes `rate` x (living crew / `folk`) per second from the nearest tree tile / seep / ore within `reach` and adds it to the owner's `res` (sets `Ent.working`). `canPlace` calls `gatherNear` ("Needs a wood nearby" etc.; lumber camp needs 8 tree tiles). They are also drop-offs for their own resource only (`doReturn` filters on `b.gather`). Numbers: lumber 0.9 t/s reach 7, rendery 0.7 o/s reach 6, mine 0.5 m/s reach 6. Watch only; the AI does not build them yet; Gloam has none.
- Tree regrowth: `regrow` map (tile -> time), `REGROW_TIME=360`s, `regrowTick` restores half the original tree amount when nothing stands on the tile. Only trees felled by workers or camps regrow (not fire).
- Townsfolk: `Game.folk: Folk[]` (not Ents, not selectable, no supply). `BldgDef.folk` = how many each building keeps (lumbercamp/rendery/mine 2, tavern 2, chapel 1, hearthhall 2, infirmary 1). `folkSpawnTick` (slowTick) spawns them at the HQ only while supply < cap (food does not gate them; full housing sets `Ent.noRoom`, shown as a small "No room: build housing" label on the building); `FOLK_FIRST=6`s, `FOLK_RESPAWN=90`s after a death (`Ent.folkT`). `folkTick` (every frame, keep it cheap: the HQ lookup only runs while fleeing): walk/work, flee to the HQ when raiders are within 7 tiles, die when one gets within 1.4 (small `sanityShock`). Townsfolk eat like everyone else (`foodRate` counts `supply + folk`, 0.03 each; workers already counted via supply). Comfort/infirmary folk sometimes walk in (`state 'enter'`), vanish for 6-16s (`'in'`, safe from raiders, not drawn) and step back out of the door. Gathering buildings produce `rate x crew/folk`; no crew, no output. `folkPick` chooses where they go (tree, ore, seep or around the door). Drawn by `render.ts` `drawFolk` (via `dynDraw` when GPU is on). Gather-building work effects: `drawWorkFx`. Tar pit seep look: `drawTarPit`. Art keys `lumbercamp/rendery/mine` live in `art/ink.js` `BLD2`.
**Players, teams, several AIs**
- Owner ids: `0` you, `1` first AI, `2` = `DARK` (swarm/Taken/guards, never a player), `3` and `4` extra AIs. Use `isP(owner)` (game.ts export) for "is a real player", never `owner < 2`. `Game.pids` = owners playing this match (`[0,1]`, `[0,1,3]` or `[0,1,3,4]`); unused slots in `players[]` exist but are `alive=false`.
- `Player.team`: `isEnemy(a,b)` is true when teams differ (dark is team 99), `isAlly` = same team, other player. Teams mode (menu "Sides", needs 3 AIs): you + owner 3 vs owners 1 + 4. Otherwise everyone is their own team.
- `Game.starts` is indexed by owner id (slot 2 is a copy of base 0 so min-distance maths ignores it). `generateMap(seed, layout, players)`: bases 0/1 as before; with 3-4 players base 3 = base 0 turned a quarter circle round the centre and base 4 its 180-degree mirror (fair to each other, not exact copies of 0/1). Extra bases get seeps, ore, groves, a dock channel and a bridge/ford link to base 0. 2-player maps are unchanged. Small maps only ever get 1 AI.
- End of match (`update`, defeat check): a player with no buildings/workers is `alive=false` and fires `eliminated`; `winner` = you if only your side is left, or an owner id of the surviving side if you are eliminated. Lighthouses/shrines: several owners share the capture sign, a point held by someone else is neutralised first.
- AI: `main.ts` keeps `ais[]` (one `AI` per non-human pid; `ai` is the first). `AI.foe(owner)` = enemy player; targets, threats and the rally point use the nearest enemy.
- Who the AI attacks (2+ foes): `AI.pickFoe` scores every enemy player (closeness 1.0, weakness 0.8, threat 0.6, busy-with-a-third-party 0.7, revenge 1.5, `grudge()` hook, +0.4 stickiness; each AI's weights get a random +-30%) and keeps the pick ~25 s (`focus`, `focusT`). `attackTarget` then takes that player's nearest building. Revenge/opportunism read the damage ledger in game.ts: `hurtBy(victim, attacker)` (fades over ~90 s), `fightT[a][b]`, filled by `noteHit` inside `damage`. Faction hatred goes in the `GRUDGES` table at the top of ai.ts (key = my faction code + theirs, value added to the score; empty now). Defence (`findThreat`) and super strikes still treat every foe alike.
- Look: all AIs use the Saints tint; ring/minimap red for foes, blue for allies, green you.
- Test: `node tools/sim-multi.mjs <ais> <minutes> [difficulty] [teams 0|1] [size] [seed]` (set `CHROME` to a chromium binary).

**AI**
- `ai.ts`: `update` (tick), `produce`, `build`, `improve`, `expandLight`, `formUp`, `attackTarget`, `sendObjectiveSquad`. Difficulty numbers in `DIFFS` at top.
- Gotchas: AI does not mine metal or use barracks upgrades. `sanityTick` has an AI-only safety net (gives timber if stuck).

**Gloam / Taken / map events**
- `dark.ts` `Dark.place/update/sendPack/updateStalkers/updatePits`; consts `SWARM_CAP`, `BLOOD_PACK_EVERY`. Game side: `updateEvents`, `updateObjective`, `updateSnatch`, `updateLeviathan`, `updateZones`, `updateFire`.

**Elevation (hills, cliffs, high ground)**
- `relief.ts` `makeRelief` (called at the end of `map.ts` generate): height field `grade` 0..3 levels as terraced shelves joined by slopes, symmetric between the two sides, bases flat on level 1, shores slope to the water, cliffs = steep tiles turned into `T_ROCK` (`GenMap.cliffs`). Consts `MAX_GRADE`, `MAX_STEP=0.6` (steepest grade change per tile).
- `surface.ts` `Surface` (`game.surf`): corner heights `hv`, `height(x,y)`, `slope`, `range` (footprint flatness), `level` per tile. `LIFT=24` px per level at zoom 1. Corner steps are clamped to 0.6 per tile, except across cliff faces (the corners of a cliff band are left apart by +/-0.55 levels so the face stands tall).
- Rules in `game.ts`: slope speed in `unitSpeed`, `elevMult` (+10%/-5% damage per level, melee half, air ignores), `heightOver`, sight +0.5/level in `computeVis`, `lineOfFire` blocked by terrain above the eye line, morale steadier on high ground (`moraleTick`), lamp radius x(1+0.05*height) in `computeLight`, `canPlace` rejects footprints with `surf.range > 0.4` ("Ground too steep").
- Cliffs and ramps: `makeRelief` also returns `mask` (cliff tiles, kept as `GenMap.cliffMask` -> `game.cliffMask`) and opens a ramp (radius 2.6, dirt) through each cliff band at least 17 tiles apart, mirrored so both sides get the same passes. Cliffs are thin lines (only tiles on a whole-level step); `mask` holds the material: 1 stone (high hills), 2 earth bluff, 3 chalk (low ground). Cliff tiles have no boulder sprites: the face is the lifted ground itself, painted in `render.ts buildTexture` (the cliff block): the terrain colour pulled towards stone / earth / chalk, lit from the upper left, shadowed at the foot, one soft ink line on the lip, so it blends into the terrain (no separate cliff object or mesh). Cliff lines are blurred-contour smooth and stubby ends are pruned (`relief.ts`). `surface.ts` also rounds the corner heights next to cliff tiles (half-way to the mean of the 8 neighbours, before the slope clamp) so a ledge running diagonally over the tile grid is not a row of steps.
- AI: `ai.ts findSpot` scores tower and light buildings by height (5 per level) so they go on high ground.
- Ground detail (`render.ts buildTexture`): soft colour patches, dirt yard and worn tracks round each base, fallen logs and stones on grass. Tile colours are mixed with a cubic B-spline over the 4x4 nearest tiles (`bsw`, `tcol`), and the ground texture uses linear filtering, so colour changes ease over ~2 tiles and no tile edges show (bake speed: the B-spline/shore weights are cached per texel offset (`wtab`), the 4x4 water count per tile (`nwT`), and the patch sines per row/column; keep new per-pixel work out of that loop, it runs ~9.4M times on Large); cliff band edges fade via a bilinear weight `cw`. Next to water (any water and any land in the 4x4 window) it uses a tighter one-tile smoothstep blend so teal does not smear onto the shore.
- Drawing: `Camera.toScreen` subtracts the lift, `Camera.toWorld` undoes it by scanning from the near side back (first hit = the visible surface, even behind a cliff) then bisecting (only when `cam.surf` is set, i.e. WebGL on; the `?canvas` fallback draws flat but still plays with hills). `gpu.ts` `terrainGeom` builds one displaced (N+1)^2 mesh, triangles listed back to front by x+y, shared by ground, darkness, water and fog. `render.ts` `buildTexture` bakes hillshade (light from upper left) and an ink contour on each slope midline; `buildMini` shades the minimap by height.

## Camera rotation (Q / E)
- `Camera` (`render.ts` top) turns the view in quarter turns about the map centre: `rot` (target, integer), `ang` (eased radians, `step(dt)` called at the top of `Renderer.draw`, rate 11/s, keeps the centre ground point fixed). `rotate/unrotate` map world <-> turned coords; `toScreen/toWorld/centerOn` all go through them, so clicks, drag boxes, pings and every `cam.toScreen` caller follow for free. Ground, darkness, water and fog share `cam.tileMatrix()` (also used by `setTileTransform` and `drawMinimap`, which rotates too; `miniToWorld` unrotates).
- Depth sort uses `cam.dep(x,y)` (turned x+y) for units, buildings, folk, holes; tiles use `Renderer.dp(x,y)`. Anything new in `draws` must use these, not raw `x + y`.
- Keys: `Q` turns anticlockwise, `E` clockwise (`main.ts` keydown, before the command-card keys). Command-card key strings are now `'WRTYUIOZPNMXVC'` (Q and E removed) and Explore moved from E to C. Wheel-zoom keeps the point under the mouse using rotated coords.
- Screen sizes must not come from footprint corner differences (they swap or go negative when turned): e.g. the building ground-wear patch takes its size from `e.size` and zoom.
- Art is NOT redrawn per angle (Damon chose flat sprites): sprites and building art stay front-facing, only positions/footprints/ground turn. Hillshade is baked in map space so its light direction turns with the map.
- Cliff cover: `Camera.cliff` (= `game.cliffMask`) + `hiddenByTerrain(x,y)` walks the same screen column toward the viewer; if it crosses a cliff band and comes out on ground > 0.3 level higher, the wall hides the point. Used in `draw()` for ground units (enemies skipped, own units drawn at 30% alpha as a ghost, `hiddenIds` hides their HP bar/rank) and townsfolk. Buildings are deliberately not covered (Damon, later idea in ideas.md). Works at all four angles; cost about 12 lookups per unit per frame.

**Unit movement unsticking (2026-12-22)**
- `separate`: `am` = the second unit's share of a push; someone standing still now takes most of it (it was reversed, so idle units acted like walls). Two units walking roughly head-on (`cos(facing diff) < 0.3`) also get a sideways push in opposite directions so they slide past in 1-tile lanes.
- `moveTo`: an intermediate waypoint counts as passed within 0.45 tiles, the last one within 0.3, so a crowd sharing one waypoint stops shoving round its centre.
- `regrowTick`: a felled tree only regrows when no ground unit is within 2.5 tiles and it would not leave a neighbouring open tile with no open side (stops workers being sealed into pockets).
- Route budget (the real "ignores orders" bug): `Game.pathBudget` = 14 routes per tick, used in list order, so once a match was busy (~10 min) it ran out every tick and the newest units (trained last, end of the list) never got a route. Now in `moveTo`/`doGather` a unit refused for 0.5 s (`Ent.pathWait`) routes anyway. Also: a blocked step sets `path = []` + `pathT` (re-route after 0.25 s, not every tick); `followMove` keeps an empty path instead of clearing it (followers with an unreachable slot re-routed every tick); a unit already standing on a blocked tile may walk off it. Budget ran out on 100% of ticks at 12 min before, ~2% after; new units at 12-15 min in a 4-player match: some never moved before, all within 0.5 s after.
- Test: `/tmp`-style harness idea: two groups of 5 crossing head-on through a 1-tile lane between a lamp-post row and a barracks went from 0/10 through in 40 s to all through in 5.5 s.

## Render layers (`Renderer.draw`)
Order: ground (GPU) -> world objects depth-sorted (trees, rocks, ore, buildings via `drawBuilding`/`drawBldgArt`, units via `drawUnit`) -> darkness/fog -> glows (`drawEmissive`, `drawEyes`, `drawMotes`) -> fx/projectiles/zones -> HP bars, rank, queues -> minimap (`drawMinimap`). Placement/targeting overlays near the end. `drawLevel` shows building level add-ons, `drawTower/drawSpire` special buildings.
- Gotcha: with GPU on, the canvas world draws offscreen (`gpu.worldCtx`) then Pixi composites; animated bits use `gpu.dyn` sprites. `Camera` (`render.ts` top) converts world/screen with `TW=64, TH=32`.

## UI (`main.ts`)
- Pause menu (v0.5.1): `#pausemenu` overlay in index.html (Resume / Settings / Quit with confirm). `openPauseMenu/closePauseMenu/pmOpen` in main.ts set `paused`, remembering `pmWasPaused`. Opened by Esc (only when there's nothing to cancel and no selection) or the ⏸ HUD button; Esc closes it and swallows all other keys. Settings reuse the `data-set` toggles (menu.ts binds both `#m-settings` and `#pausemenu`). Quit-yes hides HUD and shows `#menu` (same as `#again`). `Pause`/`F10`/`Ctrl+P` = `togglePause()`: plain freeze with `#pausebanner`, no menu. Plain `P` stays Patrol. Camera still works while paused.
- HUD `updateHud`; squads panel `updateSquads/squadRowsNow`; command card `cardTabs/cardButtons/refreshCard` with tabs (`TAB_NAMES`, `ROLE_TAB` maps building role to tab; new building roles must be added there); train from anywhere `trainAnywhere`.
- Building windows (PR 27): `openBWin/renderBWin/closeBWin/updateBWins`, `bldgButtons` builds the train/upgrade buttons; tray in `updateTray`.
- Input `setupInput`, `rightClick/commandAt`; Behaviour tab `renderBehaviour` (saves to localStorage `lanternfall.rules`); events and banners in `onGameEvent`.
- Portraits: `bldgPic/unitPic/unitIcon` in render.ts.

## Art pipeline
- `sprites.ts`: `sprite(f, key, lvl, px)` caches an SVG-rendered canvas; `hasArt`; palettes `INKW_PAL` etc.; `UP_ART` reuses art for level 2/3 units; `LEVELLED` buildings get per-level art; `autoInk` inks anything without hand art. Faction codes: `L` Watch/Lamplighters, `G` Gloam, `S` Saints.
- Lamp post size (v0.5.1, Damon 2026-12-22): `render.ts` const `LAMP_SC = [0.16, 0.25, 0.36]` is the sprite scale per level I-III for the 1x1 `lamppost` in `drawBldgArt` (other 1x1 buildings 0.36, ink watchtower 0.5). The amber light glow for lamp posts (`glowAt` in the world-glow pass) sits at lift `[30, 50, 80][level-1]` px and uses radius factor 9 (other buildings 14), so the glow stays on the lamp head. Lamp post build time `time: 1.5` in `data.ts` (was 9 s; 1.5 s of one worker's time, so about 1 s with 2 workers; levels II/III upgrade times unchanged).
- `art/ink.js` (`INK_L`, `INK_G`, hand-inked, current style; lamp post levels I-III come from the `LP3` block at the end of the file (Damon's sketches); a block before it overrides barracks, stables, infirmary, tavern, chapel, hearthhall, cistern (storehouse look), dockyard, aerie (Dye Works), foundry and sunforge with the distinct 2026-12-22 designs; the Watch cottage has three levels: hovel, two-family house, communal longhouse for several families, `CMN.cottage`), `watch.js`/`taken.js` (older SVG sets). Sources and generators live in the shared folder `concept-art/ink-ember/` (not in repo).
- Add art: put an SVG string in the right export keyed by unit/building key; if missing, `autoInk` or `drawShape` (classic) fills in. `SETTINGS.style='classic'` skips Ink.

## Tests / tools
- Build: `node build.mjs` (writes `dist/index.html`). Type check: `npx tsc --noEmit`. No unit test suite.
- `tools/sim.mjs <L|G> <minutes> <difficulty>`: headless full-match sim through `window.__lw` (loads `dist/index.html`). Others: `ui.mjs` (UI), `shot.mjs` (screenshot), `fps.mjs`/`prof.mjs`/`rprof.mjs` (perf), `flow.mjs`, `vis.mjs`, `fx.mjs`, `diag.mjs`.
- Gotcha: scripts hard-code `/home/user/lw/dist/index.html` and `/usr/bin/google-chrome`; edit the paths first.
- HQ modules (2026-12-22): the Beacon Hall is just the middle tower; `HQART` block in `art/ink.js` (before the hatch-strip block) draws tower levels I (all timber), II (stone base) and III (stone, balcony, turrets) plus modules. `INK_L.beacon(c,k,level,mods)`; `render.ts` passes the HQ's `upgs` joined with commas as `mods`, art maps `ballistae` to the Defensive Tower (top) and `extended` to the Extended Tower (top, normal tower plus one timber section), and `annex/housing/food/storage/ward/armoury` to side modules (first bought goes right, second left). `BLDG_UPGS.beacon` entries carry `slot: 'top'|'side'`; `improveInfo` in `game.ts` allows 1 top and 2 side modules (counting queued). Effects: `ballistae` (fire x2) and `annex` (comfort) are real; the other modules are art-only with placeholder costs until Damon confirms effects. The old wings, bell and oil store are no longer drawn. Sockets: `improveInfo` (game.ts) refuses a module when its socket is full (1 top, 2 side, queued ones count); command card hotkeys K/J/G only cover the first three modules (`main.ts`, the rest have no hotkey).
- Building blocking (2026-12-22, v0.5.1): `occ` still marks every footprint tile (placement, line of fire), but `game.soft` marks the empty corner tiles of footprints size >=3 (tiles within `cut` Manhattan steps of a corner; cut 1 for sizes 3-4, 2 for size 5; none for 1-2) and `passGround`/`passWoods` let units walk over them, so units cut past the diamond corners instead of detouring around the invisible square. Set in `placeBuilding`, cleared when the building dies. Sea passing is unchanged.
- `render.ts` `drawGroundWear` (ink style only, drawn through `drawGroundWearCached`, which renders each look once into `wearCache` and blits it: the gradients cost ~0.2 ms per building per frame uncached): worn grass patch plus soft cast shadow hugging the base of each building, called from the building draw in place of the old dark footprint diamond. `drawFarmPlot` gives the farm a square worn-earth plot over its full footprint. Classic style keeps the diamond.
