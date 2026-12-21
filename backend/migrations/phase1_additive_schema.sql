CREATE TABLE IF NOT EXISTS iot_devices (
  id TEXT PRIMARY KEY,
  device_id TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'SIMULATED',
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS smart_bins (
  id TEXT PRIMARY KEY,
  bin_id TEXT NOT NULL UNIQUE,
  location_name TEXT NOT NULL DEFAULT '',
  latitude REAL NOT NULL DEFAULT 0,
  longitude REAL NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'SIMULATED',
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS device_telemetry (
  id TEXT PRIMARY KEY,
  device_id TEXT NOT NULL,
  bin_id TEXT NOT NULL,
  fill_level REAL NOT NULL DEFAULT 0,
  battery_level REAL NOT NULL DEFAULT 0,
  temperature REAL NOT NULL DEFAULT 0,
  latitude REAL NOT NULL DEFAULT 0,
  longitude REAL NOT NULL DEFAULT 0,
  recorded_at TEXT NOT NULL,
  received_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  device_status TEXT NOT NULL DEFAULT 'UNKNOWN'
);

CREATE TABLE IF NOT EXISTS ai_predictions (
  id TEXT PRIMARY KEY,
  prediction_type TEXT NOT NULL DEFAULT 'waste_volume',
  prediction REAL,
  unit TEXT NOT NULL DEFAULT 'reports',
  horizon TEXT NOT NULL DEFAULT '7d',
  confidence REAL NOT NULL DEFAULT 0,
  model_version TEXT NOT NULL DEFAULT 'baseline-v1',
  data_as_of TEXT NOT NULL,
  generated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  status TEXT NOT NULL DEFAULT 'INSUFFICIENT_DATA',
  note TEXT NOT NULL DEFAULT ''
);

CREATE TABLE IF NOT EXISTS ai_recommendations (
  id TEXT PRIMARY KEY,
  recommendation_type TEXT NOT NULL DEFAULT 'COLLECTION_PRIORITY',
  target_type TEXT NOT NULL DEFAULT 'district',
  target_id TEXT NOT NULL DEFAULT 'unknown',
  reason TEXT NOT NULL DEFAULT '',
  supporting_data TEXT NOT NULL DEFAULT '{}',
  confidence REAL NOT NULL DEFAULT 0,
  data_state TEXT NOT NULL DEFAULT 'SIMULATED',
  expected_impact TEXT NOT NULL DEFAULT '',
  model_version TEXT NOT NULL DEFAULT 'baseline-v1',
  data_as_of TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'PENDING_REVIEW' CHECK (status IN ('DRAFT', 'PENDING_REVIEW', 'APPROVED', 'REJECTED', 'EXECUTED')),
  approval_required INTEGER NOT NULL DEFAULT 1,
  created_by TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS user_permissions (
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  permission TEXT NOT NULL,
  PRIMARY KEY (user_id, permission)
);

CREATE TABLE IF NOT EXISTS approval_events (
  id TEXT PRIMARY KEY,
  recommendation_id TEXT NOT NULL,
  previous_status TEXT NOT NULL DEFAULT 'PENDING_REVIEW',
  decision TEXT NOT NULL DEFAULT 'PENDING_REVIEW',
  decision_reason TEXT NOT NULL DEFAULT '',
  approved_by TEXT NOT NULL DEFAULT '',
  decided_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS analytics_snapshots (
  id TEXT PRIMARY KEY,
  metric_name TEXT NOT NULL,
  value REAL NOT NULL DEFAULT 0,
  state TEXT NOT NULL DEFAULT 'MEASURED',
  captured_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS telemetry_device_id_idx ON device_telemetry(device_id);
CREATE INDEX IF NOT EXISTS telemetry_recorded_at_idx ON device_telemetry(recorded_at);
CREATE INDEX IF NOT EXISTS recommendation_status_idx ON ai_recommendations(status);
CREATE INDEX IF NOT EXISTS recommendation_target_idx ON ai_recommendations(target_type, target_id);
CREATE INDEX IF NOT EXISTS snapshot_metric_idx ON analytics_snapshots(metric_name, captured_at);
