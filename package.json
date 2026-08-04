// components/RateConParser.js
import * as pdfjsLib from 'pdfjs-dist';
import Tesseract from 'tesseract.js';

if (typeof window !== "undefined") {
    pdfjsLib.GlobalWorkerOptions.workerSrc = `https://unpkg.com/pdfjs-dist@${pdfjsLib.version}/build/pdf.worker.min.mjs`;
}

const DICTIONARY = {
    pickupAnchors: ["SHIPPER", "PICKUP", "ORIGIN", "PU", "P/U", "SENDER", "LOAD AT", "STOP 1", "S H I P P E R"],
    dropAnchors: ["CONSIGNEE", "DELIVERY", "DESTINATION", "DEL", "RECEIVER", "UNLOAD AT", "DROP", "C O N S I G N E E"],
    commodityKeywords: ["COMMODITY", "DESCRIPTION", "PRODUCT", "ITEMS", "CONTENTS", "MATERIAL", "LIST OF ITEMS", "FREIGHT"],
    tempKeywords: ["TEMP", "TEMPERATURE", "DEGREES", "REEFER", "CLIMATE", "SET TO", "MAINTAIN", "KEEP AT"],
    referenceKeywords: ["PO#", "PO", "REF#", "REFERENCE", "LOAD#", "ORDER#", "BOL#", "PRO#", "PU#", "PICKUP#", "CONF#"],
    regions: [
        "AL","AK","AZ","AR","CA","CO","CT","DE","FL","GA","HI","ID","IL","IN","IA","KS","KY","LA","ME","MD","MA","MI",
        "MN","MS","MO","MT","NE","NV","NH","NJ","NM","NY","NC","ND","OH","OK","OR","PA","RI","SC","SD","TN","TX","UT",
        "VT","VA","WA","WV","WI","WY","AB","BC","MB","NB","NL","NS","NT","NU","ON","PE","QC","SK","YT"
    ],
    noiseToScrub: [
        "SHIPPER INFORMATION:", "CONSIGNEE INFORMATION:", "ADDRESS:", "NAME:", "INSTRUCTIONS:", "PO:", "REF:", 
        "REFERENCE:", "STOP:", "DATE:", "TIME:", "APPT:", "APPOINTMENT:"
    ]
};

const REGEX = {
    zipCode: /\b\d{5}(?:-\d{4})?\b/g,
    canadianPostal: /\b[A-Z]\d[A-Z]\s?\d[A-Z]\d\b/gi,
    stateZipStrict: new RegExp(`\\b(?:${DICTIONARY.regions.join("|")})\\s+\\d{5}(?:-\\d{4})?\\b`, "i"),
    date: /\b((?:0?[1-9]|1[012])[- /.](?:0?[1-9]|[12][0-9]|3[01])[- /.](?:19|20)?\d{2})\b/g,
    time: /\b((?:[01]?\d|2[0-3])[:]?([0-5]\d)?\s*(?:AM|PM|am|pm)?(?:\s*-\s*(?:[01]?\d|2[0-3])[:]?([0-5]\d)?\s*(?:AM|PM|am|pm)?)?)\b/g,
    tempValue: /\b(-?\d{1,3})\s*(?:F|C|DEGREES)?\b/i
};

class EnterpriseRateConEngine {
    constructor() {
        this.resetState();
    }

    resetState() {
        this.rawLines = [];
        this.fullText = "";
        this.parsedResult = {
            pickupDate: "", pickupTime: "", pickupAddress: "",
            drops: [], commodity: "", puNumber: "", temp: ""
        };
    }

    async parse(file) {
        this.resetState();
        await this.extractTextFromPDF(file);
        this.executeHeuristicPipeline();
        return this.parsedResult;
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
                
                if (textContent.items.length > 50) {
                    isDigitalText = true; // Confirmed it has a readable text layer
                }

                textContent.items.sort((a, b) => {
                    if (Math.abs(b.transform[5] - a.transform[5]) > 5) return b.transform[5] - a.transform[5];
                    return a.transform[4] - b.transform[4];
                });

                let currentLine = "";
                let lastY = -1;

                textContent.items.forEach(item => {
                    const text = item.str.trim();
                    if (text === "") return;
                    if (lastY !== -1 && Math.abs(lastY - item.transform[5]) > 5) {
                        allLines.push(currentLine.trim());
                        currentLine = "";
                    }
                    currentLine += text + " ";
                    lastY = item.transform[5];
                });
                
                if (currentLine) allLines.push(currentLine.trim());
            }

