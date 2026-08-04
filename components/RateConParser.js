// utils/RateConParser.js
import * as pdfjsLib from 'pdfjs-dist';

if (typeof window !== "undefined") {
    pdfjsLib.GlobalWorkerOptions.workerSrc = `https://unpkg.com/pdfjs-dist@${pdfjsLib.version}/build/pdf.worker.min.mjs`;
}

class RateConParser {
    constructor() {
        this.rawText = "";
        this.lines = [];
    }

    async parse(file) {
        await this.extractText(file);
        return this.runHeuristics();
    }

    async extractText(file) {
        try {
            const arrayBuffer = await file.arrayBuffer();
            const data = new Uint8Array(arrayBuffer);
            const pdf = await pdfjsLib.getDocument({ data }).promise;
            
            let fullTextArray = [];
            
            for (let i = 1; i <= pdf.numPages; i++) {
                const page = await pdf.getPage(i);
                const textContent = await page.getTextContent();
                
                // Sort by Y (top to bottom), then X (left to right) with a 5px tolerance
                textContent.items.sort((a, b) => {
                    if (Math.abs(b.transform[5] - a.transform[5]) > 5) return b.transform[5] - a.transform[5];
                    return a.transform[4] - b.transform[4];
                });

                let currentLine = "";
                let lastY = -1;

                textContent.items.forEach(item => {
                    if (item.str.trim() === "") return;
                    if (lastY !== -1 && Math.abs(lastY - item.transform[5]) > 5) {
                        fullTextArray.push(currentLine.trim());
                        currentLine = "";
                    }
                    currentLine += item.str + " ";
                    lastY = item.transform[5];
                });
                if (currentLine) fullTextArray.push(currentLine.trim());
            }

            this.lines = fullTextArray.filter(line => line.trim() !== "");
            this.rawText = this.lines.join("\n");
            
        } catch (error) {
            console.error("PDF.js Extraction Error:", error);
            throw new Error("PDF_ENGINE_FAILURE");
        }
    }

    runHeuristics() {
        let result = {
            pickupDate: "", pickupTime: "", pickupAddress: "",
            drops: [],
            commodity: "", puNumber: "", temp: ""
        };

        const upperText = this.rawText.toUpperCase();

        // 1. EXTRACT ADDRESSES (Anchor-Based)
        let shipperBlock = this.extractBlockAfterAnchor(["SHIPPER INFORMATION", "SHIPPER:", "PICKUP:", "ORIGIN:"]);
        let consigneeBlock = this.extractBlockAfterAnchor(["CONSIGNEE INFORMATION", "CONSIGNEE:", "DELIVERY:", "DESTINATION:"]);

        if (shipperBlock) result.pickupAddress = this.cleanAddress(shipperBlock);
        if (consigneeBlock) {
            result.drops.push({ id: Date.now(), date: "", time: "", address: this.cleanAddress(consigneeBlock) });
        } else {
            result.drops.push({ id: Date.now(), date: "", time: "", address: "" });
        }

        // 2. EXTRACT DATES & TIMES
        const dates = this.extractDatesAndTimes();
        if (dates.length > 0) {
            result.pickupDate = dates[0].date;
            result.pickupTime = dates[0].time;
        }
        if (dates.length > 1 && result.drops.length > 0) {
            result.drops[0].date = dates[1].date;
            result.drops[0].time = dates[1].time;
        }

        // 3. EXTRACT LOAD / PO NUMBERS
        const loadMatch = upperText.match(/(?:LOAD\s*#|PO\s*#|PO:|REFERENCE\s*#|CONF\s*#)\s*[:#]?\s*([A-Z0-9/-]{5,20})/);
        if (loadMatch) {
            result.puNumber = loadMatch[1].replace(/CONF#/, '').trim();
        }

        // 4. EXTRACT TEMPERATURE
        const tempMatch = upperText.match(/(?:TEMPERATURE|TEMP)\s*[:\-]?\s*(\d{2,3})/);
        if (tempMatch) {
            result.temp = tempMatch[1] + "F";
        } else if (upperText.includes("REEFER") || upperText.includes("CONTINUOUS")) {
            result.temp = "REEFER";
        } else {
            result.temp = "DRY";
        }

        // 5. EXTRACT COMMODITY
        // Look for common commodity keywords or bypass table formatting
        const commMatch = this.rawText.match(/(?:Commodity|Product|Description|Items)\s*[:\-]?\s*([A-Za-z\s]+)/i);
        if (commMatch && commMatch[1].trim().length > 2) {
            result.commodity = commMatch[1].trim();
        } else {
            // Fallback for SFL-style table rows (e.g., "23 | Pallet | ... | JUICE | 43,014")
            for (let line of this.lines) {
                if (/Pallet|Pieces|Cases/i.test(line) && /[A-Za-z]{4,}/.test(line)) {
                    // Extract the most prominent uppercase word from the row
                    const words = line.match(/\b[A-Z]{4,}\b/g);
                    if (words && !words.includes("PALLET")) {
                        result.commodity = words[0];
                        break;
                    }
                }
            }
        }

        return result;
    }

    // --- HELPER: Anchor Block Extraction ---
    extractBlockAfterAnchor(anchors) {
        for (let i = 0; i < this.lines.length; i++) {
            const upperLine = this.lines[i].toUpperCase();
            if (anchors.some(anchor => upperLine.includes(anchor))) {
                // Grab the next 4-5 lines as the potential address block
                let block = [];
                for (let j = 1; j <= 5; j++) {
                    if (this.lines[i + j]) {
                        const nextLine = this.lines[i + j].trim();
                        // Stop if we hit another header or date
                        if (/(?:Date|Time|PO:|Load|Weight|Contact)/i.test(nextLine)) break;
                        if (nextLine.length > 0 && !/Name:|Address:|Instructions:/i.test(nextLine)) {
                            block.push(nextLine);
                        }
                    }
                }
                return block.join("\n");
            }
        }
        return null;
    }

    // --- HELPER: Clean Address Output ---
    cleanAddress(addressStr) {
        return addressStr
            .replace(/Name:\s*/ig, '')
            .replace(/Address:\s*/ig, '')
            .replace(/PO:\s*[A-Z0-9/-]+/ig, '') // Remove nested POs
            .replace(/^\s*[\r\n]/gm, '')
            .trim();
    }

    // --- HELPER: Chronological Date/Time Extraction ---
    extractDatesAndTimes() {
        const datetimeRegex = /\b(\d{1,2}\/\d{1,2}\/\d{2,4})\b[\s|]*((?:[01]?\d|2[0-3]):[0-5]\d\s*(?:AM|PM|am|pm)?(?:\s*-\s*(?:[01]?\d|2[0-3]):[0-5]\d\s*(?:AM|PM|am|pm)?)?)?/g;
        let matches = [...this.rawText.matchAll(datetimeRegex)];
        let results = [];

        matches.forEach(m => {
            const dateStr = m[1];
            let timeStr = m[2] ? m[2].replace(/\|/g, '').trim() : "";
            
            // Fix duplicated times like "4:00 AM 4:00 AM"
            if (timeStr) {
                const timeParts = timeStr.split(/\s+/);
                if (timeParts.length >= 4 && timeParts[0] === timeParts[2] && timeParts[1] === timeParts[3]) {
                    timeStr = `${timeParts[0]} ${timeParts[1]}`;
                }
            }
            results.push({ date: dateStr, time: timeStr });
        });

        // Deduplicate
        return results.filter((v, i, a) => a.findIndex(t => (t.date === v.date && t.time === v.time)) === i);
    }
}

export default new RateConParser();
