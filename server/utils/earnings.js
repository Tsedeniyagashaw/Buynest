const Order = require("../models/Order");
const Delivery = require("../models/Delivery");
const Earning = require("../models/Earning");
const Return = require("../models/Return");

const setting = (name, fallback) => {
  const value = Number(process.env[name] || fallback);
  return Number.isFinite(value) && value >= 0 ? value : fallback;
};
const round = (n) => Math.round(n * 100) / 100;
const deliveryFee = () => setting("DELIVERY_FEE", 100);

const split = (total, percent = setting("COMMISSION_PERCENT", 10)) => {
  const commission = round(total * percent / 100);
  return { commission, amount: round(total - commission) };
};

// Safe to run again: each earning is written only once.
const add = (user, order, kind, values) =>
  Earning.updateOne({ user, order, kind }, { $setOnInsert: values }, { upsert: true });

const recordEarnings = async (orderId) => {
  const order = await Order.findById(orderId);
  if (!order) return;
  const sellers = [...new Set(order.orderItems.map((i) => String(i.seller)))];
  const hold = setting("RETURN_DAYS", 7) * 24 * 3600 * 1000;
  for (const seller of sellers) {
    const items = order.orderItems.filter((i) => String(i.seller) === seller);
    if (!items.every((i) => i.fulfillment === "delivered")) continue;
    const total = items.reduce((sum, i) => sum + i.price * i.quantity, 0);
    const open = await Return.exists({ order: order._id, seller, status: { $ne: "rejected" } });
    await add(seller, order._id, "sale", { ...split(total), availableAt: new Date(Date.now() + hold), held: Boolean(open) });
  }
  const jobs = await Delivery.find({ order: order._id, status: "delivered" });
  // One row per deliverer, even when they carried several sellers' parcels.
  const counts = {};
  jobs.forEach((j) => { counts[j.deliverer] = (counts[j.deliverer] || 0) + 1; });
  const each = (order.deliveryFee || 0) / sellers.length;
  for (const [deliverer, count] of Object.entries(counts)) {
    await Earning.updateOne({ user: deliverer, order: order._id, kind: "delivery" },
      { $set: { amount: round(each * count), commission: 0 }, $setOnInsert: { availableAt: new Date() } }, { upsert: true });
  }
  await Delivery.updateMany({ order: order._id, status: "delivered" }, { recorded: true });
};

// Catches anything missed, for example if the server stopped mid-delivery.
const sweep = async () => {
  for (const orderId of await Delivery.find({ status: "delivered", recorded: { $ne: true } }).distinct("order")) {
    await recordEarnings(orderId);
  }
};
const startEarnings = () => {
  const run = () => sweep().catch((error) => console.error("Earnings failed:", error.message));
  run();
  setInterval(run, 10 * 60 * 1000).unref();
};

module.exports = { deliveryFee, split, recordEarnings, startEarnings };
