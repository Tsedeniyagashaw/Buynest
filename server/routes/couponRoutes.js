const router = require("express").Router();
const rateLimit = require("express-rate-limit");
const Coupon = require("../models/Coupon");
const Cart = require("../models/Cart");
const { protect } = require("../middleware/authMiddleware");
const { authorizeRoles } = require("../middleware/roleMiddleware");
const { normalize, problem, applyCoupon } = require("../utils/coupons");

const seller = [protect, authorizeRoles("seller")];
const handle = (fn) => async (req, res) => {
  try {
    await fn(req, res);
  } catch (error) {
    if (error.code === 11000) return res.status(400).json({ message: "That code is taken. Choose another." });
    console.error("COUPON ERROR:", error.message);
    res.status(500).json({ message: "Something went wrong with the coupon" });
  }
};

router.get("/", seller, handle(async (req, res) => {
  res.json(await Coupon.find({ seller: req.user.id }).select("-usedBy").sort({ createdAt: -1 }));
}));

router.post("/", seller, handle(async (req, res) => {
  const code = normalize(req.body?.code);
  const percent = Number(req.body?.percent);
  const maxUses = Number(req.body?.maxUses);
  // A date such as 2027-01-31 lasts until the end of that day in Ethiopia.
  const expiresAt = new Date(`${req.body?.expiresAt}T23:59:59+03:00`);
  if (!/^[A-Z0-9]{4,20}$/.test(code)) return res.status(400).json({ message: "Use 4 to 20 letters or numbers for the code" });
  if (!Number.isInteger(percent) || percent < 1 || percent > 90) return res.status(400).json({ message: "The discount must be 1 to 90 percent" });
  if (!Number.isInteger(maxUses) || maxUses < 1) return res.status(400).json({ message: "Allow at least one use" });
  if (!(expiresAt > new Date())) return res.status(400).json({ message: "Choose an end date that has not passed" });
  await Coupon.create({ code, percent, maxUses, expiresAt, seller: req.user.id });
  res.status(201).json({ message: "Coupon created" });
}));

router.put("/:id", seller, handle(async (req, res) => {
  const coupon = await Coupon.findOneAndUpdate(
    { _id: req.params.id, seller: req.user.id }, { active: req.body?.active === true }, { returnDocument: "after" });
  if (!coupon) return res.status(404).json({ message: "Coupon not found" });
  res.json({ active: coupon.active });
}));

// What the code would take off the buyer's cart. Ordering checks it again.
const limiter = rateLimit({ windowMs: 15 * 60 * 1000, limit: 20, message: { message: "Too many tries. Try again later." } });
router.post("/preview", protect, limiter, handle(async (req, res) => {
  const coupon = await Coupon.findOne({ code: normalize(req.body?.code) });
  const error = problem(coupon, req.user.id);
  if (error) return res.status(400).json({ message: error });
  const cart = await Cart.findOne({ user: req.user.id }).populate("items.product", "price seller");
  const items = (cart?.items || []).filter((i) => i.product)
    .map((i) => ({ price: i.product.price, seller: i.product.seller, quantity: i.quantity }));
  const { discount } = applyCoupon(items, coupon);
  if (!discount) return res.status(400).json({ message: "That coupon does not apply to anything in your cart" });
  res.json({ code: coupon.code, discount });
}));

module.exports = router;
