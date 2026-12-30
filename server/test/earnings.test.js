const { test } = require("node:test");
const assert = require("node:assert");
const { split } = require("../utils/earnings");

test("commission and the seller's share add up to the sale", () => {
  assert.deepStrictEqual(split(1000, 10), { commission: 100, amount: 900 });
  const { commission, amount } = split(99.99, 10);
  assert.strictEqual(Math.round((commission + amount) * 100), 9999);
});
