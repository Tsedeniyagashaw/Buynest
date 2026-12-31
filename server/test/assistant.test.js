const { test, mock } = require("node:test");
const assert = require("node:assert");

const Product = require("../models/Product");
const User = require("../models/user");
const { groq } = require("../ai/client");
const { askAI, AMHARIC } = require("../ai/agent");

// Stands in for the AI: each call returns (or throws) the next step.
const model = (...steps) => {
  const sent = [];
  mock.method(groq.chat.completions, "create", async ({ messages }) => {
    sent.push(structuredClone(messages));
    const step = steps.shift();
    if (step instanceof Error) throw step;
    return { choices: [{ message: step }] };
  });
  return sent;
};
const searchCall = { tool_calls: [{ id: "1", function: { name: "searchProducts", arguments: '{"keyword":"camera phone"}' } }] };
const phone = { _id: "secret-id", name: "iPhone 13 Pro", category: "Phones", description: "Great camera", image: "x.jpg", price: 1099 };
mock.method(console, "error", () => {});
const database = () => {
  mock.method(User, "find", () => ({ distinct: async () => [] }));
  mock.method(Product, "find", () => {
    const chain = { select: () => chain, limit: () => chain, lean: async () => [phone] };
    return chain;
  });
};

test("formatting is removed and IDs never reach the model", async () => {
  database();
  const sent = model(searchCall, { content: "## Pick\n**iPhone 13 Pro** has a great camera.\n| Name | Price |\n|---|---|" });
  const { text, products } = await askAI("phone with a good camera");
  assert.strictEqual(text, "Pick\niPhone 13 Pro has a great camera.");
  assert.strictEqual(products.length, 1);
  assert.doesNotMatch(sent[1].at(-1).content, /secret-id|x\.jpg/);
});

test("an empty reply becomes a readable sentence", async () => {
  database();
  model(searchCall, { content: null });
  assert.match((await askAI("phone")).text, /may suit you/);
});

test("a broken tool request is tried once more", async () => {
  model(Object.assign(new Error("tool_use_failed"), { status: 400 }), { content: "Hello!" });
  assert.strictEqual((await askAI("hi")).text, "Hello!");
});

test("other failures are not retried", async () => {
  model(Object.assign(new Error("rate limit"), { status: 429 }));
  await assert.rejects(askAI("hi"), /rate limit/);
});

test("Amharic shoppers get the fixed sentence, not the model's wording", async () => {
  database();
  const sent = model(searchCall);
  const { text, products } = await askAI("ጥሩ ካሜራ ያለው ስልክ እፈልጋለሁ");
  assert.strictEqual(text, AMHARIC.found);
  assert.strictEqual(products.length, 1);
  assert.strictEqual(sent.length, 1);
});

test("an Amharic greeting gets the fixed help sentence", async () => {
  model({ content: "model wording" });
  assert.strictEqual((await askAI("ሰላም")).text, AMHARIC.help);
});
