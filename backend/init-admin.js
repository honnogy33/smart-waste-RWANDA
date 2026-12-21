/**
 * Initialize admin user in the local SQLite database
 */
const { DatabaseSync } = require("node:sqlite");
const { randomBytes, scryptSync } = require("node:crypto");
const path = require("node:path");
require("dotenv").config();

const dbPath = process.env.SMART_WASTE_DB_PATH || path.join(__dirname, "smart-waste.sqlite");

// Create password hash
const hashPassword = (password, salt = randomBytes(16).toString("hex")) =>
  `${salt}:${scryptSync(password, salt, 64).toString("hex")}`;

const db = new DatabaseSync(dbPath);

try {
  const adminUsername = process.env.SMART_WASTE_ADMIN_USERNAME || "admin";
  const adminPassword = process.env.SMART_WASTE_ADMIN_PASSWORD || "admin123456";
  const adminPhone = process.env.SMART_WASTE_ADMIN_PHONE || "0788000000";
  const passwordHash = hashPassword(adminPassword);

  // Check if admin already exists with the configured username
  const existingAdmin = db.prepare("SELECT national_id, id FROM users WHERE role = 'admin' AND national_id = ?").get(adminUsername);

  if (existingAdmin) {
    // Update existing admin password
    db.prepare("UPDATE users SET password_hash = ? WHERE id = ?").run(passwordHash, existingAdmin.id);
    console.log(`âœ“ Admin user password updated: ${adminUsername}`);
  } else {
    // Create new admin user
    const adminId = randomBytes(16).toString("hex");

    db.prepare(`
      INSERT INTO users (
        id, full_name, national_id, phone, email, password_hash, role,
        province, district, sector, cell, village, house_number, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      adminId,
      "Smart Waste Administrator",
      adminUsername,
      adminPhone,
      "admin@smartwaste.rw",
      passwordHash,
      "admin",
      "Kigali",
      "Gasabo",
      "Ndera",
      "",
      "",
      "",
      new Date().toISOString()
    );

    console.log(`âœ“ Admin user created successfully`);
  }

  console.log(`  Username: ${adminUsername}`);
  console.log(`  Phone: ${adminPhone}`);

  db.close();
  process.exit(0);
} catch (error) {
  console.error("Error initializing admin user:", error.message);
  db.close();
  process.exit(1);
}
