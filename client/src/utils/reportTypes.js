// What each report contains. The screen and all three downloads use the same table.
export const reportTypes = (isAdmin) => [
  ["summary", "Sales summary"],
  ["transactions", "Sales transactions"],
  ...(isAdmin ? [["sellers", "Sales by seller"]] : []),
  ["products", "Sales by product"],
  ["inventory", "Inventory"],
  ...(isAdmin ? [["payments", "Payments"]] : []),
];

// Days are Ethiopian time, the same as on the server.
export const localDay = (date) => new Date(new Date(date).getTime() + 3 * 3600e3).toISOString().slice(0, 10);

const col = (head, key, kind = "text") => ({ head, key, kind });
const add = (rows, key) => Math.round(rows.reduce((sum, r) => sum + r[key], 0) * 100) / 100;
const totalRow = (columns, rows, keys, label = "Total") => rows.length
  ? { [columns[0].key]: label, ...Object.fromEntries(keys.map((k) => [k, add(rows, k)])) }
  : null;

// data: the sales report, or the inventory or payments list.
export function buildTable(type, data, { isAdmin, from, to }) {
  const period = `${from} to ${to}`;
  const make = (title, columns, rows, sums, note = period) =>
    ({ title, note, columns, rows, total: sums.length ? totalRow(columns, rows, sums) : null });

  if (type === "inventory") {
    const rows = data.map((p) => ({ name: p.name, seller: p.seller, category: p.category, price: p.price, stock: p.stock,
      state: p.stock === 0 ? "Sold out" : p.stock <= 5 ? "Low" : "OK" })).sort((a, b) => a.stock - b.stock);
    return make("Inventory", [col("Product", "name"), ...(isAdmin ? [col("Seller", "seller")] : []), col("Category", "category"),
      col("Price (ETB)", "price", "money"), col("Stock", "stock", "number"), col("Status", "state")],
    rows, ["stock"], `Stock as of ${localDay(Date.now())}`);
  }
  if (type === "payments") {
    const rows = data.filter((p) => localDay(p.date) >= from && localDay(p.date) <= to)
      .map((p) => ({ date: localDay(p.date), order: p._id.slice(-8), buyer: p.buyer, amount: p.total, status: p.status,
        reference: p.reference, refund: p.refunds.join(", ") }));
    const columns = [col("Date", "date"), col("Order", "order"), col("Buyer", "buyer"), col("Amount (ETB)", "amount", "money"),
      col("Status", "status"), col("Reference", "reference"), col("Refund needed", "refund")];
    const paid = rows.filter((r) => ["paid", "shipped", "delivered"].includes(r.status));
    return { title: "Payments", note: data.length >= 500 ? `${period} (latest 500 records only)` : period,
      columns, rows, total: totalRow(columns, paid, ["amount"], "Total paid") };
  }
  if (type === "transactions") {
    return make("Sales transactions", [col("Date", "date"), col("Order", "order"), ...(isAdmin ? [col("Seller", "seller")] : []),
      col("Product", "product"), col("Qty", "quantity", "number"), col("Price (ETB)", "price", "money"), col("Total (ETB)", "total", "money")],
    data.lines, ["quantity", "total"]);
  }
  if (type === "sellers" || type === "products") {
    const label = type === "sellers" ? "Seller" : "Product";
    return make(`Sales by ${label.toLowerCase()}`, [col(label, "name"), col("Orders", "orders", "number"),
      col("Items", "units", "number"), col("Sales (ETB)", "sales", "money")],
    type === "sellers" ? data.topSellers : data.topProducts, ["units", "sales"]);
  }
  return make("Sales summary", [col("Month", "month"), col("Sales (ETB)", "sales", "money")], data.monthly, ["sales"],
    `${period}. ${data.orders} paid orders, ${data.units} items sold`);
}

export const show = (value, kind) => value === undefined ? ""
  : kind === "money" ? Number(value).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })
  : String(value);
