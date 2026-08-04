// pages/api/parse-ai.js
import { GoogleGenerativeAI } from "@google/generative-ai";

export default async function handler(req, res) {
    if (req.method !== 'POST') {
        return res.status(405).json({ error: 'Method Not Allowed' });
    }

    const { ocrText } = req.body;

    if (!ocrText) {
        return res.status(400).json({ error: 'No OCR text provided' });
    }

    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
        console.error("❌ BACKEND ERROR: GEMINI_API_KEY is missing from environment variables!");
        return res.status(500).json({ error: 'API Key missing on server.' });
    }

    try {
        console.log("✅ Backend received OCR text, sending to Gemini AI...");
        const genAI = new GoogleGenerativeAI(apiKey);

        // Model fallback list to ensure 100% uptime across API tiers
        const modelNames = ["gemini-1.5-flash", "gemini-2.0-flash", "gemini-1.5-pro"];
        let result = null;
        let lastError = null;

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

        // Iterate through valid model aliases until one responds
        for (const name of modelNames) {
            try {
                const model = genAI.getGenerativeModel({ model: name });
                result = await model.generateContent(prompt);
                if (result) {
                    console.log(`✅ Gemini successfully generated response using model: ${name}`);
                    break;
                }
            } catch (err) {
                lastError = err;
                console.warn(`⚠️ Model ${name} failed (${err.message}). Trying next fallback...`);
            }
        }

        if (!result) {
            throw lastError || new Error("All model fallbacks failed.");
        }

        let rawResponse = result.response.text();

        // Sanitize response formatting
        rawResponse = rawResponse.replace(/```json/gi, '').replace(/```/g, '').trim();
        
        const parsedData = JSON.parse(rawResponse);
        
        return res.status(200).json(parsedData);

    } catch (error) {
        console.error("❌ BACKEND AI CRASH:", error.message || error);
        return res.status(500).json({ error: 'Failed to process document through AI Engine.' });
    }
}
