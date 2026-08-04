// pages/api/parse-ai.js
import { GoogleGenerativeAI } from "@google/generative-ai";

export default async function handler(req, res) {
    // 1. Block unauthorized request types
    if (req.method !== 'POST') {
        return res.status(405).json({ error: 'Method Not Allowed' });
    }

    const { ocrText } = req.body;

    if (!ocrText) {
        return res.status(400).json({ error: 'No OCR text provided' });
    }

    // 2. Explicitly check if the API key exists
    console.log(process.env.GEMINI_API_KEY || "Fuddi");
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
        console.error("❌ BACKEND ERROR: GEMINI_API_KEY is missing from .env.local!");
        return res.status(500).json({ error: 'API Key missing on server.' });
    }

    try {
        console.log("✅ Backend received OCR text, sending to Gemini AI...");
        
        // Initialize the API securely inside the handler
        const genAI = new GoogleGenerativeAI(apiKey);
        const model = genAI.getGenerativeModel({ model: "gemini-1.5-flash" });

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

        const result = await model.generateContent(prompt);
        let rawResponse = result.response.text();

        // Aggressive sanitization
        rawResponse = rawResponse.replace(/```json/gi, '').replace(/```/g, '').trim();
        
        const parsedData = JSON.parse(rawResponse);
        console.log("✅ Gemini successfully parsed the data.");
        
        return res.status(200).json(parsedData);

    } catch (error) {
        // THIS IS THE MONEY LOG: It will print the exact Google API error in your terminal
        console.error("❌ BACKEND AI CRASH:", error.message || error);
        return res.status(500).json({ error: 'Failed to process document through AI Engine.' });
    }
}
