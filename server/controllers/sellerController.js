const { sellerView } = require("../utils/orderStatus");
const User = require("../models/user");
const Orders = require("../models/Order");
const Product = require("../models/Product");
const { insights } = require("../utils/dashboard");

const getSellerProfile = async (req, res) => {
  try {
    const seller = await User.findById(req.user.id).select("-password");

    if (!seller) {
      return res.status(404).json({
        message: "Seller Not Found!!",
      });
    }
    res.json(seller);
  } catch (error) {
    res.status(500).json({
      message: error.message,
    });
  }
};

const getSellerStats = async (req, res) => {
  try {
    const products = await Product.countDocuments({
      seller: req.user.id,
    });
    const sellerOrders = (await Orders.find({
      "orderItems.seller": req.user.id,
    })
      .populate("user", "firstName lastName"))
      .map((order) => sellerView(order, req.user.id));
    const pendingOrders = sellerOrders.filter((order) => order.status === "pending").length;

    const shippedOrders = sellerOrders.filter((order) => order.status === "shipped").length;

    const deliveredOrders = sellerOrders.filter((order) => order.status === "delivered").length;

    let revenue = 0;

    sellerOrders.forEach((order) => {
      order.orderItems.forEach((item) => {
        if (item.seller.toString() === req.user.id) {
          if (["paid", "shipped", "delivered"].includes(order.status)) {
            revenue += item.price * item.quantity;
          }
        }
      });
    });

    const recentOrders = sellerOrders.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt)).slice(0, 5);

    const recentProducts = await Product.find({
      seller: req.user.id,
    })
      .sort({
        createdAt: -1,
      })
      .limit(5);

    // Revenue from paid orders in each of the last six months.
    const now = new Date();
    const monthlySales = [5, 4, 3, 2, 1, 0].map((ago) => {
      const start = new Date(now.getFullYear(), now.getMonth() - ago, 1);
      const end = new Date(now.getFullYear(), now.getMonth() - ago + 1, 1);
      const sales = sellerOrders
        .filter((o) => ["paid", "shipped", "delivered"].includes(o.status))
        .filter((o) => (o.paidAt || o.createdAt) >= start && (o.paidAt || o.createdAt) < end)
        .reduce((sum, o) => sum + o.totalPrice, 0);
      return { month: start.toLocaleString("en-US", { month: "short" }), sales: Math.round(sales * 100) / 100 };
    });

    res.json({
      insights: await insights(req.user.id),

      products,

      orders: sellerOrders.length,

      revenue,

      pendingOrders,

      shippedOrders,

      deliveredOrders,

      orderStatus: {
        pending: pendingOrders,
        paid: sellerOrders.filter((order) => order.status === "paid").length,
        shipped: shippedOrders,
        delivered: deliveredOrders,
      },

      recentOrders,

      recentProducts,

      monthlySales,
    });
  } catch (error) {
    res.status(500).json({
      message: error.message,
    });
  }
};

module.exports = { getSellerProfile, getSellerStats };
