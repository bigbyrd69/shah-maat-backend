const axios = require("axios");

const BASE = "https://lichess.org/api";

// Fetch user profile + ratings from Lichess
async function getUserStats(username) {
  try {
    const { data } = await axios.get(`${BASE}/user/${username}`, {
      headers: { Accept: "application/json" },
      timeout: 8000,
    });

    const perfs = data.perfs || {};

    return {
      username: data.username,
      title: data.title || null,
      online: data.online || false,
      ratings: {
        bullet:    perfs.bullet    ? { rating: perfs.bullet.rating,    games: perfs.bullet.games    } : null,
        blitz:     perfs.blitz     ? { rating: perfs.blitz.rating,     games: perfs.blitz.games     } : null,
        rapid:     perfs.rapid     ? { rating: perfs.rapid.rating,     games: perfs.rapid.games     } : null,
        classical: perfs.classical ? { rating: perfs.classical.rating, games: perfs.classical.games } : null,
      },
      playTime: data.playTime || null,
      url: `https://lichess.org/@/${data.username}`,
    };
  } catch (err) {
    if (err.response?.status === 404) throw new Error(`Lichess user "${username}" not found`);
    throw new Error(`Lichess API error: ${err.message}`);
  }
}

// Fetch recent games (last N games)
async function getRecentGames(username, max = 10) {
  try {
    const { data } = await axios.get(`${BASE}/games/user/${username}`, {
      params: { max, opening: true, clocks: false, moves: false },
      headers: { Accept: "application/x-ndjson" },
      timeout: 10000,
    });

    // NDJSON → parse each line
    const games = data
      .split("\n")
      .filter(Boolean)
      .map((line) => {
        try { return JSON.parse(line); } catch { return null; }
      })
      .filter(Boolean);

    return games.map((g) => ({
      id: g.id,
      speed: g.speed,
      winner: g.winner || "draw",
      players: {
        white: g.players?.white?.user?.name,
        black: g.players?.black?.user?.name,
      },
      opening: g.opening?.name || null,
      url: `https://lichess.org/${g.id}`,
      playedAt: g.createdAt,
    }));
  } catch (err) {
    throw new Error(`Could not fetch Lichess games: ${err.message}`);
  }
}

module.exports = { getUserStats, getRecentGames };
