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

        // Current production model endpoints
        const modelNames = [
  "gemini-3.8-flash",
  "gemini-3.7-flash",
  "gemini-3.6-flash",
  "gemini-3.5-flash",
  "gemini-3.5-flash-lite",
  "gemini-3.1-flash-lite"
];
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
        4. Times: Extract time windows (e.g., 0800-1200 or 8AM-3PM). You need to mention if time is AM or PM if time is in 24 hours format you need to convert it into 12 hours using AM or PM.
        5. PU Number: Look for PRO#, PO#, LOAD#, or Pickup#, if there are multiple pickup numbers add all by seprating with commas.
        6. Commodity: Look for the name of the product being shipped. Do not extract generic words like "Pallets" or "Weight".
        7. Temperature: Look for specific degrees (e.g., 34F) or "Reefer" / "Continuous". Return "DRY" if none is found.
        8. Addresses : Address should be in this format :- Warehouse name /n Warehouse address /n City, state zipcode. Address could be messed up sometimes like warehouse can contain first digits or street or something you need to detect that and fix accordingly.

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
                console.warn(`⚠️ Model ${name} failed: ${err.message}`);
            }
        }

        if (!result) {
            throw lastError || new Error("All model fallbacks failed due to quota or availability.");
        }

        let rawResponse = result.response.text();
        rawResponse = rawResponse.replace(/```json/gi, '').replace(/```/g, '').trim();
        
        const parsedData = JSON.parse(rawResponse);
        return res.status(200).json(parsedData);

    } catch (error) {
        console.error("❌ BACKEND AI CRASH:", error.message || error);
        const isQuota = error.message && error.message.includes('429');
        return res.status(500).json({ 
            error: isQuota 
                ? 'Google AI API Quota Exceeded. Please generate a new API key at aistudio.google.com' 
                : 'Failed to process document through AI Engine.' 
        });
    }
}
