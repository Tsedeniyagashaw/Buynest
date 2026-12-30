const test = require("node:test");
const assert = require("node:assert");
const { OAuth2Client } = require("google-auth-library");
const User = require("../models/user");
const Notification = require("../models/Notification");
const { googleLogin } = require("../controllers/authController");

const call = async (body) => {
  const res = { status(code) { this.code = code; return this; }, json(data) { this.data = data; } };
  await googleLogin({ body }, res);
  return res;
};

test("Google sign-up respects the role and needs a phone for sellers", async (t) => {
  process.env.JWT_SECRET = "test";
  t.mock.method(OAuth2Client.prototype, "verifyIdToken", async () =>
    ({ getPayload: () => ({ email: "a@b.com", email_verified: true, given_name: "Abebe", sub: "1" }) }));
  let existing = null;
  t.mock.method(User, "findOne", async () => existing);
  t.mock.method(User, "find", async () => []);
  t.mock.method(Notification, "create", async () => {});
  const create = t.mock.method(User, "create", async (values) => ({ _id: "u1", ...values }));
  t.mock.method(console, "log", () => {});

  assert.equal((await call({ credential: "x", role: "seller" })).code, 400);
  assert.equal(create.mock.callCount(), 0);
  assert.equal((await call({ credential: "x", role: "seller", phoneNumber: "0911000000" })).data.user.role, "seller");
  assert.equal((await call({ credential: "x", role: "admin" })).data.user.role, "buyer");
  existing = { _id: "u2", role: "buyer" };
  assert.equal((await call({ credential: "x", role: "seller" })).data.user.role, "buyer");
});
