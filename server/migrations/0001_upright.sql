-- Adds the upright (portrait) badge. Run once against the live database before deploying the worker.
ALTER TABLE scores ADD COLUMN upright INTEGER NOT NULL DEFAULT 0;
