-- How many of each reaction a promise has, e.g. {"heart": 3, "paw": 1} (owner, 31 Dec 2026). Only the number is kept, never who.
ALTER TABLE promises ADD COLUMN IF NOT EXISTS reactions jsonb NOT NULL DEFAULT '{}';
