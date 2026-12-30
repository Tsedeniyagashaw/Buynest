const User = require("../models/user");
const Product = require("../models/Product");
const { readRange, soldLines, groupBy, summary } = require("../utils/report");

const LOW_STOCK = 5;
const report = (build) => async (req, res) => {
  try {
    const range = readRange(req.query);
    if (!range) return res.status(400).json({ message: "Choose a valid date range of up to two years" });
    res.json(await build(req, range));
  } catch (error) {
    console.error("Report error:", error.message);
    res.status(500).json({ message: "Could not create the report" });
  }
};

// The line without its internal fields.
const publicLine = ({ date, order, product, quantity, price, cents }) =>
  ({ date, order, product, quantity, price, total: cents / 100 });

const adminReport = report(async (req, range) => {
  const lines = await soldLines(range);
  const users = await User.find({ _id: { $in: [...new Set(lines.map((l) => l.seller))] } })
    .select("firstName lastName").lean();
  const names = new Map(users.map((u) => [String(u._id), [u.firstName, u.lastName].filter(Boolean).join(" ")]));
  for (const line of lines) line.sellerName = names.get(line.seller) || "Deleted seller";

  return {
    ...summary(lines, range),
    topSellers: groupBy(lines, "seller", "sellerName"),
    topProducts: groupBy(lines, "productId", "product"),
    lines: lines.map((l) => ({ ...publicLine(l), seller: l.sellerName })),
  };
});

const sellerReport = report(async (req, range) => {
  const lines = await soldLines(range, req.user.id);
  // Stock is as it is today, so it ignores the date range.
  const lowStock = await Product.find({ seller: req.user.id, isActive: { $ne: false }, stock: { $lte: LOW_STOCK } })
    .select("name stock").sort({ stock: 1 }).lean();

  return {
    ...summary(lines, range),
    topProducts: groupBy(lines, "productId", "product"),
    lowStock,
    lines: lines.map(publicLine),
  };
});

module.exports = { adminReport, sellerReport };
