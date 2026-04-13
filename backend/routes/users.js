const router = require("express").Router();
const User = require("../models/User");
const { protect, adminOnly } = require("../middleware/auth");
const lichess = require("../services/lichessService");
const chesscom = require("../services/chesscomService");
const syncService = require("../services/syncService");

// GET /api/users/:id — public profile
router.get("/:id", async (req, res) => {
  try {
    const user = await User.findById(req.params.id)
      .select("-password -stripeCustomerId -email");
    if (!user) return res.status(404).json({ error: "User not found" });
    res.json(user);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/users/:id/lichess — live Lichess data (proxied)
router.get("/:id/lichess", async (req, res) => {
  try {
    const user = await User.findById(req.params.id).select("lichessUsername");
    if (!user?.lichessUsername) return res.status(404).json({ error: "No Lichess account linked" });
    const stats = await lichess.getUserStats(user.lichessUsername);
    const games = await lichess.getRecentGames(user.lichessUsername, 5);
    res.json({ stats, recentGames: games });
  } catch (err) {
    res.status(502).json({ error: err.message });
  }
});

// GET /api/users/:id/chesscom — live Chess.com data (proxied)
router.get("/:id/chesscom", async (req, res) => {
  try {
    const user = await User.findById(req.params.id).select("chesscomUsername");
    if (!user?.chesscomUsername) return res.status(404).json({ error: "No Chess.com account linked" });
    const stats = await chesscom.getUserStats(user.chesscomUsername);
    const games = await chesscom.getRecentGames(user.chesscomUsername, 5);
    res.json({ stats, recentGames: games });
  } catch (err) {
    res.status(502).json({ error: err.message });
  }
});

// POST /api/users/:id/sync — manual sync (admin or self)
router.post("/:id/sync", protect, async (req, res) => {
  try {
    const isAdmin = req.user.role === "admin";
    const isSelf = req.user._id.toString() === req.params.id;
    if (!isAdmin && !isSelf) return res.status(403).json({ error: "Forbidden" });

    const user = await User.findById(req.params.id);
    if (!user) return res.status(404).json({ error: "User not found" });

    const result = await syncService.syncUser(user);
    res.json({ message: "Synced", result });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// PATCH /api/users/profile — update own profile
router.patch("/profile", protect, async (req, res) => {
  try {
    const allowed = ["bio", "favoriteOpening", "avatarUrl", "branch", "year"];
    const updates = {};
    allowed.forEach((k) => { if (req.body[k] !== undefined) updates[k] = req.body[k]; });
    Object.assign(req.user, updates);
    await req.user.save();
    res.json(req.user);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// Admin: verify member
router.patch("/:id/verify", protect, adminOnly, async (req, res) => {
  try {
    const user = await User.findByIdAndUpdate(
      req.params.id,
      { isVerified: req.body.verified ?? true },
      { new: true }
    );
    res.json(user);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

module.exports = router;
