const test = require("node:test");
const assert = require("node:assert");
const { problem, applyCoupon } = require("../utils/coupons");

const coupon = { seller: "a", percent: 15, active: true, used: 0, maxUses: 1, usedBy: [], expiresAt: new Date("2030-01-01") };

test("only the coupon seller's items are discounted", () => {
  const { items, discount } = applyCoupon(
    [{ seller: "a", price: 99.99, quantity: 3 }, { seller: "b", price: 50, quantity: 1 }], coupon);
  assert.equal(items[0].price, 84.99);
  assert.equal(items[1].price, 50);
  assert.equal(discount, 45);
});

test("used, expired and stopped coupons are refused", () => {
  assert.equal(problem(coupon, "u"), null);
  assert.ok(problem({ ...coupon, used: 1 }, "u"));
  assert.ok(problem({ ...coupon, usedBy: ["u"] }, "u"));
  assert.ok(problem({ ...coupon, expiresAt: new Date("2020-01-01") }, "u"));
  assert.ok(problem({ ...coupon, active: false }, "u"));
  assert.ok(problem(null, "u"));
});
