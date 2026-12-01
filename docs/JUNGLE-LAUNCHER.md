# Concealed Jungle dart launchers

The launcher is deliberately a recessed trap, rather than a large obstacle that rises into the corridor. Leaves, worn stone facets, cracks, and a carved face conceal a narrow blowpipe. Its body remains mostly outside the riding lane.

The small dark opening has a contrasting collar and aligns with the dart's existing travel lane. When targeting, its amber glow and the idol's eyes brighten. A dark-backed dashed amber line and small direction marks show where the shot will travel. A brief, pale breath puff leaves the mouth at the existing fire event. The dart now has a distinct ivory point, a dark-edged shaft, and red tail feathers.

Reduced motion uses a steady warning line and a short stationary puff. All puff and warning animation is computed from existing game state: drawing creates no particles, audio events, collision objects, or random-stream changes.

## Verification

- Compared source with the branding release: the only game-code change is the `dartTrap` drawing function. All audio, generation, timing, collision, save, UI, and other-world code is identical.
- Captured 64 before/after views: idle, aiming, firing, and after the shot, on both surfaces, at desktop (1440 x 900), portrait phone (390 x 844), landscape phone (844 x 390), and small phone (320 x 568) sizes.
- Inspected magnified launcher details, the actual portrait scene, and a ceiling shot in landscape.
- Checked narrow corridors on both surfaces with reduced motion.
- Repeated drawing does not change the player, obstacles, orbs, particles, corridor dimensions, or collider rectangles.
- Actual lock-on, shot, and collision timelines match the previous release on both surfaces, with one lock cue and one shot cue.
- Isolated reduced-motion aiming/firing artwork is identical at different decorative clock values.
- Jungle practice preview and pause/resume work without JavaScript errors or missing assets.

Physical-phone testing is still useful for device performance and small-screen visibility.

## Try or install

Open `world-preview.html#jungle` to try it. The practice page starts muted; use Sound on to hear the existing targeting and firing cues.

If the branding release is already installed, replace its shared `game.js`. Otherwise upload the root HTML pages, `game.js`, `game.css`, and `img/` from this full package. The leaderboard server is unchanged.

Selected images in `jungle-launcher-previews/` are review assets, not game dependencies. `launcher-before-after.png` is a magnified comparison with the old launcher on the left and the updated one on the right. `aim-and-fire.png` shows the targeting and shot details.
