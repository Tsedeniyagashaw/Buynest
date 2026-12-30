// Reminds sellers who have not acted on a paid order, then cancels and refunds it.
const Order = require("../models/Order");
const Delivery = require("../models/Delivery");
const User = require("../models/user");
const Notification = require("../models/Notification");
const mailer = require("./mailer");
const { refundLateSeller } = require("./claims");
const { cancelPaid } = require("../controllers/orderController");

// Hours a seller has to mark a paid order ready. 0 turns this off.
const shipHours = () => {
  const hours = Number(process.env.SELLER_SHIP_HOURS || 48);
  return Number.isFinite(hours) && hours > 0 ? hours : 0;
};

const remind = async (order, sellers, hoursLeft) => {
  const id = String(order._id).slice(-8);
  const text = `Order ${id} is waiting for you. Mark it ready for pickup within ${hoursLeft} hours or it may be cancelled.`;
  await Notification.insertMany(sellers.map((user) => ({ user, type: "order", order: order._id, message: text })));
  for (const user of await User.find({ _id: { $in: sellers } })) {
    mailer.sendMail({ to: user.email, subject: `Please ship order ${id}`, text: `${text}\n\n${mailer.appUrl()}/seller/orders` })
      .catch((error) => console.error("Reminder email failed:", error.message));
  }
};

const checkOrder = async (order, now, hours) => {
  const jobs = await Delivery.find({ order: order._id });
  const acted = new Set([
    ...jobs.map((j) => String(j.seller)),
    ...order.orderItems.filter((i) => i.fulfillment).map((i) => String(i.seller)),
  ]);
  const late = [...new Set(order.orderItems.map((i) => String(i.seller)))].filter((s) => !acted.has(s));
  if (!late.length) return;

  // Sellers always get at least half the time after a reminder, including for orders
  // that were already old when this feature was switched on.
  const grace = (hours / 2) * 3600000;
  if (!order.shipReminderAt) {
    const { modifiedCount } = await Order.updateOne(
      { _id: order._id, status: "paid", shipReminderAt: null }, { shipReminderAt: now });
    if (modifiedCount) await remind(order, late, Math.ceil(hours / 2));
    return;
  }
  if (now - order.paidAt < hours * 3600000 || now - order.shipReminderAt < grace) return;

  if (!acted.size) return cancelPaid(order, { _id: order._id });

  // Others have acted, so only the late sellers' items are refunded.
  for (const seller of late) await refundLateSeller(order, seller);
};

const processShipDeadlines = async (now = new Date()) => {
  const hours = shipHours();
  if (!hours) return;
  const orders = await Order.find({ status: "paid",
    paidAt: { $lt: new Date(now - (hours / 2) * 3600000) } });
  for (const order of orders) {
    try {
      await checkOrder(order, now, hours);
    } catch (error) {
      console.error(`Ship deadline failed for order ${order._id}:`, error.message);
    }
  }
};

// Check at startup, then every 10 minutes.
const startShipDeadlines = () => {
  const run = () => processShipDeadlines().catch((error) => console.error("Ship deadlines failed:", error.message));
  run();
  setInterval(run, 10 * 60 * 1000).unref();
};

module.exports = { processShipDeadlines, startShipDeadlines };