            // --- PASS 2: TRUE OCR FALLBACK (If Scanned/Faxed Image) ---
            if (!isDigitalText) {
                console.warn("[EnterpriseEngine] No text layer found. Initializing Tesseract.js Deep OCR...");
                allLines = await this.performTrueOCR(pdf);
            }

            this.rawLines = allLines.filter(line => line.trim().length > 0);
            this.fullText = this.rawLines.join("\n");
            
            // ==========================================================
            // EXPLICIT CONSOLE LOG OF OCR/EXTRACTED TEXT FOR DEBUGGING
            // ==========================================================
            console.log("\n=======================================================");
            console.log("🧠 RATE CON ENGINE: FINAL EXTRACTED TEXT FOR ANALYSIS");
            console.log("=======================================================\n");
            console.log(this.fullText);
            console.log("\n=======================================================\n");
            
        } catch (error) {
            console.error("[EnterpriseEngine] PDF/OCR Extraction Failure:", error);
            throw new Error("PDF_ENGINE_FAILURE");
        }
    }

    // --- NEW: THE DEEP OCR METHOD ---
    async performTrueOCR(pdf) {
        let ocrLines = [];
        
        for (let i = 1; i <= pdf.numPages; i++) {
            const page = await pdf.getPage(i);
            // Scale up to 2.0 to give Tesseract a high-res image to read
            const viewport = page.getViewport({ scale: 2.0 }); 
            
            const canvas = document.createElement("canvas");
            const ctx = canvas.getContext("2d");
            canvas.height = viewport.height;
            canvas.width = viewport.width;

            // Render PDF page visually to the hidden canvas
            await page.render({ canvasContext: ctx, viewport: viewport }).promise;

            // Run Military-Grade OCR on the canvas image
            const { data: { text } } = await Tesseract.recognize(canvas, 'eng', {
                logger: m => console.log(`[Tesseract OCR] ${m.status}: ${(m.progress * 100).toFixed(2)}%`)
            });

            // Split the resulting massive string back into individual lines
            const lines = text.split('\n').map(line => line.trim()).filter(line => line.length > 0);
            ocrLines.push(...lines);
        }
        
        return ocrLines;
    }

    executeHeuristicPipeline() {
        this.locateAndScoreAddresses();
        this.extractChronologicalDates();
        this.extractSpecs();
    }

    locateAndScoreAddresses() {
        let addressBlocks = [];
        let buffer = []; 

        for (let i = 0; i < this.rawLines.length; i++) {
            const line = this.rawLines[i];
            const upperLine = line.toUpperCase();

            buffer.push({ index: i, text: line, upper: upperLine });
            if (buffer.length > 6) buffer.shift();

            if (REGEX.stateZipStrict.test(upperLine) || REGEX.canadianPostal.test(upperLine)) {
                let blockText = buffer.map(b => b.text).join("\n");
                let cleanBlock = this.scrubAddressNoise(blockText);
                let contextScore = this.scoreAddressContext(i);

                if (!addressBlocks.some(b => b.text === cleanBlock)) {
                    addressBlocks.push({ text: cleanBlock, originalIndex: i, score: contextScore });
                }
                buffer = [];
            }
        }
        this.assignAddressesToState(addressBlocks);
    }

    scoreAddressContext(zipCodeIndex) {
        let score = { type: "UNKNOWN", weight: 0 };
        const lookbackLimit = Math.max(0, zipCodeIndex - 15);

        for (let i = zipCodeIndex; i >= lookbackLimit; i--) {
            const line = this.rawLines[i].toUpperCase();
            if (DICTIONARY.pickupAnchors.some(keyword => line.includes(keyword))) {
                score = { type: "PICKUP", weight: 10 - (zipCodeIndex - i) }; 
                break;
            }
            if (DICTIONARY.dropAnchors.some(keyword => line.includes(keyword))) {
                score = { type: "DROP", weight: 10 - (zipCodeIndex - i) };
                break;
            }
        }
        return score;
    }

    scrubAddressNoise(blockText) {
        let scrubbed = blockText;
        DICTIONARY.noiseToScrub.forEach(noise => {
            const regex = new RegExp(noise, "ig");
            scrubbed = scrubbed.replace(regex, "");
        });
        
        scrubbed = scrubbed.split('\n').filter(line => {
            if (line.match(/\b\d{3}[-.]?\d{3}[-.]?\d{4}\b/)) return false; 
            if (line.includes("@")) return false; 
            if (line.trim().length < 3) return false; 
            return true;
        }).join('\n');

        return scrubbed.trim();
    }

    assignAddressesToState(scoredBlocks) {
        let pickups = scoredBlocks.filter(b => b.score.type === "PICKUP");
        let drops = scoredBlocks.filter(b => b.score.type === "DROP");
        let unknowns = scoredBlocks.filter(b => b.score.type === "UNKNOWN");

        if (pickups.length > 0) {
            this.parsedResult.pickupAddress = pickups[0].text;
        } else if (unknowns.length > 0) {
            this.parsedResult.pickupAddress = unknowns[0].text;
            unknowns.shift();
        }

        let allRemaining = [...drops, ...unknowns].sort((a, b) => a.originalIndex - b.originalIndex);

        if (allRemaining.length > 0) {
            allRemaining.forEach((block, idx) => {
                this.parsedResult.drops.push({ id: Date.now() + idx, date: "", time: "", address: block.text });
            });
        } else {
            this.parsedResult.drops.push({ id: Date.now(), date: "", time: "", address: "" });
        }
    }

    extractChronologicalDates() {
        let matches = [...this.fullText.matchAll(REGEX.date)];
        let validPairs = [];
        
        matches.forEach(m => {
            const dateStr = m[1];
            const contextStart = Math.max(0, m.index - 30);
            const contextEnd = Math.min(this.fullText.length, m.index + m[0].length + 50);
            const context = this.fullText.substring(contextStart, contextEnd).replace(/\|/g, ' ');

            if (!context.toLowerCase().includes("generated") && !context.toLowerCase().includes("printed")) {
                let timeMatch = context.match(REGEX.time);
                let timeStr = timeMatch ? timeMatch[0].trim() : "";
                
                if (timeStr) {
                    const parts = timeStr.split(/\s+/);
                    if (parts.length >= 4 && parts[0] === parts[2] && parts[1] === parts[3]) {
                        timeStr = `${parts[0]} ${parts[1]}`;
                    }
                }
                validPairs.push({ date: dateStr, time: timeStr });
            }
        });

        const uniquePairs = validPairs.filter((v, i, a) => a.findIndex(t => (t.date === v.date && t.time === v.time)) === i);

        if (uniquePairs.length > 0) {
            this.parsedResult.pickupDate = uniquePairs[0].date;
            this.parsedResult.pickupTime = uniquePairs[0].time;
        }
        
        if (uniquePairs.length > 1 && this.parsedResult.drops.length > 0) {
            for (let i = 1; i < uniquePairs.length && i <= this.parsedResult.drops.length; i++) {
                this.parsedResult.drops[i-1].date = uniquePairs[i].date;
                this.parsedResult.drops[i-1].time = uniquePairs[i].time;
            }
        }
    }

    extractSpecs() {
        const upperText = this.fullText.toUpperCase();

        const loadMatch = upperText.match(/(?:LOAD\s*#|PO\s*#|PO:|REFERENCE\s*#|CONF\s*#|ORDER\s*#)\s*[:#]?\s*([A-Z0-9/-]{5,20})/);
        if (loadMatch) this.parsedResult.puNumber = loadMatch[1].replace(/CONF#/g, '').trim();

        const tempMatch = upperText.match(/(?:TEMPERATURE|TEMP)\s*[:\-]?\s*(\d{2,3})/);
        if (tempMatch) {
            this.parsedResult.temp = tempMatch[1] + "F";
        } else if (upperText.includes("REEFER") || upperText.includes("CONTINUOUS")) {
            this.parsedResult.temp = "REEFER";
        } else {
            this.parsedResult.temp = "DRY";
        }

        const commMatch = this.fullText.match(/(?:Commodity|Product|Description|Items)\s*[:\-]?\s*([A-Za-z\s]{4,30})/i);
        if (commMatch && !commMatch[1].toUpperCase().includes("WEIGHT")) {
            this.parsedResult.commodity = commMatch[1].trim();
        } else {
            for (let line of this.rawLines) {
                if (/Pallet|Pieces|Cases|Skids/i.test(line)) {
                    const upperWords = line.match(/\b[A-Z]{4,}\b/g);
                    if (upperWords) {
                        const filtered = upperWords.filter(w => !["PALLET", "PIECES", "HAZMAT", "TOTAL", "WEIGHT"].includes(w));
                        if (filtered.length > 0) {
                            this.parsedResult.commodity = filtered[0]; 
                            break;
                        }
                    }
                }
            }
        }
    }
}

export default new EnterpriseRateConEngine();
