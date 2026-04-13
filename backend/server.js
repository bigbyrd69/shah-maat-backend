require("dotenv").config();
const express = require("express");
const cors = require("cors");
const mongoose = require("mongoose");
const rateLimit = require("express-rate-limit");
const cron = require("node-cron");

const authRoutes        = require("./routes/auth");
const userRoutes        = require("./routes/users");
const leaderboardRoutes = require("./routes/leaderboard");
const tournamentRoutes  = require("./routes/tournaments");
const challengeRoutes   = require("./routes/challenges");
const communityRoutes   = require("./routes/community");
const syncService       = require("./services/syncService");

const app = express();

// ── Middleware ──────────────────────────────────────────────
app.use(cors({ origin: "*" }));
app.use(express.json());

const limiter = rateLimit({ windowMs: 15 * 60 * 1000, max: 100 });
app.use("/api/", limiter);

// ── Routes ──────────────────────────────────────────────────
app.use("/api/auth",        authRoutes);
app.use("/api/users",       userRoutes);
app.use("/api/leaderboard", leaderboardRoutes);
app.use("/api/tournaments", tournamentRoutes);
app.use("/api/challenges",  challengeRoutes);
app.use("/api/community",   communityRoutes);

app.get("/api/health", (req, res) => res.json({
  status: "ok",
  club: "Shah-Maat",
  db: mongoose.connection.readyState === 1 ? "connected" : "disconnected",
  time: new Date().toISOString(),
}));

// ── MongoDB ─────────────────────────────────────────────────
mongoose
  .connect(process.env.MONGODB_URI)
  .then(() => {
    console.log("MongoDB connected");

    // Sync all user stats every 30 minutes
    const interval = process.env.SYNC_INTERVAL_MINUTES || 30;
    cron.schedule(`*/${interval} * * * *`, () => {
      console.log("Running scheduled stats sync...");
      syncService.syncAllUsers();
    });
  })
  .catch((err) => console.error("MongoDB error:", err));

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => console.log(`Shah-Maat server running on port ${PORT}`));
