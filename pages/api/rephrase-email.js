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

    // Try standard production models. 1.5-flash is the fastest for this type of text generation.
    const modelsToTry = ["gemini-1.5-flash", "gemini-1.5-pro", "gemini-1.0-pro"];
    let lastError = null;

    for (const model of modelsToTry) {
        try {
            console.log(`📡 Transmitting direct REST call to ${model}...`);
            
            // Native fetch bypasses the @google/generative-ai SDK entirely
            const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({
                    contents: [{
                        parts: [{ text: prompt }]
                    }],
                    generationConfig: {
                        temperature: 0.7
                    }
                })
            });

            const data = await response.json();

            // Catch HTTP errors returned by Google
            if (!response.ok) {
                throw new Error(data.error?.message || `HTTP Error ${response.status}`);
            }

            // Successfully extracted the text
            if (data.candidates && data.candidates.length > 0) {
                let rephrasedText = data.candidates[0].content.parts[0].text.trim();
                console.log(`✅ Rephrase successful via ${model}`);
                return res.status(200).json({ rephrased: rephrasedText });
            }

        } catch (err) {
            console.warn(`⚠️ Native fetch for ${model} failed: ${err.message}`);
            lastError = err.message;
        }
    }

    // If all models fail, return the exact API error to the client so you can debug
    console.error("❌ AI REPHRASE ERROR:", lastError);
    return res.status(500).json({ 
        error: `API Error: ${lastError}. Please verify your GEMINI_API_KEY has Generative Language API enabled.` 
    });
}
