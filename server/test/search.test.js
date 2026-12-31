const { test, mock } = require("node:test");
const assert = require("node:assert");

const Product = require("../models/Product");
const User = require("../models/user");
const { findProducts, basicFilters } = require("../ai/smartSearch");

const P = (name, category, price, description) => ({ name, category, price, description });
const items = [
  P("Asus Zenbook Laptop", "Laptops", 1100, "Slim notebook"),
  P("Budget Chromebook Laptop", "Laptops", 900, "Everyday laptop"),
  P("Phone Holder", "Accessories", 10, "Keeps your phone next to your laptop"),
  P("Leather Bag", "Bags", 60, "Fits a school book or laptop"),
  P("Running Shoes", "Shoes", 70, "Great for school sports"),
];

// Stands in for the database: applies the word and price conditions.
const search = async (filters) => {
  mock.method(User, "find", () => ({ distinct: async () => [] }));
  mock.method(Product, "find", (q) => {
    const found = items.filter((p) =>
      (!q.$or || q.$or.some((c) => Object.entries(c).some(([k, r]) => r.test(p[k])))) &&
      (!q.price?.$lte || p.price <= q.price.$lte) && (!q.price?.$gte || p.price >= q.price.$gte));
    const chain = { select: () => chain, limit: () => chain, lean: async () => found };
    return chain;
  });
  return (await findProducts(filters)).map((p) => p.name);
};
const names = (q) => search(basicFilters(q));

test("cheap does not put unrelated items first", async () => {
  assert.deepStrictEqual(await names("cheap laptop under 1000"), ["Budget Chromebook Laptop"]);
});

test("a passing mention is left out when names match", async () => {
  assert.deepStrictEqual(await names("school bag"), ["Leather Bag"]);
});

test("products matching all the words win", async () => {
  assert.deepStrictEqual(await names("laptop bag"), ["Leather Bag"]);
});

test("synonyms from the AI do not all have to match", async () => {
  assert.deepStrictEqual(await search({ keywords: ["laptop", "notebook"], cheapest: true }),
    ["Budget Chromebook Laptop", "Asus Zenbook Laptop"]);
});

test("description matches still show when nothing else does", async () => {
  assert.deepStrictEqual(await names("sports"), ["Running Shoes"]);
});

test("price limits", () => {
  assert.strictEqual(basicFilters("laptop under 1k").maxPrice, 1000);
  assert.strictEqual(basicFilters("iphone 15 pro max 256").maxPrice, null);
  assert.strictEqual(basicFilters("mini ipad 6").minPrice, null);
});
