const express = require("express");
const router = express.Router();
const { protect } = require("../middleware/authMiddleware");
const { authorizeRoles } = require("../middleware/roleMiddleware");

const { getAllUsers,getPendingSellers, approveSeller, getAllOrders, getAllProducts, getAdminStats,
 deleteProductAdmin, getAdminProfile, getAllSellers, toggleUserBlock, toggleProductStatus } = require("../controllers/adminController");

const { adminReport } = require("../controllers/reportController");
const { register } = require("../controllers/authController")
const monitor = require("../controllers/monitorController");

const admin = [protect, authorizeRoles("admin")];
router.get("/payments", admin, monitor.adminPayments);
router.put("/payments/:id/refunded", admin, monitor.markRefunded);
router.get("/inventory", admin, monitor.adminInventory);
router.get("/reviews", admin, monitor.adminReviews);
router.delete("/reviews/:id", admin, monitor.removeReview);
router.get("/subscribers", admin, monitor.subscribers);

router.get("/users", protect, authorizeRoles("admin"), getAllUsers);
router.get("/pending-sellers", protect, authorizeRoles("admin"), getPendingSellers);
router.get( "/sellers", protect, authorizeRoles("admin"), getAllSellers);
router.put("/approve-seller/:id", protect, authorizeRoles("admin"), approveSeller);
router.get("/orders", protect, authorizeRoles("admin"), getAllOrders);
router.get("/products", protect, authorizeRoles("admin"), getAllProducts);
router.get("/stats", protect, authorizeRoles("admin"), getAdminStats);
router.delete("/products/:id", protect, authorizeRoles("admin"), deleteProductAdmin);
router.get("/profile", protect, authorizeRoles("admin"), getAdminProfile);
router.post("/create-admin",protect,authorizeRoles("admin"),register);
router.put("/users/:id/block", protect,authorizeRoles("admin"),toggleUserBlock);
router.put("/products/:id/status", protect, authorizeRoles("admin"),toggleProductStatus);

router.get("/report", protect, authorizeRoles("admin"), adminReport);

module.exports = router;