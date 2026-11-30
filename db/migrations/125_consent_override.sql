-- Check in anyway (30 Nov 2026, owner): an Owner or Events admin may check a
-- guest in at the door without the event acknowledgement. Who and when are
-- kept on the registration. Additive only.
ALTER TABLE registrations ADD COLUMN IF NOT EXISTS consent_overridden_at timestamptz;
ALTER TABLE registrations ADD COLUMN IF NOT EXISTS consent_overridden_by text;
COMMENT ON COLUMN registrations.consent_overridden_by IS
  'Admin who checked the guest in without the required acknowledgement ("Check in anyway" at the door).';
