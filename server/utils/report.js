const Order = require("../models/Order");

// Days and months follow Ethiopian time (UTC+3), whatever the server's clock is set to.
const OFFSET = 3 * 60 * 60 * 1000;
const DAY = 24 * 60 * 60 * 1000;
const localDay = (date) => new Date(date.getTime() + OFFSET).toISOString().slice(0, 10);
const validDay = (text) =>
  /^\d{4}-\d{2}-\d{2}$/.test(text) && !isNaN(Date.parse(text)) && new Date(text).toISOString().startsWith(text);
const money = (cents) => cents / 100;

// ?from=YYYY-MM-DD&to=YYYY-MM-DD, both included. The default is the last 90 days.
const readRange = (query) => {
  const to = query.to || localDay(new Date());
  const from = query.from || (validDay(to) && localDay(new Date(Date.parse(to) - 89 * DAY)));
  if (!validDay(from) || !validDay(to) || from > to) return null;
  if (Date.parse(to) - Date.parse(from) > 731 * DAY) return null; // two years at most
  return { from, to, start: new Date(Date.parse(from) - OFFSET), end: new Date(Date.parse(to) + DAY - OFFSET) };
};

// One line for every item sold in the range. Only paid orders count.
const soldLines = async ({ start, end }, sellerId) => {
  const orders = await Order.find({
    status: { $in: ["paid", "shipped", "delivered"] },
    ...(sellerId && { "orderItems.seller": sellerId }),
    $or: [
      { paidAt: { $gte: start, $lt: end } },
      { paidAt: null, createdAt: { $gte: start, $lt: end } }, // older orders have no payment date
    ],
  }).sort({ paidAt: 1, createdAt: 1 }).lean();

  return orders.flatMap((order) => order.orderItems
    .filter((item) => item.fulfillment !== "refunded" && (!sellerId || String(item.seller) === sellerId))
    .map((item) => ({
      date: localDay(order.paidAt || order.createdAt),
      order: String(order._id).slice(-8),
      seller: String(item.seller),
      productId: String(item.product),
      product: item.name,
      quantity: item.quantity,
      price: item.price,
      cents: Math.round(item.price * item.quantity * 100),
    })));
};

// Add up lines that share a key, largest sales first.
const groupBy = (lines, key, label) => {
  const groups = new Map();
  for (const line of lines) {
    const group = groups.get(line[key]) || { id: line[key], name: line[label], orders: new Set(), units: 0, cents: 0 };
    group.orders.add(line.order);
    group.units += line.quantity;
    group.cents += line.cents;
    groups.set(line[key], group);
  }
  return [...groups.values()]
    .sort((a, b) => b.cents - a.cents)
    .map(({ orders, cents, ...g }) => ({ ...g, orders: orders.size, sales: money(cents) }));
};

// Every month in the range, including months with no sales.
const byMonth = (lines, { from, to }) => {
  const months = new Map();
  for (let d = new Date(`${from.slice(0, 7)}-01`); d.toISOString().slice(0, 7) <= to.slice(0, 7); d.setUTCMonth(d.getUTCMonth() + 1)) {
    months.set(d.toISOString().slice(0, 7), 0);
  }
  for (const line of lines) months.set(line.date.slice(0, 7), months.get(line.date.slice(0, 7)) + line.cents);
  return [...months].map(([month, cents]) => ({ month, sales: money(cents) }));
};

const summary = (lines, range) => ({
  from: range.from,
  to: range.to,
  totalSales: money(lines.reduce((sum, l) => sum + l.cents, 0)),
  orders: new Set(lines.map((l) => l.order)).size,
  units: lines.reduce((sum, l) => sum + l.quantity, 0),
  monthly: byMonth(lines, range),
});

module.exports = { readRange, soldLines, groupBy, summary };
