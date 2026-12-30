// Read-mostly pages for watching what the shop does on its own.
const Order = require("../models/Order");
const Product = require("../models/Product");
const Review = require("../models/Review");
const Subscriber = require("../models/Subscriber");
const chapa = require("../utils/chapa");
const { sellerView, FULFILLABLE } = require("../utils/orderStatus");

const handle = (work) => async (req, res) => {
  try {
    await work(req, res);
  } catch (error) {
    console.error("Dashboard error:", error.message);
    res.status(500).json({ message: "Something went wrong. Please try again." });
  }
};

const name = (user) => [user?.firstName, user?.lastName].filter(Boolean).join(" ") || "Deleted user";
const owed = (order) => (order.extraPayments || []).filter((ref) => !(order.refundedPayments || []).includes(ref));

const adminPayments = handle(async (req, res) => {
  const orders = await Order.find({ $or: [
    { paidAt: { $ne: null } }, { "paymentAttempts.0": { $exists: true } }, { "extraPayments.0": { $exists: true } },
  ] }).sort({ createdAt: -1 }).limit(500).populate("user", "firstName lastName").lean();
  res.json(orders.map((o) => ({
    _id: String(o._id), buyer: name(o.user), total: o.totalPrice, status: o.status,
    reference: o.paymentReference || "", date: o.paidAt || o.createdAt, refunds: owed(o), refundFailed: (o.refunds || []).some((r) => r.status === "failed"),
  })));
});

// For refunds that failed automatically: the admin refunds in Chapa, then records it here.
const markRefunded = handle(async (req, res) => {
  const order = await Order.findById(req.params.id);
  if (!order || !owed(order).length) return res.status(400).json({ message: "Nothing to refund on this order" });
  // Refunding by hand while the automatic refund is still running could pay the buyer twice.
  const automatic = owed(order).some((ref) => order.refunds?.find((r) => r.reference === ref)?.status !== "failed");
  if (automatic && chapa.isEnabled()) {
    return res.status(409).json({ message: "This refund is being processed automatically" });
  }
  await Order.updateOne({ _id: order._id }, { $addToSet: { refundedPayments: { $each: owed(order) } } });
  res.json({ message: "Marked as refunded" });
});

const adminInventory = handle(async (req, res) => {
  const products = await Product.find({ isActive: { $ne: false } }).sort({ stock: 1 })
    .select("name category price stock seller").populate("seller", "firstName lastName").lean();
  res.json(products.map((p) => ({ ...p, seller: name(p.seller) })));
});

const reviewRows = async (filter) => (await Review.find(filter).sort({ createdAt: -1 }).limit(500)
  .populate("product", "name").populate("user", "firstName lastName").lean())
  .map((r) => ({ _id: String(r._id), product: r.product?.name || "Deleted product", buyer: name(r.user),
    rating: r.rating, comment: r.comment, date: r.createdAt }));

const adminReviews = handle(async (req, res) => res.json(await reviewRows({})));

const removeReview = handle(async (req, res) => {
  const review = await Review.findByIdAndDelete(req.params.id);
  if (!review) return res.status(404).json({ message: "Review not found" });
  const left = await Review.find({ product: review.product });
  const average = left.length ? left.reduce((sum, r) => sum + r.rating, 0) / left.length : 0;
  await Product.updateOne({ _id: review.product }, { averageRating: Number(average.toFixed(1)), numReviews: left.length });
  res.json({ message: "Review removed" });
});

const subscribers = handle(async (req, res) =>
  // The unsubscribe token stays on the server.
  res.json(await Subscriber.find().select("email createdAt").sort({ createdAt: -1 }).lean()));

const sellerPayments = handle(async (req, res) => {
  const orders = await Order.find({ "orderItems.seller": req.user.id, status: { $in: FULFILLABLE } })
    .sort({ createdAt: -1 }).populate("user", "firstName lastName");
  res.json(orders.map((order) => {
    const o = sellerView(order, req.user.id);
    return { _id: String(o._id), buyer: name(o.user), total: o.totalPrice, status: o.status,
      date: o.paidAt || o.createdAt, items: o.orderItems.map((i) => `${i.quantity} × ${i.name}`).join(", ") };
  }));
});

const sellerReviews = handle(async (req, res) => {
  const products = await Product.find({ seller: req.user.id }).distinct("_id");
  res.json(await reviewRows({ product: { $in: products } }));
});

module.exports = { adminPayments, markRefunded, adminInventory, adminReviews, removeReview, subscribers, sellerPayments, sellerReviews };
