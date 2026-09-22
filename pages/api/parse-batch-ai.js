// pages/api/parse-batch-ai.js
import { GoogleGenerativeAI } from "@google/generative-ai";

export default async function handler(req, res) {
    if (req.method !== 'POST') return res.status(405).json({ error: 'Method Not Allowed' });

    const { combinedOcrText, includeFullAddress } = req.body;
    if (!combinedOcrText) return res.status(400).json({ error: 'No text provided' });

    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) return res.status(500).json({ error: 'API Key missing.' });

    try {
        console.log("✅ Sending BATCH request to Gemini AI...");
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

        // UPDATED: If includeFullAddress is true, we force it to grab ALL possible pickup numbers.
        const addressRule = includeFullAddress
            ? `3. You MUST extract the FULL exact address for both pickup (fromLocation) and drops (address), including Facility/Warehouse Name \newline Full Street Address \newline City, State, Zip. Make sure to have the new lines it is important.
               4. You MUST ALSO extract ALL possible pickup numbers, PO numbers, order numbers, and reference numbers associated with the pickup, combining them into a comma-separated string in the "brokerLoad" field.`
            : `3. You MUST extract ONLY the City, State (e.g. "Chicago, IL) for pickup (fromLocation) and drops (address). Ignore warehouse names and street numbers.`;

        const tempRule = includeFullAddress ? `AS PER BOL` : `XXF`
        
        const prompt = `
        You are an enterprise logistics AI. 
        I am providing you with the raw text from MULTIPLE Rate Confirmation PDFs. 
        Each document is separated by the delimiter: "=== START PDF: [filename] ==="

        Your job is to parse EACH document individually and return a single JSON array of objects.

        RULES:
        1. Extract Broker Name, Broker Load #, Rate (include $), Origin (City, ST), Destinations (City, ST), Dates (MM/DD/YYYY), Times (12-hour AM/PM), and Temperature (or DRY), If reefer load and no temperature mentioned write ${tempRule}. If broker name has any fillers like "Logistics", "Logistics LLC", "LLC" dont use that.
        2. You MUST include the "fileName" in each object exactly as it appears in the delimiter.
        ${addressRule}
    
        
        OUTPUT FORMAT (Return strictly a JSON array):
        [
            {
                "fileName": "example.pdf",
                "brokerLoad": "",
                "broker": "",
                "rate": "",
                "fromLocation": "",
                "puDate": "",
                "puTime": "",
                "drops": [ { "date": "", "time": "", "address": "" } ],
                "temp": ""
            }
        ]

        RAW BATCH TEXT:
        ${combinedOcrText}
        `;

        for (const name of modelNames) {
            try {
                const model = genAI.getGenerativeModel({ model: name });
                result = await model.generateContent(prompt);
                if (result) break;
            } catch (err) {
                console.warn(`⚠️ Model ${name} failed: ${err.message}`);
            }
        }

        if (!result) throw new Error("All models failed.");

        let rawResponse = result.response.text().replace(/```json/gi, '').replace(/```/g, '').trim();
        return res.status(200).json(JSON.parse(rawResponse));

    } catch (error) {
        console.error("❌ BATCH AI CRASH:", error);
        return res.status(500).json({ error: 'Failed to process batch.' });
    }
}
