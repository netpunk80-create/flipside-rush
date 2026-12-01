# Flipside Rush: eight worlds

The expansion adds four complete worlds after Clockwork Factory. All eight appear in normal runs, daily runs, world practice, and the music preview. Stages still advance every 40 obstacles and orbs passed; after Candy Factory, the next stage is Neon Grid 1-2.

| Stage | World | Character and pickups | Hazards | Original song |
| --- | --- | --- | --- | --- |
| 5 | Sky Ruins | Golden glider and sunstones | Stone columns and sun pendulums | Above the Clouds |
| 6 | Jungle Ruins | Scarab and amber gems | Root-covered stone and swinging idols | Canopy Rhythm |
| 7 | Space Station | Maintenance drone and battery cores | Airlock shutters and orbital cargo | Orbital Drift |
| 8 | Candy Factory | Sugar cube and wrapped candy | Candy presses and spinning gobstoppers | Sugar Sprint |

## Artwork and audio

Sky Ruins has clouds, sunlight, and floating temple islands. Jungle Ruins has layered foliage, carved ruins, and fireflies. Space Station has a planet, starfield, bulkheads, and illuminated panels. Candy Factory has striped pipes, pastel machinery, icing, and sweets.

Each world uses Canvas paths and gradients and Web Audio synthesis. No external assets, libraries, or network connection are needed for play. The new worlds have horizontal parallax scenery; in portrait, scenery is framed upright behind the moving vertical track. Reduced motion suppresses decorative movement and the existing shake/flash effects. A darker score panel keeps the HUD readable on brighter backgrounds.

The established obstacle timing and movement rules are used for all four worlds. Their moving middle hazards leave the surfaces clear. First-time tips identify their theme-specific hazards. One tap or Space still flips gravity.

## Try the new levels

Open `new-worlds-preview.html` to start in Sky Ruins and select any of the eight worlds. Each new world also has a direct preview: `sky-preview.html`, `jungle-preview.html`, `space-preview.html`, and `candy-preview.html`. Practice does not affect records or goals.

Open `music-preview.html`, select a world, and turn Sound on to listen without obstacles. The four earlier songs are retained.

## Progress and records

- Earn Sunlight, Fern, Ion, and Sherbet trails by reaching the four new worlds in ranked play.
- The new Grand Tour goal awards an Aurora trail for visiting all eight worlds.
- Previously earned goals and equipped trails are retained. The original World Walker goal still recognizes completion of the first four worlds.
- Old stage records are migrated to preserve their world and loop labels: for example, the old fourth world of loop 2 remains Factory 4-2 in the eight-world layout. The migration runs once.
- New-world arrival goals use actual visits, so an old loop record does not automatically unlock them.
- The expanded daily challenge uses its own local best-score key. Old four-world daily records are left in storage; personal daily bests start fresh for this edition.

## Update your site

Copy the root HTML, `game.js`, and `game.css` files from this package into the repository. All pages share the same game code. Uploading only `index.html` does not install the new worlds.

The earlier graphics, audio, factory, and gameplay notes remain as development history; this file describes the current expansion.

## Verification

- Compared controlled artwork renders for the original four worlds with the factory build; they matched within one color level of browser compositor rounding, excluding HUD text that now reflects the longer cycle.
- Checked progression from Factory through all four new worlds and back to Neon Grid 1-2.
- Ran sixteen seeded 75-second bot checks beginning across stages 5–8. None ended in an obstacle collision; four ended in a corridor crush, and twelve reached the end of the check. These samples do not prove that every generated course is fair.
- Rendered two loops of every new song and the four new worlds' flip, landing, pickup, and collision sounds. No invalid audio samples or clipping were detected.
- Checked old-record migration, repeat loading, preserved equipment, new-world goals, and the Grand Tour award.
- Rendered and inspected desktop, portrait-phone, landscape-phone, and narrowed-corridor views. Direct practice previews, pause/resume, music selection, and simulated touch selection passed without JavaScript errors.

Checks used desktop Microsoft Edge and simulated phone layouts. Physical-phone performance and human difficulty tuning still need playtesting.
