# Flipside Rush

A one-tap gravity-flip runner with ten worlds, ending in Nightmare. Flip between surfaces, dodge obstacles, collect orbs before the corridor closes in, and warp to the next world after 40 obstacles and orbs passed.

**Play it:** https://netpunk80-create.github.io/flipside-rush/

## Flipside Duel (new standalone game)

A neon artillery duel against the computer, in `duel/`. Drag back and let go to fire like a slingshot. You and the computer fire at the same moment. While your shell flies, hold to flip gravity (limited energy) to lift it over hills or stretch its range. Wind changes each round, craters reshape the ground, and the computer gets more accurate as a match goes on. Easy, Normal, and Hard; works on phones and PC.

**Play it:** https://netpunk80-create.github.io/flipside-rush/duel/ (after this is merged to `main`). The folder is self-contained apart from sharing the site icon.

## Concealed Jungle dart launchers

Jungle's recessed stone idols now hide a visible blowpipe among leaves and weathered carvings. The opening glows amber while targeting, a clearer dashed lane shows the shot direction, and a small breath puff accompanies firing. Darts have an ivory tip, dark-edged shaft, and red tail feathers. Reduced motion keeps the warning steady.

Try `world-preview.html#jungle`. This update changes launcher drawing only; targeting, firing timing, and collisions are unchanged. See `docs/JUNGLE-LAUNCHER.md`. This full package includes the latest title/icon/link-preview refresh, phone orientation guidance, geysers, world badges, and Nightmare ghost.

## Branding and text refresh

The icon keeps its pink flip cube and cyan rails with sharper edges and restrained glow. The link preview now features Neon Grid, Volcano Core, and Nightmare. Custom geometric vector lettering connects the title screen, toolbar, and shared-link image. Long tips and death hints wrap rather than shrinking into tiny text; menus have clearer type and contrast.

Phone players see **Play portrait or landscape. Portrait is much harder. Start in landscape.** on the start screen, with the same guidance in Settings. Short portrait screens reserve room above the daily card.

See `docs/BRAND-REFRESH.md`. Install this release by uploading the updated root HTML pages, `game.js`, `game.css`, and the complete `img/` folder. It includes the previous geysers, world badges, and atmospheric ghost.

## Lava geysers, world badges, and a Nightmare visitor

Volcano now starts with one charging lava geyser, builds into alternating pairs, and finishes with longer eruption gauntlets mixed with lava pools. Sparks, a pressure bar, a projected eruption area, and a rising hiss announce each vent. Ride the opposite surface and let a jet pass behind you before flipping back.

The end-screen world tiles now have illustrated symbols in their familiar colors. Nightmare has an occasional atmospheric ghost that flickers into view, whispers, and fades away. It has no collision; reduced motion uses a smooth fade.

Try `world-preview.html#volcano` or `world-preview.html#nightmare`. See `docs/GEYSERS-BADGES-GHOST.md` for details and checks. Replace the shared `game.js` to install these changes.

## Latest graphics and sound polish

Volcano Core now has layered calderas, smoke, faceted basalt, clearer lava pools, and turquoise-rimmed fire opals. Nightmare has a veiled moon, ruined abbey, layered forest, detailed thorn hazards, and brighter wisps. Both worlds have more detailed player art and revised music and effects. Candy and Jungle pickups have stronger outlines; Space has clearer zero-g field boundaries and quieter field shading.

Try `world-preview.html#volcano` or `world-preview.html#nightmare`, and use `music-preview.html` to hear the songs. See `docs/NEW-LEVELS-POLISH.md` for the changes and verification. The shared `game.js` contains the code changes; upload it to install this update.

## How to play

