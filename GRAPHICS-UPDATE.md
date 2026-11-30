# Graphics update

> **Note:** the game has since moved into shared `game.js` and `game.css` files (see "One shared game file" in RUSH-UPDATE.md). Instructions below about replacing a single `index.html` are historical.

These notes describe the original artwork update. The current Flipside Rush gameplay changes are documented in `RUSH-UPDATE.md`.

Open `index.html` to play normally. Open `world-preview.html` to start a run in any world immediately using the buttons at the bottom. The preview starts muted in Crystal Cave; press M to enable sound. Its world selector is separate from the production game.

The production game remains one self-contained HTML file. To update the existing project, replace its `index.html` with this package's `index.html`.

## Artwork

- **Crystal Cave:** three layers of faceted cave formations, turquoise and amethyst crystal clusters, rock strata, drifting mineral specks, low mist, and crystal details inside obstacles.
- **Deep Sea:** layered light shafts, sunken arches, swaying kelp, branching coral, fish schools, marine snow, faceted ice, and translucent jellyfish details.
- **Haunted Mansion:** patterned wallpaper, wood paneling, pilasters, tall moonlit windows with tree silhouettes, velvet drapery, candlelight, low mist, and richer obstacle trim.

Artwork is drawn with Canvas paths and gradients, scales with the display, and needs no external assets, fonts, libraries, or network connection. Backgrounds scroll at different speeds for depth. Bright hazard outlines and switching-wall indicators remain visible above scenery. Decorative obstacle details are clipped to their existing silhouettes.

Level 1 artwork and the original player sprites are retained. Physics, scoring, level generation, hit detection, input, and progression are unchanged. The subsequent audio update adds distinct world songs and new effects; see `AUDIO-UPDATE.md`.

## Verification

- Original and updated Neon Grid screenshots matched pixel-for-pixel in a controlled browser render.
- Stages 2–4 rendered at 1440 × 900 and with a constricted corridor at 390 × 844, 844 × 390, and 2560 × 1080.
- Keyboard start and gravity flip passed in the running production game.
- Browser reported no JavaScript errors during these checks.
- The interactive world preview was checked separately for each world selector.

Checks used desktop Microsoft Edge. Phone layouts were simulated; physical mobile hardware and mobile frame rates were not tested.

`previews/comparison.png` shows the original scenes on the left and updated scenes on the right, ordered Cave, Sea, Mansion. Individual updated screenshots are also included.
