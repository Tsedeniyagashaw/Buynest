const Product = require("../models/Product");
const { hiddenSellerIds } = require("../utils/sellers");
const escapeRegex = require("../utils/escapeRegex");

async function searchProducts({ keyword, category, maxPrice } = {}) {
    // Only show products a buyer can actually purchase.
    const query = { isActive: { $ne: false }, stock: { $gt: 0 }, seller: { $nin: await hiddenSellerIds() } };

    if (keyword) {
        const pattern = { $regex: escapeRegex(String(keyword)), $options: "i" };
        query.$or = [{ name: pattern }, { description: pattern }, { category: pattern }];
    }
    if (category) {
        query.category = { $regex: escapeRegex(String(category)), $options: "i" };
    }
    if (Number(maxPrice) > 0) {
        query.price = { $lte: Number(maxPrice) };
    }

    return await Product.find(query)
        .select("name description price image category stock averageRating")
        .limit(10)
        .lean();
}

module.exports = {
    searchProducts
};