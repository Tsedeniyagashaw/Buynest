const Product = require("../models/Product");
const { readRange, soldLines, groupBy, summary } = require("./report");

const LOW_STOCK = 5;

// Sales of the last six months (Ethiopian time) and products running out.
// With no sellerId it covers the whole shop.
const insights = async (sellerId) => {
  const today = new Date(Date.now() + 3 * 60 * 60 * 1000);
  const from = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth() - 5, 1)).toISOString().slice(0, 10);
  const range = readRange({ from, to: today.toISOString().slice(0, 10) });

  const lines = await soldLines(range, sellerId);
  const { totalSales, units, orders, monthly } = summary(lines, range);
  const lowStock = await Product.find({ ...(sellerId && { seller: sellerId }), isActive: { $ne: false }, stock: { $lte: LOW_STOCK } })
    .select("name stock").sort({ stock: 1 }).lean();

  return {
    sales: totalSales,
    salesThisMonth: monthly.at(-1).sales,
    paidOrders: orders,
    unitsSold: units,
    monthly,
    topProducts: groupBy(lines, "productId", "product").slice(0, 5),
    lowStockCount: lowStock.length,
    lowStock: lowStock.slice(0, 5),
  };
};

module.exports = { insights };
