const { browseOptions } = require("../utils/browse");
const Product = require("../models/Product");
const { hiddenSellerIds } = require("../utils/sellers");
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
// Paged and filtered product list: ?page=&limit=&category=&search=&minPrice=&maxPrice=&minRating=&sort=
router.get("/browse", async (req, res) => {
    try {
        const { filter, sort, page, limit } = browseOptions(req.query);
        filter.seller = { $nin: await hiddenSellerIds() };
        // Every category with a visible product, whatever page or filter is chosen.
        const visible = { isActive: filter.isActive, seller: filter.seller };
        const [products, total, categories] = await Promise.all([
            Product.find(filter).sort(sort).skip((page - 1) * limit).limit(limit).populate("seller", "role"),
            Product.countDocuments(filter),
            Product.distinct("category", visible),
        ]);
        res.json({ products, total, page, pages: Math.ceil(total / limit), categories: categories.sort() });
    } catch (error) {
        console.error("BROWSE ERROR:", error.message);
        res.status(500).json({ message: "Could not load products" });
    }
});
router.get("/:id", getProductById);
router.put("/:id", protect, authorizeRoles("seller"), updateProduct);
router.delete("/:id", protect, authorizeRoles("seller"), deleteProduct);
router.post("/", protect, authorizeRoles("seller"), createProduct);

module.exports = router;