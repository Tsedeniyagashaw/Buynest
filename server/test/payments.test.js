// The database and Chapa are stood in for, so these run without either.
const { test, beforeEach, mock } = require("node:test");
const assert = require("node:assert");
const crypto = require("crypto");

const Order = require("../models/Order");
const User = require("../models/user");
const Cart = require("../models/Cart");
const Product = require("../models/Product");
const Notification = require("../models/Notification");
const chapa = require("../utils/chapa");
const emails = require("../utils/orderEmails");
const { webhook } = require("../controllers/paymentController");
const { expireOrders } = require("../utils/expireOrders");
const { getCart } = require("../controllers/cartController");

const reply = () => {
  const res = { code: 200 };
  res.sendStatus = res.status = (code) => { res.code = code; return res; };
  res.json = (body) => { res.body = body; return res; };
  return res;
};

const call = async (event, secret = "hook-secret") => {
  const body = Buffer.from(JSON.stringify(event));
  const signature = crypto.createHmac("sha256", secret).update(body).digest("hex");
  const res = reply();
  await webhook({ body, get: () => signature }, res);
  return res.code;
};

const event = { event: "payment.success", merchant_reference: "BN1" };
const order = (changes) => ({ _id: "order0001", status: "pending", totalPrice: 100, orderItems: [{ product: "p1", quantity: 2 }],
  paymentAttempts: [{ reference: "BN1", expiresAt: new Date(0) }], ...changes });
const paid = { status: "SUCCESS", currency: "ETB", amount: 10000, merchant_reference: "BN1", chapa_reference: "CH1" };

beforeEach(() => {
  mock.restoreAll();
  mock.method(console, "log", () => {});
  mock.method(console, "error", () => {});
  process.env.CHAPA_WEBHOOK_SECRET = "hook-secret";
  delete process.env.ORDER_EXPIRY_HOURS;
  mock.method(chapa, "isEnabled", () => true);
  mock.method(emails, "emailBuyer", () => {});
  mock.method(emails, "emailSellers", () => {});
});

test("webhook rejects a wrong signature, or a missing secret", async () => {
  const find = mock.method(Order, "findOne", async () => order());
  assert.strictEqual(await call(event, "wrong"), 401);
  process.env.CHAPA_WEBHOOK_SECRET = "";
  assert.strictEqual(await call(event), 401);
  assert.strictEqual(find.mock.callCount(), 0);
});

test("webhook marks a verified payment as paid", async () => {
  mock.method(Order, "findOne", async () => order());
  mock.method(chapa, "verify", async () => paid);
  const update = mock.method(Order, "findOneAndUpdate", async () => order({ status: "paid", paymentReference: "CH1" }));
  assert.strictEqual(await call(event), 200);
  assert.strictEqual(update.mock.calls[0].arguments[1].status, "paid");
});

test("webhook does not accept too small an amount", async () => {
  mock.method(Order, "findOne", async () => order());
  mock.method(chapa, "verify", async () => ({ ...paid, amount: 100 }));
  const update = mock.method(Order, "findOneAndUpdate", async () => null);
  assert.strictEqual(await call(event), 200);
  assert.strictEqual(update.mock.callCount(), 0);
});

test("webhook asks for a retry when verification is not successful yet", async () => {
  mock.method(Order, "findOne", async () => order());
  mock.method(chapa, "verify", async () => ({ ...paid, status: "PENDING" }));
  assert.strictEqual(await call(event), 503);
});

test("a payment on a cancelled order is refunded once, without asking an admin", async () => {
  const cancelled = order({ status: "cancelled", extraPayments: ["CH1"] });
  mock.method(Order, "findOne", async () => cancelled);
  mock.method(chapa, "verify", async () => paid);
  mock.method(Order, "findOneAndUpdate", async () => null);
  mock.method(Order, "findById", async () => cancelled);
  let first = true;
  mock.method(Order, "updateOne", async (filter, update) => {
    if (!update.$addToSet?.extraPayments) return { modifiedCount: 1 };
    const modifiedCount = first ? 1 : 0;
    first = false;
    return { modifiedCount };
  });
  const refund = mock.method(chapa, "refund", async () => ({ status: "PENDING", chapa_reference: "REF1" }));
  const notify = mock.method(Notification, "insertMany", async () => []);
  await call(event);
  await call(event);
  assert.strictEqual(refund.mock.callCount(), 1);
  assert.strictEqual(notify.mock.callCount(), 0);
});

test("an old unpaid order is cancelled and its stock returned", async () => {
  mock.method(Order, "find", async () => [order({ paymentAttempts: [] })]);
  mock.method(Order, "findOneAndUpdate", async () => order({ status: "cancelled" }));
  const stock = mock.method(Product, "updateOne", async () => ({}));
  assert.strictEqual(await expireOrders(), 1);
  assert.deepStrictEqual(stock.mock.calls[0].arguments[1], { $inc: { stock: 2 } });
});

test("expiry leaves open checkouts, paid orders and unverifiable orders alone", async () => {
  const update = mock.method(Order, "findOneAndUpdate", async () => order({ status: "paid" }));
  const find = mock.method(Order, "find", async () => [order({ paymentAttempts: [{ reference: "BN1", expiresAt: new Date(Date.now() + 60000) }] })]);
  assert.strictEqual(await expireOrders(), 0);
  assert.strictEqual(update.mock.callCount(), 0);

  find.mock.mockImplementation(async () => [order()]);
  mock.method(chapa, "verify", async () => { throw new Error("Chapa is down"); });
  assert.strictEqual(await expireOrders(), 0);
  assert.strictEqual(update.mock.callCount(), 0);

  mock.method(chapa, "verify", async () => paid);
  assert.strictEqual(await expireOrders(), 0);
  assert.strictEqual(update.mock.calls[0].arguments[1].status, "paid");
  assert.strictEqual(update.mock.callCount(), 1);
});

test("ORDER_EXPIRY_HOURS=0 turns expiry off", async () => {
  process.env.ORDER_EXPIRY_HOURS = "0";
  const find = mock.method(Order, "find", async () => []);
  await expireOrders();
  assert.strictEqual(find.mock.callCount(), 0);
});

test("a deleted product is removed from the cart", async () => {
  const cart = { items: [{ product: null }, { product: { price: 5 } }], save: mock.fn(async () => {}) };
  mock.method(Cart, "findOne", () => ({ populate: async () => cart }));
  const res = reply();
  await getCart({ user: { id: "u1" } }, res);
  assert.strictEqual(res.body.items.length, 1);
  assert.strictEqual(cart.save.mock.callCount(), 1);
});
