// Moves a return or dispute through to its refund.
const crypto = require("crypto");
const Return = require("../models/Return");
const Order = require("../models/Order");
const Delivery = require("../models/Delivery");
const Earning = require("../models/Earning");
const Product = require("../models/Product");
const User = require("../models/user");
const Notification = require("../models/Notification");
const chapa = require("./chapa");
const mailer = require("./mailer");
const zones = require("./zones");
const { notifyAdmins } = require("./admins");
const { assignWaiting } = require("./assign");
const { advanceOrder } = require("./advanceOrder");
const { deliveryFee, recordEarnings } = require("./earnings");
const { itemStatus } = require("./orderStatus");

const MAX_ATTEMPTS = 5;
const NOT_RECEIVED_HOURS = 24;
const RETURNABLE = ["damaged", "wrong_item", "not_as_described", "changed_mind"];
const responseHours = () => Number(process.env.SELLER_RESPONSE_HOURS || 48);
const round = (n) => Math.round(n * 100) / 100;
const short = (order) => String(order).slice(-8);
const code = () => String(crypto.randomInt(100000, 1000000));

class Refused extends Error {}

// Telling someone never blocks the step itself.
const tell = async (userId, order, message) => {
  try {
    await Notification.create({ user: userId, type: "order", order, message });
    const user = await User.findById(userId).select("email");
    if (user?.email) {
      mailer.sendMail({ to: user.email, subject: `BuyNest order ${short(order)}`, text: `${message}\n\n${mailer.appUrl()}` })
        .catch((error) => console.error("Return email failed:", error.message));
    }
  } catch (error) {
    console.error("Return alert failed:", error.message);
  }
};

const amounts = (order, seller) => {
  const items = order.orderItems.filter((i) => String(i.seller) === String(seller));
  const sellers = new Set(order.orderItems.map((i) => String(i.seller))).size;
  return { items, total: round(items.reduce((s, i) => s + i.price * i.quantity, 0)),
    fee: round((order.deliveryFee || 0) / (sellers || 1)) };
};

const releaseHold = (claim) =>
  Earning.updateOne({ order: claim.order, user: claim.seller, kind: "sale" }, { held: false });

// A buyer reports a problem.
const openClaim = async ({ orderId, sellerId, buyerId, reason, details }) => {
  const order = await Order.findOne({ _id: orderId, user: buyerId });
  if (!order) throw new Refused("Order not found");
  const { items, total, fee } = amounts(order, sellerId);
  if (!items.length) throw new Refused("That seller has nothing on this order");
  if (await Return.exists({ order: order._id, seller: sellerId })) throw new Refused("You already reported a problem with these items");
  const statuses = items.map((i) => itemStatus(order, i));

  const claim = { order: order._id, seller: sellerId, buyer: buyerId, reason, details,
    zone: order.shippingAddress?.subcity };

  if (reason === "not_received") {
    const job = await Delivery.findOne({ order: order._id, seller: sellerId });
    const since = job?.pickedUpAt || job?.updatedAt;
    if (!statuses.every((s) => s === "shipped") || (since && Date.now() - since < NOT_RECEIVED_HOURS * 3600000)) {
      throw new Refused(`You can report this ${NOT_RECEIVED_HOURS} hours after the parcel was collected`);
    }
    Object.assign(claim, { status: "disputed", amount: round(total + fee) });
  } else {
    if (!RETURNABLE.includes(reason)) throw new Refused("Choose a reason");
    if (!statuses.every((s) => s === "delivered")) throw new Refused("You can return items after they are delivered");
    const returnFee = deliveryFee();
    // A change of mind is paid for by the buyer; a faulty item is not.
    const amount = round(reason === "changed_mind" ? total - returnFee : total + fee);
    if (amount <= 0) throw new Refused("These items cost less than the return delivery");
    Object.assign(claim, { status: "requested", amount, returnFee,
      respondBy: new Date(Date.now() + responseHours() * 3600000) });

    // Freeze the seller's money. This fails once the return window has passed.
    await recordEarnings(order._id);
    const { matchedCount } = await Earning.updateOne(
      { order: order._id, user: sellerId, kind: "sale", payout: null, availableAt: { $gt: new Date() } },
      { held: true });
    if (!matchedCount) throw new Refused("The return window for these items has closed");
  }

  const created = await Return.create(claim);
  if (created.status === "requested") {
    await tell(sellerId, order._id, `Return requested on order ${short(order._id)}. Answer within ${responseHours()} hours or it is approved automatically.`);
  } else {
    await notifyAdmins(`Buyer says order ${short(order._id)} never arrived.`, { order: order._id });
  }
  return created;
};

