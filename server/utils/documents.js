const File = require("../models/File");

// Change these lists to ask for different documents.
const DOCUMENTS = {
  seller: { required: ["national_id", "trade_license", "tin_certificate"], optional: [] },
  deliverer: { required: ["national_id"], optional: ["driving_license"] },
};

const documentStatus = async (user) => {
  const rules = DOCUMENTS[user.role] || { required: [], optional: [] };
  const uploaded = (await File.find({ owner: user._id, kind: { $ne: "product" } }).select("kind").lean()).map((f) => f.kind);
  return { ...rules, uploaded, complete: rules.required.every((k) => uploaded.includes(k)) };
};

// The real type, read from the first bytes rather than trusted from the browser.
const sniff = (data) => {
  if (!Buffer.isBuffer(data) || data.length < 12) return null;
  const hex = data.subarray(0, 4).toString("hex");
  if (hex.startsWith("ffd8ff")) return "image/jpeg";
  if (hex === "89504e47") return "image/png";
  if (data.toString("latin1", 0, 4) === "RIFF" && data.toString("latin1", 8, 12) === "WEBP") return "image/webp";
  if (data.toString("latin1", 0, 5) === "%PDF-") return "application/pdf";
  return null;
};

module.exports = { DOCUMENTS, documentStatus, sniff };
