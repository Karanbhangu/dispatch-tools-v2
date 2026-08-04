// components/RateConParser.js
import * as pdfjsLib from 'pdfjs-dist';
import Tesseract from 'tesseract.js';

if (typeof window !== "undefined") {
    pdfjsLib.GlobalWorkerOptions.workerSrc = `https://unpkg.com/pdfjs-dist@${pdfjsLib.version}/build/pdf.worker.min.mjs`;
}

class EnterpriseRateConEngine {
    constructor() {
        this.fullText = "";
    }

    async parse(file) {
        this.fullText = "";
        
        // Step 1: Extract text (Hybrid PDF layer + Tesseract OCR)
        await this.extractTextFromPDF(file);
        
        // Step 2: Send the massive text block to the secure AI backend
        return await this.callSecureAIEngine(this.fullText);
    }

    async extractTextFromPDF(file) {
        try {
            const arrayBuffer = await file.arrayBuffer();
            const data = new Uint8Array(arrayBuffer);
            const pdf = await pdfjsLib.getDocument({ data }).promise;
            
            let allLines = [];
            let isDigitalText = false;
            
            // --- PASS 1: Attempt Standard Digital Text Extraction ---
            for (let i = 1; i <= pdf.numPages; i++) {
                const page = await pdf.getPage(i);
                const textContent = await page.getTextContent();
                
                if (textContent.items.length > 50) isDigitalText = true;

                textContent.items.sort((a, b) => {
                    if (Math.abs(b.transform[5] - a.transform[5]) > 4) return b.transform[5] - a.transform[5];
                    return a.transform[4] - b.transform[4];
                });

                let currentLine = "";
                let lastY = -1;

                textContent.items.forEach(item => {
                    const text = item.str.trim();
                    if (text === "") return;
                    if (lastY !== -1 && Math.abs(lastY - item.transform[5]) > 4) {
                        allLines.push(currentLine.trim());
                        currentLine = "";
                    }
                    currentLine += text + " | "; 
                    lastY = item.transform[5];
                });
                
                if (currentLine) allLines.push(currentLine.trim());
            }

            // --- PASS 2: TRUE OCR FALLBACK (If Scanned/Faxed Image) ---
            if (!isDigitalText) {
                console.warn("[EnterpriseEngine] No text layer found. Initializing Tesseract.js Deep OCR...");
                allLines = await this.performTrueOCR(pdf);
            }

            this.fullText = allLines.filter(line => line.trim().length > 0).join("\n");
            
            console.log("=======================================================");
            console.log("🧠 RAW OCR TEXT GENERATED FOR AI ANALYSIS:");
            console.log("=======================================================\n");
            console.log(this.fullText);
            
        } catch (error) {
            console.error("[EnterpriseEngine] PDF/OCR Extraction Failure:", error);
            throw new Error("PDF_ENGINE_FAILURE");
        }
    }

    async performTrueOCR(pdf) {
        let ocrLines = [];
        for (let i = 1; i <= pdf.numPages; i++) {
            const page = await pdf.getPage(i);
            const viewport = page.getViewport({ scale: 2.0 }); 
            const canvas = document.createElement("canvas");
            const ctx = canvas.getContext("2d");
            canvas.height = viewport.height;
            canvas.width = viewport.width;

            await page.render({ canvasContext: ctx, viewport: viewport }).promise;

            const { data: { text } } = await Tesseract.recognize(canvas, 'eng', {
                logger: m => console.log(`[Tesseract OCR] ${m.status}: ${(m.progress * 100).toFixed(2)}%`)
            });

            const lines = text.split('\n').map(line => line.trim()).filter(line => line.length > 0);
            ocrLines.push(...lines);
        }
        return ocrLines;
    }

    // --- SECURE BACKEND BRIDGE ---
    async callSecureAIEngine(ocrText) {
        try {
            console.log("[EnterpriseEngine] Transmitting OCR data to secure AI backend...");
            
            const response = await fetch('/api/parse-ai', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ ocrText })
            });

            if (!response.ok) {
                throw new Error("AI Backend returned an error.");
            }

            const parsedJson = await response.json();
            
            console.log("=======================================================");
            console.log("✅ AI ENGINE JSON RESPONSE:");
            console.log("=======================================================\n");
            console.log(parsedJson);

            // Structure the data perfectly for your Next.js state
            return {
                pickupDate: parsedJson.pickupDate || "",
                pickupTime: parsedJson.pickupTime || "",
                pickupAddress: parsedJson.pickupAddress || "",
                drops: parsedJson.drops && parsedJson.drops.length > 0 
                    ? parsedJson.drops.map((d, i) => ({ id: Date.now() + i, date: d.date || "", time: d.time || "", address: d.address || "" }))
                    : [{ id: Date.now(), date: "", time: "", address: "" }],
                commodity: parsedJson.commodity || "",
                puNumber: parsedJson.puNumber || "",
                temp: parsedJson.temp || ""
            };

        } catch (error) {
            console.error("[EnterpriseEngine] AI Fetch Error:", error);
            throw new Error("AI_ENGINE_FAILURE");
        }
    }
}

export default new EnterpriseRateConEngine();
