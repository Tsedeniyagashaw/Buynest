const router = require("express").Router();
const rateLimit = require("express-rate-limit");
const Feedback = require("../models/Feedback");
const mailer = require("../utils/mailer");
const { notifyAdmins } = require("../utils/admins");

const limiter = rateLimit({ windowMs: 15 * 60 * 1000, limit: 5, message: { message: "Too many messages. Try again later." } });
const limits = { name: 100, email: 254, subject: 150, message: 2000 };

const submit = async (req, res) => {
  const form = {};
  for (const [field, max] of Object.entries(limits)) {
    const value = typeof req.body?.[field] === "string" ? req.body[field].trim() : "";
    if (!value || value.length > max) return res.status(400).json({ message: `Enter a ${field} of up to ${max} characters` });
    form[field] = value;
  }
  if (!/^[^\s@,;<>]+@[^\s@,;<>]+\.[^\s@,;<>]+$/.test(form.email)) {
    return res.status(400).json({ message: "Enter a valid email address" });
  }
  try {
    await Feedback.create({ type: "Question", subject: form.subject, message: form.message,
      guest: { name: form.name, email: form.email } });
  } catch (error) {
    console.error("Contact error:", error.message);
    return res.status(500).json({ message: "Could not send your message. Please try again." });
  }
  res.status(201).json({ message: "Message sent" });

  // The message is saved, so a failed alert must not fail the request.
  try {
    const admins = await notifyAdmins(`${form.name} sent a message from the contact page.`, { type: "feedback" });
    await Promise.all(admins.map((a) => mailer.sendMail({ to: a.email, replyTo: form.email,
      subject: `Contact form: ${form.subject}`, text: `From ${form.name} <${form.email}>\n\n${form.message}` })));
  } catch (error) {
    console.error("Contact alert failed:", error.message);
  }
};

router.post("/", limiter, submit);

module.exports = router;
module.exports.submit = submit;
