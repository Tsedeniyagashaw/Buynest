const router = require("express").Router();
const Payout = require("../models/Payout");
const User = require("../models/user");
const { protect } = require("../middleware/authMiddleware");
const { authorizeRoles } = require("../middleware/roleMiddleware");
const chapa = require("../utils/chapa");
const mailer = require("../utils/mailer");

const handle = (work) => async (req, res) => {
  try {
    await work(req, res);
  } catch (error) {
    console.error("Payout error:", error.message);
    res.status(500).json({ message: "Something went wrong. Please try again." });
  }
};
const earners = [protect, authorizeRoles("seller", "deliverer")];

router.get("/", protect, authorizeRoles("seller", "deliverer", "admin"), handle(async (req, res) => {
  const admin = req.user.role === "admin";
  const list = await Payout.find(admin ? {} : { user: req.user.id }).sort({ createdAt: -1 }).limit(50)
    .populate("user", "firstName lastName");
  const me = await User.findById(req.user.id).select("payout");
  res.json({ list, method: me.payout?.account ? me.payout : null });
}));

router.put("/method", earners, handle(async (req, res) => {
  const account = chapa.internationalPhone(req.body.account)?.slice(1);
  const name = String(req.body.name || "").trim().slice(0, 100);
  if (!account || !name) return res.status(400).json({ message: "Enter a telebirr number and the account holder's name" });
  const user = await User.findByIdAndUpdate(req.user.id, { payout: { account, name, paused: false } });
  // Warns the owner in case someone else changed where the money goes.
  mailer.sendMail({ to: user.email, subject: "Your BuyNest payout number changed",
    text: `Payouts now go to ${account} (${name}). If this was not you, change your password now.` })
    .catch((error) => console.error("Email failed:", error.message));
  res.json({ message: "Saved" });
}));

router.post("/:id/retry", protect, authorizeRoles("admin"), handle(async (req, res) => {
  const { modifiedCount } = await Payout.updateOne(
    { _id: req.params.id, status: "failed", attempts: { $gte: 5 } }, { status: "processing", attempts: 0 });
  res.status(modifiedCount ? 200 : 400).json({ message: modifiedCount ? "Will retry" : "This payout cannot be retried" });
}));

module.exports = router;
