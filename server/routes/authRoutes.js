const express = require("express");
const rateLimit = require("express-rate-limit");
const router = express.Router();

// Only failed attempts count: 10 per IP address every 15 minutes.
const loginLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 10,
    skipSuccessfulRequests: true,
    message: { message: "Too many failed attempts. Please try again in 15 minutes." },
});

const { register, login,googleLogin, authorizeRoles, getProfile, updateProfile, changePassword, verifyEmail, resendVerification } = require("../controllers/authController");
const { protect } = require("../middleware/authMiddleware");

const { forgotPassword, resetPassword } = require("../controllers/passwordController");
const resetLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 5,
    message: { message: "Too many requests. Please try again in 15 minutes." },
});

router.post("/forgot-password", resetLimiter, forgotPassword);
router.post("/reset-password", resetLimiter, resetPassword);
router.post("/register", register);
router.post("/login", loginLimiter, login);
router.get("/profile",protect,getProfile);
router.put("/profile",protect,updateProfile);
router.put("/change-password",protect,changePassword);
router.post("/google", googleLogin);
router.post("/verify-email", resetLimiter, verifyEmail);
router.post("/resend-verification", protect, resetLimiter, resendVerification);

module.exports = router