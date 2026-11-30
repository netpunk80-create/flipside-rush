# Flipside Rush — first gameplay update

> **Note:** the game has since moved into shared `game.js` and `game.css` files (see "One shared game file" in RUSH-UPDATE.md). Instructions below about replacing a single `index.html` are historical.

Open `index.html` to play. Replace the repository's `index.html` with this file to publish the updated game. It remains one self-contained HTML file with no build or network dependency.

## What's new

- **New name:** Flipside Rush, including the browser title, menu, and toolbar.
- **First-run tutorial:** safely learn to flip between surfaces, collect an orb, watch the corridor reopen, and avoid a wall. You can skip it or replay it from Settings. Practice does not affect records or goals.
- **Designed obstacle phrases:** alternating walls, recovery passages, orb detours, and floating-hazard sections mixed into procedural runs. Flips and detours receive time to complete their movements. Surface recovery orbs appear after at most two walls.
- **World challenges:** cave boulders fall through the middle of the corridor; sea currents gently help or resist a flip; mansion pendulums swing through the middle. Surface routes stay clear of the moving middle hazards. Switching walls retain advance audio and visual cues.
- **Clearer failures:** collision outlines identify the obstacle, and the retry screen explains the cause. A tap during the first 0.22 seconds queues a restart.
- **Six saved goals:** reach worlds, build an orb chain, collect lifetime orbs, finish a world without missing pickups, and complete the first cycle. Goals unlock optional trail colors; they do not change physics or difficulty.
- **Pause and resume:** use the toolbar, P, or Escape. Switching away automatically pauses the run; returning requires an explicit resume. Settings and Goals pause active play.
- **Preferences:** separate music and effect volume sliders and a reduced-motion mode. Preferences persist locally. Reduced motion removes screen shake and warp flashes and reduces scenery movement and particles.

The approved artwork and four original music themes are retained. World movement and obstacle variety have changed deliberately in this update. The input remains one tap or Space; flips are available while touching a surface.

## Preview pages

- `world-preview.html`: start a practice run in any world.
- `music-preview.html`: listen to the world music without obstacles.

Both previews are unranked. M toggles sound. Browser audio needs a click, tap, or key press.

Progress and settings are stored only in the current browser. The original local best-score key is retained. A private-browsing session or cleared browser storage starts fresh.

## Verification

- Tutorial completed through both flips, the orb, and the wall passage.
- Early retry input, manual and automatic pause, resume, saved preferences, goal awards, saved trail selection, and simulated touch controls passed.
- Generation timing and surface clearance checked across 48 configurations: eight stages, two tempos, and three corridor sizes, with 350 planned events per configuration.
- A safe-side controller survived sixteen seeded 75-second runs beginning across the four worlds. These sampled checks are not an exhaustive proof of every possible run.
- All four songs and 52 effect checks passed through the browser audio engine without invalid samples or clipping. World song changes, mute, and touch audio unlock passed.
- Desktop, portrait-phone, and landscape-phone layouts were rendered and inspected. Tests used Microsoft Edge; physical phone performance and human difficulty balancing still need playtesting.

## Difficulty retune

Playtesting showed the corridor squeeze no longer mattered: a player who never went for orbs could survive indefinitely. Changes:

- **No free recovery orbs.** Orbs no longer appear on the surface you are already riding. After three walls without an orb, the next "hold" becomes a risky detour instead. A free surface orb only appears as a fallback after six dry walls.
- **Mid-flip orbs** appear on 35% of flips (was 60%) and sit slightly past the natural flip path, so you need to time the flip. The gap grows to match.
- **Hold spacing** returns to the original game's 0.15-0.45 s.
- **Reaction window** tightens slightly at high speed (0.50 s down to 0.35 s, was 0.50 s down to 0.38 s).
- **Squeeze** starts a little gentler and ends a little faster (5.5 to 11 px/s per side, was 7 to 11). Late-game orbs push back slightly less.

Bot checks after the retune: players who ignore orbs are crushed in stages 1-2; a perfect orb collector survives three minutes (stage 7). No obstacle deaths in any run. An intermediate tune that also made switching walls more frequent produced an unwinnable pendulum-then-wall case in the mansion, so switching-wall frequency was left unchanged.

## Longer, faster stages

Testers were reaching their third loop (about 210 points), so:

- **Stages are 40 points** (were 25), roughly 45-50 seconds per world. The squeeze has longer to build before each reset.
- **Tempo climbs steadily toward 190 BPM** (was 110 rising to a 160 cap): about 136 at stage 2, 152 at stage 3, 162 at stage 4, 170 at the start of loop 2, 180 by stage 3-2. Gaps are computed in beats from flip time and reaction time, so spacing stays fair as speed rises.

