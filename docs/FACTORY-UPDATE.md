# Clockwork Factory

Clockwork Factory replaces Haunted Mansion as world 4 in the latest supplied Flipside Rush build. Open `factory-preview.html` for an unranked run starting directly in the factory. `index.html` plays the complete game, and `music-preview.html` lets you select Factory and turn sound on to hear its music.

## The level

- Dark teal steel, copper and brass, amber furnace light, large turning gears, riveted boilers, gauges, pipes, and distant steam.
- Moving conveyor trim and warning stripes outside the corridor.
- Brightly outlined piston presses replace the drapes and furniture. Gear housings replace portraits. Swinging gears replace the clock pendulums.
- A small magnetic-footed robot replaces the ghost; green energy cells replace spirit wisps.
- The original **Assembly Line** composition uses a four-beat industrial groove with pulsing bass, a plucked melody, and metallic percussion. Mechanical effects replace the haunted sounds.
- The stage goal is now **Shift starter**, unlocking a Copper trail. Its saved identifier is retained so previously earned progress remains recognized.

Artwork uses Canvas paths and gradients and works offline. Reduced motion stops decorative gear rotation and steam drift along with the game's existing motion reductions. The factory supports both horizontal and vertical play.

## Integration

This package starts from the supplied `flipside-rush-main.zip`, including vertical play, near misses, daily challenges, the shared JavaScript/CSS structure, and the revised difficulty. Only world 4 is replaced. The timing, hitboxes, generator, and scoring rules are retained.

To update your site, copy the package's root files into your repository, including `game.js`, `index.html`, `world-preview.html`, `music-preview.html`, and `factory-preview.html`. These pages use the shared `game.css`. Replacing only `index.html` does not install the level.

## Checks

- Controlled comparisons of worlds 1–3 matched their previous artwork, allowing one color level for browser compositor rounding.
- Four seeded gameplay traces starting in stages 4 and 4-2 matched the supplied build's score, progression, player motion, corridor size, and outcomes.
- The factory song was rendered through two full loops. Flip, landing, pickup, collision, and steam effects were rendered individually. None produced invalid samples or clipping.
- Factory practice, normal and ceiling robot poses, narrow corridors, preview selection, pause/resume, and the Factory music preview were checked in desktop Microsoft Edge.
- Landscape desktop, portrait-phone, and landscape-phone images were rendered and inspected. Physical-phone performance has not been tested.

The earlier graphics, audio, and gameplay notes are retained as development history. `FACTORY-UPDATE.md` describes this replacement.
