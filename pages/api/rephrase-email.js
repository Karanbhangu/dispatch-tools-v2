// pages/api/rephrase-email.js
import { GoogleGenerativeAI } from "@google/generative-ai";

export default async function handler(req, res) {
    if (req.method !== 'POST') {
        return res.status(405).json({ error: 'Method Not Allowed' });
    }

    const { text } = req.body;

    if (!text) {
        return res.status(400).json({ error: 'No text provided' });
    }

    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
        return res.status(500).json({ error: 'API Key missing on server.' });
    }

    try {
        const genAI = new GoogleGenerativeAI(apiKey);
        
        // Robust fallback loop to handle different SDK versions and region availability
        const modelNames = ["gemini-1.5-flash-latest", "gemini-1.5-flash", "gemini-1.0-pro", "gemini-pro"];
        let result = null;
        let lastError = null;

        const prompt = `
        You are an expert senior freight dispatcher. Your job is to take a rough draft of an email written by a dispatcher and rewrite it to be highly professional, concise, and clear.
        
        RULES:
        1. Correct all grammar, spelling, and punctuation mistakes.
        2. Improve the flow and readability.
        3. Maintain industry-standard logistics terminology (e.g., ETA, BOL, TONU, Lumper, Detention, Layover, FTL, LTL, Reefer).
        4. Keep the tone polite but firm and authoritative, as is standard in broker/carrier communications.
        5. Do not add any conversational filler (like "Here is your email:"). Only output the final rephrased email text.
        6. Do not include signatures (like "Best, [Name]"), as the system handles signatures separately.

        DRAFT EMAIL:
        ${text}
        `;

        for (const name of modelNames) {
            try {
                const model = genAI.getGenerativeModel({ model: name });
                result = await model.generateContent(prompt);
                if (result) {
                    console.log(`✅ AI Rephrase successful using model: ${name}`);
                    break;
                }
            } catch (err) {
                lastError = err;
                console.warn(`⚠️ Model ${name} failed: ${err.message}`);
            }
        }

        if (!result) {
            throw lastError || new Error("All AI model fallbacks failed.");
        }

        let rephrasedText = result.response.text().trim();

        return res.status(200).json({ rephrased: rephrasedText });

    } catch (error) {
        console.error("❌ AI REPHRASE ERROR:", error);
        return res.status(500).json({ error: 'Failed to process text through AI Engine.' });
    }
}
