const nodemailer = require("nodemailer");

const appUrl = () => process.env.CLIENT_URL || "http://localhost:5173";

async function sendMail({ to, subject, text, replyTo }) {
  const { SMTP_USER, SMTP_PASS, SMTP_HOST = "smtp.gmail.com", SMTP_PORT = 465 } = process.env;
  if (!SMTP_USER || !SMTP_PASS) {
    // Local development: print the email so its links can still be tested.
    if (process.env.NODE_ENV !== "production") console.log(`\n[email to ${to}] ${subject}\n${text}\n`);
    return;
  }
  const transport = nodemailer.createTransport({
    host: SMTP_HOST, port: Number(SMTP_PORT), secure: Number(SMTP_PORT) === 465,
    auth: { user: SMTP_USER, pass: SMTP_PASS },
  });
  await transport.sendMail({ from: `BuyNest <${SMTP_USER}>`, to, subject, text, replyTo });
}

module.exports = { sendMail, appUrl };
