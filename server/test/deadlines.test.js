const { test, beforeEach, mock } = require("node:test");
const assert = require("node:assert");

const Order = require("../models/Order");
const Delivery = require("../models/Delivery");
const User = require("../models/user");
const Product = require("../models/Product");
const Notification = require("../models/Notification");
const Feedback = require("../models/Feedback");
const Return = require("../models/Return");
const mailer = require("../utils/mailer");
const emails = require("../utils/orderEmails");
const chapa = require("../utils/chapa");
const { processShipDeadlines } = require("../utils/shipDeadlines");
const { assignWaiting } = require("../utils/assign");
const { submit } = require("../routes/contactRoutes");

const now = new Date("2026-12-30T12:00:00Z");
const hoursAgo = (h) => new Date(now - h * 3600000);
const order = (changes) => ({ _id: "order0001", status: "paid", paidAt: hoursAgo(50), shipReminderAt: hoursAgo(25),
  orderItems: [{ product: "p1", seller: "s1", name: "Cup", quantity: 1 }], ...changes });
const twoSellers = [{ seller: "s1", name: "Cup" }, { seller: "s2", name: "Pen" }];
let orders, jobs, notes, cancelled, jobUpdates, people;

beforeEach(() => {
  mock.restoreAll();
  orders = []; jobs = []; notes = []; cancelled = []; jobUpdates = []; people = [];
  mock.method(console, "error", () => {});
  mock.method(mailer, "sendMail", async () => {});
  mock.method(emails, "emailBuyer", () => {});
  mock.method(chapa, "isEnabled", () => false);
  mock.method(Order, "find", async () => orders);
  mock.method(Order, "updateOne", async () => ({ modifiedCount: 1 }));
  mock.method(Order, "findOneAndUpdate", async (filter) => { cancelled.push(filter); return order({ status: "cancelled" }); });
  mock.method(Product, "updateOne", async () => ({}));
  mock.method(User, "find", (query) => {
    const list = query.role === "deliverer" ? people : [{ _id: "admin1", email: "a@x.com" }];
    return Object.assign(Promise.resolve(list), { lean: async () => list });
  });
  mock.method(Notification, "insertMany", async (rows) => { notes.push(...rows); });
  mock.method(Notification, "create", async (row) => { notes.push(row); });
  mock.method(Delivery, "find", (query) => {
    const list = jobs.filter((j) => !query.status || (query.status.$in || [query.status]).includes(j.status))
      .filter((j) => !query.assignedAt);
    return Object.assign(Promise.resolve(list), { sort: async () => list, lean: async () => list });
  });
  mock.method(Delivery, "updateOne", async (filter, update) => { jobUpdates.push(update); return { modifiedCount: 1 }; });
  mock.method(Delivery, "deleteMany", async () => ({}));
  mock.method(Return, "find", () => Object.assign(Promise.resolve([]), { sort: async () => [], lean: async () => [] }));
});

test("a late seller is reminded before anything is cancelled, even on an old order", async () => {
  orders = [order({ paidAt: hoursAgo(500), shipReminderAt: undefined })];
  await processShipDeadlines(now);
  assert.strictEqual(cancelled.length, 0);
  assert.strictEqual(notes[0].user, "s1");
});

test("an order nobody acted on is cancelled after the deadline", async () => {
  orders = [order()];
  await processShipDeadlines(now);
  assert.strictEqual(cancelled.length, 1);
  assert.strictEqual(emails.emailBuyer.mock.callCount(), 1);
});

test("nothing is cancelled before the deadline", async () => {
  orders = [order({ paidAt: hoursAgo(30), shipReminderAt: hoursAgo(5) })];
  await processShipDeadlines(now);
  assert.strictEqual(cancelled.length, 0);
});

test("a job everyone missed is offered again, assigned, and both are told", async () => {
  jobs = [{ _id: "j1", order: "order0001", status: "waiting", declinedBy: ["d1"], createdAt: new Date(Date.now() - 3600000) }];
  people = [{ _id: "d1", email: "d@x.com" }];
  await assignWaiting();
  assert.ok(jobUpdates.some((u) => u.status === "assigned"));
  assert.deepStrictEqual(notes.map((n) => n.user), ["admin1", "d1"]);
});

test("a contact message is saved and sent to the admin", async () => {
  const saved = [];
  mock.method(Feedback, "create", async (row) => { saved.push(row); });
  const res = { status(code) { this.code = code; return this; }, json() {} };
  await submit({ body: { name: "Sam", email: "sam@x.com", subject: "Hi", message: "Hello" } }, res);
  assert.strictEqual(res.code, 201);
  assert.strictEqual(saved[0].guest.email, "sam@x.com");
  assert.strictEqual(mailer.sendMail.mock.calls[0].arguments[0].replyTo, "sam@x.com");
  assert.strictEqual(new Feedback(saved[0]).validateSync(), undefined);
});
