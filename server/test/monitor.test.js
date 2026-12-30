const { test, mock } = require("node:test");
const assert = require("node:assert");
const Order = require("../models/Order");
const { markRefunded } = require("../controllers/monitorController");

test("only payments not yet refunded are marked", async () => {
  mock.method(Order, "findById", async () => ({ _id: "o1", extraPayments: ["A", "B"], refundedPayments: ["A"] }));
  const update = mock.method(Order, "updateOne", async () => ({}));
  await markRefunded({ params: { id: "o1" } }, { json: () => {} });
  assert.deepStrictEqual(update.mock.calls[0].arguments[1], { $addToSet: { refundedPayments: { $each: ["B"] } } });
});
