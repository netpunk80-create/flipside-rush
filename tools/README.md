# Test tools

Scripts that drive the game in a headless browser. They were used to tune difficulty and catch unfair layouts.

## Setup

```
npm install playwright
npx playwright install chromium
```

Run the scripts from the repository root.

## Scripts

`node tools/focus-orb-check.js` builds a disposable browser regression page without additional packages. Open the printed file URL to check menu focus, Space to start/retry/flip, pause/resume focus, keyboard navigation, and orb recovery feedback in every world, including reduced motion and the upright render pass. The tube checks cover pickup expansion, the crush limit, both orientations, and reduced motion in Nightmare. The page displays pass/fail results and a frozen pickup for visual inspection. It uses a test copy of the game; production files and the live game are not changed. The existing Playwright tools below still cover real-time gameplay and device layouts.

| Script | What it checks |
|---|---|
| `node tools/fairness.js` | Bots play real runs. Crushes are normal; a **collision** means a bot met something it could not avoid, and the last second of play is printed. Exits with an error if any run collided. |
| `node tools/daily-check.js` | Two bots with different habits play today's daily; their obstacle sequences must match stage by stage. |
| `node tools/screens.js` | Screenshots every page on phones (upright and sideways) and desktop into `tools/out/`. |

`fairness.js` options:

- `--runs 4` how many bots play at once
- `--secs 150` how long each run may last
- `--start 240` begin at this much progress (obstacles + orbs) and its stage, useful for high speeds; 240 is stage 3-2
- `--chase 1` chance the bot goes for each far-side orb (rolled once per orb); `--chase 0` ignores orbs, to check the squeeze still crushes
- `--page world-preview.html#pond` plays another page, here the Lily Pond preview

Suggested checks after gameplay changes:

```
node tools/fairness.js
node tools/fairness.js --start 140 --secs 120    # later part of Clockwork Factory
node tools/fairness.js --start 240 --secs 120    # high speed
node tools/fairness.js --chase 0 --runs 3        # orbs must matter
node tools/daily-check.js
```

## How it works

Each run uses a temporary copy of the site (`lib.js` → `prepare`) whose `game.js` can start at a chosen progress. The game exposes its state to the bot through `window.__fs()`, a small read-only debug hook at the end of `game.js`. Keep that hook if you edit the game.

The bot is deliberately simple: it never flips while something overlaps it or a floating hazard is close, and it flips for walls at the last safe moment. A collision is therefore either a real trap or a limit of the bot; the trace shows which.

