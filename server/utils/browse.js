const escapeRegex = require("./escapeRegex");

const SORTS = {
  newest: { createdAt: -1 },
  low: { price: 1 },
  high: { price: -1 },
  rating: { averageRating: -1, numReviews: -1 },
};

// Turns the query string into a safe filter, sort and page.
const browseOptions = (query = {}) => {
  const text = (value) => (typeof value === "string" ? value.trim().slice(0, 100) : "");
  const number = (value) => (text(value) !== "" && Number(value) >= 0 ? Number(value) : null);
  const page = Math.min(Math.max(Math.floor(number(query.page) || 1), 1), 10000);
  const limit = Math.min(Math.max(Math.floor(number(query.limit) || 12), 1), 48);

  const filter = { isActive: { $ne: false } };
  if (text(query.search)) filter.name = { $regex: escapeRegex(text(query.search)), $options: "i" };
  if (text(query.category)) filter.category = { $regex: `^${escapeRegex(text(query.category))}`, $options: "i" };

  const min = number(query.minPrice);
  const max = number(query.maxPrice);
  if (min !== null || max !== null) {
    filter.price = { ...(min !== null && { $gte: min }), ...(max !== null && { $lte: max }) };
  }
  const rating = number(query.minRating);
  if (rating !== null) filter.averageRating = { $gte: rating };

  // _id breaks ties so an item never appears on two pages.
  const sort = { ...(Object.hasOwn(SORTS, query.sort) ? SORTS[query.sort] : SORTS.newest), _id: 1 };
  return { filter, sort, page, limit };
};

module.exports = { browseOptions };
