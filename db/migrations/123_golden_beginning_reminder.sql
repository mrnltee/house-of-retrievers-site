-- HoR's day-before reminder for Golden Beginning (owner, 29 Nov 2026), as one
-- of "Your templates" (Event reminder), left-aligned. Its message carries the
-- event details itself, so the standard event box is off (''). Added once,
-- only if no template has this name; HoR edits it in Email templates.
INSERT INTO custom_email_templates (name, kind, subject, greeting, heading, message, details, align, created_by, updated_by)
SELECT
  'Golden Beginning: day-before reminder',
  'reminder',
  'See you tomorrow: Golden Beginning: Paws & Purpose',
  '',
  'Hello, HoR Fam!',
  $msg$We’re excited to celebrate **Golden Beginning: Paws & Purpose** with you and your furry besties tomorrow!

**EVENT DETAILS**
Date: November 30, 2026
Check-in: 2:00 PM to 2:30 PM
Event starts: 3:00 PM
Venue: Versailles Tent, Novotel Manila Araneta City

**DRESS CODE**
• Hoomans: Semi-formal in Black, White, or Gold
• Dogs: Black & Gold Chic

**IMPORTANT REMINDERS**
• Have your registration confirmation and dog’s updated vaccination card ready.
• All dogs must wear diapers throughout the event.
• Bring extra diapers, poop bags, and other pet essentials.
• Keep your dogs on a leash and under your supervision.
• Parking is available at Novotel.
• Don’t forget to visit our partner booths and claim your event loot bag!

Thank you for being part of this special milestone. We can’t wait to celebrate with you!

See you tomorrow, Fam! 🤍$msg$,
  '',
  'left',
  'migration-123',
  'migration-123'
WHERE NOT EXISTS (SELECT 1 FROM custom_email_templates WHERE lower(name) = lower('Golden Beginning: day-before reminder'));
