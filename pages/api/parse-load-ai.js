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

        const modelNames = ["gemini-3.5-flash", "gemini-3.6-flash", "gemini-2.5-flash"];
        let result = null;
        let lastError = null;

        const prompt = `
        You are a senior logistics dispatcher and an enterprise data extraction AI.
        I am going to provide you with raw OCR text extracted from a freight broker's Rate Confirmation PDF.
        Your job is to analyze the text and extract the exact load specifications for our spreadsheet system.

        RULES for EXTRACTION:
        1. Broker Name: Identify the freight brokerage company issuing the load (e.g., C.H. Robinson, TQL, FRWD Logistics, MK Xpress). 
        2. Broker Load #: Look for the PRO#, PO#, LOAD#, or ORDER#.
        3. Pickup Location: Identify the origin/shipper. Format STRICTLY as "CITY, ST" (e.g., "NEW BERLIN, NY"). DO NOT include street addresses or zip codes.
        4. Drop Locations: Identify the destination/consignee. Format STRICTLY as "CITY, ST". If there are multiple stops, list them all in order. DO NOT include street addresses or zip codes.
        5. Dates: Map the correct dates to the specific pickup and drop locations. Format as MM/DD/YYYY.
        6. Times: Extract time windows (e.g., 0800-1200 or 8AM-3PM).
        7. Temperature: Look for specific degrees (e.g., 34F) or "Reefer" / "Continuous". Return "DRY" if none is found.

        OUTPUT FORMAT:
        You must return ONLY a valid, raw JSON object. Do not include markdown tags (\`\`\`json), do not include conversational text.
        
        {
            "brokerLoad": "",
            "broker": "",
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
