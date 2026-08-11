// pages/api/parse-batch-dispatch.js
import { GoogleGenerativeAI } from "@google/generative-ai";

export default async function handler(req, res) {
    if (req.method !== 'POST') return res.status(405).json({ error: 'Method Not Allowed' });

    // variable name standardized to work with batched OCR utility
    const { batchedText, expectedCount } = req.body;
    if (!batchedText) return res.status(400).json({ error: 'No text data provided.' });

    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) return res.status(500).json({ error: 'AI API Key missing.' });

    try {
        console.log(`✅ AI Engine: Received TRUE BATCH request (${expectedCount} docs)`);
        const genAI = new GoogleGenerativeAI(apiKey);
        
        // Use gold-standard dense-document model
        const model = genAI.getGenerativeModel({ model: "gemini-1.5-pro" });

        const prompt = `
        You are an enterprise logistics AI agent. 
        I am providing you with the raw OCR text extracted from MULTIPLE Rate Confirmation PDFs. 
        Each document is separated by the strict delimiter: "---BEGIN_DOCUMENT_" followed by an index.

        Your job is to parse EACH document individually and return a single JSON array of objects.

        RULES:
        1. Extract the exact Pickup Address, Pickup Date (MM/DD/YYYY), Pickup Time, Drop/Delivery details (Date, Time, Address), Commodity, PU# (Pickup Number), and Temperature (or DRY).
        2. Format dates as MM/DD/YYYY.
        3. Format times as 12-hour AM/PM where possible.
        4. Crucially, you MUST return EXACTLY ${expectedCount} objects in the array.
        5. You MUST extract the FULL exact address for both pickup (fromLocation) and drops (address). 
            Do NOT shorten them to just city and state. Include:
            1. Facility / Shipper / Consignee Name (if present)
            2. Full Street Address
            3. City, State, and Zip Code
        
        OUTPUT FORMAT (Return strictly a JSON array and address in full format):
        [
            {
                "pickupDate": "",
                "pickupTime": "",
                "pickupAddress": "",
                "drops": [ { "date": "", "time": "", "address": "" } ],
                "commodity": "",
                "puNumber": "",
                "temp": ""
            }
        ]

        RAW BATCH TEXT:
        ${batchedText}
        `;

        const result = await model.generateContent(prompt);
        console.log(result)
        let rawResponse = result.response.text().replace(/```json/gi, '').replace(/```/g, '').trim();
        
        // Return strictly the parsed JSON array
        return res.status(200).json(JSON.parse(rawResponse));

    } catch (error) {
        console.error("❌ BATCH AI CRASH:", error);
        return res.status(500).json({ error: 'Failed to parse batch payload.' });
    }
}
