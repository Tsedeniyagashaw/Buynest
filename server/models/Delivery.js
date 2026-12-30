const mongoose = require("mongoose");
const id = (ref) => ({ type: mongoose.Schema.Types.ObjectId, ref });

const schema = new mongoose.Schema({
  order: id("Order"), seller: id("User"), buyer: id("User"), deliverer: id("User"),
  declinedBy: [id("User")],
  zone: String,
  status: { type: String, enum: ["waiting", "assigned", "picked_up", "delivered"], default: "waiting" },
  pickupCode: String,
  dropoffCode: String,
  assignedAt: Date,
  waitingSince: Date,
  pickedUpAt: Date,
  stalledAlertedAt: Date,
  overdueAlertedAt: Date,
  recorded: Boolean,
}, { timestamps: true });
schema.index({ order: 1, seller: 1 }, { unique: true });

module.exports = mongoose.model("Delivery", schema);
