const Order = require("../models/Order");
const Coupon = require("../models/Coupon");
const coupons = require("../utils/coupons");
const Cart = require("../models/Cart");
const Product = require("../models/Product");
const Notification = require("../models/Notification");
const { hiddenSellerIds } = require("../utils/sellers");
const emails = require("../utils/orderEmails");
const { alertLowStock } = require("../utils/stockAlerts");
const { refundOrder } = require("../utils/refunds");
const { deliveryFee, recordEarnings } = require("../utils/earnings");
const Delivery = require("../models/Delivery");
const { assignWaiting } = require("../utils/assign");
const zones = require("../utils/zones");
const { advanceOrder } = require("../utils/advanceOrder");
const crypto = require("crypto");
const { unverified } = require("../utils/emailVerification");
const { FULFILLABLE, sellerView } = require("../utils/orderStatus");

// Put reserved units back into stock.
const restock = (items) =>
  Promise.all(items.map((item) =>
    Product.updateOne({ _id: item.product }, { $inc: { stock: item.quantity } })));

const createOrder = async (req, res) => {
  const reserved = [];
  let claimed = null;
  try {
    const shippingAddress = {};
    for (const field of ["fullName", "phone", "city", "address"]) {
      const value = req.body?.shippingAddress?.[field];
      if (typeof value !== "string" || !value.trim() || value.trim().length > 200) {
        return res.status(400).json({ message: "Enter your full name, phone number, city and delivery address" });
      }
      shippingAddress[field] = value.trim();
    }

    const subcity = req.body.shippingAddress.subcity;
    if (!zones.includes(subcity)) return res.status(400).json({ message: "Choose your sub-city" });
    shippingAddress.subcity = subcity;

    if (await unverified(req.user.id)) {
      return res.status(403).json({ message: "Confirm your email before ordering. You can resend the link from your profile." });
    }

    const cart = await Cart.findOne({ user: req.user.id })
      .populate("items.product", "name price seller category image isActive");

    if (!cart || cart.items.length === 0) {
      return res.status(400).json({
        message: "There is nothing in the cart Yet!",
      });
    }

    const code = coupons.normalize(req.body.couponCode);
    const coupon = code ? await Coupon.findOne({ code }) : null;
    const couponError = code ? coupons.problem(coupon, req.user.id) : null;
    if (couponError) return res.status(400).json({ message: couponError });

    const hidden = new Set((await hiddenSellerIds()).map(String));

    // Reserve stock one item at a time. The filter makes each update atomic,
    // so two buyers cannot both take the last unit.
    for (const item of cart.items) {
      const product = item.product;
      const result = product && product.isActive !== false && !hidden.has(String(product.seller))
        ? await Product.updateOne(
            { _id: product._id, stock: { $gte: item.quantity } },
            { $inc: { stock: -item.quantity } })
        : null;

      if (!result?.modifiedCount) {
        await restock(reserved);
        return res.status(400).json({
          message: product
            ? `"${product.name}" does not have enough stock`
            : "A product in your cart is no longer available",
        });
      }
      reserved.push({ product: product._id, quantity: item.quantity });
    }

    let orderItems = cart.items.map((item) => ({
      product: item.product._id,
      seller: item.product.seller,
      name: item.product.name,
      price: item.product.price,
      image: item.product.image || "",
      category: item.product.category || "",
      quantity: item.quantity,
    }));
    let discount = 0;
    if (coupon) {
      ({ items: orderItems, discount } = coupons.applyCoupon(orderItems, coupon));
      const error = !discount ? "That coupon does not apply to anything in your cart"
        : !(await coupons.claim(coupon, req.user.id)) ? "That coupon is no longer available" : null;
      if (error) {
        await restock(reserved);
        return res.status(400).json({ message: error });
      }
      claimed = coupon;
    }

    // Each seller sends their own parcel, so each one has a delivery fee.
    const fee = deliveryFee() * new Set(orderItems.map((i) => String(i.seller))).size;
    const totalPrice = Math.round(
      (orderItems.reduce((sum, i) => sum + i.price * i.quantity, 0) + fee) * 100) / 100;

    const order = await Order.create({ user: req.user.id, orderItems, deliveryFee: fee, totalPrice, shippingAddress,
      ...(claimed && { couponCode: claimed.code, discount }) });
    reserved.length = 0;
    claimed = null;

    cart.items = [];
    await cart.save();

    await Notification.insertMany(orderItems.map((item) => ({
      user: item.seller,
      type: "order",
      order: order._id,
      message: `New order is placed for "${item.name}"`,
    })));

    // Not awaited: an alert must never fail or slow down an order.
    alertLowStock(order._id, order.orderItems)
      .catch((error) => console.error("Stock alert failed:", error.message));

    res.status(201).json(order);
  } catch (error) {
    await restock(reserved);
    if (claimed) await coupons.release(claimed, req.user.id);
    res.status(500).json({
      message: error.message,
    });
  }
};

