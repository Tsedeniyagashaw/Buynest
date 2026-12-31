const { test } = require("node:test");
const assert = require("node:assert");
const { isStrongPassword } = require("../utils/password");

test("only strong passwords pass", () => {
  assert.ok(isStrongPassword("Buynest2026"));
  for (const weak of ["Ab1", "alllowercase1", "ALLUPPERCASE1", "NoNumbersHere", undefined]) assert.ok(!isStrongPassword(weak));
});
