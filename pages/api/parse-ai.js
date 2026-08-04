// pages/api/parse-ai.js
import { GoogleGenerativeAI } from "@google/generative-ai";

// Initialize the API securely on the backend
// Get a free key at https://aistudio.google.com/ and put it in your .env.local file as GEMINI_API_KEY
const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);

export default async function handler(req, res) {
    // 1. Block unauthorized request types
    if (req.method !== 'POST') {
        return res.status(405).json({ error: 'Method Not Allowed' });
    }

    const { ocrText } = req.body;

    if (!ocrText) {
        return res.status(400).json({ error: 'No OCR text provided' });
    }

    try {
        // 2. Select the fastest model designed for data extraction
        const model = genAI.getGenerativeModel({ model: "gemini-1.5-flash" });

        // 3. Massive Enterprise Prompt Engineering
        // This locks the AI into a strict box, forcing it to read the logistics data perfectly.
        const prompt = `
        You are a senior logistics dispatcher and an enterprise data extraction AI.
        I am going to provide you with raw OCR text extracted from a freight broker's Rate Confirmation PDF.
        Your job is to analyze the text, connect the disconnected columns, and extract the exact load specifications.

        RULES for EXTRACTION:
        1. Pickup Address: Look for "SHIPPER", "PICKUP", "ORIGIN". Exclude the broker's own company address.
        2. Drop Addresses: Look for "CONSIGNEE", "DELIVERY", "DESTINATION". There may be multiple.
        3. Dates: Map the correct dates to the specific pickup and drop locations. Format as MM/DD/YYYY.
        4. Times: Extract time windows (e.g., 0800-1200 or 8AM-3PM).
        5. PU Number: Look for PRO#, PO#, LOAD#, or Pickup#.
        6. Commodity: Look for the name of the product being shipped. Do not extract generic words like "Pallets" or "Weight".
        7. Temperature: Look for specific degrees (e.g., 34F) or "Reefer" / "Continuous". Return "DRY" if none is found.

        OUTPUT FORMAT:
        You must return ONLY a valid, raw JSON object. Do not include markdown tags (\`\`\`json), do not include conversational text.
        
        {
            "pickupDate": "",
            "pickupTime": "",
            "pickupAddress": "",
            "drops": [
                { "date": "", "time": "", "address": "" }
            ],
            "commodity": "",
            "puNumber": "",
            "temp": ""
        }

        RAW OCR TEXT TO PARSE:
        ${ocrText}
        `;

        // 4. Execute the AI call
        const result = await model.generateContent(prompt);
        let rawResponse = result.response.text();

        // 5. Aggressive sanitization to ensure the frontend doesn't crash on bad JSON
        rawResponse = rawResponse.replace(/```json/gi, '').replace(/```/g, '').trim();
        
        const parsedData = JSON.parse(rawResponse);

        // 6. Send the perfectly structured data back to your dashboard
        return res.status(200).json(parsedData);

    } catch (error) {
        console.error("[Backend AI Error]:", error);
        return res.status(500).json({ error: 'Failed to process document through AI Engine.' });
    }
}