// Change a buyer's own order from one status to another in a single atomic step.
const buyerTransition = (from, changes) => async (req, res) => {
  try {
    const order = await Order.findOneAndUpdate(
      { _id: req.params.id, user: req.user.id, status: from },
      changes(),
      { returnDocument: "after" });

    if (!order) {
      return res.status(400).json({ message: `Only your own ${from} orders can do this` });
    }
    if (order.status === "cancelled") await restock(order.orderItems);
    if (order.status === "paid") emails.emailSellers(order);
    emails.emailBuyer(order, order.status);
    res.json(order);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// Demo payment: no money moves and no card details are collected.
const payOrder = buyerTransition("pending", () => ({
  status: "paid",
  paymentReference: `DEMO-${crypto.randomUUID()}`,
  paidAt: new Date(),
}));
const cancelPending = buyerTransition("pending", () => ({ status: "cancelled" }));

// Cancel a paid order that nobody has shipped, restock it and refund the buyer.
const cancelPaid = async (found, filter) => {
  // One atomic step, so it cannot cross with a seller marking it shipped.
  const order = await Order.findOneAndUpdate(
    { ...filter, status: "paid", "orderItems.fulfillment": { $exists: false } },
    { status: "cancelled", ...(found.paymentReference && { $addToSet: { extraPayments: found.paymentReference } }) },
    { returnDocument: "after" });
  if (!order) return null;

  await restock(order.orderItems);
  await Delivery.deleteMany({ order: order._id });
  await Notification.insertMany(order.orderItems.map((item) => ({
    user: item.seller,
    type: "order",
    order: order._id,
    message: `Order cancelled, do not ship "${item.name}"`,
  })));
  emails.emailBuyer(order, "cancelled");
  // The scheduled job retries if this fails.
  await refundOrder(order).catch((error) => console.error("Refund failed:", error.message));
  return order;
};

// A paid order can be cancelled until any seller ships. The refund then starts by itself.
const cancelOrder = async (req, res) => {
  try {
    const mine = { _id: req.params.id, user: req.user.id };
    const found = await Order.findOne(mine);
    if (found?.status !== "paid") return cancelPending(req, res);

    const order = await cancelPaid(found, mine);
    if (!order) return res.status(400).json({ message: "This order has already been shipped" });
    res.json(await Order.findOne(mine));
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// The buyer confirms every item that has been shipped so far.
const confirmDelivery = async (req, res) => {
  try {
    const mine = { _id: req.params.id, user: req.user.id };
    const order = await Order.findOne(mine);
    const legacy = order?.status === "shipped" && order.orderItems.every((i) => !i.fulfillment);
    const shipped = order && FULFILLABLE.includes(order.status) &&
      (legacy || order.orderItems.some((i) => i.fulfillment === "shipped"));

    if (!shipped) {
      return res.status(400).json({ message: "There is nothing shipped to confirm on this order" });
    }

    if (legacy) {
      await Order.updateOne(mine, { $set: { "orderItems.$[].fulfillment": "delivered" } });
    } else {
      await Order.updateOne(mine,
        { $set: { "orderItems.$[i].fulfillment": "delivered" } },
        { arrayFilters: [{ "i.fulfillment": "shipped" }] });
    }
    await advanceOrder(order._id);
    await Delivery.updateMany({ order: order._id, status: "picked_up" }, { status: "delivered" });
    await recordEarnings(order._id).catch((error) => console.error("Earnings failed:", error.message));
    emails.emailBuyer(order, "delivered");
    res.json(await Order.findOne(mine));
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

const getMyOrders = async (req, res) => {
    try {
        // const orders = await Order.find({
        //     user: req.user.id,

        // }).populate("orderItems.product");
const orders = await Order.find({
    user: req.user.id
});

        res.json(orders);
    }
    catch(error){
        res.status(500).json({
            message: error.message,
        })
    }
}


const updateOrderStatus = async (req, res) => {
  try {
    const mine = { _id: req.params.id, "orderItems.seller": req.user.id };
    const order = await Order.findOne(mine);

    if (!order) {
      return res.status(404).json({
        message: "Order not found",
      });
    }

    // Sellers only ship their own items on paid orders. The buyer confirms delivery.
    const current = sellerView(order, req.user.id).status;
    if (!(current === "paid" && req.body.status === "shipped")) {
      return res.status(400).json({ message: "You can only mark a paid order as shipped" });
    }

    // Ask for a deliverer. The items count as shipped when the deliverer collects them.
    const code = () => String(crypto.randomInt(100000, 1000000));
    await Delivery.updateOne(
      { order: order._id, seller: req.user.id },
      { $setOnInsert: { buyer: order.user, zone: order.shippingAddress?.subcity, status: "waiting", pickupCode: code(), dropoffCode: code() } },
      { upsert: true });
    // The order may have been cancelled while the job was being created.
    const live = { _id: order._id, status: { $in: FULFILLABLE },
      orderItems: { $not: { $elemMatch: { seller: req.user.id, fulfillment: "refunded" } } } };
    if (!(await Order.exists(live))) {
      await Delivery.deleteMany({ order: order._id, seller: req.user.id });
      return res.status(409).json({ message: "This order was cancelled" });
    }
    await assignWaiting();

    const updatedOrder = await Order.findById(order._id)
      .populate("user", "firstName lastName email");

    res.json(sellerView(updatedOrder, req.user.id));

  } catch (error) {
    res.status(500).json({
      message: error.message,
    });
  }
};


const getSellerOrders = async (req, res) => {
  try {
    const orders = await Order.find({
      "orderItems.seller": req.user.id,
    })
      .populate("user", "firstName lastName email");

    res.json(orders.map((order) => sellerView(order, req.user.id)));
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};



const getSellerAnalytics = async (req, res) => {
  try {
    const sellerId = req.user.id;

    const orders = (await Order.find({
      "orderItems.seller": sellerId,
    })).map((order) => sellerView(order, sellerId));

    let totalRevenue = 0;
    let totalOrders = orders.length;

    let statusCount = {
      pending: 0,
      paid: 0,
      shipped: 0,
      delivered: 0,
    };

    let productMap = {};

    orders.forEach((order) => {
      if (order.status in statusCount) statusCount[order.status]++;
      order.orderItems.forEach((item) => {
        if (item.seller.toString() === sellerId) {
          if (["paid", "shipped", "delivered"].includes(order.status)) {
            totalRevenue += item.price * item.quantity;
          }

          const name = item.name;

          productMap[name] = (productMap[name] || 0) + item.quantity;
        }
      });
    });

    const topProducts = Object.entries(productMap)
      .map(([name, qty]) => ({ name, qty }))
      .sort((a, b) => b.qty - a.qty)
      .slice(0, 5);

    res.json({
      totalRevenue,
      totalOrders,
      statusCount,
      topProducts,
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};


module.exports = { cancelPaid, advanceOrder, restock, createOrder, getMyOrders, getSellerOrders, updateOrderStatus, getSellerAnalytics, payOrder, cancelOrder, confirmDelivery };