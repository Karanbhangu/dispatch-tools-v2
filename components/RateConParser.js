import * as pdfjsLib from 'pdfjs-dist';
import Tesseract from 'tesseract.js';

if (typeof window !== "undefined") {
    // Standard PDF.js worker setup
    pdfjsLib.GlobalWorkerOptions.workerSrc = `https://unpkg.com/pdfjs-dist@${pdfjsLib.version}/build/pdf.worker.min.mjs`;
}

class EnterpriseRateConEngine {
    // --- Existing Single Parse Logic (Mental refactor to distinguish) ---
    async parseSingle(file) {
        const text = await this.extractText(file);
        return await this.callSingleApi(text);
    }

    // --- NEW: BATCH PROCESSING LOGIC ---
    async parseBatch(files) {
        let combinedOcrText = "";

        console.log(`[BatchParser] Starting local text extraction for ${files.length} files...`);

        // 1. Extract text locally from ALL files sequentially to avoid browser crash
        for (const file of files) {
            try {
                const text = await this.extractText(file);
                // User's API delimiter: "=== START PDF: [filename] ==="
                combinedOcrText += `\n\n=== START PDF: ${file.name} ===\n`;
                combinedOcrText += text;
            } catch (err) {
                console.error(`Error extracting text from ${file.name}:`, err);
                combinedOcrText += `\n\n=== START PDF: ${file.name} ===\nError extracting text.`;
            }
        }

        // 2. Send ONE giant combined payload to Gemini 1.5 Flash batch endpoint
        console.log(`[BatchParser] Sending combined text (${(combinedOcrText.length / 1024).toFixed(1)} KB) to Gemini...`);
        return await this.callBatchApi(combinedOcrText);
    }

    // --- Generic text extraction logic (Digital + OCR Fallback) ---
    async extractText(file) {
        try {
            const arrayBuffer = await file.arrayBuffer();
            const data = new Uint8Array(arrayBuffer);
            const pdf = await pdfjsLib.getDocument({ data }).promise;
            
            let allLines = [];
            let isDigitalText = false;
            
            //PASS 1: Digital layer
            for (let i = 1; i <= pdf.numPages; i++) {
                const page = await pdf.getPage(i);
                const textContent = await page.getTextContent();
                
                if (textContent.items.length > 30) isDigitalText = true;

                // Simple layout sorting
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
                    currentLine += item.str + " "; 
                    lastY = item.transform[5];
                });
                if (currentLine) allLines.push(currentLine.trim());
            }

            //PASS 2: Tesseract OCR Fallback
            if (!isDigitalText) {
                console.log(`[Parser] No digital text in ${file.name}, starting OCR...`);
                allLines = await this.performTrueOCR(pdf);
            }

            return allLines.filter(line => line.trim().length > 0).join("\n");
            
        } catch (error) {
            console.error(`Error processing ${file.name}:`, error);
            return `ERROR PROCESSING FILE ${file.name}`;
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
            const lines = text.split('\n').map(line => line.trim());
            ocrLines.push(...lines);
        }
        return ocrLines;
    }

    // --- API BRIDGES ---
    async callSingleApi(ocrText) {
        const response = await fetch('/api/parse-ai', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ ocrText })
        });
        if (!response.ok) throw new Error("Single AI API failed.");
        return await response.json();
    }

    async callBatchApi(combinedOcrText) {
        const response = await fetch('/api/parse-batch-ai', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ combinedOcrText })
        });
        if (!response.ok) {
            const errBody = await response.json();
            throw new Error(errBody.error || "Batch AI API failed.");
        }
        
        // Gemini returns the JSON array defined in user's prompt
        const batchResults = await response.json();

        // Map results to fit the frontend state structure required for single viewing
        return batchResults.map(rawLoad => ({
            fileName: rawLoad.fileName, // critical map
            
            // Map batch structure to main form structure
            pickupDate: rawLoad.puDate,
            pickupTime: rawLoad.puTime,
            pickupAddress: rawLoad.fromLocation, 
            drops: rawLoad.drops || [],
            commodity: "", // Batch prompt didn't ask for commodity
            puNumber: rawLoad.brokerLoad,
            temp: rawLoad.temp
        }));
    }
}

export default new EnterpriseRateConEngine();
