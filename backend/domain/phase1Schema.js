const fs = require("node:fs");
const path = require("node:path");

const ensureColumnExists = (db, tableName, columnName, definitionSql) => {
  const columns = db.prepare(`PRAGMA table_info(${tableName})`).all();
  const hasColumn = columns.some((column) => column.name === columnName);
  if (!hasColumn) {
    db.exec(`ALTER TABLE ${tableName} ADD COLUMN ${definitionSql}`);
  }
};

const applyPhase1Schema = (db) => {
  const sqlPath = path.join(__dirname, "..", "migrations", "phase1_additive_schema.sql");
  const sql = fs.readFileSync(sqlPath, "utf8");
  db.exec(sql);
  ensureColumnExists(db, "approval_events", "previous_status", "previous_status TEXT NOT NULL DEFAULT 'PENDING_REVIEW'");
  ensureColumnExists(db, "ai_recommendations", "data_state", "data_state TEXT NOT NULL DEFAULT 'SIMULATED'");
};

module.exports = { applyPhase1Schema };
