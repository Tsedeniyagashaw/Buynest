const User = require("../models/user");
const Notification = require("../models/Notification");

const notifyAdmins = async (message, { type = "order", order } = {}) => {
  const admins = await User.find({ role: "admin" });
  await Notification.insertMany(admins.map((a) => ({ user: a._id, type, message, order })));
  return admins;
};

module.exports = { notifyAdmins };
