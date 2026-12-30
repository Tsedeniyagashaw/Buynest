// Payment and cancellation belong to the whole order. Shipping and delivery belong to each item.
const FULFILLABLE = ["paid", "shipped", "delivered"];

// Orders saved before per-seller tracking have no item value, so they use the order's status.
const itemStatus = (order, item) =>
  FULFILLABLE.includes(order.status) ? item.fulfillment || order.status : order.status;

// The order as one seller should see it: only their items, total and status.
// The delivery address is included only once the order is paid.
const sellerView = (order, sellerId) => {
  const o = order.toObject();
  delete o.paymentAttempts; // the buyer's checkout links are private
  delete o.extraPayments;
  delete o.refundedPayments;
  delete o.refunds;
  o.orderItems = o.orderItems.filter((i) => String(i.seller) === sellerId);
  const statuses = o.orderItems.map((i) => itemStatus(order, i));
  o.status = statuses.every((s) => s === "refunded") ? "returned"
    : statuses.every((s) => s === "delivered") ? "delivered"
    : statuses.every((s) => s === "shipped" || s === "delivered") ? "shipped"
    : statuses[0];
  o.totalPrice = Math.round(o.orderItems.reduce((sum, i) => sum + i.price * i.quantity, 0) * 100) / 100;
  if (!FULFILLABLE.includes(order.status)) delete o.shippingAddress;
  return o;
};

module.exports = { FULFILLABLE, itemStatus, sellerView };
