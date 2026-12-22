-- Track admin email replies sent directly from /admin for feedback items.

ALTER TABLE feedback_contacts ADD COLUMN last_replied_at TEXT NOT NULL DEFAULT '';
ALTER TABLE feedback_contacts ADD COLUMN last_reply_subject TEXT NOT NULL DEFAULT '';
ALTER TABLE feedback_contacts ADD COLUMN last_reply_body TEXT NOT NULL DEFAULT '';
ALTER TABLE feedback_contacts ADD COLUMN replied_by TEXT NOT NULL DEFAULT '';
