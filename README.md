# Flipside Rush

A one-tap gravity-flip runner. Flip between floor and ceiling, dodge obstacles, grab orbs before the corridor closes in, and warp through a new world every 40 points.

**Play it:** https://netpunk80-create.github.io/flipside-rush/

## How to play

- **Tap, click, or press Space** to flip gravity. You can only flip while touching the floor or ceiling.
- **Play either way on phones.** Sideways, the track runs left to right and you flip between floor and ceiling. Upright, it turns into a vertical game: you ride near the top, obstacles rise toward you, and you flip between the left and right walls. Same courses, same difficulty; turning the phone mid-run pauses.
- **Walls** block one side. Be on the other side when they reach you.
- **Floating blocks** only hurt you while you are mid-flip.
- **Switching walls** (dashed outline) jump to the other side just before they reach you. Watch the ghost outline.
- **The corridor slowly closes in.** Collect orbs to push it back open, or get crushed.
- **Near misses pay 3 points instead of 1:** flip off a wall's surface at the last moment (**+3 LATE!**), skim something you flipped toward before it reached you (**+3 CLOSE!**), or flip while an obstacle is still beside you and skim its back corner on the way out (**+3 EARLY!**). Riding a surface past a wall never counts. Stages and speed follow obstacles and orbs passed, so bonus points raise your score without speeding up the game.
- **M** toggles sound.
- **P**, **Escape**, or the **Pause** button pauses and resumes. Switching away pauses automatically.
- **Settings** offers separate music/effect volume and reduced motion. **Goals** unlocks optional trails.
- A safe tutorial runs the first time you play. Skip it or replay it from Settings.
- **First-time tips:** the first time a new obstacle appears (switching walls, floating blocks, boulders, currents, pendulums, the squeeze), the game slows briefly and points at it. Each tip shows once; turn them off in Settings.
- **Daily challenge:** tap **Play daily** on the title screen. Everyone gets the same course on the same date (resets at your local midnight). Play as often as you like; your best of the day is saved, and **Share** sends a result like:

  ```
  Flipside Rush Daily #12
  🟦🟪🟩⬛
  87 pts · Stage 3
  https://netpunk80-create.github.io/flipside-rush/
  ```

  Squares show the worlds reached: blue Neon Grid, purple Crystal Cave, green Deep Sea, orange Haunted Mansion.

## Worlds

Every 40 points you warp to the next world. After stage 4 the cycle repeats (shown as Stage 1-2, 2-2, ...), faster each time.

| Stage | World | You are | Obstacles | Orbs |
|---|---|---|---|---|
| 1 | Neon Grid | Glowing cube | Neon blocks | Gold orbs |
| 2 | Crystal Cave | Small ship | Stalactites, stalagmites, falling boulders | Gold gems |
| 3 | Deep Sea | Submarine | Coral, icicles, jellyfish, current zones | Air bubbles |
| 4 | Haunted Mansion | Ghost | Bookshelves, swinging clock pendulums, drapes, haunted portraits | Spirit wisps |

Each world has an original synthesized song with its own melody, instruments, and rhythm, plus themed sound effects. Obstacles land on the existing gameplay beat. Tempo starts at 115 BPM and keeps climbing toward 190 BPM as your score rises, so every loop is faster than the last.

Obstacle phrases alternate between flipping, holding a safe surface, orb detours, and floating hazards. Sea currents affect movement only during a flip. A current can help or resist the motion; its arrows show the flow direction.

## Running it

No dependencies or build step. The game code lives in `game.js` and its styles in `game.css`; three small pages load them:

| Page | Purpose |
|---|---|
| `index.html` | The game, with the daily challenge |
| `world-preview.html` | Practice runs starting in any world |
| `music-preview.html` | The four world songs, no obstacles |

Each page sets a mode on its `<body data-mode="...">` tag, and `game.js` adapts. Change the game once in `game.js` and every page gets it. Open `index.html` in any modern browser, or serve the folder with any static web server. Best score is saved in the browser's local storage.

See `RUSH-UPDATE.md` for the gameplay update, controls, goals, and verification notes. Preview runs are unranked.

## Graphics update

Stages 2–4 now have layered environments, richer lighting, and detailed obstacles. Neon Grid retains its original artwork. Open `world-preview.html` to jump directly to any world for a playable preview. See `GRAPHICS-UPDATE.md` for the changes, comparison images, and verification notes.

## Audio update

Open `music-preview.html` to listen to the four world songs without playing. Select a world and press **Sound on**. The game includes world-specific flips, pickups, landings, and collision sounds, plus switching-wall and corridor warnings. See `AUDIO-UPDATE.md` for details.

## Testing

The `tools/` folder has headless-browser scripts that check fairness (bots play real runs and report unavoidable deaths), that the daily course is the same for everyone, and screenshot every page on phones and desktop. See `tools/README.md`.
