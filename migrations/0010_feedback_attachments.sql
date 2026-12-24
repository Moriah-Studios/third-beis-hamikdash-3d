-- Private attachments are returned only by the authenticated admin API.
-- For databases already repaired by the Worker, skip columns present in PRAGMA table_info(feedback_contacts).
ALTER TABLE feedback_contacts ADD COLUMN screenshot_mime TEXT;
ALTER TABLE feedback_contacts ADD COLUMN screenshot_size INTEGER;
ALTER TABLE feedback_contacts ADD COLUMN console_logs TEXT NOT NULL DEFAULT '';
ALTER TABLE feedback_contacts ADD COLUMN screenshot_data BLOB;
CREATE INDEX IF NOT EXISTS idx_feedback_screenshots ON feedback_contacts(created_at DESC, id DESC)
  WHERE screenshot_mime IS NOT NULL AND screenshot_mime <> '';
