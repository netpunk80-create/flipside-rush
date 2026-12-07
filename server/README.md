# Leaderboard server

The daily leaderboard runs on Cloudflare: a Worker (`worker.js`) in front of a D1 database (`flipside-leaderboard`).

- **Address:** https://flipside-leaderboard.flipside-rush.workers.dev
- **Used by:** the game on GitHub Pages (`https://netpunk80-create.github.io`). Other websites are refused, so the Claude preview link shows the leaderboard as unavailable.

## How it works

| Request | Purpose |
|---|---|
| `GET /daily/:day?device=ID` | Today's top 50, the number of players, and this device's rank |
| `POST /daily/:day` | Submit a run: `{ device, name, score, progress, stage, duration, upright }` (`upright` is optional: `true` if the whole run was played upright, shown as a badge) |
| `POST /feedback` | In-game feedback: `{ device, name?, rating? (1-5), text? (up to 1000 characters), context }`. At most 20 per device per 24 hours |
| `GET /feedback` | Private viewer page for feedback. Enter the feedback key once; the browser remembers it until you press **Forget key** |

- Players are anonymous: a random device ID kept in their browser plus a nickname they choose. Each device keeps its **best score per day**.
- The current day and the day before are open (players behind UTC are still on yesterday's daily).

### Checks (basic anti-cheat)

- Score between progress and 3 × progress (near misses pay at most 3 per obstacle).
- Progress at most 5 per second of play (the game tops out near 4).
- Stage consistent with progress.
- Nicknames: 2-16 letters, numbers, spaces, `. _ -`, and a word filter that also catches common letter swaps (`Sh1t`).
- At most 40 submissions per device per day.

These stop casual tampering, not a determined cheater. **Before a public launch, add replay verification:** the daily course is identical for everyone, so the game can send its tap times and the server can replay them to confirm the score.

## Reading feedback

Open https://flipside-leaderboard.flipside-rush.workers.dev/feedback and enter the feedback key. Filter by comments, low ratings, or high ratings; **all details** shows everything the game sent (last run, device, orientation, screen size, browser).

The key is the Worker secret `FEEDBACK_KEY`. To change it (for example if it leaks), from this folder:

```
npx wrangler secret put FEEDBACK_KEY
```

Each note has an **Archive** button, which moves it to the **Archived** tab. There you can **Restore** it to the inbox or **Delete forever** (asks first; no undo).

## Removing an entry

Cloudflare dashboard → **Storage & Databases** → **D1** → `flipside-leaderboard` → **Console**, then for example:

```sql
SELECT day, name, score, stage FROM scores ORDER BY day DESC, score DESC LIMIT 50;
DELETE FROM scores WHERE name = 'Bad Name';
```

## Deploying changes

From this folder, with a Cloudflare API token that can edit Workers and D1:

```
npm install
CLOUDFLARE_API_TOKEN=... npx wrangler deploy
```

`schema.sql` creates the table (`npx wrangler d1 execute flipside-leaderboard --remote --file schema.sql`). It has already been applied.

Schema changes for an existing database live in `migrations/` and are applied the same way (`--file migrations/0001_upright.sql`), before deploying the worker that uses them. `0001_upright.sql` adds the upright badge column; `0002_feedback.sql` adds the feedback table; `0003_feedback_archive.sql` adds the archived flag (run it once only).

## Privacy

Stored per entry: the day, the anonymous device ID, the nickname, score, stage, progress, whether the run was played upright, number of submissions, and when the best score was set. No accounts, emails, or IP addresses are stored by this code (Cloudflare itself may keep standard request logs). Device IDs are never sent back to players.

Feedback stores the note, the face rating, the anonymous device ID, the leaderboard nickname if the player has one, and the details the form lists: the last run, device type, orientation, screen size, and browser name. No IP addresses or accounts.
