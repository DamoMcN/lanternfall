# File map

Every file and folder in Lanternfall, what it is, and whether it's current. Written for anyone new to the project, human or AI.
Last checked: 2026-12-17, against `main` at commit `4b95a35` (PR #12).

**Start here:** [BRAIN.md](BRAIN.md) (front door and rules), then the last few entries of [PROJECT-LOG.md](PROJECT-LOG.md), then [ROADMAP.md](ROADMAP.md).

## What's live and what isn't
| Area | Status |
|---|---|
| Browser game (`src/`, `index.html`, `build.mjs`, `dist/index.html`) | **Live.** This is the game. |
| Desktop app (`desktop/`) | Live. Electron wrapper around `dist/index.html`. |
| Test scripts (`tools/`) | Work, but have stale hard-coded paths (see below). |
| Unity port (`unity/`) | **Paused** since 2026-12-16. Don't touch unless Damon asks. |
| Old branches | Mostly merged already. See "Branches". |

## Repo root
| File | What it is |
|---|---|
| `BRAIN.md` | Front door for agents: links, standing rules, project summary, code map. Read first. |
| `CLAUDE.md`, `AGENTS.md` | Both just point to BRAIN.md (for Claude Code and for Codex/Cursor-style agents). |
| `PROJECT-LOG.md` | Append-only history: one entry per session (Asked / Decided and why / Shipped). Never edit old entries. |
| `ROADMAP.md` | The board. Headings = columns (Doing, Waiting for review, Paused, Next, Backlog, Done), bullets = cards. |
| `FILE-MAP.md` | This file. |
| `README.md` | How to build the browser game and the desktop app. |
| `briefs/` | Long-form briefs for roadmap cards that need more than one line (`[[name]]` in ROADMAP.md opens `briefs/name.md`). |
| `index.html` | HTML template: page shell, CSS, HUD and menu markup. `build.mjs` inlines the bundled JS into it. |
| `build.mjs` | Build script: esbuild bundles `src/main.ts` and everything it imports into one minified script, inlined into `dist/index.html`. |
| `package.json`, `package-lock.json` | Dependencies: `pixi.js` and `pixi-filters` (runtime), `esbuild`, `typescript`, `playwright` (dev). No npm scripts; run `node build.mjs`. |
| `tsconfig.json` | TypeScript settings (type-checking only; esbuild does the actual build). |
| `.gitignore` | Ignores `node_modules` etc. |

### `briefs/`
| File | What it is |
|---|---|
| `bearers-formations.md` | Light bearers, formations, Behaviour tab, building upgrades. Shipped. |
| `campaign.md` | Backlog idea: one persistent campaign map across ~4 regions. Not started. |
| `unity-port.md` | The paused Unity 6.4 port: what was done, what's left. |

### `dist/` (built output, committed)
| File | What it is |
|---|---|
| `index.html` | **The whole game in one self-contained file** (~900 KB). Open it in a browser to play. Rebuild with `node build.mjs` after changing `src/`. |
| `dbg.html` | Old unminified debug build (still titled "Lanternfall: Wild"), used by `tools/prof.mjs` and `tools/rprof.mjs` for profiling. **Stale**; nothing regenerates it. |

## `src/`: the browser game (TypeScript, ~6,000 lines)
Everything is drawn in code (no image files) and all sound is synthesised. The simulation and the drawing are kept apart.

| File | Size | What it is |
|---|---|---|
| `main.ts` | 68 KB | Entry point. HUD, selection panel, command card, squad panel, input (mouse, keys, Shift-queued orders), game loop. Exposes `window.__lw` for test scripts. |
| `game.ts` | 111 KB | **The simulation.** Entities (units, buildings), economy, light and dark fields, vision, orders, pathing calls, combat, squads/formations, world events (Blood Moon, storm, fog, aurora...), wildfire and firebreaks, mutators. No drawing. |
| `render.ts` | 129 KB | All canvas drawing: isometric ground, depth-sorted world objects, darkness overlay, glows, effects, HP bars, order lines, minimap. `drawShape()` draws units. |
| `gpu.ts` | 19 KB | PixiJS (WebGL) layer: ground, darkness shader, additive glows and bloom. The canvas world is drawn offscreen and handed to it every frame. `?canvas` in the URL turns it off. |
| `data.ts` | 26 KB | Unit and building stats for every faction, damage multipliers table, upgrade/level costs, palettes. Change balance here. |
| `ai.ts` | 21 KB | Computer opponent for the rival light faction. One brain; Easy/Normal/Hard change think speed, worker count and attack timing. |
| `dark.ts` | 16 KB | The neutral dark threats (owner 2, hostile to both players): the swarm (anglers out of caves and holes, raids, Blood Moon surges) and the Taken (pits, stalkers/snatchers, the Tall One). |
| `behaviour.ts` | 4 KB | Behaviour tab rules: what each unit category (workers, infantry, ranged, bearers, siege, ships, air) decides on its own. |
| `map.ts` | 22 KB | Map generator: Large 384 / Medium 256 / Small 128 (`setMapSize`), five layouts (strait, rivers, lakes, isles, highlands), tile types, base placement, objectives, caves. `N` is the current map size. |
| `path.ts` | 5 KB | A* pathfinding on the tile grid (typed-array heap, weighted heuristic on long searches). |
| `menu.ts` | 9 KB | Title screen (mist effect), Skirmish setup with map previews and size buttons, Settings. |
| `audio.ts` | 11 KB | Synth sound effects, generative ambient music, speech-synthesis announcer. |
| `sprites.ts` | 4 KB | Turns the concept-art SVGs in `art/` into canvases once, then blits them. Also holds palette swaps (`'S'` = Candle Saints recolour of the Watch). |
| `gloam.ts` | 24 KB | Draws the "Drowned Choir" deep-sea horrors in code. Now only used for the swarm's Angler placeholder. |
| `art/watch.js` | 26 KB | The Last Watch (light faction) units and buildings as SVG strings, from the concept-art roster. |
| `art/taken.js` | 20 KB | The Taken (dark creatures) as SVG strings. |

### Factions as of now (names in code are older than the names in design)
- **The Last Watch** (player, light): code faction `'L'` ("Lamplighters"), art in `art/watch.js`.
- **Candle Saints** (rival, light): for now the same Watch units with a wax-red palette (`'S'` in `sprites.ts`). Own roster is on the roadmap.
- **The swarm** (neutral dark, `dark.ts`): Angler placeholder art from `gloam.ts`.
- **The Taken** (neutral dark, `dark.ts`): art in `art/taken.js`.
- Code faction `'G'` ("Gloam") still exists in `data.ts`; it's no longer playable.

## `tools/`: test and debug scripts
Playwright scripts that open `dist/index.html` in headless Chrome, drive the game through `window.__lw`, and print results or save screenshots to `/tmp`.
**Known stale bits:** they hard-code `file:///home/user/lw/dist/...` (old folder name, now `lanternfall/`) and `executablePath: '/usr/bin/google-chrome'`; some assume `N = 128`. Fix the path before running.

| File | What it does |
|---|---|
| `sim.mjs` | Headless AI-vs-AI game for N minutes; prints a summary. Main regression check. |
| `diag.mjs` | AI-vs-AI run that logs per-player economy/army stats each minute. |
| `vis.mjs` | AI-vs-AI for N minutes, then screenshots the biggest fight. |
| `passive.mjs` | Lets the AI play a passive human on each difficulty; prints first loss and end time. |
| `shot.mjs` | Takes screenshots of a running game (and reports page errors). |
| `fx.mjs` | Spawns armies and screenshots battle effects. |
| `ui.mjs` | Clicks through the HUD: box-select workers, place a building, screenshots. |
| `flow.mjs` | Scripted worker flow: select, gather wood, build. |
| `fb.mjs`, `fb2.mjs` | Firebreak and wildfire tests. |
| `fps.mjs` | Measures frame rate. |
| `prof.mjs`, `rprof.mjs` | Profiling (sim and render) using `dist/dbg.html`. |
| `mapview.ts` | Prints a generated map as ASCII text (`seed` as argument). |

## `desktop/`: Windows/Mac/Linux app (Electron)
| File | What it is |
|---|---|
| `main.js` | Electron shell: one fullscreen window that loads the game; F11 toggles fullscreen. |
| `prep.mjs` | Copies `../dist/index.html` into the app before running/packing. |
| `package.json` | Scripts: `npm start`, `npm run pack:win` / `pack:mac` / `pack:linux` (output in `desktop/out/`). |
| `package-lock.json`, `.gitignore` | Lockfile; ignores `out/` and `node_modules`. |

## `unity/`: Unity 6.4 port (PAUSED)
Paused 2026-12-16 (too costly in tokens). The newest unfinished work is on branch `claude/unity-bearers-port`, not main. Standard Unity project (URP). The parts worth knowing:
| Path | What it is |
|---|---|
| `Assets/Lanternfall/Lanternfall.unity` | The game scene. |
| `Assets/Lanternfall/Scripts/GameRunner.cs` | Boots the sim and views. |
| `Assets/Lanternfall/Scripts/Sim/` | C# port of the simulation: `Game.cs`, `AI.cs`, `Data.cs`, `MapGen.cs`. |
| `Assets/Lanternfall/Scripts/View/` | Camera, HUD and menus, entity/FX views, ground painter, input, sound, visual style. |
| `Assets/Lanternfall/Resources/LanternfallMats/` | Six materials (lit/unlit, emissive, additive, particles). |
| `Assets/Settings/`, `ProjectSettings/`, `Packages/` | Unity's render pipeline, project and package settings. |
| `Assets/Scenes/SampleScene.unity`, `Assets/TutorialInfo/`, `Assets/Readme.asset` | Unity template leftovers; unused. |

## Branches
All `claude/project-thread-*` branches are per-conversation work branches. Most are fully merged into main.

| Branch | State |
|---|---|
| `main` | The current game. |
| `claude/unity-bearers-port` | 1 unmerged commit: unfinished Unity port of bearers/formations/upgrades. Paused. |
| `claude/project-thread-w07ic9` | 1 unmerged commit: pixel-art effects (PR #2). Damon closed it; kept for reference only. |
| `claude/project-thread-7eko0w` | 1 unmerged commit: moved game ideas out of the repo (they now live in the project's shared files). |
| `claude/pixi-renderer` and every other `claude/project-thread-*` | Fully merged; nothing to pick up. |
| Tag `v0.1` | First release (PixiJS renderer, desktop .exe). |

## Outside the repo
Damon's Claude project also has a shared files folder (screenshots, mockups, concept-art pages, exported builds, idea notes). Those files are **not** in this repo. If you were given a copy, its map is in that folder at `notes/file-map.md`.
