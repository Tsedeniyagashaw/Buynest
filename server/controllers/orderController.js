const Order = require("../models/Order");
const Cart = require("../models/Cart");
const Product = require("../models/Product");
const Notification = require("../models/Notification");
const crypto = require("crypto");
const { FULFILLABLE, sellerView } = require("../utils/orderStatus");

// Put reserved units back into stock.
const restock = (items) =>
  Promise.all(items.map((item) =>
    Product.updateOne({ _id: item.product }, { $inc: { stock: item.quantity } })));

const createOrder = async (req, res) => {
  const reserved = [];
  try {
    const shippingAddress = {};
    for (const field of ["fullName", "phone", "city", "address"]) {
      const value = req.body?.shippingAddress?.[field];
      if (typeof value !== "string" || !value.trim() || value.trim().length > 200) {
        return res.status(400).json({ message: "Enter your full name, phone number, city and delivery address" });
      }
      shippingAddress[field] = value.trim();
    }

    const cart = await Cart.findOne({ user: req.user.id })
      .populate("items.product", "name price seller category image isActive");

    if (!cart || cart.items.length === 0) {
      return res.status(400).json({
        message: "There is nothing in the cart Yet!",
      });
    }

    // Reserve stock one item at a time. The filter makes each update atomic,
    // so two buyers cannot both take the last unit.
    for (const item of cart.items) {
      const product = item.product;
      const result = product && product.isActive !== false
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

    const orderItems = cart.items.map((item) => ({
      product: item.product._id,
      seller: item.product.seller,
      name: item.product.name,
      price: item.product.price,
      image: item.product.image || "",
      category: item.product.category || "",
      quantity: item.quantity,
    }));
    const totalPrice = Math.round(
      orderItems.reduce((sum, i) => sum + i.price * i.quantity, 0) * 100) / 100;

    const order = await Order.create({ user: req.user.id, orderItems, totalPrice, shippingAddress });
    reserved.length = 0;

    cart.items = [];
    await cart.save();

    await Notification.insertMany(orderItems.map((item) => ({
      user: item.seller,
      type: "order",
      order: order._id,
      message: `New order is placed for "${item.name}"`,
    })));

    res.status(201).json(order);
  } catch (error) {
    await restock(reserved);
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
const cancelOrder = buyerTransition("pending", () => ({ status: "cancelled" }));

// Move the whole order forward once every item has reached that stage.
const advanceOrder = async (id) => {
  await Order.updateOne(
    { _id: id, status: "paid", orderItems: { $not: { $elemMatch: { fulfillment: { $nin: ["shipped", "delivered"] } } } } },
    { status: "shipped" });
  await Order.updateOne(
    { _id: id, status: { $in: ["paid", "shipped"] }, orderItems: { $not: { $elemMatch: { fulfillment: { $ne: "delivered" } } } } },
    { status: "delivered" });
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

    await Order.updateOne(
      { _id: order._id, status: "paid" },
      { $set: { "orderItems.$[i].fulfillment": "shipped" } },
      { arrayFilters: [{ "i.seller": req.user.id, "i.fulfillment": { $exists: false } }] });
    await advanceOrder(order._id);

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


module.exports = { restock, createOrder, getMyOrders, getSellerOrders, updateOrderStatus, getSellerAnalytics, payOrder, cancelOrder, confirmDelivery };