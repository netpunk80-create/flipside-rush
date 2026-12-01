# World music and sound effects

> **Note:** the game has since moved into shared `game.js` and `game.css` files (see "One shared game file" in RUSH-UPDATE.md). Instructions below about replacing a single `index.html` are historical.

These notes describe the soundtrack update. For the current Flipside Rush gameplay, goals, pause controls, and volume settings, see `RUSH-UPDATE.md`.

Open `music-preview.html`, choose a world, and turn **Sound on** to listen without obstacles or game-over interruptions. Open `index.html` to play normally, or `world-preview.html` to play a particular world. M and the speaker icon toggle all audio.

## Original compositions

| World | Song | Sound |
| --- | --- | --- |
| Neon Grid | Electric Run | Driving synth bass, electronic drums, bright lead melody, and arpeggios in A minor |
| Crystal Cave | Prismatic Echoes | Echoing crystal bells, sparse percussion, and deep rounded bass in D minor |
| Deep Sea | Below the Blue | Slow harmonic movement, soft pads, a floating melody, and occasional sonar pings |
| Haunted Mansion | The Thirteenth Hour | A D minor waltz with music-box tones, organ chords, clock ticks, and a low bell |

Each composition has its own looping melody, chord sequence, sound palette, and rhythm. Music follows the game's existing tempo and becomes faster as difficulty rises. Later cycles return to the song for the visible world. The mansion's three-beat phrasing does not change obstacle timing.

The previous song fades on transitions and restarts. Each new world begins its melody at the start of a phrase after the warp. Mute also fades notes already ringing and silences effects.

## Effects

- Theme-specific gravity flips, landings, pickups, score notes, and collisions.
- A short two-note warning before a switching wall moves, followed by a distinct movement cue.
- A restrained warning pulse when the corridor is narrow; a double pulse signals greater danger.
- Updated stage arrivals, milestones, warp effects, and softer mansion thunder.
- Important pickups, transitions, and collisions briefly lower the music so the effects remain clear.

All sounds are synthesized with Web Audio. No audio files, external libraries, downloads, or network connection are required by the game. Browsers require a click, tap, or key press to start audio.

Approved graphics, controls, physics, scoring, and obstacle timing are retained. This package contains the complete graphics and audio update; replace your repository's `index.html` with its `index.html`.

## Checks

The QA scripts render the four songs through the browser audio engine, check for silent or clipped output and invalid samples, exercise the effects and mute controls, and check world changes and later cycles. Listening and world-preview controls are tested in desktop Edge, including simulated touch input. Physical phone audio has not been tested.
