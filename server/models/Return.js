// A buyer's problem with one seller's part of an order, and the refund that follows.
const mongoose = require("mongoose");
const id = (ref) => ({ type: mongoose.Schema.Types.ObjectId, ref });

const schema = new mongoose.Schema({
  order: id("Order"), seller: id("User"), buyer: id("User"),
  reason: { type: String, enum: ["damaged", "wrong_item", "not_as_described", "changed_mind", "not_received", "not_shipped"] },
  details: String,
  note: String, // the seller's or admin's answer
  amount: Number,
  returnFee: Number,
  status: { type: String, enum: ["requested", "disputed", "waiting", "assigned", "picked_up", "refunding", "refunded", "rejected"] },
  respondBy: Date,

  // Collecting the item from the buyer, assigned like a normal delivery.
  deliverer: id("User"), declinedBy: [id("User")], zone: String,
  pickupCode: String, dropoffCode: String,
  assignedAt: Date, waitingSince: Date, pickedUpAt: Date, droppedAt: Date,
  stalledAlertedAt: Date, overdueAlertedAt: Date,

  // The money.
  applied: Boolean, // the order, stock and seller earning have been updated
  chapaReference: String,
  attempts: { type: Number, default: 0 },
  error: String,
  refundFailed: Boolean,
}, { timestamps: true });
schema.index({ order: 1, seller: 1 }, { unique: true });

module.exports = mongoose.model("Return", schema);
