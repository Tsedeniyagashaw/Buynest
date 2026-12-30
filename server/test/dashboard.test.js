const { test, mock } = require("node:test");
const assert = require("node:assert");
const Order = require("../models/Order");
const Product = require("../models/Product");
const { insights } = require("../utils/dashboard");

test("dashboard figures count only the seller's own items", async () => {
  const item = (seller, price, quantity) => ({ seller, product: `p-${seller}`, name: seller, price, quantity });
  mock.method(Order, "find", () => ({ sort: () => ({ lean: async () => [
    { _id: "order0001", paidAt: new Date(), orderItems: [item("me", 100, 2), item("other", 999, 1)] },
  ] }) }));
  mock.method(Product, "find", () => ({ select: () => ({ sort: () => ({ lean: async () => [{ name: "Cup", stock: 0 }] }) }) }));

  const data = await insights("me");
  assert.strictEqual(data.sales, 200);
  assert.strictEqual(data.salesThisMonth, 200);
  assert.strictEqual(data.unitsSold, 2);
  assert.strictEqual(data.monthly.length, 6);
  assert.deepStrictEqual(data.topProducts.map((p) => p.name), ["me"]);
  assert.strictEqual(data.lowStockCount, 1);
});
