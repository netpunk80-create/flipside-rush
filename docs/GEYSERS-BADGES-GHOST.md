# Volcano geysers, illustrated badges, and Nightmare's ghost

This complete ten-world build includes the previous graphics and sound polish.

## Volcano's new hazard

Volcano now follows a deliberate escalation: one introductory geyser with extra recovery time, alternating pairs, a three-vent eruption gauntlet, then four-vent sequences mixed with lava pools. Safe-side opals reward the route through the vents. Existing flip, hold, and detour passages separate the sequences.

Each vent is a one-shot obstacle with a charging phase, quick eruption, sustained jet, and collapse. Sparks, steady chevrons, a filling pressure bar, a faint outline of the eruption area, and a rising hiss announce the danger. An offscreen marker identifies the source surface if a warning begins beyond the visible track. After it passes, the vent becomes a harmless cooled grate.

The jet occupies up to 68% of the corridor. Its height is capped to leave the opposite riding lane safe even when the corridor narrows. Alternating vents have recovery gaps reserved at the maximum 190 BPM: a full conservative flip time plus at least 0.26 seconds, additional clearance, and beat rounding. The introductory vent gets more room. The warning lasts at least 1.15 seconds at maximum tempo.

Let a jet pass behind you before returning to its surface. Later charging vents may be visible while the current one is still hot; the safe route is to hold, clear the current jet, then flip. There are no required mid-air reversals.

The hazard has a first-time tip, a specific death hint, a charging hiss, two pressure notes, and a low eruption burst. Pausing freezes its timing. Reduced motion keeps the required hazard movement but removes extra shake and freezes decorative sparks and spray motion.

## World badges

The results row now uses small, scalable illustrations: cube, crystals, waves, gear, temple arch, leaf, wrapped candy, ringed planet, volcano, and crescent moon. Original world colors are retained. Reached worlds are colored, upcoming worlds are dimmed, and the current world has a bright border. The existing loop counter remains.

Plain-text sharing still uses its colored emoji row, which remains useful in messages. Badge artwork is Canvas drawing and needs no new image assets.

## Nightmare visitor

A translucent blue ghost occasionally flickers into view, lingers, and fades with a soft whisper. It appears for about 2.8 seconds in an eight-second cycle, away from the initial player position. It is drawn behind obstacles and the player, with a faint local glow so it can be seen in the darkness.

The ghost has no collision and gives no points. It is separate from the course generator and does not consume its random stream. The headlight and wisp rules are unchanged. It freezes on pause, disappears after death or during a warp, and uses a smooth fade with reduced motion. Its whisper uses the sound-effects volume control.

## Verification

- Checked 90 seeded Volcano courses at 115, 180, and 190 BPM, including matching repeated generation for each seed.
- Completed 108 obstacle-reachability runs across three tempos and three corridor half-heights (230, 120, and 65). These hold the corridor open to isolate route safety.
- Completed another 64 runs at 30 and 60 FPS, including 32 with the normal corridor squeeze and orb recovery. All 172 test runs reached the next stage without collisions.
- A passive player on the introductory vent's source surface is hit by the jet.
- Checked dormant, charging, erupting, collapsing, and spent vents on floor and ceiling in desktop, portrait-phone, and landscape-phone layouts.
- Checked collider height bounds, the first-time tip, clean preview restarts, pause/resume, and exactly one warning/eruption cue per vent.
- Compared 90 seeded course snapshots across the other nine worlds with the previous release: identical.
- Checked ghost appearance cues, reduced-motion fades, pause behavior, and drawing without obstacle/player-state mutation. The ghost adds no obstacle entries.
- Inspected the badge row on the phone results screen and the ghost in desktop and both phone orientations.
- Rendered the warning, eruption, and ghost-whisper effects through browser Web Audio: finite samples, no clipping, and silence with effects volume set to zero. No JavaScript errors were reported.

These tests establish reachable routes and browser behavior; they do not establish a human difficulty rating or physical-phone speaker/performance results.

## Try or install

Open `world-preview.html#volcano` for the new course or `world-preview.html#nightmare` for the ghost. Sound starts muted on the practice page; use Sound on. You can also start the full game from `index.html`.

For an existing site using the previous ten-world release, replace the shared `game.js`. The complete package also contains the existing HTML, CSS, icons, documentation, and leaderboard server source. The server does not need a new deployment for these changes. `tools/lib.js` now recognizes charging geysers in the test bot.

Selected images and an optional effects listening sample are in `geyser-previews/`. They are not game dependencies.
