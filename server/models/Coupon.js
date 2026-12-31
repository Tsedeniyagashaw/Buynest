const mongoose = require("mongoose");
const id = { type: mongoose.Schema.Types.ObjectId, ref: "User" };

// A seller's percentage discount on their own products. Each buyer can use it once.
const schema = new mongoose.Schema({
  code: { type: String, required: true, unique: true },
  seller: { ...id, required: true },
  percent: { type: Number, required: true, min: 1, max: 90 },
  expiresAt: { type: Date, required: true },
  maxUses: { type: Number, required: true, min: 1 },
  used: { type: Number, default: 0 },
  usedBy: [id],
  active: { type: Boolean, default: true },
}, { timestamps: true });

module.exports = mongoose.model("Coupon", schema);
