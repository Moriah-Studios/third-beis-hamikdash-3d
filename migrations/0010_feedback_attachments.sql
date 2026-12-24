-- Private attachments are returned only by the authenticated admin API.
-- For databases already repaired by the Worker, skip columns present in PRAGMA table_info(feedback_contacts).
ALTER TABLE feedback_contacts ADD COLUMN screenshot_mime TEXT NOT NULL DEFAULT '';
ALTER TABLE feedback_contacts ADD COLUMN screenshot_data TEXT NOT NULL DEFAULT '';
ALTER TABLE feedback_contacts ADD COLUMN console_logs TEXT NOT NULL DEFAULT '';
