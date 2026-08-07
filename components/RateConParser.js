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

    // --- EXISTING SINGLE FILE FLOW ---
    async parse(file) {
        this.fullText = "";
        await this.extractTextFromPDF(file);
        return await this.callSecureAIEngine(this.fullText);
    }

    // --- TRUE BATCH PROCESSING FLOW ---
    async parseBatch(files) {
        let batchedPayload = "";
        
        console.log(`[EnterpriseEngine] Extracting text locally for ${files.length} documents...`);
        
        // 1. Extract text locally for ALL files sequentially
        for (let i = 0; i < files.length; i++) {
            const extractedText = await this.extractTextFromPDF(files[i]);
            // Append with delimiters
            batchedPayload += `\n\n---BEGIN_DOCUMENT_${i}--- \n`;
            batchedPayload += extractedText;
            batchedPayload += `\n---END_DOCUMENT_${i}---\n\n`;
        }
        
        // 2. ONE call to the API
        return await this.callSecureAIEngineBatch(batchedPayload, files.length);
    }

    async extractTextFromPDF(file) {
        try {
            const arrayBuffer = await file.arrayBuffer();
            const data = new Uint8Array(arrayBuffer);
            const pdf = await pdfjsLib.getDocument({ data }).promise;
            
            let allLines = [];
            let isDigitalText = false;
            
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

            if (!isDigitalText) {
                console.warn(`[EnterpriseEngine] Initializing Tesseract for scanned PDF: ${file.name}...`);
                allLines = await this.performTrueOCR(pdf);
            }

            return allLines.filter(line => line.trim().length > 0).join("\n");

        } catch (error) {
            console.error(`[EnterpriseEngine] PDF Extraction Failure for ${file.name}:`, error);
            return "ERROR_EXTRACTING_TEXT";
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
            const { data: { text } } = await Tesseract.recognize(canvas, 'eng');
            const lines = text.split('\n').map(line => line.trim()).filter(line => line.length > 0);
            ocrLines.push(...lines);
        }
        return ocrLines;
    }

    // --- SECURE BACKEND BRIDGE ---
    async callSecureAIEngine(ocrText) {
        try {
            console.log("[EnterpriseEngine] Transmitting SINGLE ocr data to AI backend...");
            const response = await fetch('/api/parse-ai', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ocrText }) });
            if (!response.ok) throw new Error("AI Backend returned an error.");
            return await response.json();
        } catch (error) {
            console.error("[EnterpriseEngine] AI Fetch Error:", error);
            throw new Error("AI_ENGINE_FAILURE");
        }
    }

    // --- SECURE BATCH BACKEND BRIDGE ---
    async callSecureAIEngineBatch(batchedText, expectedCount) {
        try {
            console.log(`[EnterpriseEngine] Transmitting SINGLE payload (${expectedCount} docs) to AI backend...`);
            
            const response = await fetch('/api/parse-batch-ai', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ batchedText, expectedCount })
            });

            if (!response.ok) throw new Error("AI Backend returned an error.");

            return await response.json();

        } catch (error) {
            console.error("[EnterpriseEngine] AI Fetch Error:", error);
            throw new Error("AI_ENGINE_FAILURE");
        }
    }
}

export default new EnterpriseRateConEngine();
