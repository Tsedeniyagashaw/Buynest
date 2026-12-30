const crypto = require("crypto");

// Chapa API v2 (https://docs.chapa.global), test mode only.
const BASE_URL = "https://api.chapa.global/v2";

const key = () => (process.env.CHAPA_SECRET_KEY || "").trim();
const isEnabled = () => Boolean(key());

const request = async (path, options = {}) => {
  // This is a demo shop, so a live key is refused to make sure no real money moves.
  if (!key().startsWith("CHAPA_TEST")) {
    throw new Error("CHAPA_SECRET_KEY must be a test private key (it starts with CHAPA_TEST)");
  }
  const res = await fetch(`${BASE_URL}${path}`, {
    ...options,
    headers: { Authorization: `Bearer ${key()}`, "Content-Type": "application/json", ...options.headers },
    signal: AbortSignal.timeout(15000),
  });
  const body = await res.json().catch(() => null);
  if (!res.ok || body?.status !== "success") {
    const error = new Error(`Chapa ${res.status}: ${body?.message || "unexpected response"}`);
    error.status = res.status;
    throw error;
  }
  return body.data;
};

// Ethiopian numbers in the +251 form Chapa asks for. Anything else is left out.
const internationalPhone = (phone = "") => {
  const match = String(phone).replace(/[\s-]/g, "").match(/^(?:\+?251|0)?([79]\d{8})$/);
  return match ? `+251${match[1]}` : undefined;
};

const returnUrl = () => {
  const client = (process.env.CLIENT_URL || "").replace(/\/$/, "");
  return process.env.CHAPA_RETURN_URL || (client.startsWith("https://") ? `${client}/orders` : "");
};

const startCheckout = ({ reference, amount, customer, orderId }) => {
  const client = process.env.CLIENT_URL || "";
  return request("/payments/hosted", {
    method: "POST",
    headers: { "Idempotency-Key": reference },
    body: JSON.stringify({
      amount: Math.round(amount * 100), // Chapa counts in cents
      currency: "ETB",
      merchant_reference: reference,
      customer: { ...customer, phone_number: internationalPhone(customer.phone_number) },
      // Chapa only accepts an HTTPS return address, so it is left out on localhost.
      ...(returnUrl() && { return_url: returnUrl() }),
      meta: { order_id: orderId },
    }),
  });
};

const verify = (reference) => request(`/payments/${encodeURIComponent(reference)}/verify`);

// Refunds everything, or only `amount` birr. The key makes a repeated request harmless.
const refund = (paymentReference, { amount, key: part = "" } = {}) => {
  const id = crypto.createHash("sha256").update(paymentReference + part).digest("hex").slice(0, 18);
  return request("/refunds", {
    method: "POST",
    headers: { "Idempotency-Key": `refund-${id}` },
    body: JSON.stringify({ payment_reference: paymentReference, merchant_reference: `RF${id}`,
      ...(amount && { amount: Math.round(amount * 100) }) }),
  });
};

const verifyRefund = (reference) => request(`/refunds/${encodeURIComponent(reference)}/verify`);

const payout = ({ reference, amount, account }) => request("/payouts", {
  method: "POST",
  headers: { "Idempotency-Key": reference },
  body: JSON.stringify({
    amount: Math.round(amount * 100), currency: "ETB", merchant_reference: reference, reason: "BuyNest earnings",
    account: { account_number: account.account_number, account_name: account.account_name, bank_slug: "telebirr" },
  }),
});

const verifyPayout = (reference) => request(`/payouts/${encodeURIComponent(reference)}/verify`);

module.exports = { payout, verifyPayout, refund, verifyRefund, returnUrl, isEnabled, startCheckout, verify, internationalPhone };
