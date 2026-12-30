const Delivery = require("../models/Delivery");
const Return = require("../models/Return");
const User = require("../models/user");
const Notification = require("../models/Notification");
const mailer = require("./mailer");
const { notifyAdmins } = require("./admins");

const ACCEPT_MINUTES = 30;
const STALL_MINUTES = 30;
const DROPOFF_HOURS = 24;

// Same zone first, then whoever has the fewest open jobs.
const pickDeliverer = (people, load, zone, declined = []) => people
  .filter((p) => !declined.some((d) => String(d) === String(p._id)))
  .sort((a, b) => (b.zone === zone) - (a.zone === zone) || (load[a._id] || 0) - (load[b._id] || 0))[0];

const tellDeliverer = async (person, job) => {
  const message = `New delivery job${job.zone ? ` in ${job.zone}` : ""}. Collect it within ${ACCEPT_MINUTES} minutes.`;
  try {
    await Notification.create({ user: person._id, type: "order", order: job.order, message });
    // Not awaited, so a slow mail server does not hold up other assignments.
    mailer.sendMail({ to: person.email, subject: "New BuyNest delivery job", text: `${message}\n\n${mailer.appUrl()}/deliverer` })
      .catch((error) => console.error("Deliverer email failed:", error.message));
  } catch (error) {
    console.error("Deliverer alert failed:", error.message);
  }
};

// A job nobody has taken is offered to everyone again, and the admin is told once.
const unstick = async (Jobs, job) => {
  if (Date.now() - (job.waitingSince || job.createdAt) < STALL_MINUTES * 60000) return;
  if (job.declinedBy?.length) {
    await Jobs.updateOne({ _id: job._id, status: "waiting" }, { declinedBy: [], waitingSince: new Date() });
    job.declinedBy = [];
  }
  const { modifiedCount } = await Jobs.updateOne(
    { _id: job._id, status: "waiting", stalledAlertedAt: null }, { stalledAlertedAt: new Date() });
  if (modifiedCount) {
    await notifyAdmins(`No deliverer has taken order ${String(job.order).slice(-8)} (${job.zone || "no zone"}).`, { order: job.order });
  }
};

const flagOverdue = async (Jobs) => {
  const overdue = await Jobs.find({ status: "picked_up", overdueAlertedAt: null,
    pickedUpAt: { $lt: new Date(Date.now() - DROPOFF_HOURS * 3600000) } });
  for (const job of overdue) {
    const { modifiedCount } = await Jobs.updateOne(
      { _id: job._id, status: "picked_up", overdueAlertedAt: null }, { overdueAlertedAt: new Date() });
    if (modifiedCount) {
      await notifyAdmins(`Order ${String(job.order).slice(-8)} was picked up over ${DROPOFF_HOURS} hours ago and is not delivered.`, { order: job.order });
    }
  }
};

const assignKind = async (Jobs, people, load) => {
  // Jobs not picked up in time go to someone else.
  const late = await Jobs.find({ status: "assigned", assignedAt: { $lt: new Date(Date.now() - ACCEPT_MINUTES * 60000) } });
  for (const d of late) {
    await Jobs.updateOne({ _id: d._id, status: "assigned" },
      { $set: { status: "waiting", waitingSince: new Date() }, $unset: { deliverer: 1 }, $addToSet: { declinedBy: d.deliverer } });
  }
  for (const d of await Jobs.find({ status: "waiting" }).sort({ createdAt: 1 })) {
    await unstick(Jobs, d);
    const person = pickDeliverer(people, load, d.zone, d.declinedBy);
    if (!person) continue;
    const { modifiedCount } = await Jobs.updateOne({ _id: d._id, status: "waiting" },
      { status: "assigned", deliverer: person._id, assignedAt: new Date() });
    if (!modifiedCount) continue;
    load[person._id] = (load[person._id] || 0) + 1;
    await tellDeliverer(person, d);
  }
};

// Deliveries to buyers, and returns back to sellers.
const assignWaiting = async () => {
  const kinds = [Delivery, Return];
  const people = await User.find({ role: "deliverer", isApproved: true, isBlocked: false, available: true }).lean();
  const load = {};
  for (const Jobs of kinds) {
    (await Jobs.find({ status: { $in: ["assigned", "picked_up"] } }).lean())
      .forEach((d) => { load[d.deliverer] = (load[d.deliverer] || 0) + 1; });
  }
  for (const Jobs of kinds) {
    await flagOverdue(Jobs);
    await assignKind(Jobs, people, load);
  }
};

const run = () => assignWaiting().catch((error) => console.error("Assignment failed:", error.message));
const startAssignment = () => setInterval(run, 60 * 1000).unref();

module.exports = { pickDeliverer, assignWaiting: run, startAssignment };
