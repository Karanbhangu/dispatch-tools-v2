import * as pdfjsLib from 'pdfjs-dist';
import Tesseract from 'tesseract.js';

if (typeof window !== "undefined") {
    pdfjsLib.GlobalWorkerOptions.workerSrc = `https://unpkg.com/pdfjs-dist@${pdfjsLib.version}/build/pdf.worker.min.mjs`;
}

// ============================================================================
// ENTERPRISE LOGISTICS DICTIONARY & HEURISTICS REGISTRY
// ============================================================================
const DICTIONARY = {
    pickupAnchors: ["SHIPPER", "PICKUP", "ORIGIN", "PU", "P/U", "SENDER", "LOAD AT", "STOP 1", "S H I P P E R", "PICKUP 1", "PICKUP 2"],
    dropAnchors: ["CONSIGNEE", "DELIVERY", "DESTINATION", "DEL", "RECEIVER", "UNLOAD AT", "DROP", "C O N S I G N E E", "DELIVERY 1", "DELIVERY 2"],
    commodityKeywords: ["COMMODITY", "DESCRIPTION", "PRODUCT", "ITEMS", "CONTENTS", "MATERIAL", "LIST OF ITEMS", "FREIGHT", "METHOD"],
    tempKeywords: ["TEMP", "TEMPERATURE", "DEGREES", "REEFER", "CLIMATE", "SET TO", "MAINTAIN", "KEEP AT"],
    referenceKeywords: ["PRO#", "PRO #", "PO#", "PO", "REF#", "REFERENCE", "LOAD#", "ORDER#", "BOL#", "PU#", "PICKUP#", "CONF#"],
    regions: [
        "AL","AK","AZ","AR","CA","CO","CT","DE","FL","GA","HI","ID","IL","IN","IA","KS","KY","LA","ME","MD","MA","MI",
        "MN","MS","MO","MT","NE","NV","NH","NJ","NM","NY","NC","ND","OH","OK","OR","PA","RI","SC","SD","TN","TX","UT",
        "VT","VA","WA","WV","WI","WY","AB","BC","MB","NB","NL","NS","NT","NU","ON","PE","QC","SK","YT"
    ],
    noiseToScrub: [
        "SHIPPER INFORMATION:", "CONSIGNEE INFORMATION:", "ADDRESS:", "NAME:", "INSTRUCTIONS:", "PO:", "REF:", 
        "REFERENCE:", "STOP:", "DATE:", "TIME:", "APPT:", "APPOINTMENT:", "HOURS", "STOP NOTES"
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
                    isDigitalText = true; 
                }

                // SORTING: Highly sensitive Y-axis sorting for columnar data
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
                    currentLine += text + " | "; // Added pipe to demarcate columns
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
            
            console.log("\n=======================================================");
            console.log("🧠 RATE CON ENGINE: FINAL EXTRACTED TEXT");
            console.log("=======================================================\n");
            console.log(this.fullText);
            console.log("\n=======================================================\n");
            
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

    executeHeuristicPipeline() {
        this.extractSpecs(); // Run specs first to catch PRO numbers
        this.locateAndScoreAddresses();
        this.extractTargetedDates(); // Replaces generic chronological extraction
    }

    // ========================================================================
    // ALGORITHM 1: EXPLICIT ANCHOR & ZIP SCORING
    // ========================================================================
    locateAndScoreAddresses() {
        let addressBlocks = [];
        let buffer = []; 

        for (let i = 0; i < this.rawLines.length; i++) {
            const line = this.rawLines[i];
            const upperLine = line.toUpperCase();

            buffer.push({ index: i, text: line, upper: upperLine });
            if (buffer.length > 8) buffer.shift(); // Expanded buffer for column layouts

            // Trigger on Zip Code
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
        const lookbackLimit = Math.max(0, zipCodeIndex - 20);

        for (let i = zipCodeIndex; i >= lookbackLimit; i--) {
            const line = this.rawLines[i].toUpperCase();
            if (DICTIONARY.pickupAnchors.some(keyword => line.includes(keyword))) {
                score = { type: "PICKUP", weight: 20 - (zipCodeIndex - i) }; 
                break;
            }
            if (DICTIONARY.dropAnchors.some(keyword => line.includes(keyword))) {
                score = { type: "DROP", weight: 20 - (zipCodeIndex - i) };
                break;
            }
        }
        return score;
    }

    scrubAddressNoise(blockText) {
        let scrubbed = blockText;
        // Strip out column artifacts
        scrubbed = scrubbed.replace(/\|\s*(?:P\/U Date|Delv Date|Order Qty).*$/gim, "");
        
        DICTIONARY.noiseToScrub.forEach(noise => {
            const regex = new RegExp(noise, "ig");
            scrubbed = scrubbed.replace(regex, "");
        });
        
        scrubbed = scrubbed.split('\n').filter(line => {
            if (line.match(/\b\d{3}[-.]?\d{3}[-.]?\d{4}\b/)) return false; 
            if (line.includes("@")) return false; 
            if (line.trim().length < 3) return false;
            if (line.toUpperCase().includes("PICKUP 1") || line.toUpperCase().includes("DELIVERY 1")) return false; 
            return true;
        }).join('\n').replace(/\|/g, "").trim();

        return scrubbed;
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

    // ========================================================================
    // ALGORITHM 2: TARGETED DATE MAPPING
    // ========================================================================
    extractTargetedDates() {
        const upperText = this.fullText.toUpperCase();
        
        // Target specific explicitly labeled dates first
        const explicitPickup = this.fullText.match(/(?:P\/U Date|Pickup Date|Ship Date)\s*\|?\s*(\d{2}\/\d{2}\/\d{4})/i);
        const explicitDrop = this.fullText.match(/(?:Delv Date|Delivery Date|Drop Date)\s*\|?\s*(\d{2}\/\d{2}\/\d{4})/i);

        if (explicitPickup) this.parsedResult.pickupDate = explicitPickup[1];
        if (explicitDrop && this.parsedResult.drops.length > 0) {
            this.parsedResult.drops[0].date = explicitDrop[1];
        }

        // Search for trailing times attached to "Deliver @" or "Pickup#"
        const timeMatchPu = this.fullText.match(/Pickup#.*?(\d{4}-\d{4}|\d{4})/i) || this.fullText.match(/FCFS\s*(.*?)(?:\||$)/i);
        const timeMatchDel = this.fullText.match(/Deliver @\s*(\d{4})/i);

        if (timeMatchPu && !this.parsedResult.pickupTime) this.parsedResult.pickupTime = timeMatchPu[1].trim();
        if (timeMatchDel && this.parsedResult.drops.length > 0) this.parsedResult.drops[0].time = timeMatchDel[1].trim();
        
        // Fallback: If no explicit dates, use chronological
        if (!this.parsedResult.pickupDate) {
            let matches = [...this.fullText.matchAll(REGEX.date)];
            let validDates = [];
            matches.forEach(m => {
                const context = this.fullText.substring(Math.max(0, m.index - 20), Math.min(this.fullText.length, m.index + 20)).toLowerCase();
                if (!context.includes("generated") && !context.includes("printed") && !context.includes("date:")) {
                    validDates.push(m[1]);
                }
            });
            const unique = [...new Set(validDates)];
            if (unique.length > 0) this.parsedResult.pickupDate = unique[0];
            if (unique.length > 1 && this.parsedResult.drops.length > 0) this.parsedResult.drops[0].date = unique[1];
        }
    }

    // ========================================================================
    // ALGORITHM 3: LOAD SPECS
    // ========================================================================
    extractSpecs() {
        const upperText = this.fullText.toUpperCase();

        // Target PRO# specifically, then fallback to Load/PO
        const loadMatch = upperText.match(/(?:PRO\s*#|LOAD\s*#|PO\s*#|CONF\s*#|ORDER\s*#)\s*\|?\s*([A-Z0-9/-]{5,20})/);
        if (loadMatch) this.parsedResult.puNumber = loadMatch[1].replace(/CONF#/g, '').trim();

        const tempMatch = upperText.match(/(?:TEMPERATURE|TEMP)\s*[:\-]?\s*(\d{2,3})/);
        if (tempMatch) {
            this.parsedResult.temp = tempMatch[1] + "F";
        } else if (upperText.includes("REEFER") || upperText.includes("CONTINUOUS")) {
            this.parsedResult.temp = "REEFER";
        } else {
            this.parsedResult.temp = "DRY";
        }

        // Hunt for specific method types
        if (upperText.includes("FLAT") || upperText.includes("FLATBED")) {
            this.parsedResult.commodity = "FLATBED";
        } else {
            const commMatch = this.fullText.match(/(?:Commodity|Product|Description|Items)\s*[:\-]?\s*([A-Za-z\s]{4,30})/i);
            if (commMatch && !commMatch[1].toUpperCase().includes("WEIGHT")) {
                this.parsedResult.commodity = commMatch[1].trim();
            }
        }
    }
}

export default new EnterpriseRateConEngine();
