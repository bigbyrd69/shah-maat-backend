const router = require("express").Router();
const User = require("../models/User");
const { protect } = require("../middleware/auth");

// GET /api/leaderboard?format=blitz&limit=50
router.get("/", async (req, res) => {
  try {
    const limit = Math.min(parseInt(req.query.limit) || 20, 100);

    const users = await User.find({ isVerified: true })
      .select("name rollNumber branch year tier clubElo clubWins clubLosses clubDraws currentStreak lichessRatings chesscomRatings lichessUsername chesscomUsername avatarUrl favoriteOpening lastSyncedAt")
      .sort({ clubElo: -1 })
      .limit(limit)
      .lean();

    const leaderboard = users.map((u, i) => ({
      rank: i + 1,
      id: u._id,
      name: u.name,
      rollNumber: u.rollNumber,
      branch: u.branch,
      year: u.year,
      tier: u.tier,
      clubElo: u.clubElo,
      record: { wins: u.clubWins, losses: u.clubLosses, draws: u.clubDraws },
      streak: u.currentStreak,
      lichessRating: u.lichessRatings?.blitz?.rating || u.lichessRatings?.rapid?.rating || null,
      chesscomRating: u.chesscomRatings?.blitz?.rating || u.chesscomRatings?.rapid?.rating || null,
      lichessUrl: u.lichessUsername ? `https://lichess.org/@/${u.lichessUsername}` : null,
      chesscomUrl: u.chesscomUsername ? `https://chess.com/member/${u.chesscomUsername}` : null,
      avatarUrl: u.avatarUrl,
      favoriteOpening: u.favoriteOpening,
      lastSynced: u.lastSyncedAt,
    }));

    res.json({ leaderboard, total: leaderboard.length });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/leaderboard/stats — club-wide summary
router.get("/stats", async (req, res) => {
  try {
    const [totalMembers, premiumCount, avgElo] = await Promise.all([
      User.countDocuments({ isVerified: true }),
      User.countDocuments({ isPremium: true }),
      User.aggregate([
        { $match: { isVerified: true } },
        { $group: { _id: null, avg: { $avg: "$clubElo" } } },
      ]),
    ]);

    res.json({
      totalMembers,
      premiumMembers: premiumCount,
      averageElo: Math.round(avgElo[0]?.avg || 1200),
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
