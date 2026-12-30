const { test, mock } = require("node:test");
const assert = require("node:assert");

const User = require("../models/user");
const { sniff } = require("../utils/documents");
const cloudinary = require("../utils/cloudinary");
const { unverified } = require("../utils/emailVerification");

test("the file type comes from its bytes, so a renamed web page is refused", () => {
  assert.strictEqual(sniff(Buffer.from("ffd8ffe000104a4649460001", "hex")), "image/jpeg");
  assert.strictEqual(sniff(Buffer.from("%PDF-1.7 ........")), "application/pdf");
  assert.strictEqual(sniff(Buffer.from("<script>alert(1)</script>")), null);
  assert.strictEqual(sniff(undefined), null);
});

test("nobody is blocked while email sending is not set up", async () => {
  mock.method(User, "exists", async () => true);
  delete process.env.SMTP_USER;
  assert.strictEqual(await unverified("u1"), false);
  process.env.SMTP_USER = "a";
  process.env.SMTP_PASS = "b";
  assert.strictEqual(await unverified("u1"), true);
  delete process.env.SMTP_USER;
  delete process.env.SMTP_PASS;
});

test("a Cloudinary upload is signed and returns the https address", async () => {
  process.env.CLOUDINARY_URL = "cloudinary://key:secret@demo";
  const sent = [];
  mock.method(global, "fetch", async (url, options) => {
    sent.push({ url, form: options.body });
    return { ok: true, json: async () => ({ secure_url: "https://res.cloudinary.com/demo/a.jpg" }) };
  });
  assert.strictEqual(await cloudinary.uploadImage(Buffer.from("x"), "image/jpeg"), "https://res.cloudinary.com/demo/a.jpg");
  delete process.env.CLOUDINARY_URL;
  assert.match(sent[0].url, /\/demo\/image\/upload$/);
  assert.match(sent[0].form.get("signature"), /^[0-9a-f]{40}$/);
});
