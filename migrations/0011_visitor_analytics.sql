-- Independent UTC counters only. No visitor, session, or event records.
CREATE TABLE IF NOT EXISTS analytics_daily (
  day TEXT NOT NULL,
  kind TEXT NOT NULL,
  key TEXT NOT NULL,
  count INTEGER NOT NULL DEFAULT 0,
  sum_ms INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (day, kind, key)
);
CREATE INDEX IF NOT EXISTS idx_analytics_daily_day_kind ON analytics_daily (day, kind);
