const User = require("../models/user");
const mailer = require("./mailer");

const MESSAGES = {
  paid: ["Payment received", "We received your payment. The seller will now prepare your order."],
  shipped: ["Your order is on its way", "Items from your order have been shipped."],
  delivered: ["Delivery confirmed", "You confirmed delivery. Thank you for shopping with BuyNest."],
  cancelled: ["Order cancelled", "Your order has been cancelled. If you had paid, your refund is processed automatically."],
  refunded: ["Refund completed", "Your refund has been completed."],
};

const send = async (userId, subject, text) => {
  const user = await User.findById(userId).select("email firstName");
  if (user?.email) await mailer.sendMail({ to: user.email, subject, text: `Hi ${user.firstName},\n\n${text}` });
};

// Email never blocks or fails the order itself.
const emailBuyer = (order, event) => {
  const [subject, message] = MESSAGES[event];
  const id = String(order._id).slice(-8);
  send(order.user, `${subject} (order ${id})`, `${message}\n\nOrder ${id}: ${mailer.appUrl()}/orders`)
    .catch((error) => console.error("Order email failed:", error.message));
};

const emailSellers = (order) => {
  const id = String(order._id).slice(-8);
  for (const seller of new Set(order.orderItems.map((i) => String(i.seller)))) {
    send(seller, `New paid order ${id}`, `Order ${id} is paid. Please ship it: ${mailer.appUrl()}/seller/orders`)
      .catch((error) => console.error("Seller email failed:", error.message));
  }
};

module.exports = { emailBuyer, emailSellers };
