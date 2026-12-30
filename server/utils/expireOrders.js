const Order = require("../models/Order");
const chapa = require("./chapa");
const emails = require("./orderEmails");
const { settle } = require("../controllers/paymentController");
const { restock } = require("../controllers/orderController");

// Hours an order may stay unpaid before its stock is released. 0 turns this off.
const expiryHours = () => {
  const hours = Number(process.env.ORDER_EXPIRY_HOURS || 24);
  return Number.isFinite(hours) && hours > 0 ? hours : 0;
};

const expireOrders = async (now = new Date()) => {
  const hours = expiryHours();
  if (!hours) return 0;
  const stale = await Order.find({ status: "pending", createdAt: { $lt: new Date(now - hours * 3600 * 1000) } });
  let cancelled = 0;
  for (const order of stale) {
    try {
      const attempts = order.paymentAttempts || [];
      // Leave it while the buyer can still pay on an open checkout page.
      if (attempts.some((a) => a.expiresAt > now)) continue;
      if (attempts.length) {
        // Without Chapa there is no way to tell whether it was paid.
        if (!chapa.isEnabled()) continue;
        const { status } = await settle(order);
        if (status === "SUCCESS" || status === "MISMATCH") continue;
      }
      // Matches only if nothing changed meanwhile, including a new checkout being started.
      const result = await Order.findOneAndUpdate(
        { _id: order._id, status: "pending",
          ...(attempts.length ? { paymentAttempts: { $size: attempts.length } } : { "paymentAttempts.0": { $exists: false } }) },
        { status: "cancelled" },
        { returnDocument: "after" });
      if (!result) continue;
      await restock(result.orderItems);
      emails.emailBuyer(result, "cancelled");
      cancelled++;
    } catch (error) {
      console.error(`Could not expire order ${order._id}:`, error.message);
    }
  }
  return cancelled;
};

// Check at startup, then every 10 minutes.
const startOrderExpiry = () => {
  const run = () => expireOrders()
    .then((count) => count && console.log(`Cancelled ${count} unpaid order(s)`))
    .catch((error) => console.error("Order expiry failed:", error.message));
  run();
  setInterval(run, 10 * 60 * 1000).unref();
};

module.exports = { expireOrders, startOrderExpiry };
