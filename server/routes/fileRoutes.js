const router = require("express").Router();
const express = require("express");
const rateLimit = require("express-rate-limit");
const File = require("../models/File");
const User = require("../models/user");
const Notification = require("../models/Notification");
const { protect } = require("../middleware/authMiddleware");
const { authorizeRoles } = require("../middleware/roleMiddleware");
const { DOCUMENTS, documentStatus, sniff } = require("../utils/documents");
const cloudinary = require("../utils/cloudinary");
const mailer = require("../utils/mailer");
const { notifyAdmins } = require("../utils/admins");

const handle = (work) => async (req, res) => {
  try {
    await work(req, res);
  } catch (error) {
    if (error.name === "CastError") return res.status(404).json({ message: "File not found" });
    console.error("File error:", error.message);
    res.status(500).json({ message: "Something went wrong. Please try again." });
  }
};
const body = express.raw({ type: ["image/jpeg", "image/png", "image/webp", "application/pdf"], limit: "2mb" });
const limiter = rateLimit({ windowMs: 15 * 60 * 1000, limit: 30, message: { message: "Too many uploads. Try again later." } });
const admin = [protect, authorizeRoles("admin")];

const send = (res, file, cache) => {
  res.set({ "Content-Type": file.mime, "Cache-Control": cache });
  res.send(file.data);
};

router.post("/image", protect, authorizeRoles("seller"), limiter, body, handle(async (req, res) => {
  if (!(await User.exists({ _id: req.user.id, isApproved: true }))) return res.status(403).json({ message: "Seller not Approved!" });
  const mime = sniff(req.body);
  if (!mime?.startsWith("image/")) return res.status(400).json({ message: "Choose a JPG, PNG or WEBP picture" });
  if (cloudinary.isEnabled()) return res.status(201).json({ url: await cloudinary.uploadImage(req.body, mime) });
  const file = await File.create({ owner: req.user.id, kind: "product", mime, data: req.body });
  const api = (process.env.API_URL || "http://localhost:5000").replace(/\/$/, "");
  res.status(201).json({ url: `${api}/api/files/${file._id}` });
}));

// Anyone signed in: whether their email is confirmed and which documents they still owe.
router.get("/documents/mine", protect, handle(async (req, res) => {
  const user = await User.findById(req.user.id);
  res.json({ ...(await documentStatus(user)), approved: user.isApproved,
    emailVerified: user.emailVerified !== false, note: user.verificationNote || "" });
}));

router.post("/documents/:kind", protect, authorizeRoles("seller", "deliverer"), limiter, body, handle(async (req, res) => {
  const { kind } = req.params;
  const rules = DOCUMENTS[req.user.role];
  if (![...rules.required, ...rules.optional].includes(kind)) return res.status(400).json({ message: "That document is not needed" });
  const mime = sniff(req.body);
  if (!mime) return res.status(400).json({ message: "Upload a JPG, PNG, WEBP or PDF file" });
  const user = await User.findById(req.user.id);
  // What the admin approved cannot be swapped afterwards.
  if (user.isApproved) return res.status(400).json({ message: "Your account is already approved" });

  const before = await documentStatus(user);
  await File.updateOne({ owner: user._id, kind }, { mime, data: req.body }, { upsert: true });
  const after = await documentStatus(user);
  // Tell the admin once, and again after a rejection has been answered.
  if (after.complete && (!before.complete || user.verificationNote)) {
    await User.updateOne({ _id: user._id }, { $unset: { verificationNote: 1 } });
    await notifyAdmins(`${user.firstName} ${user.lastName} (${user.role}) is ready for review.`, { type: "seller" })
      .catch((error) => console.error("Admin alert failed:", error.message));
  }
  res.status(201).json(after);
}));

router.get("/documents/user/:id", admin, handle(async (req, res) => {
  const user = await User.findById(req.params.id);
  if (!user) return res.status(404).json({ message: "User not found" });
  res.json({ ...(await documentStatus(user)), emailVerified: user.emailVerified !== false, note: user.verificationNote || "" });
}));

router.get("/documents/user/:id/:kind", admin, handle(async (req, res) => {
  if (req.params.kind === "product") return res.status(404).json({ message: "File not found" });
  const file = await File.findOne({ owner: req.params.id, kind: req.params.kind });
  if (!file) return res.status(404).json({ message: "File not found" });
  send(res, file, "no-store");
}));

router.post("/documents/user/:id/reject", admin, handle(async (req, res) => {
  const note = typeof req.body?.note === "string" ? req.body.note.trim().slice(0, 500) : "";
  if (!note) return res.status(400).json({ message: "Say what needs fixing" });
  const user = await User.findOneAndUpdate({ _id: req.params.id, isApproved: false }, { verificationNote: note });
  if (!user) return res.status(400).json({ message: "Only an unapproved account can be sent back" });
  const message = `Your documents need fixing: ${note}`;
  await Notification.create({ user: user._id, type: "seller", message });
  mailer.sendMail({ to: user.email, subject: "Your BuyNest documents", text: `${message}\n\n${mailer.appUrl()}` })
    .catch((error) => console.error("Email failed:", error.message));
  res.json({ message: "Sent back" });
}));

// Product pictures are public. Identity documents never match this.
router.get("/:id", handle(async (req, res) => {
  const file = await File.findOne({ _id: req.params.id, kind: "product" });
  if (!file) return res.status(404).json({ message: "File not found" });
  res.set("Cross-Origin-Resource-Policy", "cross-origin"); // the shop runs on another address
  send(res, file, "public, max-age=31536000, immutable");
}));

router.use((error, req, res, next) => {
  if (error.type === "entity.too.large") return res.status(413).json({ message: "Files must be 2 MB or smaller" });
  next(error);
});

module.exports = router;
