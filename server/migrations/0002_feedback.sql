-- Adds the player feedback table. Safe to run more than once.
CREATE TABLE IF NOT EXISTS feedback (
  id      INTEGER PRIMARY KEY AUTOINCREMENT,
  created INTEGER NOT NULL,   -- when it was sent (ms since 1970)
  device  TEXT    NOT NULL,   -- anonymous device ID (same as the leaderboard)
  name    TEXT    NOT NULL DEFAULT '',  -- leaderboard nickname, if they have one
  rating  INTEGER,            -- 1-5 face, or NULL
  text    TEXT    NOT NULL DEFAULT '',
  context TEXT    NOT NULL DEFAULT '{}' -- JSON: last run, device type, orientation, screen, browser
);
CREATE INDEX IF NOT EXISTS feedback_by_device ON feedback (device, created);
