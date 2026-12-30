const crypto = require("crypto");
const express = require("express");
const rateLimit = require("express-rate-limit");
const Subscriber = require("../models/Subscriber");
const { sendMail } = require("../utils/mailer");

const router = express.Router();
const limiter = rateLimit({ windowMs: 15 * 60 * 1000, limit: 5, message: { message: "Too many requests. Try again later." } });

router.post("/", limiter, async (req, res) => {
  const email = typeof req.body?.email === "string" ? req.body.email.trim().toLowerCase() : "";
  if (email.length > 254 || !/^[^\s@,;<>]+@[^\s@,;<>]+\.[^\s@,;<>]+$/.test(email)) {
    return res.status(400).json({ message: "Enter a valid email address" });
  }
  try {
    const result = await Subscriber.updateOne(
      { email },
      { $setOnInsert: { email, token: crypto.randomBytes(24).toString("hex") } },
      { upsert: true }
    );
    if (result.upsertedCount) {
      const { token } = await Subscriber.findOne({ email });
      const api = process.env.API_URL || "http://localhost:5000";
      sendMail({ to: email, subject: "You’re subscribed to BuyNest",
        text: `Thanks for subscribing.\n\nUnsubscribe: ${api}/api/newsletter/unsubscribe/${token}` })
        .catch((e) => console.log("Email failed:", e.message));
    }
    res.json({ message: "You’re subscribed" });
  } catch (error) {
    console.log(error.message);
    res.status(500).json({ message: "Could not subscribe. Please try again." });
  }
});

router.get("/unsubscribe/:token", async (req, res) => {
  try {
    await Subscriber.deleteOne({ token: req.params.token });
    res.send("You’re unsubscribed from BuyNest emails.");
  } catch (error) {
    console.log(error.message);
    res.status(500).send("Could not unsubscribe. Please try again.");
  }
});

module.exports = router;
