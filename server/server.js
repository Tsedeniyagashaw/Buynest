const express = require("express");
const mongoose = require("mongoose");
const cors = require("cors");
const helmet = require("helmet");
const Product = require("./models/Product");
require("dotenv").config();
const { webhook } = require("./controllers/paymentController");
const { startOrderExpiry } = require("./utils/expireOrders");
const { startRefunds } = require("./utils/refunds");


const productRoutes = require("./routes/productRoutes");
const cartRoutes = require("./routes/cartRoutes");
const orderRoutes = require("./routes/orderRoutes");
const authRoutes = require("./routes/authRoutes");
const adminRoutes = require("./routes/adminRoutes");
const sellerRoutes = require("./routes/sellerRoutes");
const notificationRoutes=require("./routes/notificationRoutes");
const feedbackRoutes = require("./routes/feedbackRoutes");
const reviewRoutes = require("./routes/reviewRoutes");
const wishlistRoutes = require("./routes/wishlistRoutes");
const aiRoutes = require("./routes/aiRoutes");

const newsletterRoutes = require("./routes/newsletterRoutes");

const deliveryRoutes = require("./routes/deliveryRoutes");
const { startAssignment } = require("./utils/assign");

const earningRoutes = require("./routes/earningRoutes");
const { startEarnings } = require("./utils/earnings");

const payoutRoutes = require("./routes/payoutRoutes");
const { startPayouts } = require("./utils/payouts");
const { startStatements } = require("./utils/statements");

const contactRoutes = require("./routes/contactRoutes");
const { startShipDeadlines } = require("./utils/shipDeadlines");

const returnRoutes = require("./routes/returnRoutes");
const { startClaims } = require("./utils/claims");

const fileRoutes = require("./routes/fileRoutes");
const addressRoutes = require("./routes/addressRoutes");
const couponRoutes = require("./routes/couponRoutes");

const app = express();

// Behind a hosting proxy, set TRUST_PROXY=1 so rate limits see each visitor's own IP.
if (process.env.TRUST_PROXY) app.set("trust proxy", Number(process.env.TRUST_PROXY));

app.use(helmet());
app.use(cors({ origin: process.env.CLIENT_URL || "http://localhost:5173" }));
// Before express.json(): the signature is checked against the exact bytes Chapa sent.
app.post("/api/payments/chapa/webhook", express.raw({ type: "application/json" }), webhook);
app.use(express.json());

app.use("/api/deliveries", deliveryRoutes);
app.use("/api/earnings", earningRoutes);
app.use("/api/payouts", payoutRoutes);
app.use("/api/auth", authRoutes);
app.use("/api/products", productRoutes);
app.use("/api/cart", cartRoutes);
app.use("/api/orders", orderRoutes);
app.use("/api/admin", adminRoutes);
app.use("/api/seller",sellerRoutes);
app.use("/api/notifications",notificationRoutes);
app.use("/api/feedback", feedbackRoutes);
app.use("/api/reviews", reviewRoutes);
app.use("/api/wishlist", wishlistRoutes);
app.use("/api/ai", aiRoutes);
app.use("/api/newsletter", newsletterRoutes);
app.use("/api/contact", contactRoutes);
app.use("/api/returns", returnRoutes);
app.use("/api/files", fileRoutes);
app.use("/api/addresses", addressRoutes);
app.use("/api/coupons", couponRoutes);


mongoose
    .connect(process.env.MONGO_URI)
    .then(async () => {
        console.log("MongoDB connected");
        // Give products created before stock tracking a starting quantity.
        await Product.updateMany({ stock: { $exists: false } }, { $set: { stock: 10 } });
        startOrderExpiry();
        startRefunds();
        startAssignment();
        startEarnings();
        startPayouts();
        startStatements();
        startShipDeadlines();
        startClaims();
    })
    .catch((err) => console.log(err));

// Chapa needs an https return address. This sends the buyer on to the shop, even on localhost.
app.get("/payment-return", (req, res) => res.redirect(`${process.env.CLIENT_URL || "http://localhost:5173"}/orders`));

app.get("/", (req, res) => {
    res.send("Api connected");
});

const PORT = process.env.PORT || 5000;

app.listen(PORT, () =>{
    console.log(`running on ${PORT}`)
});