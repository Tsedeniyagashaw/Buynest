const { test, beforeEach, mock } = require("node:test");
const assert = require("node:assert");

const Order = require("../models/Order");
const User = require("../models/user");
const Product = require("../models/Product");
const Notification = require("../models/Notification");
const chapa = require("../utils/chapa");
const emails = require("../utils/orderEmails");
const { refundOrder } = require("../utils/refunds");
const { cancelOrder } = require("../controllers/orderController");

const order = (changes) => ({ _id: "order0001", status: "cancelled", extraPayments: ["CH1"], refundedPayments: [],
  refunds: [], orderItems: [{ product: "p1", seller: "s1", name: "Cup", quantity: 2 }], ...changes });
const reply = () => {
  const res = { code: 200 };
  res.status = (code) => { res.code = code; return res; };
  res.json = (body) => { res.body = body; return res; };
  return res;
};
let updates;

beforeEach(() => {
  mock.restoreAll();
  updates = [];
  mock.method(console, "error", () => {});
  mock.method(chapa, "isEnabled", () => true);
  mock.method(emails, "emailBuyer", () => {});
  mock.method(Order, "updateOne", async (filter, update) => { updates.push(update); return { modifiedCount: 1 }; });
  mock.method(User, "find", async () => [{ _id: "admin1" }]);
});

const marked = () => updates.some((u) => u.$addToSet?.refundedPayments);

test("a successful refund is recorded and the buyer told", async () => {
  mock.method(chapa, "refund", async () => ({ status: "SUCCESS" }));
  await refundOrder(order());
  assert.ok(marked());
  assert.strictEqual(emails.emailBuyer.mock.callCount(), 1);
});

test("a pending refund is checked again, not requested again", async () => {
  const create = mock.method(chapa, "refund", async () => ({}));
  mock.method(chapa, "verifyRefund", async () => ({ status: "PENDING" }));
  await refundOrder(order({ refunds: [{ reference: "CH1", chapaReference: "REF1", status: "pending" }] }));
  assert.strictEqual(create.mock.callCount(), 0);
  assert.ok(!marked());
});

test("admins are told only after the fifth failed attempt", async () => {
  mock.method(chapa, "refund", async () => { throw new Error("Chapa is down"); });
  const notify = mock.method(Notification, "insertMany", async () => []);
  await refundOrder(order({ refunds: [{ reference: "CH1", status: "requested", attempts: 3 }] }));
  assert.strictEqual(notify.mock.callCount(), 0);
  await refundOrder(order({ refunds: [{ reference: "CH1", status: "requested", attempts: 4 }] }));
  assert.strictEqual(notify.mock.callCount(), 1);
  assert.ok(!marked());
});

test("a demo payment is refunded without calling Chapa", async () => {
  const create = mock.method(chapa, "refund", async () => ({}));
  await refundOrder(order({ extraPayments: ["DEMO-1"] }));
  assert.strictEqual(create.mock.callCount(), 0);
  assert.ok(marked());
});

test("a shipped order cannot be cancelled", async () => {
  mock.method(Order, "findOne", async () => order({ status: "paid", paymentReference: "CH1" }));
  mock.method(Order, "findOneAndUpdate", async () => null);
  const stock = mock.method(Product, "updateOne", async () => ({}));
  const res = reply();
  await cancelOrder({ params: { id: "order0001" }, user: { id: "u1" } }, res);
  assert.strictEqual(res.code, 400);
  assert.strictEqual(stock.mock.callCount(), 0);
});
