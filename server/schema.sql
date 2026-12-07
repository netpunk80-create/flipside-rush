-- One row per device per daily challenge; only the best score of the day is kept.
CREATE TABLE IF NOT EXISTS scores (
  day      INTEGER NOT NULL,   -- daily challenge number (Daily #1 = 29 Nov 2026)
  device   TEXT    NOT NULL,   -- anonymous random ID stored in the player's browser
  name     TEXT    NOT NULL,   -- nickname shown on the board
  score    INTEGER NOT NULL,   -- best score that day
  stage    INTEGER NOT NULL,   -- stage reached on that run
  progress INTEGER NOT NULL,   -- obstacles + orbs passed on that run
  upright  INTEGER NOT NULL DEFAULT 0,  -- 1 if that run was played upright (portrait) the whole way
  submits  INTEGER NOT NULL DEFAULT 1,
  updated  INTEGER NOT NULL,   -- when the best score was set (ties: earlier wins)
  PRIMARY KEY (day, device)
);
CREATE INDEX IF NOT EXISTS scores_by_day ON scores (day, score DESC, updated);

-- Player feedback from the in-game form. Read it at /feedback (needs the FEEDBACK_KEY secret).
CREATE TABLE IF NOT EXISTS feedback (
  id      INTEGER PRIMARY KEY AUTOINCREMENT,
  created INTEGER NOT NULL,   -- when it was sent (ms since 1970)
  device  TEXT    NOT NULL,   -- anonymous device ID (same as the leaderboard)
  name    TEXT    NOT NULL DEFAULT '',  -- leaderboard nickname, if they have one
  rating  INTEGER,            -- 1-5 face, or NULL
  text    TEXT    NOT NULL DEFAULT '',
  context TEXT    NOT NULL DEFAULT '{}', -- JSON: last run, device type, orientation, screen, browser
  archived INTEGER NOT NULL DEFAULT 0    -- 1 = moved to Archived in the viewer
);
CREATE INDEX IF NOT EXISTS feedback_by_device ON feedback (device, created);
