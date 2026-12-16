# Day/night cycle

Damon's idea (2026-12-16). Idea only, not scheduled.

Time passes during a match: dusk, night, dawn, a grey "day".

## Possible shape
- The world is always dark, so "day" is a dim grey twilight and night is pitch black. Lamp radius matters more at night.
- At night the dark is stronger: snatchers and dark AI ([[taken-ai-snatchers]], [[dark-ai-factions]]) raid harder; light units are safer at dawn.
- Drawn with the PixiJS colour grade and darkness shader (`src/gpu.ts`), so the shift is smooth.
- A clock on the HUD shows time to the next night.

## Open questions
- Does daytime ever give real light outside lamps, or does it only weaken the dark?
- Cycle length: one night per ~10 minutes in a 40+ minute match?
- How does it combine with world events like eclipse and aurora, and with [[weather]]?
