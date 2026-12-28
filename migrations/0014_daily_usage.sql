CREATE TABLE IF NOT EXISTS daily_tab_usage (
  day TEXT NOT NULL,
  visitor_hash TEXT NOT NULL,
  tab TEXT NOT NULL,
  PRIMARY KEY (day, visitor_hash, tab)
);
CREATE INDEX IF NOT EXISTS idx_daily_tab_usage_day_tab ON daily_tab_usage(day, tab);