Two generator fixes surfaced by high-speed bot runs:

- **No switching wall directly after a floating hazard.** A pendulum or boulder blocks flipping while it passes, which could leave too little time to answer a switch.
- **The first wall after each warp always allows a full flip.** During the warp the player can be on either surface; the generator no longer assumes the previous safe side.

Bot checks: 15 orb-collecting runs (from the start, from 75, 115, and 240 points, up to about 185 BPM) had no obstacle deaths. Bots that ignore orbs are crushed in stage 1.

## Daily challenge

- **Play daily** on the title screen starts that day's course. Daily #1 is 29 November 2026; the number advances at the player's local midnight.
- **Same course for everyone.** The obstacle generator is seeded from the day number, and reseeded from the day plus stage number at every warp, so each world's sequence is identical no matter when a player reaches it (orbs add score, so arrival times differ). Spacing still follows each player's tempo.
- **Unlimited tries;** the best score of the day is stored separately from the normal best (`flipside_rush_daily_v1`). Daily runs count toward goals.
- **Share** uses the phone's share sheet, falls back to copying to the clipboard, and otherwise shows the text in a panel to copy by hand.

Checks: two bots with different orb habits saw identical obstacles in every stage (120 of 120 across stages 1-4); menu, play, game over, share, and return to menu passed on desktop and an emulated phone with no errors.

## Landscape only

- **Phones and tablets held upright** show a "Rotate your phone" screen instead of the game; turning upright during a run pauses it. Computers are unaffected.
- **Android:** the first tap goes full screen and locks landscape where the browser allows it. iPhones cannot lock orientation from a web page, so they rely on the rotate screen.
- **Short landscape screens** (phones): the daily challenge card becomes a one-line bar in the bottom-right corner, and the tutorial panel moves there too, so neither covers the title text, the corridor, or the tutorial's orb and wall.

The world and music preview pages follow the same rules: rotate screen when upright, full screen on Android, and a slimmer world-picker bar on short landscape screens.

The title is now one line, "FLIPSIDE RUSH", with RUSH in the current world's colour. It scales down to fit narrow screens and frees vertical room on the title screen.

Checked on emulated Pixel 7, iPhone 13, and iPhone SE in landscape, Pixel 7 in portrait, and desktop (wide and narrow), on all three pages.

## Vertical mode (replaces landscape-only)

Discovered by playtesting: with the landscape lock on, turning an Android phone upright left the game sideways, and playing it vertically was fun. It is now a proper mode.

- **Upright screens play vertically.** The player rides near the top and the track flows down the screen, so obstacles rise toward you. The floor becomes the right wall and the ceiling the left wall. Score, cards, menus, and "+1" pops are drawn upright in their own pass.
- **Identical gameplay.** On a phone the visible track is the same length either way, so physics, obstacle timing, fairness checks, and the daily course are unchanged.
- **No rotate screen or landscape lock.** Android still goes full screen on the first tap. Turning the phone mid-run pauses so the switch never costs a run.
- **Upright layout:** with the player at the top, the score, tutorial panel, and preview-page world picker sit at the bottom. The tutorial speaks of the left and right walls, sea current labels read "CURRENT ←/→", and the preview picker drops its duplicate Sound button.

Checked upright on emulated Pixel 7 and iPhone SE, sideways on Pixel 7, iPhone 13, and iPhone SE, and on desktop, across the game and both preview pages, including a warp into the Crystal Cave and the daily share flow. No errors.

## First-time tips

The tutorial covers flipping, orbs, and walls. Everything else is now taught the first time it appears in a real run:

| Tip | When |
|---|---|
| Switching wall | first dashed wall on screen (stage 3 onward) |
| Floating block | first floating block |
| Falling boulder | first cave rockfall |
| Current | first sea current |
| Pendulum | first mansion pendulum |
| Closing in | first time the corridor gets tight |

- The game eases to about a third of normal speed for about two seconds, frames the new thing with a dashed outline, and shows a short label. Physics, obstacles, and the beat slow together, so the slowdown cannot cause or prevent a death; the music rests while the tip is up.
- Each tip shows once per player (`flipside_rush_tips_v1`). **Settings → First-time tips** turns them off; **Replay tutorial** brings them back.
- Works in both orientations and on the world preview page.

Also fixed: switching walls start in stage 3, but the arrival tip mentioning them was on stage 4. Stage 3 now says "currents shift your flips · walls can switch sides"; stage 4 says "pendulums swing through the middle".

## Near misses

