// components/NewLoadParser.js
import * as pdfjsLib from 'pdfjs-dist';
import Tesseract from 'tesseract.js';

if (typeof window !== "undefined") {
    pdfjsLib.GlobalWorkerOptions.workerSrc = `https://unpkg.com/pdfjs-dist@${pdfjsLib.version}/build/pdf.worker.min.mjs`;
}

class NewLoadEngine {
    constructor() {
        this.fullText = "";
    }

    async parse(file) {
        this.fullText = "";
        await this.extractTextFromPDF(file);
        return await this.callSecureAIEngine(this.fullText);
    }

    async extractTextFromPDF(file) {
        try {
            const arrayBuffer = await file.arrayBuffer();
            const data = new Uint8Array(arrayBuffer);
            const pdf = await pdfjsLib.getDocument({ data }).promise;
            
            let allLines = [];
            let characterCount = 0;
            
            for (let i = 1; i <= pdf.numPages; i++) {
                const page = await pdf.getPage(i);
                const textContent = await page.getTextContent();
                
                textContent.items.forEach(item => {
                    const text = item.str.trim();
                    if (text) {
                        characterCount += text.length;
                        allLines.push(text);
                    }
                });
            }

            if (characterCount > 40) {
                console.log("[NewLoadEngine] Clean digital text layer found. Bypassing Tesseract.");
                this.fullText = allLines.join(" ");
                return;
            }

            console.warn("[NewLoadEngine] Scanned document detected. Running Tesseract...");
            for (let i = 1; i <= pdf.numPages; i++) {
                const page = await pdf.getPage(i);
                const viewport = page.getViewport({ scale: 1.5 }); 
                const canvas = document.createElement("canvas");
                const ctx = canvas.getContext("2d");
                canvas.height = viewport.height;
                canvas.width = viewport.width;

                await page.render({ canvasContext: ctx, viewport: viewport }).promise;

                const { data: { text } } = await Tesseract.recognize(canvas, 'eng');
                this.fullText += " " + text;
            }
            
        } catch (error) {
            console.error("[NewLoadEngine] PDF Extraction Failure:", error);
            throw new Error("PDF_ENGINE_FAILURE");
        }
    }

    async callSecureAIEngine(ocrText) {
        try {
            // HITTING THE NEW API ENDPOINT
            const response = await fetch('/api/parse-load-ai', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ ocrText })
            });

            if (!response.ok) {
                throw new Error("AI Backend returned an error.");
            }

            const parsedJson = await response.json();

            // Mapping strictly to the NewLoad shape
            return {
                brokerLoad: parsedJson.brokerLoad || "",
                broker: parsedJson.broker || "",
                rate: parsedJson.rate || "", // <--- ADD THIS LINE
                fromLocation: parsedJson.fromLocation || "",
                puDate: parsedJson.puDate || "",
                puTime: parsedJson.puTime || "",
                drops: parsedJson.drops && parsedJson.drops.length > 0 
                    ? parsedJson.drops.map((d, i) => ({ id: Date.now() + i, date: d.date || "", time: d.time || "", address: d.address || "" }))
                    : [{ id: Date.now(), date: "", time: "", address: "" }],
                temp: parsedJson.temp || ""
            };

        } catch (error) {
            console.error("[NewLoadEngine] AI Fetch Error:", error);
            throw new Error("AI_ENGINE_FAILURE");
        }
    }
}

export default new NewLoadEngine();
