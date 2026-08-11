// components/RateConParser.js
import * as pdfjsLib from 'pdfjs-dist';
import Tesseract from 'tesseract.js';

// Define workerSrc for PDF.js - crucial for Vercel deployment stability
if (typeof window !== "undefined") {
    pdfjsLib.GlobalWorkerOptions.workerSrc = `https://unpkg.com/pdfjs-dist@${pdfjsLib.version}/build/pdf.worker.min.mjs`;
}

class EnterpriseRateConEngine {
    constructor() {
        this.fullText = "";
    }

    // ==========================================
    // EXISTING SINGLE PARSE (Mental Refactor)
    // ==========================================
    async parse(file) {
        this.fullText = "";
        // Extract text locally from standard layer or OCR
        const extractedText = await this.extractTextLocally(file);
        // Transmit to secure SINGLE AI endpoint
        return await this.callSecureAIEngineSingle(extractedText);
    }

    // ==========================================
    // NEW BATCH PARSE (Mental Refactor)
    // ==========================================
    async parseBatch(files) {
        console.log(`[EnterpriseEngine] Initiating text extraction for batch of ${files.length} documents locally...`);
        
        // 1. Extract text locally from ALL files sequentially to avoid browser crash
        const textResults = [];
        for (const file of files) {
            try {
                const text = await this.extractTextLocally(file);
                // User's delimiter required by API: "=== START PDF: [filename] ==="
                textResults.push(`\n\n=== START PDF: ${file.name} ===\n${text}`);
            } catch (err) {
                console.error(`Failed to extract text from ${file.name}:`, err);
                textResults.push(`\n\n=== START PDF: ${file.name} ===\n[Extraction Error]`);
            }
        }

        const combinedPayload = textResults.join("");
        console.log(`[EnterpriseEngine] Transmitting concatenated payload (${(combinedPayload.length / 1024).toFixed(1)} KB) to secure Gemini batch endpoint...`);

        // 2. ONE request transmitting concatenated payload to secure backend BATCH API
        const parsedBatchJsonArray = await this.callSecureAIEngineBatch(combinedPayload);
        console.log(parsedBatchJsonArray)

        // 3. Map batch output back to specific state structure required by single view
        return parsedBatchJsonArray.map(rawLoad => ({
            fileName: rawLoad.fileName, // required map
            
            // Map AI output keys back to state keys used by form
            pickupDate: rawLoad.puDate || "",
            pickupTime: rawLoad.puTime || "",
            pickupAddress: rawLoad.fromLocation || "", 
            drops: rawLoad.drops && rawLoad.drops.length > 0
                ? rawLoad.drops.map(d => ({id: Date.now() + Math.random(), date: d.date || "", time: d.time || "", address: d.address || ""}))
                : [{id: Date.now(), date: "", time: "", address: ""}],
            commodity: "", // Batch API prompt does not extract commodity
            puNumber: rawLoad.brokerLoad || "",
            temp: rawLoad.temp || ""
        }));
    }

    // --- SHARED: Standard layer text + Tesseract OCR fallback ---
    async extractTextLocally(file) {
        try {
            const arrayBuffer = await file.arrayBuffer();
            const data = new Uint8Array(arrayBuffer);
            const pdf = await pdfjsLib.getDocument({ data }).promise;
            
            let allLines = [];
            let isDigitalText = false;
            
            // PASS 1: Attempt standard digital text extraction
            for (let i = 1; i <= pdf.numPages; i++) {
                const page = await pdf.getPage(i);
                const textContent = await page.getTextContent();
                
                if (textContent.items.length > 30) isDigitalText = true;

                textContent.items.sort((a, b) => {
                    if (Math.abs(b.transform[5] - a.transform[5]) > 4) return b.transform[5] - a.transform[5];
                    return a.transform[4] - b.transform[4];
                });

                let currentLine = "";
                let lastY = -1;
                textContent.items.forEach(item => {
                    if (lastY !== -1 && Math.abs(lastY - item.transform[5]) > 4) {
                        allLines.push(currentLine.trim());
                        currentLine = "";
                    }
                    currentLine += item.str + " | "; // Using pipe for column distinction
                    lastY = item.transform[5];
                });
                if (currentLine) allLines.push(currentLine.trim());
            }

            // PASS 2: TRUE OCR Fallback if scanned/ faxed image
            if (!isDigitalText) {
                console.warn(`[EnterpriseEngine] No text layer in ${file.name}. Initializing Tesseract.js Deep OCR...`);
                allLines = await this.performTrueOCR(pdf);
            }

            return allLines.filter(line => line.trim().length > 0).join("\n");
            
        } catch (error) {
            console.error(`Local extraction failed for ${file.name}:`, error);
            return `ERROR PROCESSING FILE: ${file.name}`;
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
                logger: m => {} // quiet logger for performance
            });

            const lines = text.split('\n').map(line => line.trim());
            ocrLines.push(...lines);
        }
        return ocrLines;
    }

    // --- SECURE BACKEND BRIDGES ---
    async callSecureAIEngineSingle(ocrText) {
        const response = await fetch('/api/parse-ai', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ ocrText })
        });
        if (!response.ok) throw new Error("SINGLE_AI_FAILURE");
        return await response.json();
    }

    async callSecureAIEngineBatch(combinedOcrText) {
        const response = await fetch('/api/parse-batch-ai', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ combinedOcrText })
        });
        if (!response.ok) {
            const errJson = await response.json();
            throw new Error(errJson.error || "BATCH_AI_FAILURE");
        }
        return await response.json();
    }
}

export default new EnterpriseRateConEngine();
