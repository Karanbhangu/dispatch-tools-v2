// pages/api/parse-load-ai.js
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
        console.log("✅ Backend received OCR text, sending to Gemini AI for New Load...");
        const genAI = new GoogleGenerativeAI(apiKey);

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
        Your job is to analyze the text and extract the exact load specifications for our spreadsheet system.

        RULES for EXTRACTION:
        1. Broker Name: Identify the freight brokerage company issuing the load.  If broker name has any fillers like "Logistics", "Logistics LLC", "LLC" dont use that.
        2. Broker Load #: Look for the PRO#, PO#, LOAD#, or ORDER#.
        3. Rate: Find the total rate, price, or amount for the load (e.g., "$4,000.00"). Include the dollar sign.
        4. Pickup Location: Identify the origin. Format STRICTLY as "CITY, ST". DO NOT include street addresses or zip codes.
        5. Drop Locations: Identify the destination. Format STRICTLY as "CITY, ST".
        6. Dates: Map the correct dates to the specific locations. Format as MM/DD/YYYY.
        7. Times: Extract time windows and ALWAYS convert them to 12-hour format with AM/PM. (e.g., "14:00" becomes "2:00 PM", "0800-1200" becomes "8:00 AM - 12:00 PM"). You MUST include AM or PM.
        8. Temperature: Look for specific degrees or "Reefer". Return "DRY" if none is found.

        OUTPUT FORMAT:
        You must return ONLY a valid, raw JSON object. Do not include markdown tags (\`\`\`json), do not include conversational text.
        
        {
            "brokerLoad": "",
            "broker": "",
            "rate": "",
            "fromLocation": "",
            "puDate": "",
            "puTime": "",
            "drops": [
                { "date": "", "time": "", "address": "" }
            ],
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
