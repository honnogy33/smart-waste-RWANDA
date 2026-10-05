const fs = require("node:fs");
const path = require("node:path");

const applyPhase2BSchema = (db) => {
  const sqlPath = path.join(__dirname, "..", "migrations", "phase2b_measured_waste.sql");
  db.exec(fs.readFileSync(sqlPath, "utf8"));
};

module.exports = { applyPhase2BSchema };