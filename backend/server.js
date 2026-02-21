import express from "express";
import cors from "cors";
import OpenAI from "openai";

const app = express();
app.use(cors());
app.use(express.json({ limit: "2mb" }));

const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });

const SYSTEM_PROMPT =
  "You are given raw text from an invoice or receipt. " +
  "Extract each purchased item's short product name and price. " +
  "description = a SHORT, clean product name (e.g. 'Baseball Cleats' not the full listing title with size/color/SKU). " +
  "Strip out sizes, colors, SKUs, seller info, and variant details. Just the product name. " +
  "amount = the price in USD as a number. " +
  "Do NOT include tax, tips, shipping, subtotals, totals, discounts, or fees. " +
  "If quantity > 1, multiply unit price × quantity for the amount.";

const EXTRACT_SCHEMA = {
  type: "json_schema",
  json_schema: {
    name: "invoice_items",
    strict: true,
    schema: {
      type: "object",
      properties: {
        items: {
          type: "array",
          items: {
            type: "object",
            properties: {
              description: { type: "string" },
              amount: { type: "number" },
            },
            required: ["description", "amount"],
            additionalProperties: false,
          },
        },
      },
      required: ["items"],
      additionalProperties: false,
    },
  },
};

app.post("/api/extract", async (req, res) => {
  const { text } = req.body;
  if (!text || typeof text !== "string") {
    return res.status(400).json({ error: "Missing text field" });
  }

  try {
    const completion = await openai.chat.completions.create({
      model: "gpt-5-nano",
      max_completion_tokens: 4096,
      messages: [
        { role: "developer", content: SYSTEM_PROMPT },
        { role: "user", content: text },
      ],
      response_format: EXTRACT_SCHEMA,
    });

    const parsed = JSON.parse(completion.choices[0].message.content);
    res.json(parsed);
  } catch (err) {
    console.error("OpenAI error:", err.message);
    res.status(500).json({ error: "Failed to extract items" });
  }
});

const PORT = process.env.PORT || 3001;
app.listen(PORT, () => console.log(`Backend running on :${PORT}`));