// Update the order, stock and seller earning. Safe to call twice.
const apply = async (claim) => {
  const { modifiedCount } = await Return.updateOne({ _id: claim._id, applied: { $ne: true } }, { applied: true });
  if (!modifiedCount) return;
  await Order.updateOne({ _id: claim.order },
    { $set: { "orderItems.$[i].fulfillment": "refunded" } },
    { arrayFilters: [{ "i.seller": claim.seller }] });
  await Delivery.deleteMany({ order: claim.order, seller: claim.seller, status: { $ne: "delivered" } });
  await Earning.updateOne({ order: claim.order, user: claim.seller, kind: "sale" }, { amount: 0, commission: 0, held: true });
  // Goods that are still fit to sell go back into stock.
  if (["not_shipped", "changed_mind"].includes(claim.reason)) {
    const order = await Order.findById(claim.order);
    await Promise.all(amounts(order, claim.seller).items.map((i) =>
      Product.updateOne({ _id: i.product }, { $inc: { stock: i.quantity } })));
  }
  await advanceOrder(claim.order);
};

const succeed = async (claim) => {
  const { modifiedCount } = await Return.updateOne({ _id: claim._id, status: "refunding" },
    { status: "refunded", refundFailed: false });
  if (modifiedCount) await tell(claim.buyer, claim.order, `ETB ${claim.amount} has been refunded for order ${short(claim.order)}.`);
};

const sendRefund = async (claim) => {
  if (claim.refundFailed) return; // waiting for an admin
  const order = await Order.findById(claim.order);
  const payment = order?.paymentReference;
  // Demo payments moved no money.
  if (payment?.startsWith("DEMO-")) return succeed(claim);
  if (payment && !chapa.isEnabled()) return;

  const giveUp = async (reason) => {
    await Return.updateOne({ _id: claim._id }, { refundFailed: true, error: reason });
    await notifyAdmins(`Refund of ETB ${claim.amount} on order ${short(claim.order)} failed: ${reason}. Refund it in Chapa, then mark it done.`, { order: claim.order });
  };
  if (!payment) return giveUp("the order has no payment reference");

  try {
    const result = claim.chapaReference
      ? await chapa.verifyRefund(claim.chapaReference)
      : await chapa.refund(payment, { amount: claim.amount, key: String(claim._id) });
    const status = String(result.status).toUpperCase();
    if (status === "SUCCESS") return succeed(claim);
    if (status === "FAILED") return giveUp("Chapa reported the refund as failed");
    await Return.updateOne({ _id: claim._id }, { chapaReference: result.chapa_reference || claim.chapaReference });
  } catch (error) {
    console.error(`Refund for return ${claim._id} failed:`, error.message);
    if (claim.chapaReference) return; // accepted earlier, so only check again
    const attempts = (claim.attempts || 0) + 1;
    if (attempts >= MAX_ATTEMPTS) return giveUp(error.message);
    await Return.updateOne({ _id: claim._id }, { attempts, error: error.message });
  }
};

const settleClaim = async (claim) => {
  await apply(claim);
  await sendRefund(claim);
};

