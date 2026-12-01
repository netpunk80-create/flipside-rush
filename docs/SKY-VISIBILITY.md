# Sky Ruins visibility update

The bright Sky Ruins background made sunstones difficult to see. This revision softens the sky into a deeper blue, reduces the sunlight and cloud brightness, and tones down the distant temple scenery.

Sunstones now have a bold dark-blue outline around a saturated gold center, a white diamond highlight, and small outlined rays. Their size for collision detection and their rewards remain unchanged.

Open `sky-preview.html` for a practice run. This is the complete eight-world game, including the previous original-world artwork polish. Only Sky Ruins background and pickup drawing code changed; other worlds, gameplay, audio, and saved progress are preserved.

## Installing

Upload the root HTML files, `game.js`, and `game.css` from this package to your game repository. The artwork changes are in the shared `game.js`; updating only `index.html` will not install them.

## Verification

- Compared source with the previous artwork release: code outside the Sky Ruins background and sunstone rendering sections is identical.
- Checked desktop (1440 x 900), portrait phone (390 x 844), and landscape phone (844 x 390) views.
- Checked narrow corridors, reduced motion, and sunstones against several light and dark background colors.
- Verified collecting a sunstone still awards one orb and one stage-progress unit.
- Tested the Sky Ruins practice page and pause/resume without JavaScript errors.

Selected screenshots are in `sky-contrast-previews`. In `sky-before-after.png`, the previous appearance is on the left and the updated appearance is on the right. Browser checks do not replace physical-phone playtesting.
