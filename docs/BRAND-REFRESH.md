# Flipside Rush branding and text refresh

This complete build includes the ten worlds, lava geysers, illustrated world badges, and harmless Nightmare ghost from the previous release. This revision changes branding, presentation, and instructional copy.

## Icon and shared-link image

The icon retains the recognizable pink cube, upward flip arrow, and cyan rails. A sharper pale rim, bevel highlights, quieter trails, and less blur make its silhouette cleaner at small sizes. `img/icon.svg` is the editable source. PNG exports are provided at 16, 32, 180 (Apple touch icon), 192, and 512 pixels.

The 1200 x 630 shared-link image now features the actual game's Neon Grid, Volcano Core, and Nightmare artwork, including the geyser and ghost. Its title uses the same custom vector lettering as the game. The tagline is **One tap. Ten worlds. Flip gravity.**

`img/og-image-v2.jpg` is the new metadata target. `img/og-image.jpg` also contains the refreshed image for older references. Open Graph and Twitter image metadata are updated, including descriptive alternative text. Icon references have a version query. These URLs distinguish new assets from older cached ones; services may still retain existing link previews until they fetch again.

## Title and text

The main title uses custom geometric lettering with white-to-ice-blue FLIPSIDE and pink RUSH. Narrow screens get a stacked composition; wide screens get a horizontal wordmark. The matching toolbar mark is an accessible image with the game name as its alternative text.

The lettering is built from vector paths, not an external font. `img/wordmark.svg` and `img/wordmark-stacked.svg` remain crisp at any resolution. There are no web-font downloads or new runtime libraries. Ordinary text uses the device's clean system font.

Other refinements:

- A clearer cyan start prompt with touch-specific wording.
- More legible phone menu text, with a short-screen adjustment to keep the daily card clear of the start copy and best score.
- Improved contrast and hierarchy in settings and other panels, with a small cyan/pink heading accent.
- Long first-time tips and death hints wrap into lines instead of being squeezed into one small line.
- Slanted, fitted world-arrival and stage-complete headings. Live score styling stays bold and easy to scan.

## Phone orientation guidance

The phone start screen explicitly says **Play portrait or landscape. Portrait is much harder. Start in landscape.** Settings repeats that both orientations work, with landscape easier and portrait much harder. The README uses the same guidance.

This is guidance about the existing modes, not a new orientation lock or a physics change. Players can still rotate mid-run and resume from the existing automatic pause.

## Verification

- Source comparison confirms game rules, generation, collisions, saved progress, daily/leaderboard integration, audio, and the game loop are unchanged from the geyser build.
- Checked the title, wrapped tip, results, transition, and settings at 1440 x 900, 390 x 844, 844 x 390, and 320 x 568.
- Additional real touch-emulation contexts checked both phone orientations and the small 320-pixel phone, including the Tap to start prompt.
- Inspected the smallest portrait menu after adjusting its vertical position to clear the daily card.
- Checked wrapped tip widths, toolbar and settings overflow, and repeated rendering without geometry/state mutation.
- Verified first-run tutorial/start, pause/resume, world preview, and music preview controls.
- Checked that all requested images loaded successfully, with no JavaScript errors or missing assets.
- Verified a 1200 x 630 social image and vector wordmarks without font dependencies.

Physical-device performance and service-specific social-preview caching are separate from these browser checks.

## Install or edit

Upload the updated **root HTML pages**, **game.js**, **game.css**, and **img/** together. Updating only `game.js` is insufficient for the new logos and social image. The leaderboard server source is retained and needs no deployment for this revision.

`design/link-preview.svg` is the standalone editable composition, with its scene images embedded. The original rendered scene PNGs are beside it. Icon and title SVGs are in `img/`; `design/build-vectors.py` and `wordmark-glyphs.json` preserve the vector construction. The social JPG is the file used by link previews. `brand-previews/` contains selected review images and is not required for the game to run.
