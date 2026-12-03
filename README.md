# Flipside Rush

A one-tap gravity-flip runner with eight worlds. Flip between surfaces, dodge obstacles, collect orbs before the corridor closes in, and warp to the next world after 40 obstacles and orbs passed.

**Play it:** https://netpunk80-create.github.io/flipside-rush/

## Latest artwork update

Sky Ruins now has a softer blue sky, quieter clouds and temple scenery, and gold sunstones with a dark outline for clearer visibility. Open `sky-preview.html` to try it. See `SKY-VISIBILITY.md` for details. This complete eight-world build includes the earlier artwork updates.

## How to play

- **Tap, click, or press Space** to flip gravity. You can only flip while touching the floor or ceiling.
- **Play either way on phones.** Sideways, the track runs left to right and you flip between floor and ceiling. Upright, it turns into a vertical game: you ride near the top, obstacles rise toward you, and you flip between the left and right walls. Same courses, but upright is harder: you see less of the track ahead. New players holding the phone upright are asked to turn it sideways before a run (the run starts as soon as they turn); **Play upright (harder)** skips that from then on, and Settings can bring the reminder back. A run played upright the whole way earns an **UPRIGHT** badge on the daily leaderboard and counts toward the **Standing tall** goal (reach Deep Sea upright, Violet trail). Turning the phone mid-run pauses, and turning sideways drops the upright credit for that run.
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
- **Daily leaderboard:** after a daily run you can pick a name (no account) to join today's board. The daily card shows your rank, **Leaderboard** opens today's top 50, and your rank is added to the share text. It works on the public site; see `server/README.md` for how it works and what is stored.

  ```
  Flipside Rush Daily #12
  🟦🟪🟩⬛⬛⬛⬛⬛
  87 pts · Stage 3
  https://netpunk80-create.github.io/flipside-rush/
  ```

World icons show the stages reached: Neon Grid, Crystal Cave, Deep Sea, Clockwork Factory, Sky Ruins, Jungle Ruins, Space Station, and Candy Factory.

## Worlds

Every 40 obstacles and orbs passed you warp to the next world. Near-miss bonuses increase score without advancing the difficulty. After stage 8 the cycle repeats (shown as Stage 1-2, 2-2, ...), faster each time.

| Stage | World | You are | Obstacles | Orbs |
|---|---|---|---|---|
| 1 | Neon Grid | Glowing cube | Neon blocks | Gold orbs |
| 2 | Crystal Cave | Small ship | Stalactites, stalagmites, falling boulders | Gold gems |
| 3 | Deep Sea | Submarine | Coral, icicles, jellyfish, current zones | Air bubbles |
| 4 | Clockwork Factory | Small robot | Piston presses, gear housings, swinging gears | Energy cells |
| 5 | Sky Ruins | Golden glider | Temple columns, sun pendulums | Sunstones |
| 6 | Jungle Ruins | Glowing scarab | Root-covered stone, swinging idols | Amber gems |
| 7 | Space Station | Maintenance drone | Airlock shutters, orbital cargo | Battery cores |
| 8 | Candy Factory | Sugar cube | Candy presses, spinning gobstoppers | Wrapped candy |

Each world has an original synthesized song with its own melody, instruments, and rhythm, plus themed sound effects. Obstacles land on the existing gameplay beat. Tempo starts at 115 BPM and keeps climbing toward 190 BPM as your score rises, so every loop is faster than the last.

Obstacle phrases alternate between flipping, holding a safe surface, orb detours, and floating hazards. Sea currents affect movement only during a flip. A current can help or resist the motion; its arrows show the flow direction.

## Running it

No dependencies or build step. The game code lives in `game.js` and its styles in `game.css`; the game and small preview pages load them:

| Page | Purpose |
|---|---|
| `index.html` | The game, with the daily challenge |
| `world-preview.html` | Practice runs starting in any world |
| `music-preview.html` | All eight world songs, no obstacles |
| `factory-preview.html` | Start directly in Clockwork Factory practice |
| `new-worlds-preview.html` | Try the expansion, starting in Sky Ruins |
| `sky-preview.html` | Start directly in Sky Ruins practice |
| `jungle-preview.html` | Start directly in Jungle Ruins practice |
| `space-preview.html` | Start directly in Space Station practice |
| `candy-preview.html` | Start directly in Candy Factory practice |
| `original-worlds-preview.html` | Preview the polished original worlds, starting in Neon Grid |
| `neon-preview.html` | Start directly in Neon Grid practice |
| `cave-preview.html` | Start directly in Crystal Cave practice |
| `sea-preview.html` | Start directly in Deep Sea practice |

Each page sets a mode on its `<body data-mode="...">` tag, and `game.js` adapts. Change the game once in `game.js` and every page gets it. Open `index.html` in any modern browser, or serve the folder with any static web server. Best score is saved in the browser's local storage.

See `RUSH-UPDATE.md` for the gameplay update, controls, goals, and verification notes. Preview runs are unranked.

## Graphics update

Stages 2–4 now have layered environments, richer lighting, and detailed obstacles. Neon Grid retains its original artwork. Open `world-preview.html` to jump directly to any world for a playable preview. See `GRAPHICS-UPDATE.md` for the changes, comparison images, and verification notes.

## Audio update

Open `music-preview.html` to listen to all eight world songs without playing. Select a world and press **Sound on**. The game includes world-specific flips, pickups, landings, and collision sounds, plus switching-wall and corridor warnings. See `AUDIO-UPDATE.md` and `EIGHT-WORLDS.md` for details.

## Testing

The `tools/` folder has headless-browser scripts that check fairness (bots play real runs and report unavoidable deaths), that the daily course is the same for everyone, and screenshot every page on phones and desktop. See `tools/README.md`.

## Clockwork Factory update

Stage 4 now replaces Haunted Mansion with turning machinery, boilers, conveyor rails, piston presses, swinging gears, a robot player, and green energy-cell pickups. Its new original music is **Assembly Line**, with mechanical flip, landing, collection, collision, and steam sounds. Open `factory-preview.html` to try it immediately. See `FACTORY-UPDATE.md` for details and validation.

## Eight-world expansion

Sky Ruins, Jungle Ruins, Space Station, and Candy Factory continue the run as stages 5–8. Each has its own vector artwork, player, collectibles, hazards, original music, and sound effects. The new worlds' backgrounds stay upright during portrait play. Five new goals award additional trails. See `EIGHT-WORLDS.md` for update and verification notes.

## Original-world polish

The cave, sea, and factory now also have upright portrait backgrounds. The cave gains soft depth lighting and mineral texture; the sea gains reef silhouettes, branching coral, and kelp leaves. Neon Grid retains its familiar look. Open `original-worlds-preview.html` to try the update, and see `ART-POLISH.md` for details and checks.
