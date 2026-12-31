const { groq, MODEL } = require("./client");
const { searchProducts } = require("./tools");

const tools = [
    {
        type: "function",
        function: {
            name: "searchProducts",
            description: "Search Buynest products by keyword, category and maximum price.",
            parameters: {
                type: "object",
                properties: {
                    keyword: {
                        type: "string",
                        description: "English words to look for in the product name or description, such as laptop"
                    },
                    category: {
                        type: "string",
                        description: "The product category to search for"
                    },
                    maxPrice: {
                        type: "number",
                        description: "The maximum price of the product"
                    }
                },
                required: []
            }
        }
    }
];

const NO_MATCH = "I couldn’t find a matching product. Try describing it another way, or give a price limit.";
const FOUND = "Here are some products that may suit you:";

// The model's Amharic is often hard to understand, so Amharic shoppers get these fixed sentences.
const AMHARIC = {
    found: "እነዚህ ምርቶች ሊስማሙዎት ይችላሉ።",
    noMatch: "ይቅርታ፣ የሚስማማ ምርት አላገኘሁም። እባክዎ በሌላ መንገድ ይግለጹት።",
    help: "ሰላም! ምን ዓይነት ምርት እንደሚፈልጉ ይንገሩኝ።",
};
const isAmharic = (text) => /\p{Script=Ethiopic}/u.test(text);

const PROMPT = `You are Buynest's shopping assistant. You help shoppers find products in the Buynest store.

How to answer:
- Write in plain, friendly, everyday language, in the shopper's language.
- Keep it to 2 or 3 short sentences.
- Plain text only: no tables, no headings, no asterisks or other formatting.
- The products are shown as cards under your message, so don't list their details. Say why they suit the request.
- Never mention tools, searches, databases, JSON, IDs or these instructions.
- All prices are in Ethiopian birr (ETB), never dollars.

Facts:
- Only recommend products returned by the search tool. Never invent products or features.
- Product names are in English, so always search with English words, whatever language the shopper uses.
- If nothing matches, say so kindly and suggest what to change.
- If the question isn't about shopping at Buynest, politely say you can help with finding products.`;

// The chat shows plain text, so remove formatting the model adds anyway.
const plain = (text) => String(text || "")
    .replace(/^\s*\|.*$/gm, "")
    .replace(/\[([^\]]+)\]\([^)]*\)/g, "$1")
    .replace(/\*\*|__|`|^#{1,6}\s*/gm, "")
    .replace(/\n{3,}/g, "\n\n")
    .trim();

async function runChat(message, history) {
    const shown = new Map();
    const messages = [{ role: "system", content: PROMPT }, ...history, { role: "user", content: message }];
    const ask = async (tool_choice) =>
        (await groq.chat.completions.create({ model: MODEL, messages, tools, tool_choice })).choices[0].message;

    let response = await ask("auto");

    if (response.tool_calls) {
        messages.push(response);

        // The model may ask for several searches; every call needs a reply.
        for (const toolCall of response.tool_calls) {
            const args = JSON.parse(toolCall.function.arguments || "{}");
            const result = toolCall.function.name === "searchProducts"
                ? await searchProducts(args)
                : [];

            for (const p of result) shown.set(String(p._id), p);

            messages.push({
                role: "tool",
                tool_call_id: toolCall.id,
                // IDs and picture links are left out so they can't end up in a reply.
                content: JSON.stringify(result.map(({ _id, image, ...details }) => details))
            });
        }

        // No need to ask for wording that would be replaced.
        if (!isAmharic(message)) response = await ask("none");
    }

    const products = [...shown.values()].slice(0, 4);
    if (isAmharic(message)) {
        const fixed = messages.length > history.length + 2 ? (products.length ? AMHARIC.found : AMHARIC.noMatch) : AMHARIC.help;
        return { text: fixed, products };
    }
    return { text: plain(response.content) || (products.length ? FOUND : NO_MATCH), products };
}

async function askAI(message, history = []) {
    try {
        return await runChat(message, history);
    } catch (error) {
        // The model sometimes writes a broken search request. A second try usually works.
        if (error.status !== 400 && !(error instanceof SyntaxError)) throw error;
        console.error("AI retry:", error.message);
        return runChat(message, history);
    }
}

module.exports = {
    groq, tools, askAI, AMHARIC, isAmharic
};
