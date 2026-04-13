const mongoose = require("mongoose");
const bcrypt = require("bcryptjs");

const ratingSchema = new mongoose.Schema({
  bullet:    { rating: Number, games: Number },
  blitz:     { rating: Number, games: Number },
  rapid:     { rating: Number, games: Number },
  classical: { rating: Number, games: Number },
}, { _id: false });

const userSchema = new mongoose.Schema(
  {
    // ── Auth ────────────────────────────────────────────
    name:     { type: String, required: true, trim: true },
    email:    { type: String, required: true, unique: true, lowercase: true },
    password: { type: String, required: true, select: false },
    role:     { type: String, enum: ["member", "admin"], default: "member" },

    // ── Club profile ────────────────────────────────────
    rollNumber: { type: String, trim: true },
    branch:     { type: String, trim: true },
    year:       { type: Number, min: 1, max: 5 },
    bio:        { type: String, maxlength: 200 },
    avatarUrl:  { type: String },

    // ── Linked accounts ─────────────────────────────────
    lichessUsername:  { type: String, trim: true },
    chesscomUsername: { type: String, trim: true },

    // ── Fetched ratings ─────────────────────────────────
    lichessRatings:  ratingSchema,
    chesscomRatings: ratingSchema,

    // ── Club ELO (computed from external ratings) ───────
    clubElo:      { type: Number, default: 1200 },
    clubWins:     { type: Number, default: 0 },
    clubLosses:   { type: Number, default: 0 },
    clubDraws:    { type: Number, default: 0 },
    currentStreak:{ type: Number, default: 0 }, // positive = win streak, negative = loss streak

    // ── Tier system ─────────────────────────────────────
    // Pawn(<1200) Knight(1200) Bishop(1400) Rook(1600) Queen(1800) King(2000+)
    tier: {
      type: String,
      enum: ["Pawn", "Knight", "Bishop", "Rook", "Queen", "King"],
      default: "Pawn",
    },

    // ── Signature opening ───────────────────────────────
    favoriteOpening: { type: String },

    // ── Sync meta ───────────────────────────────────────
    lastSyncedAt: { type: Date },
    isVerified:   { type: Boolean, default: false },
  },
  { timestamps: true }
);

// Hash password before save
userSchema.pre("save", async function (next) {
  if (!this.isModified("password")) return next();
  this.password = await bcrypt.hash(this.password, 12);
  next();
});

// Update tier based on clubElo
userSchema.pre("save", function (next) {
  const elo = this.clubElo;
  if      (elo >= 2000) this.tier = "King";
  else if (elo >= 1800) this.tier = "Queen";
  else if (elo >= 1600) this.tier = "Rook";
  else if (elo >= 1400) this.tier = "Bishop";
  else if (elo >= 1200) this.tier = "Knight";
  else                  this.tier = "Pawn";
  next();
});

userSchema.methods.comparePassword = async function (candidate) {
  return bcrypt.compare(candidate, this.password);
};

module.exports = mongoose.model("User", userSchema);
