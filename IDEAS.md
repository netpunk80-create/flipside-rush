# Ideas

Ideas discussed during development but not built yet, roughly in order of interest.

## Gameplay

- **Flip gate (direction reversal).** A glowing gate in the track; passing through reverses the direction of travel. Sideways, the track flows right to left. Upright, the player moves to the bottom and obstacles fall from the top. Arrives with a whoosh and a short warp-style effect, about once per stage from stage 2 or 3, landing on the beat. Fairness: guarantee time to readjust after the flip, the same way the first wall after a warp allows a full flip. Verify with the bot runs.
- **Near-miss multiplier.** Brushing past a wall within a few pixels raises a score multiplier; playing safe resets it. Rewards risk without changing the controls.
- **Heavy flip.** Tap to flip normally, hold to slam across twice as fast.
- **Flip budget.** A few flips shown as dots, refilled by passing obstacles, so wasted flips matter.
- **Mirror zones.** Stretches where tapping does nothing and gravity flips by itself on the beat.
- **Speed breather per stage.** Each world starts slightly slower than the current tempo and ramps back up across the stage.

## Social and retention

- **Ghost run.** A faint replay of your best run (or today's daily best) plays alongside you.
- **Real leaderboard.** Daily and all-time scores shared between players. Needs a small server or hosted database.
- **Install as an app.** Home screen icon, offline play, and full screen (a web app manifest and service worker).

## Worlds and art

- **More worlds.** Ideas from the theme brainstorm: Space Station (magnetic boots, drifting debris, oxygen canisters), Inside a Computer (data packet, chips, glitches), Bloodstream (nanobot, blood cells, medicine capsules).
- **Theme picker.** Choose a world for the whole run, unlocked by reaching it.
- **Upright scenery.** Vertical mode rotates the whole world, so scenery like the mansion windows appears sideways. Redraw backgrounds for vertical play.
- **Branching coral** in the Deep Sea instead of a tapered shape with spots.

## Before a public release

- **Name check.** Search app stores and trademarks for "Flipside Rush". Another gravity-flip game is already called "Flipside", so a distinct name matters.
- **Real-phone testing.** Performance, audio, full screen, and both orientations on physical iPhone and Android devices.
