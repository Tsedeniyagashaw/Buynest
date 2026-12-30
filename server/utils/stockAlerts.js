const Product = require("../models/Product");
const User = require("../models/user");
const Notification = require("../models/Notification");
const mailer = require("./mailer");

const LOW_STOCK = 5;

// Alert only when this order made stock low or sold it out, not on every later sale.
const alertFor = (name, left, sold) => {
  if (left === 0) return `"${name}" is sold out. Restock it to keep selling.`;
  if (left <= LOW_STOCK && left + sold > LOW_STOCK) return `"${name}" is running low: ${left} left.`;
  return null;
};

const alertLowStock = async (orderId, items) => {
  for (const item of items) {
    const product = await Product.findById(item.product).select("name stock seller");
    const message = product && alertFor(product.name, product.stock, item.quantity);
    if (!message) continue;
    await Notification.create({ user: product.seller, type: "order", order: orderId, message });
    const seller = await User.findById(product.seller).select("email");
    if (seller?.email) {
      await mailer.sendMail({ to: seller.email, subject: "BuyNest stock alert",
        text: `${message}\n\n${mailer.appUrl()}/seller/products` });
    }
  }
};

module.exports = { alertFor, alertLowStock };
