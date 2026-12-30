const mongoose = require("mongoose");
const id = (ref) => ({ type: mongoose.Schema.Types.ObjectId, ref });

const schema = new mongoose.Schema({
  user: id("User"), order: id("Order"),
  kind: { type: String, enum: ["sale", "delivery", "return"] },
  held: Boolean, // frozen while a return or dispute is open
  payout: { type: mongoose.Schema.Types.ObjectId, ref: "Payout" },
  amount: Number, commission: Number, availableAt: Date,
}, { timestamps: true });
schema.index({ order: 1, user: 1, kind: 1 }, { unique: true });

module.exports = mongoose.model("Earning", schema);
