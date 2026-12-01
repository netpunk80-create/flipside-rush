# Ideas

Ideas discussed during development but not built yet, roughly in order of interest.

## Gameplay

- **Flip gate (direction reversal).** A glowing gate in the track; passing through reverses the direction of travel. Sideways, the track flows right to left. Upright, the player moves to the bottom and obstacles fall from the top. Arrives with a whoosh and a short warp-style effect, about once per stage from stage 2 or 3, landing on the beat. Fairness: guarantee time to readjust after the flip, the same way the first wall after a warp allows a full flip. Verify with the bot runs.
- **Heavy flip.** Tap to flip normally, hold to slam across twice as fast.
- **Flip budget.** A few flips shown as dots, refilled by passing obstacles, so wasted flips matter.
- **Mirror zones.** Stretches where tapping does nothing and gravity flips by itself on the beat.
- **Speed breather per stage.** Each world starts slightly slower than the current tempo and ramps back up across the stage.

## Social and retention

- **Ghost run.** A faint replay of your best run (or today's daily best) plays alongside you.
- **Replay verification for the leaderboard.** Today the server only checks that a score is believable; a technical cheater could still invent one that passes. With replays, the server confirms the run actually happened:
  1. During a daily run the game records the time of each tap (a short list of numbers).
  2. It sends the taps with the score.
  3. The server runs the game rules without graphics on the same daily course (identical for everyone) and applies the taps at the same moments.
  4. The score is accepted only if the replay ends with the same score.

  Work involved: separate the game rules (physics, obstacle generation, scoring) from the drawing code so the server can run them; step the physics at a fixed rate instead of per screen frame so the same taps always give the same result on any device; make sure all gameplay randomness comes from the daily seed; record and send the taps; replay on the server with a time limit. No visible change for players. Do this before a public launch.
- **All-time leaderboard.** Harder to keep fair than the daily, because normal runs are not on a shared course.
- **Install as an app.** Home screen icon, offline play, and full screen (a web app manifest and service worker).

## Worlds and art

- **More worlds.** Remaining ideas from the theme brainstorm: Inside a Computer (data packet, chips, glitches), Bloodstream (nanobot, blood cells, medicine capsules).
- **Theme picker.** Choose a world for the whole run, unlocked by reaching it.

## Done

- **Daily leaderboard** on Cloudflare with basic checks (see `server/README.md`).
- **Four more worlds:** Sky Ruins, Jungle Ruins, Space Station, and Candy Factory are now stages 5–8, each with themed graphics, characters, pickups, songs, and effects. See `docs/EIGHT-WORLDS.md`.
- **Upright scenery** in vertical play, and **branching coral** in the Deep Sea (see `docs/ART-POLISH.md`).
- **Near misses** (built as a flat +3 per near miss rather than a stacking multiplier; see `docs/RUSH-UPDATE.md`).
- **A hazard for every world:** blink walls, cracked rocks, strong currents, piston gauntlets, sun pendulums, dart traps, zero-g zones and gobstoppers.
- **One preview page:** `world-preview.html#sea` (or any world name) replaces the per-world preview pages.
- **Icon and link preview:** `img/icon.svg`, PNG icon sizes, and a share image for link previews.

## Before a public release

- **Name check.** Search app stores and trademarks for "Flipside Rush". Another gravity-flip game is already called "Flipside", so a distinct name matters.
- **Real-phone testing.** Performance, audio, full screen, and both orientations on physical iPhone and Android devices.
- **Replay verification** for the daily leaderboard (see Social and retention), so strangers cannot post fake scores.
