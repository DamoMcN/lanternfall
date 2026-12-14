# Lanternfall: Wild (Build 2)

The "go crazy" variant of Lanternfall: the spec'd skirmish RTS plus extra mechanics and spectacle.
Browser game, TypeScript + HTML5 Canvas, no assets: all art is drawn in code and all audio is synthesised with Web Audio.

## Build
```
npm install
node build.mjs      # writes dist/index.html, a single self-contained file
```
Open `dist/index.html` in a browser to play.

## Source
- `src/data.ts` unit and building stats, damage table
- `src/map.ts` symmetric map generator (strait, fords, objectives)
- `src/path.ts` A* pathfinding
- `src/game.ts` simulation: light/dark, economy, combat, events, Leviathan, fire
- `src/ai.ts` computer opponent (Easy / Normal / Hard)
- `src/render.ts` isometric renderer, lighting overlay, effects, minimap
- `src/audio.ts` synthesised sound effects, generative music, announcer
- `src/main.ts` menus, HUD, input
