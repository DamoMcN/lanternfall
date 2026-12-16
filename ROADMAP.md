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

## Ideas
Damon's ideas, collected but not scheduled. Move a card to Next when Damon picks it.
- Weather effects: rain, storms, fog fronts drawn with PixiJS [[weather]]
- The Taken become the snatchers and are AI-only, not a playable side [[taken-ai-snatchers]]
- More light factions on the map (Candle Saints, Soot & Brass) [[more-light-factions]]
- Dark factions as AI that live in the dark [[dark-ai-factions]]
- Day/night cycle: nights when the dark grows stronger [[day-night-cycle]]
- Multiplayer on a shared world map: claim regions, diplomacy or war when players meet [[multiplayer-world-map]]

## Backlog
- Campaign: one persistent map across ~4 regions [[campaign]]

## Done
- Design settled (light is territory, two asymmetric factions)
- Wild build chosen as the main game
- Firebreaks (key G)
- Renamed to Lanternfall
- Project log, roadmap and brain files
- Desktop .exe (Electron, fullscreen, GPU) on `claude/pixi-renderer`
