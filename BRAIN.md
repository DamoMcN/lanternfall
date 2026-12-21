# Brain

The one front door for any agent (Claude, Codex, Cursor...) working on Lanternfall.
Read this first, then follow the links you need.

## Files
- [PROJECT-LOG.md](PROJECT-LOG.md): append-only history of every session: what was asked, what was decided and why, what shipped. Read the last few entries before starting work.
- [ROADMAP.md](ROADMAP.md): the board. Headings are columns, bullets are cards, `[[name]]` opens the full brief in `briefs/name.md`.
- [CODE-MAP.md](CODE-MAP.md): where every system lives (files, functions, tuning numbers, gotchas). Read this before opening source files; keep it updated in the same PR when you add or move a system.
- [README.md](README.md): how to build and where the source lives.

## Standing rules
1. **Before a session ends, append to PROJECT-LOG.md.** Use the template at the top of that file. Never edit or delete earlier entries; if something was wrong, add a new entry that corrects it.
2. **Keep ROADMAP.md true.** Move a card when you start it (Doing) and when it ships (Done). New ideas go in Backlog. A card that needs more than one line gets a brief in `briefs/` and a `[[link]]`.
3. **Pick work from the board.** When asked to "carry on" with no other instruction, take the top card in Next.
4. **Log the why.** A decision without a reason is the thing future sessions get wrong.

## Project at a glance
- Skirmish RTS where light is territory. Lamplighters (amber, burn oil for light) vs the Gloam (violet, strong in shadow). Both playable, asymmetric.
- Browser build: TypeScript + Canvas, all art drawn in code, audio synthesised with Web Audio, bundled into one `dist/index.html`.
- A Unity 6.4 port lives in `unity/` but is **paused** (2026-12-16): it cost too many tokens. Don't work on it unless Damon asks. Unfinished work is on branch `claude/unity-bearers-port`.
- Graphics are moving to **PixiJS (WebGL)** step by step, on branch `claude/pixi-renderer`.
- Claude may merge PRs on this repo (Damon, 2026-12-16).

## Code map (browser build)
- `src/game.ts`: the simulation (units, buildings, light and dark fields, orders, combat). No drawing.
- `src/ai.ts`: the computer opponent. `src/behaviour.ts`: per-category unit rules (the Behaviour tab).
- `src/data.ts`: unit and building stats. `src/map.ts`, `src/path.ts`: map generation and pathfinding.
- `src/render.ts`: all drawing. `Renderer.draw()` runs ground, world objects (depth-sorted), darkness, glows, then HP bars and the minimap. `drawShape()` draws units; `gloam.ts` draws the Gloam/Taken side.
- `src/gpu.ts`: the PixiJS layer (ground, darkness shader, additive glows). The canvas world is drawn offscreen and handed to it each frame; `?canvas` in the URL turns it off.
- `src/main.ts`: menus, HUD, input, game loop. `build.mjs` bundles everything into `dist/index.html`.
