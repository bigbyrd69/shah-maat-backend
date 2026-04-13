/**
 * Run once to create the first admin account:
 *   node seed-admin.js
 */
require("dotenv").config();
const mongoose = require("mongoose");
const User     = require("./models/User");

const ADMIN = {
  name:       "Club Admin",
  email:      "admin@shahmaat.club",
  password:   "admin123",           // ← change this!
  role:       "admin",
  isVerified: true,
  clubElo:    1500,
};

mongoose.connect(process.env.MONGODB_URI).then(async () => {
  const exists = await User.findOne({ email: ADMIN.email });
  if (exists) {
    console.log("Admin already exists:", ADMIN.email);
  } else {
    await User.create(ADMIN);
    console.log("✓ Admin created:", ADMIN.email, "/ password:", ADMIN.password);
  }
  process.exit(0);
}).catch(err => { console.error(err); process.exit(1); });
