const test = require("node:test");
const assert = require("node:assert");
const { cleanAddress } = require("../utils/address");
const { browseOptions } = require("../utils/browse");

const good = { fullName: " Abebe ", phone: "0911000000", city: "Addis Ababa", subcity: "Bole", address: "Woreda 3" };

test("addresses are trimmed and validated", () => {
  assert.equal(cleanAddress(good).fullName, "Abebe");
  assert.equal(cleanAddress({ ...good, subcity: "Nowhere" }), null);
  assert.equal(cleanAddress({ ...good, phone: { $gt: "" } }), null);
});

test("browse options are limited to safe values", () => {
  const o = browseOptions({ page: "-2", limit: "1000", sort: "constructor", minPrice: "10", category: { $ne: "" } });
  assert.equal(o.page, 1);
  assert.equal(o.limit, 48);
  assert.deepEqual(o.sort, { createdAt: -1, _id: 1 });
  assert.deepEqual(o.filter.price, { $gte: 10 });
  assert.equal(o.filter.category, undefined);
  assert.equal(browseOptions({ category: "home (" }).filter.category.$regex, "^home \\(");
});
