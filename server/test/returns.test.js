const { test, beforeEach, mock } = require("node:test");
const assert = require("node:assert");

const Order = require("../models/Order");
const Return = require("../models/Return");
const User = require("../models/user");
const Notification = require("../models/Notification");
const chapa = require("../utils/chapa");
const { processClaims } = require("../utils/claims");
const { sellerView } = require("../utils/orderStatus");

beforeEach(() => mock.restoreAll());

test("a partial refund sends the amount in cents, with its own stable key", async () => {
  process.env.CHAPA_SECRET_KEY = "CHAPA_TEST-x";
  const sent = [];
  mock.method(global, "fetch", async (url, options) => {
    sent.push(options);
    return { ok: true, json: async () => ({ status: "success", data: { status: "PENDING" } }) };
  });
  await chapa.refund("CH1", { amount: 600.5, key: "claim1" });
  await chapa.refund("CH1", { amount: 600.5, key: "claim1" });
  await chapa.refund("CH1", { amount: 300, key: "claim2" });
  delete process.env.CHAPA_SECRET_KEY;
  assert.strictEqual(JSON.parse(sent[0].body).amount, 60050);
  const keys = sent.map((s) => s.headers["Idempotency-Key"]);
  assert.strictEqual(keys[0], keys[1]);
  assert.notStrictEqual(keys[0], keys[2]);
});

test("after five failed refunds the admin is asked to do it by hand", async () => {
  const claim = { _id: "c1", order: "order0001", amount: 600, status: "refunding", attempts: 4 };
  const changes = [], notes = [];
  mock.method(console, "error", () => {});
  mock.method(chapa, "isEnabled", () => true);
  mock.method(chapa, "refund", async () => { throw new Error("down"); });
  mock.method(Return, "find", async (query) => (query.status === "refunding" ? [claim] : []));
  mock.method(Return, "updateOne", async (filter, update) => {
    changes.push(update);
    return { modifiedCount: update.applied ? 0 : 1 };
  });
  mock.method(Order, "findById", async () => ({ paymentReference: "CH1" }));
  mock.method(User, "find", async () => [{ _id: "admin1" }]);
  mock.method(Notification, "insertMany", async (rows) => { notes.push(...rows); });
  await processClaims();
  assert.ok(changes.some((c) => c.refundFailed));
  assert.strictEqual(notes.length, 1);
});

test("a seller whose items were all refunded sees the order as returned", () => {
  const order = { status: "delivered", orderItems: [{ seller: "s1", price: 5, quantity: 1, fulfillment: "refunded" }] };
  order.toObject = () => structuredClone({ status: order.status, orderItems: order.orderItems });
  assert.strictEqual(sellerView(order, "s1").status, "returned");
});
