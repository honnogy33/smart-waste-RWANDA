/**
 * Debug script to test admin user lookup and password verification
 */
const { DatabaseSync } = require("node:sqlite");
const { randomBytes, scryptSync, timingSafeEqual } = require("node:crypto");
const path = require("node:path");
require("dotenv").config();

const dbPath = process.env.SMART_WASTE_DB_PATH || path.join(__dirname, "smart-waste.sqlite");

const verifyPassword = (password, storedHash) => {
  const [salt, expectedHex] = (storedHash || "").split(":");
  if (!salt || !expectedHex) return false;
  const expected = Buffer.from(expectedHex, "hex");
  const actual = scryptSync(password, salt, expected.length);
  return actual.length === expected.length && timingSafeEqual(actual, expected);
};

const db = new DatabaseSync(dbPath);

try {
  const adminUsername = process.env.SMART_WASTE_ADMIN_USERNAME || "admin";
  const adminPassword = process.env.SMART_WASTE_ADMIN_PASSWORD || "admin123456";

  console.log(`Looking for admin user with username: ${adminUsername}`);

  // Get admin user
  const admin = db.prepare("SELECT id, full_name, national_id, password_hash FROM users WHERE role = 'admin' AND national_id = ?").get(adminUsername);

  if (!admin) {
    console.log("âŒ Admin user not found");
    const allAdmins = db.prepare("SELECT national_id, full_name FROM users WHERE role = 'admin'").all();
    console.log("Available admin users:", allAdmins);
  } else {
    console.log(`âœ“ Admin user found: ${admin.national_id}`);
    console.log(`  ID: ${admin.id}`);
    console.log(`  Name: ${admin.full_name}`);

    const passwordMatch = verifyPassword(adminPassword, admin.password_hash);
    console.log(`  Password verification: ${passwordMatch ? "âœ“ PASS" : "âœ— FAIL"}`);
  }

  db.close();
} catch (error) {
  console.error("Error:", error.message);
  db.close();
}
