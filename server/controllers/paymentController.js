const crypto = require("crypto");
const Order = require("../models/Order");
const User = require("../models/user");
const chapa = require("../utils/chapa");

const fail = (res, error) => {
  console.error("Payment error:", error.message);
  res.status(502).json({ message: "The payment service is not available right now. Please try again." });
};

// Chapa reports cents, including its service fee when the buyer pays it (2.5% in our tests).
// Accept the order total plus up to 3% fee, and never less than the total.
const amountMatches = (amount, total) => {
  const cents = Math.round(total * 100);
  return Number(amount) >= cents && Number(amount) <= Math.round(cents * 1.03);
};

// Look up by our reference first, then by Chapa's own (the end of the checkout URL).
const lookUp = async (attempt) => {
  try {
    return await chapa.verify(attempt.reference);
  } catch (error) {
    const chapaRef = attempt.checkoutUrl?.split("?")[0].split("/").filter(Boolean).pop();
    if (error.status !== 404 || !chapaRef) throw error;
    return chapa.verify(chapaRef);
  }
};

// Ask Chapa about every checkout started for this order and mark it paid if one succeeded.
const settle = async (order) => {
  let status = null;
  for (const attempt of order.paymentAttempts) {
    let payment;
    try {
      payment = await lookUp(attempt);
    } catch (error) {
      if (error.status === 404) {
        console.log(`Chapa has no payment for ${attempt.reference}`);
        continue;
      }
      throw error;
    }
    status = String(payment.status).toUpperCase();
    console.log(`Chapa ${attempt.reference}: ${status}, ${payment.currency} ${payment.amount}`);
    if (status !== "SUCCESS") continue;

    if (payment.currency !== "ETB" || !amountMatches(payment.amount, order.totalPrice) ||
        payment.merchant_reference !== attempt.reference) {
      console.error(`Payment mismatch on order ${order._id}: expected ETB ${order.totalPrice}, ` +
        `got ${payment.currency} ${payment.amount}, reference ${payment.merchant_reference}`);
      return { order, status: "MISMATCH" };
    }
    const paid = await Order.findOneAndUpdate(
      { _id: order._id, status: "pending" },
      { status: "paid", paymentReference: payment.chapa_reference, paidAt: new Date() },
      { returnDocument: "after" });
    return { order: paid || (await Order.findById(order._id)), status };
  }
  return { order, status };
};

const findMine = (req) => Order.findOne({ _id: req.params.id, user: req.user.id });

const paymentConfig = (req, res) => res.json({ provider: chapa.isEnabled() ? "chapa" : "demo", returns: Boolean(chapa.returnUrl()) });

// Without a Chapa key the shop keeps its demo payment.
const pay = (demoPay) => async (req, res) => {
  if (!chapa.isEnabled()) return demoPay(req, res);
  try {
    let order = await findMine(req);
    if (!order || order.status !== "pending") {
      return res.status(400).json({ message: "Only your own pending orders can be paid" });
    }

    // The buyer may already have paid on an earlier checkout page.
    const settled = await settle(order);
    if (settled.status === "SUCCESS") return res.json({ order: settled.order });
    if (settled.status === "MISMATCH") {
      return res.status(409).json({ message: "This payment does not match the order. Do not pay again." });
    }

    const open = order.paymentAttempts.at(-1);
    if (open?.checkoutUrl && open.expiresAt > new Date() && !["FAILED", "CANCELLED"].includes(settled.status)) {
      return res.json({ checkoutUrl: open.checkoutUrl });
    }

    const user = await User.findById(req.user.id);
    const reference = `BN${crypto.randomBytes(9).toString("hex")}`; // Chapa's limit is 20 characters
    // Save the reference first, so a payment can never exist that the order does not know about.
    await Order.updateOne({ _id: order._id }, { $push: { paymentAttempts: { reference } } });
    const checkout = await chapa.startCheckout({
      reference,
      amount: order.totalPrice,
      orderId: String(order._id),
      customer: {
        first_name: user.firstName,
        last_name: user.lastName,
        email: user.email,
        phone_number: order.shippingAddress?.phone || user.phoneNumber,
      },
    });
    await Order.updateOne({ _id: order._id, "paymentAttempts.reference": reference }, {
      "paymentAttempts.$.checkoutUrl": checkout.checkout_url,
      "paymentAttempts.$.expiresAt": checkout.expires_at,
    });
    res.json({ checkoutUrl: checkout.checkout_url });
  } catch (error) {
    fail(res, error);
  }
};

const checkPayment = async (req, res) => {
  try {
    const order = await findMine(req);
    if (!order) return res.status(404).json({ message: "Order not found" });
    if (order.status !== "pending" || !chapa.isEnabled()) return res.json({ order });
    const result = await settle(order);
    res.json({ order: result.order, paymentStatus: result.status });
  } catch (error) {
    fail(res, error);
  }
};

// Do not cancel an order that has in fact been paid.
const cancel = (cancelOrder) => async (req, res) => {
  try {
    const order = await findMine(req);
    if (order?.status === "pending" && order.paymentAttempts.length && chapa.isEnabled()) {
      const { status } = await settle(order);
      if (status === "SUCCESS" || status === "MISMATCH") {
        return res.status(409).json({ message: "A payment was received, so this order was not cancelled. Refresh the page." });
      }
    }
    return cancelOrder(req, res);
  } catch (error) {
    fail(res, error);
  }
};

module.exports = { paymentConfig, pay, checkPayment, cancel };
