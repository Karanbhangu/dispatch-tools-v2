// components/NewLoadParser.js
import * as pdfjsLib from 'pdfjs-dist';
import Tesseract from 'tesseract.js';

if (typeof window !== "undefined") {
    pdfjsLib.GlobalWorkerOptions.workerSrc = `https://unpkg.com/pdfjs-dist@${pdfjsLib.version}/build/pdf.worker.min.mjs`;
}

class NewLoadEngine {
    constructor() { this.fullText = ""; }

    // --- SINGLE FILE PARSE ---
    async parse(file) {
        this.fullText = "";
        await this.extractTextFromPDF(file);
        return await this.callSecureAIEngine(this.fullText, '/api/parse-load-ai');
    }

    // --- BATCH FILE PARSE (NEW) ---
    async parseBatch(files, progressCallback) {
        let combinedText = "";
        
        // 1. Read all files locally to avoid sending massive PDFs over the network
        for (let i = 0; i < files.length; i++) {
            progressCallback(i + 1, files.length, "Reading PDFs...");
            this.fullText = "";
            await this.extractTextFromPDF(files[i]);
            combinedText += `\n=== START PDF: ${files[i].name} ===\n${this.fullText}\n`;
        }

        // 2. Make ONE single API call with all text
        progressCallback(files.length, files.length, "Sending to AI Engine...");
        
        try {
            const response = await fetch('/api/parse-batch-ai', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ combinedOcrText: combinedText })
            });

            if (!response.ok) throw new Error("Batch API failed.");
            return await response.json(); // Returns an array of parsed loads
        } catch (error) {
            console.error("[BatchEngine] Error:", error);
            throw new Error("BATCH_API_FAILURE");
        }
    }

    // --- INTERNAL TEXT EXTRACTOR ---
    async extractTextFromPDF(file) {
        try {
            const arrayBuffer = await file.arrayBuffer();
            const pdf = await pdfjsLib.getDocument({ data: new Uint8Array(arrayBuffer) }).promise;
            let allLines = [];
            let characterCount = 0;
            
            for (let i = 1; i <= pdf.numPages; i++) {
                const page = await pdf.getPage(i);
                const textContent = await page.getTextContent();
                textContent.items.forEach(item => {
                    const text = item.str.trim();
                    if (text) { characterCount += text.length; allLines.push(text); }
                });
            }

            if (characterCount > 40) {
                this.fullText = allLines.join(" ");
                return;
            }

            for (let i = 1; i <= pdf.numPages; i++) {
                const page = await pdf.getPage(i);
                const viewport = page.getViewport({ scale: 1.5 }); 
                const canvas = document.createElement("canvas");
                const ctx = canvas.getContext("2d");
                canvas.height = viewport.height; canvas.width = viewport.width;
                await page.render({ canvasContext: ctx, viewport: viewport }).promise;
                const { data: { text } } = await Tesseract.recognize(canvas, 'eng');
                this.fullText += " " + text;
            }
        } catch (error) {
            console.error("[NewLoadEngine] PDF Extraction Failure:", error);
            throw new Error("PDF_ENGINE_FAILURE");
        }
    }

    async callSecureAIEngine(ocrText, endpoint) {
        const response = await fetch(endpoint, {
            method: 'POST', headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ ocrText })
        });
        if (!response.ok) throw new Error("AI Backend returned an error.");
        return await response.json();
    }
}

export default new NewLoadEngine();
