const Order = require("../models/Order");
const Cart = require("../models/Cart");
const Product = require("../models/Product");
const Notification = require("../models/Notification");
const crypto = require("crypto");

// Put reserved units back into stock.
const restock = (items) =>
  Promise.all(items.map((item) =>
    Product.updateOne({ _id: item.product }, { $inc: { stock: item.quantity } })));

const createOrder = async (req, res) => {
  const reserved = [];
  try {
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

    const order = await Order.create({ user: req.user.id, orderItems, totalPrice });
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
const confirmDelivery = buyerTransition("shipped", () => ({ status: "delivered" }));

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
    const { status } = req.body;
    const order = await Order.findOne({ _id: req.params.id, "orderItems.seller": req.user.id });

    if (!order) {
      return res.status(404).json({
        message: "Order not found",
      });
    }

    // Sellers only ship paid orders. Payment and delivery are confirmed by the buyer side.
    if (!(order.status === "paid" && status === "shipped")) {
      return res.status(400).json({ message: "You can only mark a paid order as shipped" });
    }

    order.status = status;
    await order.save();

    const updatedOrder = await Order.findById(order._id)
      .populate("user", "firstName lastName email")
      .populate("orderItems.product");

    res.json(updatedOrder);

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
      .populate("user", "firstName email")
      .populate("orderItems.product", "name price");

    res.json(orders);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};



const getSellerAnalytics = async (req, res) => {
  try {
    const sellerId = req.user.id;

    const orders = await Order.find({
      "orderItems.seller": sellerId,
    });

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
      order.orderItems.forEach((item) => {
        if (item.seller.toString() === sellerId) {
          if (["paid", "shipped", "delivered"].includes(order.status)) {
            totalRevenue += item.price * item.quantity;
          }

          statusCount[order.status]++;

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


module.exports = { createOrder, getMyOrders, getSellerOrders, updateOrderStatus, getSellerAnalytics, payOrder, cancelOrder, confirmDelivery };