- **Tap, click, or press Space** to flip gravity. You can only flip while touching the floor or ceiling.
- **Play either way on phones.** Sideways, the track runs left to right and you flip between floor and ceiling. Upright, it turns into a vertical game: you ride near the top, obstacles rise toward you, and you flip between the left and right walls. Same courses, but upright is much harder: you see less of the track ahead. New players holding the phone upright are asked to turn it sideways before a run (the run starts as soon as they turn); **Play upright (harder)** skips that from then on, and Settings can bring the reminder back. A run played upright the whole way earns an **UPRIGHT** badge on the daily leaderboard and counts toward the **Standing tall** goal (reach Deep Sea upright, Violet trail). Turning the phone mid-run pauses, and turning sideways drops the upright credit for that run.
- **Walls** block one side. Be on the other side when they reach you.
- **Floating blocks** only hurt you while you are mid-flip.
- **Switching walls** (dashed outline) jump to the other side just before they reach you. Watch the ghost outline.
- **Every world has its own hazard** (see Worlds below). Each one gets a short tip the first time you meet it.
- **The corridor slowly closes in.** Collect orbs to push it back open, or get crushed.
- **Near misses pay 3 points instead of 1:** flip off a wall's surface at the last moment (**+3 LATE!**), skim something you flipped toward before it reached you (**+3 CLOSE!**), or flip while an obstacle is still beside you and skim its back corner on the way out (**+3 EARLY!**). Riding a surface past a wall never counts. Stages and speed follow obstacles and orbs passed, so bonus points raise your score without speeding up the game.
- **M** toggles sound.
- **P**, **Escape**, or the **Pause** button pauses and resumes. Switching away pauses automatically.
- **Feedback:** after every death a glowing **How was that run? Tell us** button appears under TAP TO RETRY, and the **Feedback** button (💬 on narrow phones) is on the title and end screens. Both open a short form: a 1-5 face and an optional comment. It sends a few details about the last run so problems can be reproduced; the form lists exactly what is sent. Read it at `https://flipside-leaderboard.flipside-rush.workers.dev/feedback` with the feedback key (see `server/README.md`).
- **Settings** offers separate music/effect volume and reduced motion. **Goals** unlocks optional trails.
- **Worlds** lets you practice any world you have reached in a run. Practice runs are unranked, and a retry restarts the same world; **Full run from world 1** returns to normal play.
- A safe tutorial runs the first time you play. Skip it or replay it from Settings.
- **First-time tips:** the first time a new obstacle or world hazard appears, the game slows briefly and points at it. Each tip shows once; turn them off in Settings.
- **Daily challenge:** tap **Play daily** on the title screen. Everyone gets the same course on the same date (resets at your local midnight). Play as often as you like; your best of the day is saved, and **Share** sends a result like:
- **Daily leaderboard:** after a daily run you can pick a name (no account) to join today's board. The daily card shows your rank, **Leaderboard** opens today's top 50, and your rank is added to the share text. It works on the public site; see `server/README.md` for how it works and what is stored.

  ```
  Flipside Rush Daily #12
  🟦🟪🟩⬛⬛⬛⬛⬛⬛⬛
  87 pts · Stage 3
  https://netpunk80-create.github.io/flipside-rush/
  ```

World icons show the stages reached: Neon Grid, Crystal Cave, Deep Sea, Clockwork Factory, Sky Ruins, Jungle Ruins, Candy Factory, Space Station, Volcano Core, and Nightmare.

## Worlds

Every 40 obstacles and orbs passed you warp to the next world. Near-miss bonuses increase score without advancing the difficulty. After the last world the cycle repeats (shown as Stage 1-2, 2-2, ...), faster each time.

| Stage | World | You are | Signature hazard | Orbs |
|---|---|---|---|---|
| 1 | Neon Grid | Glowing cube | Blink walls swap sides on the beat, then lock (repeat visits only) | Gold orbs |
| 2 | Crystal Cave | Small ship | Cracked rocks drop to the far surface; solid ones stay put | Gold gems |
| 3 | Deep Sea | Submarine | Currents speed up or slow down your flips | Air bubbles |
| 4 | Clockwork Factory | Small robot | Piston gauntlets: ceiling and floor take turns slamming (tick, tick, SLAM) | Energy cells |
| 5 | Sky Ruins | Golden glider | Sun pendulums sweep the far surface as you pass | Sunstones |
| 6 | Jungle Ruins | Glowing scarab | Dart traps lock on to your lane and fire | Amber gems |
| 7 | Candy Factory | Sugar cube | Gobstoppers bounce toward you; be opposite the pink ring | Wrapped candy |
| 8 | Space Station | Maintenance drone | Zero-g zones: drift, tap to reverse mid-air, steer through gates | Battery cores |
| 9 | Volcano Core | Fire salamander | Charging lava geysers erupt across the corridor; alternating vents and lava pools demand flip-and-hold timing | Fire opals |
| 10 | Nightmare | Tiny ship with a headlight | Darkness: your headlight fades and wisps recharge it; lightning flashes and glowing eyes give glimpses | Wisps |

Each world has an original synthesized song with its own melody, instruments, and rhythm, plus themed sound effects. Obstacles land on the existing gameplay beat. Tempo starts at 115 BPM and keeps climbing toward 190 BPM as your score rises, so every loop is faster than the last.

Obstacle phrases alternate between flipping, holding a safe surface, orb detours, floating blocks, and each world's hazard.

## Running it

No dependencies or build step. The game code lives in `game.js` and its styles in `game.css`; three pages load them:

| Page | Purpose |
|---|---|
| `index.html` | The game, with the daily challenge |
| `world-preview.html` | Practice runs starting in any world. Link straight to one with a name, e.g. `world-preview.html#sea` (`neon`, `cave`, `sea`, `factory`, `sky`, `jungle`, `space`, `candy`, `volcano`, `nightmare`). Unranked. |
| `music-preview.html` | Every world's song, no obstacles |

Each page sets a mode on its `<body data-mode="...">` tag, and `game.js` adapts. Open `index.html` in any modern browser, or serve the folder with any static web server. Best score is saved in the browser's local storage.

On phones the Deep Sea draws a lighter version of its background (no glow blur, simpler light and edges) so it stays smooth.

The icon and link-preview image live in `img/` (`icon.svg` is the source for the PNG sizes). Notes from past updates are in `docs/`.

## Testing

The `tools/` folder has headless-browser scripts that check fairness (bots play real runs and report unavoidable deaths), that the daily course is the same for everyone, and screenshot every page on phones and desktop. See `tools/README.md`.
