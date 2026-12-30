// Emails each seller a summary of last month, once.
const Earning = require("../models/Earning");
const Payout = require("../models/Payout");
const User = require("../models/user");
const Notification = require("../models/Notification");
const mailer = require("./mailer");

const ETHIOPIA = 3 * 3600 * 1000; // UTC+3, no daylight saving

const lastMonth = (now = new Date()) => {
  const local = new Date(now.getTime() + ETHIOPIA);
  const year = local.getUTCFullYear();
  const month = local.getUTCMonth();
  const start = new Date(Date.UTC(year, month - 1, 1) - ETHIOPIA);
  const end = new Date(Date.UTC(year, month, 1) - ETHIOPIA);
  return { start, end, key: new Date(start.getTime() + ETHIOPIA).toISOString().slice(0, 7) };
};

const sum = (rows, value) => rows.reduce((total, row) => total + value(row), 0);
const money = (n) => `ETB ${n.toFixed(2)}`;

const summary = (key, sales, payouts) => {
  // A refunded sale is kept with an amount of zero.
  const kept = sales.filter((s) => s.amount > 0);
  return [
    `Your BuyNest statement for ${key}`,
    "",
    `Sales: ${kept.length}, ${money(sum(kept, (s) => s.amount + s.commission))}`,
    `Commission: ${money(sum(kept, (s) => s.commission))}`,
    `Your earnings: ${money(sum(kept, (s) => s.amount))}`,
    `Refunded sales: ${sales.length - kept.length}`,
    `Paid out to you: ${money(sum(payouts, (p) => p.amount || 0))}`,
  ].join("\n");
};

const sendStatements = async (now = new Date()) => {
  const { start, end, key } = lastMonth(now);
  const during = { $gte: start, $lt: end };
  const active = [
    ...await Earning.find({ kind: "sale", createdAt: during }).distinct("user"),
    ...await Payout.find({ status: "paid", updatedAt: during }).distinct("user"),
  ];
  const sellers = await User.find({ _id: { $in: active }, role: "seller", lastStatement: { $ne: key } });
  for (const seller of sellers) {
    // Claim it first, so two runs cannot send it twice.
    const { modifiedCount } = await User.updateOne(
      { _id: seller._id, lastStatement: { $ne: key } }, { lastStatement: key });
    if (!modifiedCount) continue;
    try {
      const sales = await Earning.find({ user: seller._id, kind: "sale", createdAt: during });
      const payouts = await Payout.find({ user: seller._id, status: "paid", updatedAt: during });
      await mailer.sendMail({ to: seller.email, subject: `BuyNest statement ${key}`, text: summary(key, sales, payouts) });
      await Notification.create({ user: seller._id, type: "order", message: `Your statement for ${key} was emailed to you.` });
    } catch (error) {
      console.error("Statement failed:", error.message);
      await User.updateOne({ _id: seller._id }, { $unset: { lastStatement: 1 } }); // try again later
    }
  }
};

// Check at startup, then every 6 hours.
const startStatements = () => {
  const run = () => sendStatements().catch((error) => console.error("Statements failed:", error.message));
  run();
  setInterval(run, 6 * 3600 * 1000).unref();
};

module.exports = { lastMonth, summary, sendStatements, startStatements };
