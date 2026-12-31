const { findProducts } = require("./smartSearch");

// Uses the same matching as the search bar, so "camera phone" works as two words, not one exact phrase.
async function searchProducts({ keyword, category, maxPrice } = {}) {
    const keywords = String(keyword || category || "").match(/[\p{L}\p{N}]+/gu) || [];
    return findProducts({ keywords, category, maxPrice }, 10);
}

module.exports = {
    searchProducts
};
