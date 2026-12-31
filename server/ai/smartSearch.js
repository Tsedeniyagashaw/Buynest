const Product = require("../models/Product");
const escapeRegex = require("../utils/escapeRegex");
const { hiddenSellerIds } = require("../utils/sellers");
const { groq, MODEL } = require("./client");

const STOP = new Set("a an the for of to in on with and or i me my want need looking show find some any good best cheap affordable under below less than over above between birr etb price is are do you have buy get please expensive modern quality".split(" "));

// Used when the AI is unavailable, slow or rate limited.
function basicFilters(q) {
  const text = q.toLowerCase().replace(/(\d),(?=\d)/g, "$1");
  // "1k" means 1000, and the "max" in "Pro Max 256" is a model name.
  const amount = (words) => {
    const m = text.match(new RegExp(`\\b(?:${words})\\b\\D{0,5}(\\d+(?:\\.\\d+)?)(k\\b)?`));
    return m ? Number(m[1]) * (m[2] ? 1000 : 1) : null;
  };
  return {
    keywords: (text.match(/\p{L}+/gu) || []).filter((w) => w.length > 1 && !STOP.has(w)),
    maxPrice: amount("under|below|less than|(?<!pro )max"),
    minPrice: amount("over|above|more than|min"),
    allWords: true, // the shopper's own words, not a list of synonyms
    cheapest: /\b(cheap|cheapest|affordable|budget)\b/.test(text),
  };
}

async function aiFilters(q, categories) {
  const res = await groq.chat.completions.create({
    model: MODEL,
    response_format: { type: "json_object" },
    messages: [
      { role: "system", content: `Turn a shopper's request into JSON: {"keywords": string[], "category": string|null, "minPrice": number|null, "maxPrice": number|null, "cheapest": boolean}. keywords: up to 6 singular English words for the product itself, including close synonyms. category: one of ${JSON.stringify(categories)} or null. Only set prices the shopper stated.` },
      { role: "user", content: q },
    ],
  }, { timeout: 6000, maxRetries: 0 });
  return JSON.parse(res.choices[0].message.content);
}

async function findProducts(f, limit = 24) {
  const words = (Array.isArray(f.keywords) ? f.keywords : [])
    .slice(0, 8)
    .map((w) => String(w).toLowerCase().replace(/(?<=\w{3})s$/, ""));
  const patterns = words.map((w) => new RegExp(`\\b${escapeRegex(w)}`, "i"));

  const query = { isActive: { $ne: false }, stock: { $gt: 0 }, seller: { $nin: await hiddenSellerIds() } };
  const price = {};
  if (Number(f.minPrice) > 0) price.$gte = Number(f.minPrice);
  if (Number(f.maxPrice) > 0) price.$lte = Number(f.maxPrice);
  if (price.$gte || price.$lte) query.price = price;

  const or = patterns.flatMap((p) => [{ name: p }, { description: p }, { category: p }]);
  if (f.category) or.push({ category: new RegExp(`^${escapeRegex(String(f.category))}$`, "i") });
  if (or.length) query.$or = or;

  const found = await Product.find(query)
    .select("name description price image category stock averageRating numReviews")
    .limit(200)
    .lean();

  return rank(found, patterns, f).slice(0, limit);
}

// Relevance comes first; price only orders products that are equally relevant matches.
function rank(found, patterns, f) {
  const category = String(f.category || "").toLowerCase();
  const hits = (p, fields) => patterns.filter((r) => fields.some((k) => r.test(p[k]))).length;
  // A name or category match beats the AI's category guess, which beats a passing mention.
  const tier = (p) => (hits(p, ["name", "category"]) ? 2 : category && p.category?.toLowerCase() === category ? 1 : 0);
  const score = (p) => hits(p, ["name"]) * 3 + hits(p, ["category"]) * 2 + hits(p, ["description"]);

  const top = Math.max(0, ...found.map(tier));
  let best = found.filter((p) => tier(p) === top);

  // Prefer the products that match the most of the shopper's words.
  if (f.allWords) {
    const count = (p) => hits(p, ["name", "category", "description"]);
    const most = Math.max(0, ...best.map(count));
    best = best.filter((p) => count(p) === most);
  }

  return best.sort((a, b) => (f.cheapest ? a.price - b.price : score(b) - score(a)));
}

async function smartSearch(q, useAI = true) {
  if (useAI && process.env.GROQ_API_KEY) {
    try {
      const categories = await Product.distinct("category");
      const products = await findProducts(await aiFilters(q, categories));
      return { products, ai: true };
    } catch (error) {
      console.error("SMART SEARCH fallback:", error.message);
    }
  }
  return { products: await findProducts(basicFilters(q)), ai: false };
}

module.exports = { smartSearch, findProducts, basicFilters };
