# Lanternfall

A skirmish RTS where light is territory: Lamplighters burn oil to push back the dark, the Gloam thrive in shadow.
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
- `src/pfx.ts` pixel-art effects (explosions, hit sparks, souls, implosions, lightning, splashes), baked at match start; F9 switches between them and the classic effects
- `src/vendor/pixelfx/` a trimmed copy of [pixelfx](https://github.com/patch-gg/pixelfx) (MIT, commit 5294518), only the core and the effects we use. See its LICENSE and NOTICE.md
