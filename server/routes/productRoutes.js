const express = require("express");
const router = express.Router();

const { createProduct, getProducts, getProductById, updateProduct, deleteProduct, getMyProducts, getNewProducts
} = require("../controllers/productController");

const rateLimit = require("express-rate-limit");
const { smartSearch, findProducts, basicFilters } = require("../ai/smartSearch");

// Over the limit, search still works, just without the AI.
const searchLimiter = rateLimit({ windowMs: 60 * 1000, limit: 15, handler: (req, res, next) => { req.skipAI = true; next(); } });

const { protect } = require("../middleware/authMiddleware")
const { authorizeRoles } = require("../middleware/roleMiddleware")

router.get("/", getProducts);
router.get("/my-products", protect, authorizeRoles("seller"), getMyProducts);
router.get("/new",getNewProducts);
router.get("/smart-search", searchLimiter, async (req, res) => {
    const q = String(req.query.q || "").trim().slice(0, 200);
    if (!q) return res.json({ products: [], ai: false });
    try {
        res.json(await smartSearch(q, !req.skipAI));
    } catch (error) {
        console.error("SEARCH ERROR:", error.message);
        res.status(500).json({ message: "Search failed" });
    }
});
// Suggestions while typing: keyword search only, so they never use up the AI limit.
router.get("/suggest", rateLimit({ windowMs: 60 * 1000, limit: 90 }), async (req, res) => {
    const filters = basicFilters(String(req.query.q || "").trim().slice(0, 100));
    if (!filters.keywords.length) return res.json([]);
    try {
        res.json(await findProducts(filters, 5));
    } catch (error) {
        console.error("SUGGEST ERROR:", error.message);
        res.status(500).json({ message: "Search failed" });
    }
});
router.get("/:id", getProductById);
router.put("/:id", protect, authorizeRoles("seller"), updateProduct);
router.delete("/:id", protect, authorizeRoles("seller"), deleteProduct);
router.post("/", protect, authorizeRoles("seller"), createProduct);

module.exports = router;