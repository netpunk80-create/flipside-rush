# New-world graphics and sound polish

This release uses the supplied ten-world game as its source, including its new hazards and daily leaderboard integration.

## Artwork

- **Volcano Core:** a plum-and-ember caldera with layered, faceted mountains, subdued smoke ribbons, lava channels, and hexagonal basalt. The foreground lava has a bright continuous lip, hot endpoint markers, cooled crust, and small bubbles. Walls and floating magma have more defined rock faces and fissures. The salamander has a clearer silhouette, highlighted scales, and detailed feet and tail. Fire opals have turquoise rims and iridescent centers to distinguish them from orange lava and embers.
- **Nightmare:** a veiled moon, distant ruined abbey, several layers of crooked trees, weathered graves, iron fencing, and thin fog. Thorn walls have bark grooves and knots; floating hazards are bound haunted relics. The ship has a shaded metal hull, glass canopy, and a defined lantern. Wisps have a cool rim around a warm flame. Faint obstacle boundaries remain readable in the darkness, with a clearer leading edge. The headlight's reach, drain, and recharge rules are unchanged.
- **Candy Factory:** a deeper mauve background and dark-edged mint wrappers improve pickup visibility against the scenery and frosting.
- **Jungle Ruins:** faceted amber with a dark green outline and a pale inner highlight improves pickup contrast.
- **Space Station:** quieter zero-g field shading, bright corner markers, and stationary decorative particles when reduced motion is enabled. Gate geometry is unchanged.

All artwork remains scalable Canvas drawing, with no additional image downloads. Portrait backgrounds stay upright. The earlier Sky Ruins contrast correction and existing mobile Deep Sea rendering are retained.

## Music and effects

- **Magma Run:** tuned low toms, syncopated galloping bass, a filtered plucked lead, quieter hats, and an answering melody in later bars. Added a short drum fill to help the loop develop.
- **Lights Out:** glass-and-felt music-box tones with soft inharmonic overtones, a low bowed-style pad, answering notes, and filtered wind between phrases. Low-light warning beats have a higher component to help them carry through smaller speakers.
- **Volcano effects:** stone contact, a short heat hiss, textured flip sounds, a bright opal chime, and a deeper rock-break death sound.
- **Nightmare effects:** airy flips, soft landings, a rising wisp recharge chime, layered thunder, and a fading spectral death sound.
- **Other recent hazards:** resonant Factory countdown ticks and piston impacts, a woody Jungle dart-lock double click, and a small magnetic accent when reversing in Space's zero-g field. Candy pickups have a short rubbery flourish.

Effects continue to use their separate volume bus. The songs retain their existing titles, harmonies, melody material, and gameplay clock; no external audio files are required. The WAV files in `art-audio-previews` are optional rendered listening samples, not game dependencies.

## Verification

- Source comparison confirms the game rules, generation, collision geometry, world order, save migration, daily challenge, leaderboard integration, input, and update loop match the supplied version. Changes are confined to audio and drawing code.
- Rendered all ten worlds before and after at 1440 x 900, 390 x 844, and 844 x 390: 60 principal comparison views.
- Additional views cover Nightmare at full/empty light and during a lightning reveal; narrow corridors with reduced motion for Volcano, Nightmare, Candy, Jungle, and Space.
- Repeated drawing preserves the world dimensions, corridor bounds, player state, and obstacle/pickup geometry.
- Pickup checks in both source and updated versions award one orb and one progress unit, and Nightmare pickups still recharge the light.
- Tested the actual world/music preview buttons and pause/resume flow without JavaScript errors.
- Rendered full eight-bar music loops and sound-effect reels through browser Web Audio. Samples were finite, below clipping, and independent music/effects muting produced silence on the expected bus.

Physical-phone performance and speaker balance still benefit from device playtesting. Browser rendering and audio checks do not measure those directly.

## Try or install

Open `world-preview.html#volcano` or `world-preview.html#nightmare` to practice. Open `music-preview.html` and choose either world to hear the soundtrack. The preview starts muted: use Sound on.

The game remains buildless. Upload the root HTML pages, `game.js`, `game.css`, and `img/` as usual; the code changes for this revision are in `game.js`. The included `server/` folder is preserved from the source ZIP and does not need a new deployment for this artwork/audio update.

`art-audio-previews/new-worlds-before-after.png` compares the old version on the left and the new version on the right. The Nightmare comparison uses its lightning reveal so the scenery can be inspected. `phone-worlds.png` shows upright phone scenes.
