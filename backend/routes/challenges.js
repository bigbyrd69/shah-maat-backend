const router = require("express").Router();
const Challenge = require("../models/Challenge");
const User      = require("../models/User");
const { protect } = require("../middleware/auth");

// GET /api/challenges — my challenges (sent + received)
router.get("/", protect, async (req, res) => {
  try {
    const challenges = await Challenge.find({
      $or: [{ from: req.user._id }, { to: req.user._id }],
      status: { $in: ["pending", "accepted"] },
    })
      .populate("from", "name tier clubElo avatarUrl")
      .populate("to",   "name tier clubElo avatarUrl")
      .sort({ createdAt: -1 });
    res.json(challenges);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/challenges — send a challenge
router.post("/", protect, async (req, res) => {
  try {
    const { toUserId, timeControl, color, message } = req.body;

    if (toUserId === req.user._id.toString()) {
      return res.status(400).json({ error: "You can't challenge yourself" });
    }

    const target = await User.findById(toUserId);
    if (!target) return res.status(404).json({ error: "User not found" });

    // Check for existing pending challenge between these two
    const existing = await Challenge.findOne({
      from: req.user._id, to: toUserId, status: "pending",
    });
    if (existing) return res.status(400).json({ error: "Challenge already sent" });

    const challenge = await Challenge.create({
      from: req.user._id,
      to: toUserId,
      timeControl: timeControl || "10+0",
      color: color || "random",
      message,
    });

    const populated = await challenge.populate([
      { path: "from", select: "name tier clubElo" },
      { path: "to",   select: "name tier clubElo" },
    ]);

    res.status(201).json(populated);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// PATCH /api/challenges/:id/respond — accept or decline
router.patch("/:id/respond", protect, async (req, res) => {
  try {
    const { action } = req.body; // "accept" | "decline"
    const challenge  = await Challenge.findById(req.params.id);

    if (!challenge) return res.status(404).json({ error: "Challenge not found" });
    if (challenge.to.toString() !== req.user._id.toString()) {
      return res.status(403).json({ error: "Not your challenge to respond to" });
    }
    if (challenge.status !== "pending") {
      return res.status(400).json({ error: "Challenge already responded to" });
    }

    challenge.status = action === "accept" ? "accepted" : "declined";
    await challenge.save();
    res.json(challenge);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// PATCH /api/challenges/:id/result — submit match result
router.patch("/:id/result", protect, async (req, res) => {
  try {
    const { result } = req.body; // "challenger_won" | "challenged_won" | "draw"
    const challenge  = await Challenge.findById(req.params.id)
      .populate("from to", "name clubElo clubWins clubLosses clubDraws");

    if (!challenge) return res.status(404).json({ error: "Not found" });

    const isParticipant =
      challenge.from._id.toString() === req.user._id.toString() ||
      challenge.to._id.toString()   === req.user._id.toString();
    if (!isParticipant) return res.status(403).json({ error: "Not your match" });

    challenge.status = "completed";
    challenge.result = result;
    await challenge.save();

    // Simple ELO delta (32-point K-factor)
    const K = 32;
    const fromUser = await require("../models/User").findById(challenge.from._id);
    const toUser   = await require("../models/User").findById(challenge.to._id);

    const expected = (a, b) => 1 / (1 + Math.pow(10, (b - a) / 400));
    const eA = expected(fromUser.clubElo, toUser.clubElo);
    const eB = expected(toUser.clubElo,   fromUser.clubElo);

    let scoreA, scoreB;
    if      (result === "challenger_won") { scoreA = 1; scoreB = 0; fromUser.clubWins++;  toUser.clubLosses++; }
    else if (result === "challenged_won") { scoreA = 0; scoreB = 1; fromUser.clubLosses++;toUser.clubWins++; }
    else                                  { scoreA = 0.5; scoreB = 0.5; fromUser.clubDraws++;toUser.clubDraws++; }

    fromUser.clubElo = Math.max(100, Math.round(fromUser.clubElo + K * (scoreA - eA)));
    toUser.clubElo   = Math.max(100, Math.round(toUser.clubElo   + K * (scoreB - eB)));

    await fromUser.save();
    await toUser.save();

    res.json({
      message: "Result recorded, ELO updated",
      eloChanges: {
        [fromUser.name]: fromUser.clubElo,
        [toUser.name]:   toUser.clubElo,
      },
    });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// GET /api/challenges/members — list members to challenge
router.get("/members", protect, async (req, res) => {
  try {
    const members = await User.find({
      isVerified: true,
      _id: { $ne: req.user._id },
    })
      .select("name tier clubElo avatarUrl branch year")
      .sort({ clubElo: -1 })
      .limit(50);
    res.json(members);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