- **+3 instead of +1** for an obstacle passed with a near miss:
  - **Late flip:** flipping off the wall's own surface so late that you are still in the air, or landed less than 0.12 s earlier, when the wall reaches you.
  - **Close pass:** clearing a wall tip or floating block by under 10 px (hitbox) while flipping. Labelled **EARLY** if the flip began while the obstacle was already beside you (skimming its back corner on the way out), otherwise **CLOSE**.
  - Riding a surface past a wall never counts; the game always leaves at least 18 px there.
- **Score and progress are separate.** `progress` (obstacles passed plus orbs) drives stages, tempo, and difficulty exactly as `score` used to; `score` is the points shown, shared, and saved as your best. The title screen's best stage is stored on its own (`flipside_rush_best_stage`).
- Gold "+3 LATE!" / "+3 CLOSE!" pops with a bright two-note sound; the game-over screen counts near misses.

Bot checks: a bot that flips at the last safe moment earned about 13 near misses per minute (about 85 points from 58 progress); a cautious bot that flips early earned none, and both reached the same stage. Fairness and daily-course checks unchanged.

## One shared game file

The game, the world preview, and the music preview each carried a full copy of the game code, and they had drifted: the music preview was missing near misses, tips, and the score/progress split. Now:

- **`game.js`** holds the whole game; **`game.css`** the shared styles.
- **`index.html`**, **`world-preview.html`** and **`music-preview.html`** are short pages with the same toolbar and panels. Each sets `<body data-mode="game|world|music">`:
  - `game`: the full game, with the daily challenge card.
  - `world`: practice runs in any world, with the world picker (a small script on the page drives it through `window.Flipside`).
  - `music`: the soundtrack only; the world scrolls with no obstacles.
- The retired "rotate your phone" screen was removed.
- `tools/lib.js` now copies the whole site and applies its test hooks to `game.js`.

Checks after the move: all three pages on five screen sizes with no errors, fairness runs (no collisions), daily course identical, daily play and share flow, and the preview pages' world picker and Sound toggle.

## Daily leaderboard

- A Cloudflare Worker with a D1 database stores each player's best daily score (code and setup in `server/`).
- After a daily run, players are asked once for a nickname (no account); later runs submit automatically. The daily card shows "#3 of 12 today", **Leaderboard** opens today's top 50 with your row highlighted (and your rank below if you are outside it), and the share text adds your rank.
- Basic server checks: plausible score for progress and time, stage consistent with progress, nickname rules with a word filter, and a per-device submission cap. Replay verification is planned before a public launch.
- Works on the public GitHub Pages site. The Claude preview link cannot reach outside servers, so it shows the leaderboard as unavailable.

Checks: server API (valid, best-only, three kinds of implausible score, rude name, other-site requests refused, device IDs never returned), and the full in-game flow against the live server: name prompt, rude name rejected, rank on the daily card, board, and share text. Test entries were deleted afterwards.

## Tester fixes

Three issues reported by a tester, each reproduced before fixing:

- **Daily layouts could mirror after a warp.** The stage seed reset, but the generator's last safe side carried over, and the switching-wall check looked at whatever obstacle was left on screen. Every stage now starts from a clean generator state (`side`, last planned obstacle). Test: two players forced into different sides before the first warp matched 1 of 9 stage-2 obstacles before the fix and 9 of 9 after.
- **A run crossing midnight saved to the next day's daily.** Results now belong to the day the run started (`dailyFor(dailyN)`), both in local records and on the leaderboard (which still accepts yesterday). Test: a Daily #2 run crossing midnight was saved and sent as #3 before the fix and as #2 after.
- **Tip and near-miss chimes ignored the effects volume.** They now play through the effects channel like every other sound.

Because of the first fix, today's daily course from stage 2 onward differs slightly from runs made before this update.

## Currents that matter

Sea currents used to change gravity by only 12% mid-flip (about 0.02 s on a flip) and contained no obstacles, so they did nothing noticeable. Now:

- **Stronger push:** `CURRENT_PUSH = 0.5`. A flip with the flow is about 15% quicker; against it, about 30% slower.
- **Real obstacle stretches:** each current starts where the previous obstacle ends and covers the next two walls, both needing a flip: one with the flow, one against it.
- **Fair by construction:** a wall reached against the flow gets room for the slow flip (`AGAINST_TFLIP`, with a safety margin), so careful flippers are never trapped; last-moment flippers lose about 0.1 s against the flow and gain some with it.
- **Feedback:** a whoosh on entering a current and bubbles streaming with the flow while flipping inside it. The tip now reads "Flips with the arrows are quick; against them, slow. Flip early against the flow."
- The test bot (`tools/lib.js`) accounts for currents when timing its flips.

Checks: fairness runs through the Deep Sea and at loop-2 speeds had no collisions; crush rates in the sea matched the previous version within normal variation; daily course unchanged for stages 1-2.