// Start the refund, from whichever of the given states the claim is in.
const refundClaim = async (claim, from, extra = {}) => {
  const next = await Return.findOneAndUpdate({ _id: claim._id, status: { $in: from } },
    { status: "refunding", ...extra }, { returnDocument: "after" });
  if (!next) return null;
  await settleClaim(next).catch((error) => console.error("Refund failed:", error.message));
  return next;
};

// Accept a return: a deliverer collects the item first.
const approveClaim = async (claim, from, note) => {
  if (!RETURNABLE.includes(claim.reason)) return refundClaim(claim, from, { note });
  const next = await Return.findOneAndUpdate({ _id: claim._id, status: { $in: from } },
    { status: "waiting", waitingSince: new Date(), pickupCode: code(), dropoffCode: code(),
      zone: zones.includes(claim.zone) ? claim.zone : undefined, note },
    { returnDocument: "after" });
  if (next) await tell(next.buyer, next.order, `Your return on order ${short(next.order)} is approved. A deliverer will collect it.`);
  if (next) await assignWaiting();
  return next;
};

const rejectClaim = async (claim, from, note) => {
  const next = await Return.findOneAndUpdate({ _id: claim._id, status: { $in: from } },
    { status: "rejected", note }, { returnDocument: "after" });
  if (!next) return null;
  await releaseHold(next);
  await tell(next.buyer, next.order, `Your report on order ${short(next.order)} was not accepted: ${note}`);
  return next;
};

// A seller who never acted loses only their part of the order.
const refundLateSeller = async (order, sellerId) => {
  if (await Return.exists({ order: order._id, seller: sellerId })) return;
  const { total, fee } = amounts(order, sellerId);
  const claim = await Return.create({ order: order._id, seller: sellerId, buyer: order.user,
    reason: "not_shipped", status: "refunding", amount: round(total + fee) });
  await tell(sellerId, order._id, `You did not ship order ${short(order._id)} in time. Your items were removed and the buyer is being refunded.`);
  await tell(order.user, order._id, `A seller did not ship part of order ${short(order._id)}, so ETB ${claim.amount} is being refunded.`);
  await settleClaim(claim);
};

// Pays the deliverer for the items they brought back on this order.
const recordReturnEarning = async (claim) => {
  const done = await Return.find({ order: claim.order, deliverer: claim.deliverer, droppedAt: { $ne: null } });
  await Earning.updateOne({ user: claim.deliverer, order: claim.order, kind: "return" },
    { $set: { amount: round(done.reduce((s, c) => s + (c.returnFee || 0), 0)), commission: 0 },
      $setOnInsert: { availableAt: new Date() } },
    { upsert: true });
};

let running = false;
const processClaims = async (now = new Date()) => {
  if (running) return;
  running = true;
  try {
    // Sellers who do not answer in time accept the return.
    for (const claim of await Return.find({ status: "requested", respondBy: { $lt: now } })) {
      await approveClaim(claim, ["requested"], "Approved automatically");
    }
    // A "not received" report ends if the buyer then confirms the parcel.
    for (const claim of await Return.find({ status: "disputed", reason: "not_received" })) {
      const order = await Order.findById(claim.order);
      if (order && amounts(order, claim.seller).items.every((i) => i.fulfillment === "delivered")) {
        await rejectClaim(claim, ["disputed"], "The parcel was delivered");
      }
    }
    for (const claim of await Return.find({ status: "refunding" })) {
      await settleClaim(claim).catch((error) => console.error(`Return ${claim._id}:`, error.message));
    }
  } finally {
    running = false;
  }
};

const startClaims = () => {
  const run = () => processClaims().catch((error) => console.error("Returns failed:", error.message));
  run();
  setInterval(run, 5 * 60 * 1000).unref();
};

module.exports = { RETURNABLE, Refused, openClaim, approveClaim, rejectClaim, refundClaim, refundLateSeller,
  recordReturnEarning, processClaims, startClaims };
