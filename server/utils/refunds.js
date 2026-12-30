// Refunds every payment listed in order.extraPayments, and keeps trying until Chapa gives a final answer.
const crypto = require("crypto");
const Order = require("../models/Order");
const User = require("../models/user");
const Notification = require("../models/Notification");
const chapa = require("./chapa");
const emails = require("./orderEmails");

const MAX_ATTEMPTS = 5;

const save = async (order, reference, changes) => {
  const set = Object.fromEntries(Object.entries(changes).map(([k, v]) => [`refunds.$.${k}`, v]));
  await Order.updateOne({ _id: order._id, "refunds.reference": reference }, { $set: set });
};

const tellAdmins = async (order, reference, reason) => {
  const admins = await User.find({ role: "admin" });
  await Notification.insertMany(admins.map((admin) => ({
    user: admin._id,
    type: "order",
    order: order._id,
    message: `Automatic refund failed for payment ${reference} on order ${String(order._id).slice(-8)}: ${reason}. Please refund it by hand.`,
  })));
};

const succeed = async (order, reference) => {
  await save(order, reference, { status: "succeeded" });
  const { modifiedCount } = await Order.updateOne(
    { _id: order._id, refundedPayments: { $ne: reference } },
    { $addToSet: { refundedPayments: reference } });
  if (modifiedCount) emails.emailBuyer(order, "refunded");
};

const fail = async (order, reference, reason) => {
  await save(order, reference, { status: "failed", error: reason });
  await tellAdmins(order, reference, reason);
};

const refundOne = async (order, reference) => {
  let refund = (order.refunds || []).find((r) => r.reference === reference);
  if (refund?.status === "failed") return; // waiting for an admin
  if (!refund) {
    await Order.updateOne({ _id: order._id, "refunds.reference": { $ne: reference } },
      { $push: { refunds: { reference, status: "requested", attempts: 0 } } });
    refund = { status: "requested", attempts: 0 };
  }
  // Demo payments moved no money.
  if (reference.startsWith("DEMO-")) return succeed(order, reference);
  if (!chapa.isEnabled()) return;

  try {
    const result = refund.chapaReference
      ? await chapa.verifyRefund(refund.chapaReference)
      : await chapa.refund(reference);
    const status = String(result.status).toUpperCase();
    if (status === "SUCCESS") return succeed(order, reference);
    if (status === "FAILED") return fail(order, reference, "Chapa reported the refund as failed");
    await save(order, reference, { status: "pending", chapaReference: result.chapa_reference || refund.chapaReference });
  } catch (error) {
    console.error(`Refund of ${reference} failed:`, error.message);
    // A refund Chapa has already accepted is only checked again, never given up on here.
    if (refund.chapaReference) return;
    const attempts = (refund.attempts || 0) + 1;
    if (attempts >= MAX_ATTEMPTS) return fail(order, reference, error.message);
    await save(order, reference, { attempts, error: error.message });
  }
};

const refundOrder = async (order) => {
  for (const reference of order.extraPayments || []) {
    if (!(order.refundedPayments || []).includes(reference)) await refundOne(order, reference);
  }
};

const processRefunds = async () => {
  const owing = await Order.find({ $expr: { $gt: [{ $size: { $setDifference: [
    { $ifNull: ["$extraPayments", []] }, { $ifNull: ["$refundedPayments", []] }] } }, 0] } });
  for (const order of owing) {
    try {
      await refundOrder(order);
    } catch (error) {
      console.error(`Could not refund order ${order._id}:`, error.message);
    }
  }
};

// Check at startup, then every 10 minutes.
const startRefunds = () => {
  const run = () => processRefunds().catch((error) => console.error("Refunds failed:", error.message));
  run();
  setInterval(run, 10 * 60 * 1000).unref();
};

module.exports = { refundOrder, processRefunds, startRefunds };
