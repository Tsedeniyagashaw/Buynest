const mongoose = require("mongoose");

// Uploaded product pictures (public) and identity documents (private).
const schema = new mongoose.Schema({
  owner: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
  kind: { type: String, enum: ["product", "national_id", "trade_license", "tin_certificate", "driving_license"], required: true },
  mime: String,
  data: Buffer,
}, { timestamps: true });
schema.index({ owner: 1, kind: 1 });

module.exports = mongoose.model("File", schema);
