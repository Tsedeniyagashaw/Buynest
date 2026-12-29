const express = require("express");
const router = express.Router();
const { protect } = require("../middleware/authMiddleware");
const { getNotifications, markAsRead, markAllAsRead } = require("../controllers/notificationController");

// Every query is limited to the logged-in user's own notifications, so any role may use these.
router.get("/", protect, getNotifications);
router.put("/mark-all-read", protect, markAllAsRead);
router.put("/:id/read", protect, markAsRead);

module.exports = router;
