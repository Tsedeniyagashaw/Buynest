const test = require("node:test");
const assert = require("node:assert");
const { alertFor } = require("../utils/stockAlerts");

test("alerts when stock becomes low or sells out, once", () => {
  assert.match(alertFor("Mug", 5, 1), /running low/);
  assert.match(alertFor("Mug", 0, 2), /sold out/);
  assert.equal(alertFor("Mug", 4, 1), null);
  assert.equal(alertFor("Mug", 6, 1), null);
});
