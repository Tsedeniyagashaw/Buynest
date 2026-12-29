const Groq = require("groq-sdk");

// A missing key must not stop the server; AI features fall back instead.
const groq = new Groq({ apiKey: process.env.GROQ_API_KEY || "missing" });
// Set GROQ_MODEL in server/.env if Groq retires this model.
const MODEL = process.env.GROQ_MODEL || "openai/gpt-oss-120b";

module.exports = { groq, MODEL };
