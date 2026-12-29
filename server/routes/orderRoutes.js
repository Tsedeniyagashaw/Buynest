const express = require("express");
const router = express.Router();

const { protect } = require("../middleware/authMiddleware")
const { createOrder, getMyOrders, getSellerOrders, updateOrderStatus,  getSellerAnalytics, payOrder, cancelOrder, confirmDelivery } = require("../controllers/orderController");
const { paymentConfig, pay, checkPayment, cancel } = require("../controllers/paymentController");
const { authorizeRoles } = require("../middleware/roleMiddleware");
const { route } = require("./productRoutes");

router.post("/", protect, createOrder);
router.get("/",protect,getMyOrders);
router.get("/payment-config", protect, paymentConfig);
router.post("/:id/pay", protect, pay(payOrder));
router.post("/:id/check-payment", protect, checkPayment);
router.post("/:id/cancel", protect, cancel(cancelOrder));
router.post("/:id/confirm", protect, confirmDelivery);
router.get("/seller/orders", protect, authorizeRoles("seller"), getSellerOrders);
router.get("/seller/analytics",protect,authorizeRoles("seller"),getSellerAnalytics);
router.put("/seller/:id/status", protect, authorizeRoles("seller"), updateOrderStatus);
// router.get("/seller/stats", protect, authorizeRoles("seller"),getSellerStats);

module.exports = router