const router = require("express").Router();
const Post = require("../models/Post");
const { protect, adminOnly } = require("../middleware/auth");

// GET /api/community?type=all&page=1
router.get("/", async (req, res) => {
  try {
    const { type, page = 1, limit = 20 } = req.query;
    const filter = {};
    if (type && type !== "all") filter.type = type;

    const posts = await Post.find(filter)
      .populate("author", "name tier avatarUrl clubElo")
      .populate("comments.author", "name tier")
      .sort({ pinned: -1, createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(Number(limit));

    const total = await Post.countDocuments(filter);
    res.json({ posts, total, page: Number(page), pages: Math.ceil(total / limit) });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/community — create post
router.post("/", protect, async (req, res) => {
  try {
    const { title, content, type, tags, eventDate, eventLocation } = req.body;
    const post = await Post.create({
      author: req.user._id,
      title, content, type, tags, eventDate, eventLocation,
    });
    const populated = await post.populate("author", "name tier avatarUrl clubElo");
    res.status(201).json(populated);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// POST /api/community/:id/like — toggle like
router.post("/:id/like", protect, async (req, res) => {
  try {
    const post = await Post.findById(req.params.id);
    if (!post) return res.status(404).json({ error: "Post not found" });

    const idx = post.likes.indexOf(req.user._id);
    if (idx === -1) post.likes.push(req.user._id);
    else            post.likes.splice(idx, 1);

    await post.save();
    res.json({ likes: post.likes.length });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// POST /api/community/:id/comment
router.post("/:id/comment", protect, async (req, res) => {
  try {
    const post = await Post.findById(req.params.id);
    if (!post) return res.status(404).json({ error: "Post not found" });

    post.comments.push({ author: req.user._id, content: req.body.content });
    await post.save();

    const updated = await Post.findById(req.params.id)
      .populate("author", "name tier avatarUrl")
      .populate("comments.author", "name tier avatarUrl");
    res.json(updated);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// DELETE /api/community/:id — delete own post or admin
router.delete("/:id", protect, async (req, res) => {
  try {
    const post = await Post.findById(req.params.id);
    if (!post) return res.status(404).json({ error: "Not found" });
    const isOwner = post.author.toString() === req.user._id.toString();
    if (!isOwner && req.user.role !== "admin") return res.status(403).json({ error: "Forbidden" });
    await post.deleteOne();
    res.json({ message: "Deleted" });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// PATCH /api/community/:id/pin — admin pin
router.patch("/:id/pin", protect, adminOnly, async (req, res) => {
  try {
    const post = await Post.findByIdAndUpdate(req.params.id, { pinned: !req.body.pinned }, { new: true });
    res.json(post);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

module.exports = router;
