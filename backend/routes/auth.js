const router = require("express").Router();
const jwt = require("jsonwebtoken");
const User = require("../models/User");
const { protect } = require("../middleware/auth");
const syncService = require("../services/syncService");

const signToken = (id) =>
  jwt.sign({ id }, process.env.JWT_SECRET, { expiresIn: process.env.JWT_EXPIRES_IN });

// POST /api/auth/register
router.post("/register", async (req, res) => {
  try {
    const { name, email, password, rollNumber, branch, year, lichessUsername, chesscomUsername } = req.body;

    if (!name || !email || !password) {
      return res.status(400).json({ error: "Name, email and password are required" });
    }

    if (await User.findOne({ email: email.toLowerCase() })) {
      return res.status(400).json({ error: "Email already registered" });
    }

    const user = await User.create({
      name:             name.trim(),
      email:            email.toLowerCase().trim(),
      password,
      rollNumber:       rollNumber || undefined,
      branch:           branch     || undefined,
      year:             year ? parseInt(year, 10) : undefined,
      lichessUsername:  lichessUsername  || undefined,
      chesscomUsername: chesscomUsername || undefined,
      isVerified: true,
    });

    if (lichessUsername || chesscomUsername) {
      syncService.syncUser(user).catch(console.error);
    }

    const token = jwt.sign({ id: user._id }, process.env.JWT_SECRET, { expiresIn: "7d" });

    res.status(201).json({
      token,
      user: {
        id: user._id, name: user.name, email: user.email,
        tier: user.tier, clubElo: user.clubElo, role: user.role,
      },
    });
  } catch (err) {
    console.error("Register error:", err.message);
    res.status(400).json({ error: err.message });
  }
});

// POST /api/auth/login
router.post("/login", async (req, res) => {
  try {
    const { email, password } = req.body;
    const user = await User.findOne({ email }).select("+password");
    if (!user || !(await user.comparePassword(password))) {
      return res.status(401).json({ error: "Invalid credentials" });
    }
    res.json({
      token: jwt.sign({ id: user._id }, process.env.JWT_SECRET, { expiresIn: "7d" }),
      user: {
        id: user._id, name: user.name, email: user.email,
        tier: user.tier, clubElo: user.clubElo, role: user.role,
      },
    });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// GET /api/auth/me
router.get("/me", protect, async (req, res) => {
  res.json({ user: req.user });
});

// PATCH /api/auth/link-accounts
router.patch("/link-accounts", protect, async (req, res) => {
  try {
    const { lichessUsername, chesscomUsername } = req.body;
    req.user.lichessUsername = lichessUsername || req.user.lichessUsername;
    req.user.chesscomUsername = chesscomUsername || req.user.chesscomUsername;
    await req.user.save();

    // Sync immediately
    const syncResult = await syncService.syncUser(req.user);
    res.json({ message: "Accounts linked and synced", sync: syncResult });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

module.exports = router;
