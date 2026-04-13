const router = require("express").Router();
const Tournament = require("../models/Tournament");
const { protect, adminOnly } = require("../middleware/auth");

// GET /api/tournaments
router.get("/", async (req, res) => {
  try {
    const { status } = req.query;
    const filter = {};
    if (status) filter.status = status;

    const tournaments = await Tournament.find(filter)
      .populate("participants", "name tier clubElo avatarUrl")
      .populate("winner", "name tier")
      .sort({ startDate: -1 })
      .lean();

    res.json(tournaments);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/tournaments/:id
router.get("/:id", async (req, res) => {
  try {
    const t = await Tournament.findById(req.params.id)
      .populate("participants", "name tier clubElo avatarUrl rollNumber")
      .populate("matches.white matches.black", "name tier avatarUrl")
      .populate("winner createdBy", "name");
    if (!t) return res.status(404).json({ error: "Tournament not found" });
    res.json(t);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/tournaments — admin creates tournament
router.post("/", protect, adminOnly, async (req, res) => {
  try {
    const t = await Tournament.create({ ...req.body, createdBy: req.user._id });
    res.status(201).json(t);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// POST /api/tournaments/:id/register — register for tournament
router.post("/:id/register", protect, async (req, res) => {
  try {
    const t = await Tournament.findById(req.params.id);
    if (!t) return res.status(404).json({ error: "Not found" });
    if (t.status !== "upcoming") return res.status(400).json({ error: "Registration closed" });
    if (t.participants.length >= t.maxPlayers) return res.status(400).json({ error: "Tournament full" });
    if (t.participants.includes(req.user._id)) {
      return res.status(400).json({ error: "Already registered" });
    }

    t.participants.push(req.user._id);
    await t.save();
    res.json({ message: "Registered!", participants: t.participants.length });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

module.exports = router;
