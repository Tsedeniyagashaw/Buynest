const { test, mock } = require("node:test");
const assert = require("node:assert");
const Earning = require("../models/Earning");
const Payout = require("../models/Payout");
const User = require("../models/user");
const chapa = require("../utils/chapa");
const { send } = require("../utils/payouts");

test("earnings are freed only when the money certainly did not leave", async () => {
  mock.method(console, "error", () => {});
  const release = mock.method(Earning, "updateMany", async () => ({}));
  mock.method(Payout, "updateOne", async () => ({}));
  mock.method(User, "updateOne", async () => ({}));
  const fail = (status) => mock.method(chapa, "payout", async () => { throw Object.assign(new Error("x"), { status }); });

  fail(undefined); // a timeout: it may have been sent
  await send({ _id: "p1", amount: 500, attempts: 0 });
  assert.strictEqual(release.mock.callCount(), 0);

  fail(400); // refused outright
  await send({ _id: "p1", amount: 500, attempts: 0 });
  assert.strictEqual(release.mock.callCount(), 1);
});
