// Sends available earnings to telebirr through Chapa, then checks until there is a final answer.
const Earning = require("../models/Earning");
const Payout = require("../models/Payout");
const User = require("../models/user");
const Notification = require("../models/Notification");
const chapa = require("./chapa");

const MAX_ATTEMPTS = 5;
const minimum = () => Number(process.env.MIN_PAYOUT || 100);

const tellAdmins = async (message) => {
  const admins = await User.find({ role: "admin" });
  await Notification.insertMany(admins.map((a) => ({ user: a._id, type: "order", message })));
};

const release = (payout) => Earning.updateMany({ payout: payout._id }, { $unset: { payout: 1 } });

// The money certainly did not leave: free the earnings and wait for the person to fix their details.
const reject = async (payout, note) => {
  await release(payout);
  await Payout.updateOne({ _id: payout._id }, { status: "failed", note });
  await User.updateOne({ _id: payout.user }, { "payout.paused": true });
};

const send = async (payout) => {
  if (!payout.amount) {
    const rows = await Earning.find({ payout: payout._id });
    const amount = Math.round(rows.reduce((s, r) => s + r.amount, 0) * 100) / 100;
    if (amount < minimum()) {
      await release(payout);
      return Payout.deleteOne({ _id: payout._id });
    }
    payout.amount = amount;
    await Payout.updateOne({ _id: payout._id }, { amount });
  }
  try {
    const result = payout.chapaReference
      ? await chapa.verifyPayout(payout.chapaReference)
      : await chapa.payout({ reference: `PO${String(payout._id).slice(-18)}`, amount: payout.amount, account: payout.account });
    const status = String(result.status).toUpperCase();
    if (status === "SUCCESS") return Payout.updateOne({ _id: payout._id }, { status: "paid", note: "" });
    if (status === "FAILED" || status === "REVERSED") return reject(payout, `Chapa: ${status}`);
    if (status !== "PENDING" && payout.note !== status) await tellAdmins(`Payout of ETB ${payout.amount} needs action in Chapa: ${status}`);
    await Payout.updateOne({ _id: payout._id },
      { chapaReference: result.chapa_reference || payout.chapaReference, note: status });
  } catch (error) {
    console.error(`Payout ${payout._id} failed:`, error.message);
    if (payout.chapaReference) return; // accepted earlier, so only check again
    if (error.status === 400) return reject(payout, error.message);
    // It may or may not have been sent, so the earnings stay locked to this payout.
    const attempts = (payout.attempts || 0) + 1;
    const failed = attempts >= MAX_ATTEMPTS;
    await Payout.updateOne({ _id: payout._id }, { attempts, note: error.message, ...(failed && { status: "failed" }) });
    if (failed) await tellAdmins(`Payout of ETB ${payout.amount} failed: ${error.message}. Check Chapa, then retry on the Earnings page.`);
  }
};

let running = false;
const processPayouts = async () => {
  if (running || !chapa.isEnabled()) return;
  running = true;
  try {
    const due = await Earning.find({ payout: null, held: { $ne: true }, availableAt: { $lte: new Date() } }).distinct("user");
    const people = await User.find({ _id: { $in: due }, isBlocked: false, "payout.account": { $exists: true }, "payout.paused": { $ne: true } });
    for (const person of people) {
      // One payout at a time for each person.
      if (await Payout.exists({ user: person._id, status: "processing" })) continue;
      const payout = await Payout.create({ user: person._id,
        account: { account_number: person.payout.account, account_name: person.payout.name } });
      await Earning.updateMany({ user: person._id, payout: null, held: { $ne: true }, availableAt: { $lte: new Date() } }, { payout: payout._id });
    }
    for (const payout of await Payout.find({ status: "processing" })) await send(payout);
  } finally {
    running = false;
  }
};

const startPayouts = () => {
  const run = () => processPayouts().catch((error) => console.error("Payouts failed:", error.message));
  run();
  setInterval(run, 10 * 60 * 1000).unref();
};

module.exports = { send, processPayouts, startPayouts };
