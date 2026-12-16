# Weather effects

Damon's idea (2026-12-16). Idea only, not scheduled.

Rain, storms, fog and similar weather that you can see and that changes play.

## What exists already
- Timed world events in `src/game.ts`: eclipse, storm (rain), aurora, starfall, fog. Fog cuts sight to 60%; eclipse dims light and hurts units in the dark more; aurora brightens light.
- The `chaosWeather` mutator makes events start earlier.
- PixiJS layer (`src/gpu.ts`) already does wind and embers, so weather can be drawn on the GPU.

## Possible shape
- Proper weather visuals in PixiJS: rain streaks and puddle shine, rolling fog banks, lightning flashes that briefly light the map, snow or ash fall.
- Weather as a system rather than one-off events: it drifts across the map in fronts, so one side of the map can be stormy while the other is clear.
- Gameplay hooks: rain shrinks lamp radius and puts out wildfire; wind pushes fire and fog; lightning can light or wreck things.

## Open questions
- Visual only, or should it change balance? If it changes play, how much?
- Replace the current world events, or sit alongside them?
- Map-wide or local fronts?
