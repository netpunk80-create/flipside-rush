# Original-world artwork polish

This release builds on the complete eight-world edition. Open `original-worlds-preview.html` to start in Neon Grid and select any world. Direct previews are also available in `neon-preview.html`, `cave-preview.html`, `sea-preview.html`, and `factory-preview.html`.

## Changes

- **Neon Grid:** its familiar grid, glow, player, and hazard artwork are retained. The abstract grid already stays aligned with the screen in either orientation.
- **Crystal Cave:** the portrait background now has a natural roof and floor, with upright crystals. Soft chamber lighting, distant mineral veins, and side ledges give the tall scene more depth. The landscape scene gains the same restrained lighting and texture.
- **Deep Sea:** portrait seaweed, kelp leaves, coral, ruins, fish, and light shafts are now upright. Branching coral has finer branches and polyp detail. Additional reef silhouettes and tall portrait fronds add depth while keeping the middle readable.
- **Clockwork Factory:** the approved boilers, gauges, pipes, turning gears, and steam now stand upright in portrait. Its landscape artwork is retained.

The backgrounds share a single orientation helper with the newer worlds. Portrait scenes frame the whole corridor without repeating gradient tiles. Foreground hazards and rails continue to follow the gameplay track and keep their existing collision geometry. Reduced-motion preferences are respected.

The update changes rendering only. The eight-world sequence, game rules, daily mode, scoring, saved progress, goals, music, and sound effects are retained.

## Update the site

Upload the included root HTML files, `game.js`, and `game.css` to the repository. The changed artwork is in the shared `game.js`; replacing only `index.html` does not install it.

## Verification

- Compared gameplay and audio source before the Render section and the loop/preview code after it with the eight-world baseline: identical.
- Rendered all eight worlds in desktop, portrait-phone, and landscape-phone layouts. Neon Grid and stages 5–8 matched the baseline within one color level of browser compositor rounding.
- Verified that repeated renders preserve corridor bounds, world width, player state, and obstacle geometry.
- Checked 16 narrow-corridor cases with reduced motion across the original four worlds and both phone orientations.
- Verified preview selection, automatic pause on orientation change, resume, and simulated touch controls without JavaScript errors.
- Inspected the resulting portrait and landscape images. Physical-phone performance still needs real-device playtesting.

`art-polish-previews/original-worlds-portrait.png` shows the polished original worlds side by side. `portrait-before-after.png` compares Cave, Sea, and Factory with the previous edition: before on the left, after on the right.
