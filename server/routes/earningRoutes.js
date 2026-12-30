const router = require("express").Router();
const Earning = require("../models/Earning");
const { protect } = require("../middleware/authMiddleware");
const { authorizeRoles } = require("../middleware/roleMiddleware");

// Sellers and deliverers see their own money. The admin sees everyone's.
router.get("/", protect, authorizeRoles("seller", "deliverer", "admin"), async (req, res) => {
  try {
    const admin = req.user.role === "admin";
    const rows = await Earning.find(admin ? {} : { user: req.user.id })
      .sort({ createdAt: -1 }).populate("user", "firstName lastName role").lean();
    const sum = (list, key) => Math.round(list.reduce((s, r) => s + (r[key] || 0), 0) * 100) / 100;
    const now = new Date();
    res.json({
      available: sum(rows.filter((r) => !r.payout && !r.held && r.availableAt <= now), "amount"),
      pending: sum(rows.filter((r) => r.held || r.availableAt > now), "amount"),
      commission: sum(rows, "commission"),
      rows: rows.slice(0, 100),
    });
  } catch (error) {
    console.error("Earnings error:", error.message);
    res.status(500).json({ message: "Something went wrong. Please try again." });
  }
});

module.exports = router;
