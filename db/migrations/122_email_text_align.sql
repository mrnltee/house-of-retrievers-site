-- Email wording can be centred (the house look, NULL) or left-aligned, which
-- reads better for lists and guidelines. Additive only.
ALTER TABLE email_templates ADD COLUMN IF NOT EXISTS align text CHECK (align IS NULL OR align IN ('center', 'left'));
ALTER TABLE custom_email_templates ADD COLUMN IF NOT EXISTS align text CHECK (align IS NULL OR align IN ('center', 'left'));
