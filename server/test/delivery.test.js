const { test } = require("node:test");
const assert = require("node:assert");
const { pickDeliverer } = require("../utils/assign");

test("assignment prefers the same zone, then the lightest load, and skips those who missed it", () => {
  const people = [{ _id: "a", zone: "Bole" }, { _id: "b", zone: "Bole" }, { _id: "c", zone: "Yeka" }];
  assert.strictEqual(pickDeliverer(people, { a: 2 }, "Bole")._id, "b");
  assert.strictEqual(pickDeliverer(people, {}, "Yeka")._id, "c");
  assert.strictEqual(pickDeliverer(people, {}, "Bole", ["a", "b"])._id, "c");
});
