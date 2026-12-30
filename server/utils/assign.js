const Delivery = require("../models/Delivery");
const User = require("../models/user");

const ACCEPT_MINUTES = 30;

// Same zone first, then whoever has the fewest open jobs.
const pickDeliverer = (people, load, zone, declined = []) => people
  .filter((p) => !declined.some((d) => String(d) === String(p._id)))
  .sort((a, b) => (b.zone === zone) - (a.zone === zone) || (load[a._id] || 0) - (load[b._id] || 0))[0];

const assignWaiting = async () => {
  // Jobs not picked up in time go to someone else.
  const late = await Delivery.find({ status: "assigned", assignedAt: { $lt: new Date(Date.now() - ACCEPT_MINUTES * 60000) } });
  for (const d of late) {
    await Delivery.updateOne({ _id: d._id, status: "assigned" },
      { $set: { status: "waiting" }, $unset: { deliverer: 1 }, $addToSet: { declinedBy: d.deliverer } });
  }
  const waiting = await Delivery.find({ status: "waiting" }).sort({ createdAt: 1 });
  if (!waiting.length) return;
  const people = await User.find({ role: "deliverer", isApproved: true, isBlocked: false, available: true }).lean();
  const open = await Delivery.find({ status: { $in: ["assigned", "picked_up"] } }).lean();
  const load = {};
  open.forEach((d) => { load[d.deliverer] = (load[d.deliverer] || 0) + 1; });
  for (const d of waiting) {
    const person = pickDeliverer(people, load, d.zone, d.declinedBy);
    if (!person) continue;
    const { modifiedCount } = await Delivery.updateOne({ _id: d._id, status: "waiting" },
      { status: "assigned", deliverer: person._id, assignedAt: new Date() });
    if (modifiedCount) load[person._id] = (load[person._id] || 0) + 1;
  }
};

const run = () => assignWaiting().catch((error) => console.error("Assignment failed:", error.message));
const startAssignment = () => setInterval(run, 60 * 1000).unref();

module.exports = { pickDeliverer, assignWaiting: run, startAssignment };
