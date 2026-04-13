const mongoose = require("mongoose");

const challengeSchema = new mongoose.Schema(
  {
    from:      { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    to:        { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    timeControl: { type: String, default: "10+0" }, // e.g. "5+3", "10+0", "15+10"
    color:     { type: String, enum: ["white", "black", "random"], default: "random" },
    message:   { type: String, maxlength: 200 },
    status:    { type: String, enum: ["pending", "accepted", "declined", "expired", "completed"], default: "pending" },
    result:    { type: String, enum: ["challenger_won", "challenged_won", "draw", null], default: null },
    expiresAt: { type: Date, default: () => new Date(Date.now() + 24 * 60 * 60 * 1000) }, // 24h
  },
  { timestamps: true }
);

// Auto-expire challenges
challengeSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

module.exports = mongoose.model("Challenge", challengeSchema);
