// components/RateConParser.js
import * as pdfjsLib from 'pdfjs-dist';
import Tesseract from 'tesseract.js';

if (typeof window !== "undefined") {
    pdfjsLib.GlobalWorkerOptions.workerSrc = `https://unpkg.com/pdfjs-dist@${pdfjsLib.version}/build/pdf.worker.min.mjs`;
}

class EnterpriseRateConEngine {
    // --- TRUE BATCH PROCESSING FLOW ---
    // Extracts text from ALL files locally, then sends ONE payload to the specific API
    async parseBatch(files) {
        let batchedText = "";
        
        console.log(`[EnterpriseEngine] Locally extracting text from ${files.length} documents...`);
        
        // 1. OCR all files sequentially
        for (let i = 0; i < files.length; i++) {
            const extractedText = await this.extractTextFromPDF(files[i]);
            // Aggregate with strict delimiters
            batchedText += `\n\n---BEGIN_DOCUMENT_${i}--- \n`;
            batchedText += extractedText;
            batchedText += `\n---END_DOCUMENT_${i}---\n\n`;
        }
        
        // 2. ONE call to the new secure, dedicated backend API
        return await this.callSecureBatchApi(batchedText, files.length);
    }

    async extractTextFromPDF(file) {
        try {
            const arrayBuffer = await file.arrayBuffer();
            const data = new Uint8Array(arrayBuffer);
            const pdf = await pdfjsLib.getDocument({ data }).promise;
            
            let allLines = [];
            let isDigitalText = false;
            
            // PASS 1: Native Text Layer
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

            // PASS 2: OCR Fallback for scanned/image-based Rate Cons
            if (!isDigitalText) {
                console.warn(`[EnterpriseEngine] Initializing OCR for: ${file.name}...`);
                allLines = await this.performOCR(pdf);
            }

            return allLines.filter(line => line.trim().length > 0).join("\n");

        } catch (error) {
            console.error(`[EnterpriseEngine] Local Text Extraction Failure for ${file.name}:`, error);
            return "TEXT_EXTRACTION_ERROR";
        }
    }

    async performOCR(pdf) {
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
    async callSecureBatchApi(batchedText, expectedCount) {
        try {
            console.log(`[EnterpriseEngine] Transmitting SINGLE aggregated payload to dedicated API...`);
            
            // UPDATED API NAME HERE
            const response = await fetch('/api/parse-batch-dispatch', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ batchedText, expectedCount })
            });

            if (!response.ok) throw new Error("AI Backend API failure.");

            // AI engine returns a strictly parsed JSON ARRAY
            return await response.json();

        } catch (error) {
            console.error("[EnterpriseEngine] Fetch Error:", error);
            throw new Error("AI_ENGINE_COMMUNICATION_FAILURE");
        }
    }
}

export default new EnterpriseRateConEngine();
