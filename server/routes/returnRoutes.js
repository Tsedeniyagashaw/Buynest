const router = require("express").Router();
const rateLimit = require("express-rate-limit");
const Return = require("../models/Return");
const { protect } = require("../middleware/authMiddleware");
const { authorizeRoles } = require("../middleware/roleMiddleware");
const claims = require("../utils/claims");
const { notifyAdmins } = require("../utils/admins");

const handle = (work) => async (req, res) => {
  try {
    await work(req, res);
  } catch (error) {
    if (error instanceof claims.Refused) return res.status(400).json({ message: error.message });
    if (error.name === "CastError") return res.status(400).json({ message: "Invalid request" });
    console.error("Return error:", error.message);
    res.status(500).json({ message: "Something went wrong. Please try again." });
  }
};
const limiter = rateLimit({ windowMs: 15 * 60 * 1000, limit: 10, skipSuccessfulRequests: true, message: { message: "Too many wrong codes. Try again later." } });
const text = (value) => (typeof value === "string" ? value.trim().slice(0, 500) : "");

// Each person sees only the code they have to read out to the deliverer.
const view = (claim, role) => {
  const c = claim.toObject();
  if (!(role === "buyer" && ["waiting", "assigned"].includes(c.status))) delete c.pickupCode;
  if (!(role === "seller" && c.status === "picked_up")) delete c.dropoffCode;
  if (role !== "admin") { delete c.chapaReference; delete c.error; delete c.declinedBy; }
  return c;
};

router.get("/", protect, authorizeRoles("buyer", "seller", "admin"), handle(async (req, res) => {
  const { role, id } = req.user;
  const mine = role === "admin" ? {} : { [role]: id };
  const list = await Return.find(mine).sort({ createdAt: -1 }).limit(100)
    .populate("seller buyer", "firstName lastName");
  res.json(list.map((c) => view(c, role)));
}));

router.post("/", protect, authorizeRoles("buyer"), handle(async (req, res) => {
  const { orderId, sellerId, reason } = req.body || {};
  const details = text(req.body?.details);
  if (!orderId || !sellerId || !details) return res.status(400).json({ message: "Describe the problem" });
  const claim = await claims.openClaim({ orderId: String(orderId), sellerId: String(sellerId), buyerId: req.user.id, reason, details });
  res.status(201).json(view(claim, "buyer"));
}));

router.put("/:id", protect, authorizeRoles("seller", "admin"), handle(async (req, res) => {
  const admin = req.user.role === "admin";
  const claim = await Return.findOne({ _id: req.params.id, ...(!admin && { seller: req.user.id }) });
  if (!claim) return res.status(404).json({ message: "Return not found" });
  const { action } = req.body || {};
  const note = text(req.body?.note);
  const from = admin ? ["requested", "disputed"] : ["requested"];
  let done = null;

  if (action === "approve") {
    done = await claims.approveClaim(claim, from, note);
  } else if (action === "reject") {
    if (!note) return res.status(400).json({ message: "Say why" });
    if (admin) {
      done = await claims.rejectClaim(claim, from, note);
    } else {
      // A seller cannot close a case alone: the admin decides.
      done = await Return.findOneAndUpdate({ _id: claim._id, status: "requested" }, { status: "disputed", note }, { returnDocument: "after" });
      if (done) await notifyAdmins(`A seller disputes a return on order ${String(claim.order).slice(-8)}.`, { order: claim.order });
    }
  } else if (action === "refund" && admin) {
    done = await claims.refundClaim(claim, ["requested", "disputed", "waiting", "assigned", "picked_up"], { note });
  } else if (action === "mark_refunded" && admin) {
    done = await Return.findOneAndUpdate({ _id: claim._id, status: "refunding", refundFailed: true },
      { status: "refunded", refundFailed: false }, { returnDocument: "after" });
  }

  if (!done) return res.status(409).json({ message: "This return can no longer be changed that way" });
  res.json({ message: "Saved" });
}));

// The deliverer enters the buyer's code when collecting, and the seller's when handing it back.
router.post("/:id/code", protect, authorizeRoles("deliverer"), limiter, handle(async (req, res) => {
  const job = await Return.findOne({ _id: req.params.id, deliverer: req.user.id, status: { $in: ["assigned", "picked_up"] } });
  const field = job?.status === "assigned" ? "pickupCode" : "dropoffCode";
  if (!job || job[field] !== String(req.body?.code).trim()) return res.status(400).json({ message: "Wrong code" });

  if (job.status === "assigned") {
    await Return.updateOne({ _id: job._id, status: "assigned" }, { status: "picked_up", pickedUpAt: new Date() });
  } else {
    const done = await claims.refundClaim(job, ["picked_up"], { droppedAt: new Date() });
    if (done) await claims.recordReturnEarning(done);
  }
  res.json({ message: "Confirmed" });
}));

module.exports = router;
