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
                        description: "A word to look for in the product name or description, such as laptop"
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

async function askAI(message, history = []) {
    const shown = new Map();
    const messages = [
        {
            role: "system",
            content: `
                        You are Buynest's shopping assistant.

                        You help users find products available in the Buynest store.

                        All prices are in Ethiopian birr (ETB), never dollars.

                        Important rules:
                        - Only recommend products returned by the available tools.
                        - Never invent or suggest products that are not returned by the database.
                        - If a search returns no products, clearly tell the user that no matching products were found.
                        - Do not use your general knowledge to create product results.
`
        },
        ...history,
        {
            role: "user",
            content: message
        }
    ];

    const completion = await groq.chat.completions.create({
        model: MODEL,
        messages,
        tools,
        tool_choice: "auto"
    });

    const response = completion.choices[0].message;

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
                content: JSON.stringify(result)
            });
        }

        const finalResponse = await groq.chat.completions.create({
            model: MODEL,
            messages,
            tools,
            tool_choice: "none"
        });

        return { text: finalResponse.choices[0].message.content, products: [...shown.values()].slice(0, 4) };
    }

    return { text: response.content, products: [] };
}

module.exports = {
    groq, tools, askAI
};
