const router = require("express").Router();
const User = require("../models/user");
const { protect } = require("../middleware/authMiddleware");
const { cleanAddress } = require("../utils/address");

const MAX = 5;
const invalid = "Enter your full name, phone number, city, sub-city and delivery address";

// Loads the user, applies the change and returns the saved list.
const change = (apply) => async (req, res) => {
  try {
    const user = await User.findById(req.user.id);
    const error = apply(user.addresses, req);
    if (error) return res.status(error[0]).json({ message: error[1] });
    if (user.addresses.length && !user.addresses.some((a) => a.isDefault)) user.addresses[0].isDefault = true;
    await user.save();
    res.json(user.addresses);
  } catch (error) {
    console.error("ADDRESS ERROR:", error.message);
    res.status(500).json({ message: "Could not save the address" });
  }
};
const missing = [404, "Address not found"];

router.use(protect);

router.get("/", change(() => null));

router.post("/", change((list, req) => {
  const address = cleanAddress(req.body);
  if (!address) return [400, invalid];
  if (list.length >= MAX) return [400, `You can save up to ${MAX} addresses`];
  list.push(address);
}));

router.put("/:id", change((list, req) => {
  const saved = list.id(req.params.id);
  if (!saved) return missing;
  const address = cleanAddress(req.body);
  if (!address) return [400, invalid];
  saved.set(address);
}));

router.put("/:id/default", change((list, req) => {
  if (!list.id(req.params.id)) return missing;
  list.forEach((a) => { a.isDefault = String(a._id) === req.params.id; });
}));

router.delete("/:id", change((list, req) => {
  if (!list.id(req.params.id)) return missing;
  list.pull(req.params.id);
}));

module.exports = router;
