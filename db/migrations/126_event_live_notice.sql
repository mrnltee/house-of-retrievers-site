-- Event notices (owner, 4 Dec 2026): HoR's inbox is emailed the QR code and link when an event is
-- created, and when a draft is published for the first time. live_notified_at records that first-publish
-- notice so unpublishing and publishing again doesn't send another. Events already out of draft count
-- as notified, so nothing is sent for them now.
ALTER TABLE events ADD COLUMN IF NOT EXISTS live_notified_at timestamptz;
UPDATE events SET live_notified_at = COALESCE(updated_at, now()) WHERE status <> 'draft' AND live_notified_at IS NULL;
