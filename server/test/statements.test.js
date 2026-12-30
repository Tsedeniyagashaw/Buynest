const test = require("node:test");
const assert = require("node:assert");
const { lastMonth, summary } = require("../utils/statements");

test("last month follows Ethiopian time", () => {
  // 22:00 UTC on 31 December is already January in Ethiopia.
  assert.equal(lastMonth(new Date("2026-12-31T22:00:00Z")).key, "2026-12");
  assert.equal(lastMonth(new Date("2026-12-31T20:00:00Z")).key, "2026-11");
});

test("statement totals leave out refunded sales", () => {
  const text = summary("2026-12", [{ amount: 900, commission: 100 }, { amount: 0, commission: 0 }], [{ amount: 500 }]);
  assert.match(text, /Sales: 1, ETB 1000.00/);
  assert.match(text, /Commission: ETB 100.00/);
  assert.match(text, /Refunded sales: 1/);
  assert.match(text, /Paid out to you: ETB 500.00/);
});
