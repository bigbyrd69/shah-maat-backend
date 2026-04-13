const mongoose = require("mongoose");

const matchSchema = new mongoose.Schema({
  white:    { type: mongoose.Schema.Types.ObjectId, ref: "User" },
  black:    { type: mongoose.Schema.Types.ObjectId, ref: "User" },
  result:   { type: String, enum: ["white", "black", "draw", "pending"], default: "pending" },
  pgn:      { type: String },
  round:    { type: Number },
  playedAt: { type: Date },
}, { _id: false });

const tournamentSchema = new mongoose.Schema(
  {
    name:       { type: String, required: true },
    description:{ type: String },
    format:     { type: String, enum: ["swiss", "round-robin", "knockout", "rapid", "blitz"], default: "swiss" },
    status:     { type: String, enum: ["upcoming", "active", "completed"], default: "upcoming" },
    startDate:  { type: Date, required: true },
    endDate:    { type: Date },
    location:   { type: String },
    maxPlayers: { type: Number, default: 16 },
    entryFee:   { type: Number, default: 0 }, // in INR — for monetization
    prizePool:  { type: Number, default: 0 },
    participants:[{ type: mongoose.Schema.Types.ObjectId, ref: "User" }],
    matches:    [matchSchema],
    winner:     { type: mongoose.Schema.Types.ObjectId, ref: "User" },
    createdBy:  { type: mongoose.Schema.Types.ObjectId, ref: "User" },
  },
  { timestamps: true }
);

module.exports = mongoose.model("Tournament", tournamentSchema);
