const crypto = require("crypto");
const User = require("../models/user");
const mailer = require("./mailer");

const hash = (token) => crypto.createHash("sha256").update(token).digest("hex");

// Without real email there is no way to confirm an address, so nothing is blocked.
const isRequired = () => Boolean(process.env.SMTP_USER && process.env.SMTP_PASS);

const sendVerification = async (user) => {
  const token = crypto.randomBytes(32).toString("hex");
  await User.updateOne({ _id: user._id },
    { verifyTokenHash: hash(token), verifyTokenExpires: Date.now() + 48 * 3600000 });
  // Not awaited: a slow mail server must not hold up signing up.
  mailer.sendMail({ to: user.email, subject: "Confirm your BuyNest email",
    text: `Confirm your email within 48 hours:\n${mailer.appUrl()}/verify-email/${token}` })
    .catch((error) => console.error("Verification email failed:", error.message));
};

// Accounts made before this feature have no value and count as confirmed.
const unverified = async (userId) =>
  isRequired() && Boolean(await User.exists({ _id: userId, emailVerified: false }));

const confirm = (token) => User.findOneAndUpdate(
  { verifyTokenHash: hash(token), verifyTokenExpires: { $gt: new Date() } },
  { $set: { emailVerified: true }, $unset: { verifyTokenHash: 1, verifyTokenExpires: 1 } });

module.exports = { isRequired, sendVerification, unverified, confirm };
