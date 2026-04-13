const mongoose = require("mongoose");

const commentSchema = new mongoose.Schema({
  author:  { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
  content: { type: String, required: true, maxlength: 500 },
  createdAt: { type: Date, default: Date.now },
}, { _id: true });

const postSchema = new mongoose.Schema(
  {
    author:   { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    type:     { type: String, enum: ["announcement", "discussion", "event", "result", "meme"], default: "discussion" },
    title:    { type: String, required: true, maxlength: 120 },
    content:  { type: String, required: true, maxlength: 2000 },
    tags:     [{ type: String }],
    likes:    [{ type: mongoose.Schema.Types.ObjectId, ref: "User" }],
    comments: [commentSchema],
    pinned:   { type: Boolean, default: false },
    // For events
    eventDate:    { type: Date },
    eventLocation:{ type: String },
  },
  { timestamps: true }
);

module.exports = mongoose.model("Post", postSchema);
