const express = require("express");
const rateLimit = require("express-rate-limit");
const router = express.Router();

const { chatWithAI } = require("../controllers/aiController");

// Protect the free AI quota from being used up by one visitor.
const limiter = rateLimit({ windowMs: 60 * 1000, limit: 10, message: { message: "Too many messages. Please wait a minute." } });

router.post("/chat", limiter, chatWithAI);

module.exports = router;