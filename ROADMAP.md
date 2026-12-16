# Roadmap

Headings are columns, bullets are cards. `[[name]]` opens `briefs/name.md`.
Move cards as work starts and ships; log the reason in PROJECT-LOG.md.

## Doing
- Draw the game with PixiJS (WebGL): ground, darkness, glows, bloom, grade, lamp shadows, water, wind and embers done on `claude/pixi-renderer`; next move units, trees and buildings onto the GPU for big-battle speed

## Waiting for review
- Pixel-art battle effects (PR 2)
- Light bearers, formations, Behaviour tab, building upgrades (PR 3)
- The Last Watch vs the Taken redesign, snatchers (PR 4; includes PR 3)

## Paused
- Port the game to Unity 6.4 in `unity/` [[unity-port]] (too many tokens; unfinished work on `claude/unity-bearers-port`)
- Pixel-art effects pass and Blender MCP setup for 3D assets

## Next
- Steam build: achievements, cloud saves, signed installer (near the end)
- AI learns to use firebreaks
- Balance pass: Lamplighters vs Gloam win rates across all three difficulties

## Backlog
- Campaign: one persistent map across ~4 regions [[campaign]]

## Done
- Design settled (light is territory, two asymmetric factions)
- Wild build chosen as the main game
- Firebreaks (key G)
- Renamed to Lanternfall
- Project log, roadmap and brain files
- Desktop .exe (Electron, fullscreen, GPU) on `claude/pixi-renderer`
