const mongoose = require("mongoose");

const orderSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },

    orderItems: [
      {
        product: {
          type: mongoose.Schema.Types.ObjectId,
          ref: "Product",
          required: true,
        },

        seller: {
          type: mongoose.Schema.Types.ObjectId,
          ref: "User",
          required: true,
        },


        name: {
          type: String,
          required: true,
        },

        price: {
          type: Number,
          required: true,
        },

        image: {
          type: String,
          default: "",
        },

        category: {
          type: String,
          default: "",
        },

        quantity: {
          type: Number,
          required: true,
        },

        // Set when this item's seller ships it, and again when the buyer receives it.
        fulfillment: {
          type: String,
          enum: ["shipped", "delivered", "refunded"],
        },
      },
    ],

    deliveryFee: Number,
    couponCode: String,
    discount: Number,

    totalPrice: {
      type: Number,
      required: true,
    },

    shippingAddress: {
      fullName: String,
      phone: String,
      city: String,
      subcity: String,
      address: String,
    },

    // Every Chapa checkout started for this order.
    paymentAttempts: [{ _id: false, reference: String, checkoutUrl: String, expiresAt: Date }],
    paymentReference: String,
    // Payments that need refunding, such as one made after the order was cancelled.
    extraPayments: [String],
    refundedPayments: [String], // those the admin has already refunded
    // Progress of the automatic refund of each payment in extraPayments.
    refunds: [{ _id: false, reference: String, chapaReference: String, status: String, attempts: Number, error: String }],
    paidAt: Date,
    // Set when late sellers are reminded.
    shipReminderAt: Date,

    status: {
      type: String,
      enum: [
        "pending",
        "paid",
        "shipped",
        "delivered",
        "cancelled",
        "returned",
      ],
      default: "pending",
    },
  },
  {
    timestamps: true,
  }
);

module.exports = mongoose.model("Order", orderSchema);