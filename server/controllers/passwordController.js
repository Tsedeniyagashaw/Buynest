const { isStrongPassword, PASSWORD_MESSAGE } = require("../utils/password");
const crypto = require("crypto");
const bcrypt = require("bcryptjs");
const User = require("../models/user");
const { sendMail, appUrl } = require("../utils/mailer");

const hash = (token) => crypto.createHash("sha256").update(token).digest("hex");

const forgotPassword = async (req, res) => {
  const { email } = req.body || {};
  if (typeof email !== "string" || !email) return res.status(400).json({ message: "Enter your email" });
  try {
    const user = await User.findOne({ email: email.trim() });
    if (user) {
      const token = crypto.randomBytes(32).toString("hex");
      await User.updateOne({ _id: user._id }, { resetTokenHash: hash(token), resetTokenExpires: Date.now() + 30 * 60 * 1000 });
      // Not awaited, so the response time does not reveal whether the account exists.
      sendMail({ to: user.email, subject: "Reset your BuyNest password",
        text: `Set a new password within 30 minutes:\n${appUrl()}/reset-password/${token}\n\nIf you didn’t ask for this, ignore this email.` })
        .catch((e) => console.log("Email failed:", e.message));
    }
    res.json({ message: "If that email has an account, a reset link is on its way." });
  } catch (error) {
    console.log(error.message);
    res.status(500).json({ message: "Something went wrong. Please try again." });
  }
};

const resetPassword = async (req, res) => {
  const { token, password } = req.body || {};
  if (typeof token !== "string" || !isStrongPassword(password)) {
    return res.status(400).json({ message: PASSWORD_MESSAGE });
  }
  try {
    // One atomic update, so a link works only once.
    const user = await User.findOneAndUpdate(
      { resetTokenHash: hash(token), resetTokenExpires: { $gt: new Date() } },
      { $set: { password: await bcrypt.hash(password, 10), emailVerified: true }, $unset: { resetTokenHash: 1, resetTokenExpires: 1 } }
    );
    if (!user) return res.status(400).json({ message: "This link has expired. Request a new one." });
    res.json({ message: "Password updated. You can log in now." });
  } catch (error) {
    console.log(error.message);
    res.status(500).json({ message: "Something went wrong. Please try again." });
  }
};

module.exports = { forgotPassword, resetPassword };
