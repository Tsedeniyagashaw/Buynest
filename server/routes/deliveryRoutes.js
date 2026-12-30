const router = require("express").Router();
const rateLimit = require("express-rate-limit");
const Delivery = require("../models/Delivery");
const Return = require("../models/Return");
const Order = require("../models/Order");
const User = require("../models/user");
const { protect } = require("../middleware/authMiddleware");
const { authorizeRoles } = require("../middleware/roleMiddleware");
const { advanceOrder } = require("../controllers/orderController");
const emails = require("../utils/orderEmails");
const { assignWaiting } = require("../utils/assign");
const { recordEarnings } = require("../utils/earnings");
const zones = require("../utils/zones");

const handle = (work) => async (req, res) => {
  try {
    await work(req, res);
  } catch (error) {
    console.error("Delivery error:", error.message);
    res.status(500).json({ message: "Something went wrong. Please try again." });
  }
};
const deliverer = [protect, authorizeRoles("deliverer")];
const limiter = rateLimit({ windowMs: 15 * 60 * 1000, limit: 10, skipSuccessfulRequests: true, message: { message: "Too many wrong codes. Try again later." } });

// The seller sees pickup codes and the buyer sees drop-off codes, never each other's.
router.get("/codes/:orderId", protect, handle(async (req, res) => {
  const seller = req.user.role === "seller";
  const list = await Delivery.find({ order: req.params.orderId, [seller ? "seller" : "buyer"]: req.user.id,
    status: seller ? { $in: ["waiting", "assigned"] } : "picked_up" });
  res.json(list.map((d) => (seller ? d.pickupCode : d.dropoffCode)));
}));

router.get("/me", deliverer, handle(async (req, res) => {
  const me = await User.findById(req.user.id).select("firstName lastName zone available isApproved");
  const jobs = await Delivery.find({ deliverer: req.user.id, status: { $in: ["assigned", "picked_up"] } })
    .select("-pickupCode -dropoffCode").populate("seller", "firstName lastName phoneNumber").populate("order", "shippingAddress");
  const done = { deliverer: req.user.id, status: "delivered" };
  const history = await Delivery.find(done).sort({ updatedAt: -1 }).limit(20)
    .select("zone updatedAt order").populate("order", "shippingAddress.address");
  const total = await Delivery.countDocuments(done);
  const returns = await Return.find({ deliverer: req.user.id, status: { $in: ["assigned", "picked_up"] } })
    .select("status seller order").populate("seller", "firstName lastName phoneNumber").populate("order", "shippingAddress").lean();
  const all = [...jobs, ...returns.map((r) => ({ ...r, isReturn: true }))];
  res.json({ me, zones, jobs: me.isApproved ? all : [], history, total });
}));

router.put("/me", deliverer, handle(async (req, res) => {
  const { zone, available } = req.body;
  await User.updateOne({ _id: req.user.id }, {
    ...(zones.includes(zone) && { zone }), ...(typeof available === "boolean" && { available }) });
  await assignWaiting();
  res.json({ message: "Saved" });
}));

const enterCode = (from, to, codeField, itemStatus, event) => handle(async (req, res) => {
  const job = await Delivery.findOne({ _id: req.params.id, deliverer: req.user.id, status: from });
  if (!job || job[codeField] !== String(req.body.code).trim()) return res.status(400).json({ message: "Wrong code" });
  // Fails if the order was cancelled meanwhile.
  const { matchedCount } = await Order.updateOne(
    { _id: job.order, status: { $in: ["paid", "shipped", "delivered"] } },
    { $set: { "orderItems.$[i].fulfillment": itemStatus } },
    { arrayFilters: [{ "i.seller": job.seller }] });
  if (!matchedCount) return res.status(409).json({ message: "This order was cancelled" });
  await Delivery.updateOne({ _id: job._id }, { status: to, ...(to === "picked_up" && { pickedUpAt: new Date() }) });
  await advanceOrder(job.order);
  if (to === "delivered") await recordEarnings(job.order).catch((error) => console.error("Earnings failed:", error.message));
  emails.emailBuyer({ _id: job.order, user: job.buyer }, event);
  res.json({ message: "Confirmed" });
});

router.post("/:id/pickup", deliverer, limiter, enterCode("assigned", "picked_up", "pickupCode", "shipped", "shipped"));
router.post("/:id/dropoff", deliverer, limiter, enterCode("picked_up", "delivered", "dropoffCode", "delivered", "delivered"));

module.exports = router;
