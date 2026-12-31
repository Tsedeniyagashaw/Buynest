const { askAI, AMHARIC, isAmharic } = require("../ai/agent");
const { findProducts, basicFilters } = require("../ai/smartSearch");

const chatWithAI = async (req, res) => {
  try {
    const { message } = req.body;

    if (typeof message !== "string" || !message.trim() || message.length > 500) {
      return res.status(400).json({
        message: "Enter a message of up to 500 characters",
      });
    }

    // Only accept recent user/assistant turns from the browser.
    const history = (Array.isArray(req.body.history) ? req.body.history : [])
      .filter((m) => ["user", "assistant"].includes(m?.role) && typeof m.content === "string")
      .slice(-6)
      .map((m) => ({ role: m.role, content: m.content.slice(0, 1000) }));

    try {
      const { text, products } = await askAI(message, history);
      res.json({ response: text, products });
    } catch (error) {
      console.error("AI ERROR:", error.message);
      const products = await findProducts(basicFilters(message), 4);
      if (isAmharic(message)) {
        return res.json({ response: products.length ? AMHARIC.found : AMHARIC.noMatch, products });
      }
      res.json({
        response: products.length
          ? "Here are some products that may suit you:"
          : "Sorry, I couldn’t find a match. Try the search bar with fewer words.",
        products,
      });
    }
  } catch (error) {
    console.error("AI ERROR:", error);

    res.status(500).json({
      message: "Something went wrong with the AI assistant",
    });
  }
};

module.exports = { chatWithAI };
