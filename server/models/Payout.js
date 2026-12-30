const mongoose = require("mongoose");

const schema = new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
  amount: Number,
  account: { account_number: String, account_name: String },
  chapaReference: String,
  status: { type: String, enum: ["processing", "paid", "failed"], default: "processing" },
  attempts: { type: Number, default: 0 },
  note: String,
}, { timestamps: true });

module.exports = mongoose.model("Payout", schema);
