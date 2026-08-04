// utils/RateConParser.js
import * as pdfjsLib from 'pdfjs-dist/build/pdf';

if (typeof window !== "undefined" && !pdfjsLib.GlobalWorkerOptions.workerSrc) {
    pdfjsLib.GlobalWorkerOptions.workerSrc = `//cdnjs.cloudflare.com/ajax/libs/pdf.js/${pdfjsLib.version}/pdf.worker.min.js`;
}

// --- MASSIVE DICTIONARY OF LOGISTICS ALIASES ---
const DICT = {
    pickup: ["SHIPPER", "PICKUP", "ORIGIN", "PU", "P/U", "SENDER", "LOAD AT", "STOP 1"],
    delivery: ["CONSIGNEE", "DELIVERY", "DESTINATION", "DEL", "RECEIVER", "UNLOAD AT", "DROP"],
    commodity: ["COMMODITY", "DESCRIPTION", "PRODUCT", "ITEMS", "CONTENTS", "MATERIAL", "LIST OF ITEMS"],
    weight: ["WEIGHT", "WGT", "LBS", "POUNDS", "GROSS"],
    temp: ["TEMP", "TEMPERATURE", "DEGREES", "REEFER", "CLIMATE", "SET TO", "MAINTAIN"],
    reference: ["PO#", "PO", "REF#", "REFERENCE", "LOAD#", "ORDER#", "BOL#", "PRO#", "PU#", "PICKUP#"],
    states: ["AL","AK","AZ","AR","CA","CO","CT","DE","FL","GA","HI","ID","IL","IN","IA","KS","KY","LA","ME","MD","MA","MI","MN","MS","MO","MT","NE","NV","NH","NJ","NM","NY","NC","ND","OH","OK","OR","PA","RI","SC","SD","TN","TX","UT","VT","VA","WA","WV","WI","WY"]
};

// --- COMPLEX REGEX PATTERNS ---
const REGEX = {
    zip: /\b\d{5}(?:-\d{4})?\b/,
    stateZip: new RegExp(`\\b(?:${DICT.states.join("|")})\\s+\\d{5}(?:-\\d{4})?\\b`, "i"),
    date: /\b((?:0?[1-9]|1[012])[- /.](?:0?[1-9]|[12][0-9]|3[01])[- /.](?:19|20)?\d{2})\b/g,
    time: /\b((?:[01]?\d|2[0-3])[:]?([0-5]\d)?\s*(?:AM|PM|am|pm)?(?:\s*-\s*(?:[01]?\d|2[0-3])[:]?([0-5]\d)?\s*(?:AM|PM|am|pm)?)?)\b/g,
    tempValue: /\b(-?\d{1,3})\s*(?:F|C|DEGREES)?\b/i
};

class RateConParser {
    constructor() {
        this.rawItems = [];
        this.lines = [];
        this.blocks = [];
        this.fullText = "";
    }

    async parse(file) {
        await this.extractSpatialData(file);
        this.buildContextualLines();
        this.identifyBlocks();
        return this.extractData();
    }

    // ==========================================
    // PHASE 1: SPATIAL DATA EXTRACTION
    // ==========================================
    async extractSpatialData(file) {
        const arrayBuffer = await file.arrayBuffer();
        const pdf = await pdfjsLib.getDocument(arrayBuffer).promise;
        this.rawItems = [];

        for (let i = 1; i <= pdf.numPages; i++) {
            const page = await pdf.getPage(i);
            const textContent = await page.getTextContent();
            
            textContent.items.forEach(item => {
                if (item.str.trim() === "") return; // Skip pure whitespace
                this.rawItems.push({
                    text: item.str,
                    x: item.transform[4],
                    y: item.transform[5],
                    height: item.height,
                    width: item.width,
                    page: i
                });
            });
        }
    }

    // ==========================================
    // PHASE 2: CONTEXTUAL LINE RECONSTRUCTION
    // ==========================================
    // PDFs break tables into random pieces. This rebuilds them based on Y-coordinates.
    buildContextualLines() {
        // Sort top-to-bottom, then left-to-right
        this.rawItems.sort((a, b) => {
            if (Math.abs(b.y - a.y) > 5) return b.y - a.y; // 5px tolerance for line wiggles
            return a.x - b.x;
        });

        let currentLine = { y: -1, items: [] };
        this.lines = [];

        this.rawItems.forEach(item => {
            if (currentLine.y === -1 || Math.abs(currentLine.y - item.y) > 5) {
                if (currentLine.items.length > 0) this.lines.push(currentLine);
                currentLine = { y: item.y, items: [item] };
            } else {
                currentLine.items.push(item);
            }
        });
        if (currentLine.items.length > 0) this.lines.push(currentLine);

        // Build full text for quick regex fallback
        this.fullText = this.lines.map(l => l.items.map(i => i.text).join(" ")).join("\n");
    }

