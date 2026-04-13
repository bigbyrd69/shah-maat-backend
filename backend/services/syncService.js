const User = require("../models/User");
const lichess = require("./lichessService");
const chesscom = require("./chesscomService");

// Pick highest rating across formats as representative ELO
function getBestRating(ratings) {
  if (!ratings) return null;
  const vals = Object.values(ratings)
    .filter(Boolean)
    .map((r) => r.rating)
    .filter(Number.isFinite);
  return vals.length ? Math.max(...vals) : null;
}

// Sync one user's external ratings
async function syncUser(user) {
  const update = { lastSyncedAt: new Date() };
  let bestElo = null;

  // Lichess
  if (user.lichessUsername) {
    try {
      const stats = await lichess.getUserStats(user.lichessUsername);
      update.lichessRatings = stats.ratings;
      const best = getBestRating(stats.ratings);
      if (best) bestElo = bestElo ? Math.max(bestElo, best) : best;
    } catch (e) {
      console.warn(`Lichess sync failed for ${user.name}: ${e.message}`);
    }
  }

  // Chess.com
  if (user.chesscomUsername) {
    try {
      const stats = await chesscom.getUserStats(user.chesscomUsername);
      update.chesscomRatings = stats.ratings;
      const best = getBestRating(stats.ratings);
      if (best) bestElo = bestElo ? Math.max(bestElo, best) : best;
    } catch (e) {
      console.warn(`Chess.com sync failed for ${user.name}: ${e.message}`);
    }
  }

  // Use best external rating as clubElo base (floored at 800)
  if (bestElo) update.clubElo = Math.max(800, bestElo);

  await User.findByIdAndUpdate(user._id, update);
  return update;
}

// Sync all users (called by cron job)
async function syncAllUsers() {
  const users = await User.find({
    $or: [
      { lichessUsername: { $exists: true, $ne: "" } },
      { chesscomUsername: { $exists: true, $ne: "" } },
    ],
  }).select("name lichessUsername chesscomUsername");

  console.log(`Syncing ${users.length} users...`);

  // Stagger requests to avoid rate limiting
  for (const user of users) {
    await syncUser(user);
    await new Promise((r) => setTimeout(r, 500)); // 500ms between users
  }

  console.log("Sync complete.");
}

module.exports = { syncUser, syncAllUsers };
