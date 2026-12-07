-- Lets you archive feedback notes (hide them from the inbox without deleting them).
ALTER TABLE feedback ADD COLUMN archived INTEGER NOT NULL DEFAULT 0;  -- 1 = moved to Archived
