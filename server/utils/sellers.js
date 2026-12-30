const User = require("../models/user");

// Sellers whose products must not be shown or sold: blocked, or approval taken back.
const hiddenSellerIds = () =>
  User.find({ role: "seller", $or: [{ isBlocked: true }, { approvalRevoked: true }] }).distinct("_id");

module.exports = { hiddenSellerIds };
