CREATE TABLE IF NOT EXISTS waste_measurements (
  measurement_id TEXT PRIMARY KEY,
  measured_at TEXT NOT NULL,
  waste_type TEXT NOT NULL CHECK (waste_type IN ('Plastic', 'Organic', 'Mixed', 'E-Waste', 'Paper', 'Glass')),
  quantity REAL NOT NULL CHECK (typeof(quantity) IN ('real', 'integer') AND quantity >= 0),
  unit TEXT NOT NULL CHECK (unit = 'kg'),
  location_type TEXT NOT NULL CHECK (location_type IN ('province', 'district', 'sector', 'cell', 'village')),
  location_id TEXT NOT NULL CHECK (length(trim(location_id)) > 0),
  province TEXT,
  district TEXT,
  sector TEXT,
  cell TEXT,
  village TEXT,
  source TEXT NOT NULL CHECK (source IN ('MANUAL_ENTRY')),
  source_note TEXT NOT NULL DEFAULT '',
  waste_request_id TEXT REFERENCES waste_requests(id) ON DELETE SET NULL,
  created_by TEXT NOT NULL REFERENCES users(id),
  idempotency_key TEXT NOT NULL UNIQUE,
  request_fingerprint TEXT NOT NULL,
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS waste_measurements_measured_at_idx ON waste_measurements(measured_at);
CREATE INDEX IF NOT EXISTS waste_measurements_type_date_idx ON waste_measurements(waste_type, measured_at);
CREATE INDEX IF NOT EXISTS waste_measurements_location_date_idx ON waste_measurements(location_type, location_id, measured_at);
CREATE INDEX IF NOT EXISTS waste_measurements_source_date_idx ON waste_measurements(source, measured_at);
CREATE INDEX IF NOT EXISTS waste_measurements_request_idx ON waste_measurements(waste_request_id);

CREATE TABLE IF NOT EXISTS waste_measurement_events (
  event_id TEXT PRIMARY KEY,
  measurement_id TEXT NOT NULL REFERENCES waste_measurements(measurement_id) ON DELETE RESTRICT,
  actor_id TEXT NOT NULL REFERENCES users(id),
  action TEXT NOT NULL CHECK (action = 'CREATE'),
  previous_state TEXT,
  new_state TEXT NOT NULL,
  recorded_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS waste_measurement_events_measurement_idx ON waste_measurement_events(measurement_id, recorded_at);