# Flipside Worlds

A one-tap gravity-flip runner. Flip between floor and ceiling, dodge obstacles, grab orbs before the corridor closes in, and warp through a new world every 25 points.

## How to play

- **Tap, click, or press Space** to flip gravity. You can only flip while touching the floor or ceiling.
- **Walls** block one side. Be on the other side when they reach you.
- **Floating blocks** only hurt you while you are mid-flip.
- **Switching walls** (dashed outline) jump to the other side just before they reach you. Watch the ghost outline.
- **The corridor slowly closes in.** Collect orbs to push it back open, or get crushed.
- **M** toggles sound.

## Worlds

Every 25 points you warp to the next world. After stage 4 the cycle repeats (shown as Stage 1-2, 2-2, ...), faster each time.

| Stage | World | You are | Obstacles | Orbs |
|---|---|---|---|---|
| 1 | Neon Grid | Glowing cube | Neon blocks | Gold orbs |
| 2 | Crystal Cave | Small ship | Stalactites, stalagmites, boulders | Gold gems |
| 3 | Deep Sea | Submarine | Coral, icicles, jellyfish | Air bubbles |
| 4 | Haunted Mansion | Ghost | Bookshelves, clocks, drapes, haunted portraits | Spirit wisps |

The soundtrack is generated live and obstacles land on the beat. Tempo rises from 110 to 160 BPM as your score climbs.

## Running it

It is a single HTML file with no dependencies or build step. Open `index.html` in any modern browser, or serve the folder with any static web server. Best score is saved in the browser's local storage.
