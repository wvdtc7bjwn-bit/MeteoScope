CREATE TABLE IF NOT EXISTS jma_xml_hypocenter_updates (
  event_id TEXT PRIMARY KEY,
  source_date TEXT NOT NULL,
  report_time TEXT NOT NULL,
  origin_time TEXT,
  latitude REAL,
  longitude REAL,
  depth_km REAL,
  magnitude REAL,
  place TEXT,
  cancelled INTEGER NOT NULL DEFAULT 0,
  source_url TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS jma_xml_hypocenter_updates_date
  ON jma_xml_hypocenter_updates (source_date);
