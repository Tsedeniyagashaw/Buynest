const Coupon = require("../models/Coupon");

const normalize = (code) => (typeof code === "string" ? code.trim().toUpperCase() : "");

// Why this buyer cannot use the coupon, or null if they can.
const problem = (coupon, userId, now = new Date()) => {
  if (!coupon || !coupon.active) return "That coupon code is not valid";
  if (coupon.expiresAt <= now) return "That coupon has expired";
  if (coupon.used >= coupon.maxUses) return "That coupon has been used up";
  if (coupon.usedBy.some((id) => String(id) === String(userId))) return "You have already used that coupon";
  return null;
};

// Lowers the unit price of the seller's items, so earnings and refunds follow what was paid.
const applyCoupon = (items, coupon) => {
  let saved = 0;
  const discounted = items.map((item) => {
    if (String(item.seller) !== String(coupon.seller)) return item;
    const price = Math.round(item.price * (100 - coupon.percent)) / 100;
    saved += Math.round((item.price - price) * 100) * item.quantity;
    return { ...item, price };
  });
  return { items: discounted, discount: saved / 100 };
};

// Takes one use in a single atomic step, so limits hold when buyers order together.
const claim = async (coupon, userId) => (await Coupon.updateOne(
  { _id: coupon._id, active: true, expiresAt: { $gt: new Date() }, usedBy: { $ne: userId }, $expr: { $lt: ["$used", "$maxUses"] } },
  { $inc: { used: 1 }, $push: { usedBy: userId } })).modifiedCount === 1;

const release = (coupon, userId) =>
  Coupon.updateOne({ _id: coupon._id, usedBy: userId }, { $inc: { used: -1 }, $pull: { usedBy: userId } });

module.exports = { normalize, problem, applyCoupon, claim, release };
