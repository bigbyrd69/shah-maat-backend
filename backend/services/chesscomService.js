const axios = require("axios");

const BASE = "https://api.chess.com/pub";

const headers = {
  "User-Agent": "Shah-Maat KCC Chess Club / contact@shahmaat.club",
};

// Fetch user profile
async function getUserProfile(username) {
  try {
    const { data } = await axios.get(`${BASE}/player/${username}`, { headers, timeout: 8000 });
    return {
      username:  data.username,
      title:     data.title || null,
      name:      data.name || null,
      country:   data.country?.split("/").pop() || null,
      joined:    data.joined,
      lastOnline:data.last_online,
      url:       data.url,
      avatarUrl: data.avatar || null,
    };
  } catch (err) {
    if (err.response?.status === 404) throw new Error(`Chess.com user "${username}" not found`);
    throw new Error(`Chess.com profile error: ${err.message}`);
  }
}

// Fetch user stats (ratings for each format)
async function getUserStats(username) {
  try {
    const [profile, stats] = await Promise.all([
      getUserProfile(username),
      axios.get(`${BASE}/player/${username}/stats`, { headers, timeout: 8000 }).then(r => r.data),
    ]);

    const extract = (key) => {
      const s = stats[key];
      if (!s) return null;
      return {
        rating: s.last?.rating || null,
        games:  (s.record?.win || 0) + (s.record?.loss || 0) + (s.record?.draw || 0),
        wins:   s.record?.win || 0,
        losses: s.record?.loss || 0,
        draws:  s.record?.draw || 0,
      };
    };

    return {
      ...profile,
      ratings: {
        bullet:    extract("chess_bullet"),
        blitz:     extract("chess_blitz"),
        rapid:     extract("chess_rapid"),
        classical: extract("chess_daily"),
      },
    };
  } catch (err) {
    throw new Error(`Chess.com stats error: ${err.message}`);
  }
}

// Fetch recent games for a given month (YYYY/MM)
async function getMonthlyGames(username, year, month) {
  const mm = String(month).padStart(2, "0");
  try {
    const { data } = await axios.get(
      `${BASE}/player/${username}/games/${year}/${mm}`,
      { headers, timeout: 10000 }
    );
    return (data.games || []).map((g) => ({
      url:       g.url,
      pgn:       g.pgn,
      timeControl: g.time_control,
      endTime:   g.end_time,
      rated:     g.rated,
      white:     { username: g.white?.username, rating: g.white?.rating, result: g.white?.result },
      black:     { username: g.black?.username, rating: g.black?.rating, result: g.black?.result },
      opening:   g.opening || null,
    }));
  } catch (err) {
    throw new Error(`Chess.com games error: ${err.message}`);
  }
}

// Convenience: get last 2 months of games
async function getRecentGames(username, max = 20) {
  const now = new Date();
  const thisMonth = getMonthlyGames(username, now.getFullYear(), now.getMonth() + 1);
  const lastMonth = new Date(now.setMonth(now.getMonth() - 1));
  const prevMonth = getMonthlyGames(username, lastMonth.getFullYear(), lastMonth.getMonth() + 1);

  const [a, b] = await Promise.allSettled([thisMonth, prevMonth]);
  const all = [
    ...(a.status === "fulfilled" ? a.value : []),
    ...(b.status === "fulfilled" ? b.value : []),
  ];
  return all.slice(0, max);
}

module.exports = { getUserProfile, getUserStats, getRecentGames };
