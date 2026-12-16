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
- `src/behaviour.ts` Behaviour tab rules (what units decide on their own)
- `src/render.ts` isometric renderer, lighting overlay, effects, minimap
- `src/audio.ts` synthesised sound effects, generative music, announcer
- `src/main.ts` menus, HUD, input

## Desktop app

`desktop/` wraps the same single-file build in Electron so it runs as a normal app.

```
node build.mjs            # build dist/index.html
cd desktop && npm install
npm start                 # run it
npm run pack:win          # Windows app in desktop/out/Lanternfall-win32-x64 (also pack:mac, pack:linux)
```
It starts fullscreen; F11 toggles fullscreen. It runs on the graphics card (PixiJS); tested at 60 fps on an AMD Radeon laptop GPU.
