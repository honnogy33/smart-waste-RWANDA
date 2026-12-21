/**
 * List all admin users in the database
 */
const { DatabaseSync } = require("node:sqlite");
const path = require("node:path");
require("dotenv").config();

const dbPath = process.env.SMART_WASTE_DB_PATH || path.join(__dirname, "smart-waste.sqlite");
const db = new DatabaseSync(dbPath);

const admins = db.prepare("SELECT id, full_name, national_id, phone FROM users WHERE role = 'admin'").all();

console.log("Admin users in database:");
admins.forEach((admin) => {
  console.log(`  - ${admin.national_id} (${admin.full_name}, ${admin.phone})`);
});

if (admins.length === 0) {
  console.log("  (none)");
}

db.close();
