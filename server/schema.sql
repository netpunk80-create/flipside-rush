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