    // ==========================================
    // PHASE 3: LOGICAL ZONING (BLOCKING)
    // ==========================================
    identifyBlocks() {
        // Looks for addresses by finding State + Zip, then grabbing the 2-3 lines above it
        this.blocks = {
            addresses: [],
            dates: [],
            specs: []
        };

        let currentAddressBuffer = [];
        
        for (let i = 0; i < this.lines.length; i++) {
            const lineText = this.lines[i].items.map(it => it.text).join(" ");
            const upperLine = lineText.toUpperCase();

            // Ignore system headers
            if (upperLine.includes("PAGE") || upperLine.includes("GENERATED")) continue;

            currentAddressBuffer.push(lineText);
            if (currentAddressBuffer.length > 4) currentAddressBuffer.shift();

            // Detect an Address Block (Triggered by State + Zip)
            if (REGEX.stateZip.test(upperLine)) {
                let cleanBlock = currentAddressBuffer.join("\n")
                    .replace(/(Shipper Information:|Consignee Information:|Address:|Name:|Stop \d:?)/ig, '')
                    .replace(/^\s*[\r\n]/gm, '')
                    .trim();
                
                // Prevent duplicate blocks
                if (!this.blocks.addresses.includes(cleanBlock)) {
                    this.blocks.addresses.push(cleanBlock);
                }
                currentAddressBuffer = []; // Reset
            }

            // Detect Specs (Commodity, PO, Temp)
            if (DICT.commodity.some(k => upperLine.includes(k)) || 
                DICT.reference.some(k => upperLine.includes(k)) || 
                DICT.temp.some(k => upperLine.includes(k))) {
                this.blocks.specs.push(lineText);
            }
        }
    }

    // ==========================================
    // PHASE 4: AGGRESSIVE DATA EXTRACTION
    // ==========================================
    extractData() {
        let result = {
            pickupDate: "", pickupTime: "", pickupAddress: "",
            drops: [],
            commodity: "", puNumber: "", temp: ""
        };

        // 1. EXTRACT ADDRESSES
        if (this.blocks.addresses.length >= 1) result.pickupAddress = this.blocks.addresses[0];
        if (this.blocks.addresses.length >= 2) {
            for (let i = 1; i < this.blocks.addresses.length; i++) {
                result.drops.push({ id: Date.now() + i, date: "", time: "", address: this.blocks.addresses[i] });
            }
        } else if (this.blocks.addresses.length === 1) {
            result.drops.push({ id: Date.now(), date: "", time: "", address: "" });
        }

        // 2. EXTRACT DATES & TIMES (Chronological Order)
        let matches = [...this.fullText.matchAll(REGEX.date)];
        let validDatetimes = [];
        
        matches.forEach(m => {
            // Find surrounding text to look for times attached to this date
            const contextStart = Math.max(0, m.index - 20);
            const contextEnd = Math.min(this.fullText.length, m.index + m[0].length + 40);
            const context = this.fullText.substring(contextStart, contextEnd).replace(/\|/g, ' ');

            // Ignore print dates
            if (!context.toLowerCase().includes("generated") && !context.toLowerCase().includes("printed")) {
                let timeMatch = context.match(REGEX.time);
                validDatetimes.push({ 
                    date: m[1], 
                    time: timeMatch ? timeMatch[0].trim() : "" 
                });
            }
        });

        // Deduplicate
        const uniqueDT = validDatetimes.filter((v,i,a) => a.findIndex(t => (t.date === v.date && t.time === v.time)) === i);

        if (uniqueDT.length > 0) {
            result.pickupDate = uniqueDT[0].date;
            result.pickupTime = uniqueDT[0].time;
        }
        
        // Map remaining dates to drops
        if (uniqueDT.length > 1 && result.drops.length > 0) {
            for (let i = 1; i < uniqueDT.length && i <= result.drops.length; i++) {
                result.drops[i-1].date = uniqueDT[i].date;
                result.drops[i-1].time = uniqueDT[i].time;
            }
        }

        // 3. EXTRACT REFERENCE / PU NUMBER
        for (let line of this.blocks.specs) {
            const loadMatch = line.match(/(?:Load #|PO:|Reference #|PO|PU#|Order#)\s*[:#]?\s*([A-Z0-9/-]{5,20})/i);
            if (loadMatch) {
                result.puNumber = loadMatch[1].trim();
                break;
            }
        }

        // 4. EXTRACT TEMPERATURE
        const fullUpper = this.fullText.toUpperCase();
        const tempMatch = fullUpper.match(/(?:TEMP|TEMPERATURE|DEGREES)\s*[:\-]?\s*(-?\d{1,3})/);
        if (tempMatch) {
            result.temp = tempMatch[1] + "F";
        } else if (fullUpper.includes("REEFER") || fullUpper.includes("CONTINUOUS") || fullUpper.includes("KEEP COLD")) {
            result.temp = "REEFER";
        } else {
            result.temp = "DRY";
        }

        // 5. EXTRACT COMMODITY (Bypass Tables)
        // Hunting specifically for items between pipes (like SFL) or near weight measurements
        const tableMatch = this.fullText.match(/\|\s*([A-Za-z\s]+)\s*\|\s*[\d,]{3,}\b/);
        if (tableMatch && !tableMatch[1].includes("Pallet") && !tableMatch[1].includes("Pieces")) {
            result.commodity = tableMatch[1].trim();
        } else {
            const fallback = this.fullText.match(/(?:Pallet|Pieces|Type).*?\|\s*([A-Za-z\s]+)\s*\|/i);
            if (fallback) result.commodity = fallback[1].trim();
        }

        // Extreme Fallback for Commodity if standard patterns fail
        if (!result.commodity) {
            const altMatch = this.fullText.match(/(?:COMMODITY|PRODUCT|DESCRIPTION)\s*[:\-]?\s*([A-Z\s]{3,20})/i);
            if (altMatch) result.commodity = altMatch[1].trim();
        }

        return result;
    }
}

export default new RateConParser();
