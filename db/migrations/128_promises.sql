-- Promises for 2027 from home page visitors (owner, 31 Dec 2026). Clean ones show at once; `flag` says why one is
-- held as pending for HoR to look at (app/lib/promiseFilter.mjs). First names only; no email or address is kept. The form requires permission to show it, so created_at is also when that was given.
CREATE TABLE IF NOT EXISTS promises (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  furbaby_name text,
  person_name text NOT NULL,
  promise text NOT NULL,
  ball text NOT NULL DEFAULT 'gold' CHECK (ball IN ('gold', 'green', 'cream', 'red')),
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'hidden')),
  flag text,
  added_by text,
  created_at timestamptz NOT NULL DEFAULT now(),
  reviewed_at timestamptz,
  reviewed_by text
);
CREATE INDEX IF NOT EXISTS promises_status_idx ON promises (status, id DESC);
