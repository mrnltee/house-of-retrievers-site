-- Email wording can also be right-aligned (owner, 29 Nov 2026). Additive only.
ALTER TABLE email_templates DROP CONSTRAINT IF EXISTS email_templates_align_check;
ALTER TABLE email_templates ADD CONSTRAINT email_templates_align_check CHECK (align IS NULL OR align IN ('center', 'left', 'right'));
ALTER TABLE custom_email_templates DROP CONSTRAINT IF EXISTS custom_email_templates_align_check;
ALTER TABLE custom_email_templates ADD CONSTRAINT custom_email_templates_align_check CHECK (align IS NULL OR align IN ('center', 'left', 'right'));
