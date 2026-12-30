// Loads a varied demo catalogue from dummyjson.com (free sample data).
// Usage: node seed.js                     add products (safe to run again)
//        node seed.js --hide-duplicates   also hide repeated product names
require("dotenv").config({ quiet: true });
const mongoose = require("mongoose");
const Product = require("./models/Product");
const User = require("./models/user");

const CATEGORIES = {
  smartphones: "Phones", laptops: "Laptops", "mobile-accessories": "Accessories",
  "mens-shoes": "Shoes", "womens-bags": "Bags", "mens-watches": "Watches",
  furniture: "Furniture", "kitchen-accessories": "Kitchen", "sports-accessories": "Sports",
  beauty: "Beauty",
  tablets: "Electronics", "mens-shirts": "Fashion", "womens-dresses": "Fashion",
  "home-decoration": "Home & Living",
};

async function main() {
  await mongoose.connect(process.env.MONGO_URI);
  // With no seller yet, make a demo one that nobody can log in to.
  const seller = (await User.findOne({ role: "seller" })) || (await User.create({
    firstName: "Demo", lastName: "Seller", email: "demo-seller@buynest.local",
    phoneNumber: "0000000000", password: require("crypto").randomBytes(32).toString("hex"), role: "seller",
  }));

  let added = 0;
  for (const [slug, category] of Object.entries(CATEGORIES)) {
    const res = await fetch(`https://dummyjson.com/products/category/${slug}?limit=5`);
    if (!res.ok) throw new Error(`Could not download ${slug} (${res.status})`);
    const { products } = await res.json();
    for (const p of products) {
      const result = await Product.updateOne(
        { name: p.title },
        { $setOnInsert: {
          name: p.title, description: p.description, price: p.price,
          image: p.thumbnail, category, stock: p.stock || 10, seller: seller._id,
        } },
        { upsert: true }
      );
      added += result.upsertedCount;
    }
  }
  // The demo catalog has no books or toys, so these are written here.
  const extras = {
    Books: [["Fiction Paperback", 350], ["Children's Story Book", 250], ["Study Guide", 450]],
    "Toys & Games": [["Building Blocks Set", 900], ["Chess Board", 700], ["Jigsaw Puzzle", 400]],
  };
  for (const [category, items] of Object.entries(extras)) {
    for (const [name, price] of items) {
      const result = await Product.updateOne(
        { name },
        { $setOnInsert: {
          name, description: `Sample item: ${name}.`, price,
          image: "/images.jfif", category, stock: 10, seller: seller._id,
        } },
        { upsert: true }
      );
      added += result.upsertedCount;
    }
  }
  console.log(`Added ${added} products.`);

  if (process.argv.includes("--hide-duplicates")) {
    // Hidden, not deleted, so old orders and carts keep working.
    const seen = new Set();
    let hidden = 0;
    for (const p of await Product.find({ isActive: { $ne: false } }).sort({ createdAt: 1 })) {
      const key = p.name.trim().toLowerCase();
      if (!seen.has(key)) { seen.add(key); continue; }
      await Product.updateOne({ _id: p._id }, { isActive: false });
      hidden++;
    }
    console.log(`Hid ${hidden} duplicates.`);
  }
}

main().catch((e) => { console.error(e.message); process.exitCode = 1; })
  .finally(() => mongoose.disconnect());
