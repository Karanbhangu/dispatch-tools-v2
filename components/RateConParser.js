// components/RateConParser.js
import * as pdfjsLib from 'pdfjs-dist';

if (typeof window !== "undefined") {
    pdfjsLib.GlobalWorkerOptions.workerSrc = `https://unpkg.com/pdfjs-dist@${pdfjsLib.version}/build/pdf.worker.min.mjs`;
}

// ============================================================================
// ENTERPRISE LOGISTICS DICTIONARY & HEURISTICS REGISTRY
// ============================================================================
const DICTIONARY = {
    // Keywords indicating a pickup location
    pickupAnchors: [
        "SHIPPER", "PICKUP", "ORIGIN", "PU", "P/U", "SENDER", "LOAD AT", "STOP 1", "S H I P P E R"
    ],
    // Keywords indicating a delivery location
    dropAnchors: [
        "CONSIGNEE", "DELIVERY", "DESTINATION", "DEL", "RECEIVER", "UNLOAD AT", "DROP", "C O N S I G N E E"
    ],
    // Keywords indicating commodity/freight details
    commodityKeywords: [
        "COMMODITY", "DESCRIPTION", "PRODUCT", "ITEMS", "CONTENTS", "MATERIAL", "LIST OF ITEMS", "FREIGHT"
    ],
    // Keywords indicating temperature requirements
    tempKeywords: [
        "TEMP", "TEMPERATURE", "DEGREES", "REEFER", "CLIMATE", "SET TO", "MAINTAIN", "KEEP AT"
    ],
    // Keywords indicating PO or Load numbers
    referenceKeywords: [
        "PO#", "PO", "REF#", "REFERENCE", "LOAD#", "ORDER#", "BOL#", "PRO#", "PU#", "PICKUP#", "CONF#"
    ],
    // Valid US States and Canadian Provinces for Zip/Postal Code Anchoring
    regions: [
        "AL","AK","AZ","AR","CA","CO","CT","DE","FL","GA","HI","ID","IL","IN","IA","KS","KY","LA","ME","MD","MA","MI",
        "MN","MS","MO","MT","NE","NV","NH","NJ","NM","NY","NC","ND","OH","OK","OR","PA","RI","SC","SD","TN","TX","UT",
        "VT","VA","WA","WV","WI","WY","AB","BC","MB","NB","NL","NS","NT","NU","ON","PE","QC","SK","YT"
    ],
    // Noise words to aggressively scrub from final address blocks
    noiseToScrub: [
        "SHIPPER INFORMATION:", "CONSIGNEE INFORMATION:", "ADDRESS:", "NAME:", "INSTRUCTIONS:", "PO:", "REF:", 
        "REFERENCE:", "STOP:", "DATE:", "TIME:", "APPT:", "APPOINTMENT:"
    ]
};

// ============================================================================
// REGULAR EXPRESSION CATALOG
// ============================================================================
const REGEX = {
    // Standard US Zip Codes (12345 or 12345-6789)
    zipCode: /\b\d{5}(?:-\d{4})?\b/g,
    // Canadian Postal Codes (A1A 1A1)
    canadianPostal: /\b[A-Z]\d[A-Z]\s?\d[A-Z]\d\b/gi,
    // Strict State + Zip Anchor (e.g. "CA 90210")
    stateZipStrict: new RegExp(`\\b(?:${DICTIONARY.regions.join("|")})\\s+\\d{5}(?:-\\d{4})?\\b`, "i"),
    // Dates (MM/DD/YYYY, MM-DD-YY, etc)
    date: /\b((?:0?[1-9]|1[012])[- /.](?:0?[1-9]|[12][0-9]|3[01])[- /.](?:19|20)?\d{2})\b/g,
    // Times (8:00 AM, 1400, 14:00)
    time: /\b((?:[01]?\d|2[0-3])[:]?([0-5]\d)?\s*(?:AM|PM|am|pm)?(?:\s*-\s*(?:[01]?\d|2[0-3])[:]?([0-5]\d)?\s*(?:AM|PM|am|pm)?)?)\b/g,
    // Temperature values (34F, -10 C)
    tempValue: /\b(-?\d{1,3})\s*(?:F|C|DEGREES)?\b/i
};

// ============================================================================
// MAIN ENGINE CLASS
// ============================================================================
class EnterpriseRateConEngine {
    constructor() {
        this.rawLines = [];
        this.fullText = "";
        this.potentialAddresses = [];
        this.parsedResult = {
            pickupDate: "", pickupTime: "", pickupAddress: "",
            drops: [],
            commodity: "", puNumber: "", temp: ""
        };
    }

    /**
     * Master Parsing Initialization
     * @param {File} file - The uploaded PDF file
     * @returns {Object} - The deeply parsed load data
     */
    async parse(file) {
        this.resetState();
        await this.extractTextFromPDF(file);
        this.executeHeuristicPipeline();
        return this.parsedResult;
    }

    resetState() {
        this.rawLines = [];
        this.fullText = "";
        this.potentialAddresses = [];
        this.parsedResult = {
            pickupDate: "", pickupTime: "", pickupAddress: "",
            drops: [], commodity: "", puNumber: "", temp: ""
        };
    }

    /**
     * Phase 1: Spatial Bounding Box Extraction
     * Converts PDF canvas objects into an ordered array of text lines.
     */
    async extractTextFromPDF(file) {
        try {
            const arrayBuffer = await file.arrayBuffer();
            const data = new Uint8Array(arrayBuffer);
            const pdf = await pdfjsLib.getDocument({ data }).promise;
            
            let allLines = [];
            
            for (let i = 1; i <= pdf.numPages; i++) {
                const page = await pdf.getPage(i);
                const textContent = await page.getTextContent();
                
                // Spatial sorting: Sort by Y axis (top down), then X axis (left right)
                // Tolerance of 5px prevents superscripts/subscripts from breaking lines
                textContent.items.sort((a, b) => {
                    if (Math.abs(b.transform[5] - a.transform[5]) > 5) {
                        return b.transform[5] - a.transform[5];
                    }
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
                
                if (currentLine) {
                    allLines.push(currentLine.trim());
                }
            }

            this.rawLines = allLines.filter(line => line.trim().length > 0);
            this.fullText = this.rawLines.join("\n");
            
        } catch (error) {
            console.error("[EnterpriseEngine] PDF Extraction Failure:", error);
            throw new Error("PDF_ENGINE_FAILURE");
        }
    }

    /**
     * Phase 2: Heuristic Execution Pipeline
     * Runs specialized algorithms in sequence to build the final load object.
     */
    executeHeuristicPipeline() {
        this.locateAndScoreAddresses();
        this.extractChronologicalDates();
        this.extractSpecs();
    }

    // ========================================================================
    // ALGORITHM 1: ZIP-CODE ANCHORED ADDRESS SCORING
    // ========================================================================
    /**
     * Hunts for zip codes. When found, it captures the surrounding text block.
     * It then scans the preceding text for "Shipper" or "Consignee" keywords
     * to accurately assign the block to Pickup or Drop.
     */
    locateAndScoreAddresses() {
        let addressBlocks = [];
        let buffer = []; // Rolling buffer of the last 6 lines

        for (let i = 0; i < this.rawLines.length; i++) {
            const line = this.rawLines[i];
            const upperLine = line.toUpperCase();

            buffer.push({ index: i, text: line, upper: upperLine });
            if (buffer.length > 6) buffer.shift();

            // TRIGGER: We found a Zip Code. This means the lines directly above it are the address.
            if (REGEX.stateZipStrict.test(upperLine) || REGEX.canadianPostal.test(upperLine)) {
                
                // Construct the address block from the buffer
                let blockText = buffer.map(b => b.text).join("\n");
                let cleanBlock = this.scrubAddressNoise(blockText);

                // Look backwards in the document (up to 15 lines) to find context (Shipper vs Consignee)
                let contextScore = this.scoreAddressContext(i);

                // Avoid duplicating the exact same block
                if (!addressBlocks.some(b => b.text === cleanBlock)) {
                    addressBlocks.push({
                        text: cleanBlock,
                        originalIndex: i,
                        score: contextScore
                    });
                }
                
                // Reset buffer to prevent overlapping blocks
                buffer = [];
            }
        }

        this.assignAddressesToState(addressBlocks);
    }

    /**
     * Looks upwards from a found Zip Code to determine if it's a Shipper or Receiver.
     */
    scoreAddressContext(zipCodeIndex) {
        let score = { type: "UNKNOWN", weight: 0 };
        const lookbackLimit = Math.max(0, zipCodeIndex - 15);

        for (let i = zipCodeIndex; i >= lookbackLimit; i--) {
            const line = this.rawLines[i].toUpperCase();

            // Did we hit a Pickup keyword?
            if (DICTIONARY.pickupAnchors.some(keyword => line.includes(keyword))) {
                score = { type: "PICKUP", weight: 10 - (zipCodeIndex - i) }; // Closer = higher weight
                break;
            }
            // Did we hit a Drop keyword?
            if (DICTIONARY.dropAnchors.some(keyword => line.includes(keyword))) {
                score = { type: "DROP", weight: 10 - (zipCodeIndex - i) };
                break;
            }
        }
        return score;
    }

    /**
     * Removes generic labels and junk from an address block.
     */
    scrubAddressNoise(blockText) {
        let scrubbed = blockText;
        DICTIONARY.noiseToScrub.forEach(noise => {
            const regex = new RegExp(noise, "ig");
            scrubbed = scrubbed.replace(regex, "");
        });
        
        // Remove trailing lines that look like phone numbers or emails
        scrubbed = scrubbed.split('\n').filter(line => {
            if (line.match(/\b\d{3}[-.]?\d{3}[-.]?\d{4}\b/)) return false; // Phone
            if (line.includes("@")) return false; // Email
            if (line.trim().length < 3) return false; // Junk
            return true;
        }).join('\n');

        return scrubbed.trim();
    }

    /**
     * Sorts scored addresses into the final Pickup and Drops arrays.
     */
    assignAddressesToState(scoredBlocks) {
        let pickups = scoredBlocks.filter(b => b.score.type === "PICKUP");
        let drops = scoredBlocks.filter(b => b.score.type === "DROP");
        let unknowns = scoredBlocks.filter(b => b.score.type === "UNKNOWN");

        // If context scoring worked perfectly
        if (pickups.length > 0) {
            this.parsedResult.pickupAddress = pickups[0].text;
        } else if (unknowns.length > 0) {
            // Fallback: The first address found in the document is usually the pickup
            this.parsedResult.pickupAddress = unknowns[0].text;
            unknowns.shift();
        }

        // Assign remaining blocks to drops
        let allRemaining = [...drops, ...unknowns];
        
        // Sort remaining chronologically by where they appeared in the document
        allRemaining.sort((a, b) => a.originalIndex - b.originalIndex);

        if (allRemaining.length > 0) {
            allRemaining.forEach((block, idx) => {
                this.parsedResult.drops.push({
                    id: Date.now() + idx,
                    date: "",
                    time: "",
                    address: block.text
                });
            });
        } else {
            // Ensure at least one drop exists in state
            this.parsedResult.drops.push({ id: Date.now(), date: "", time: "", address: "" });
        }
    }

    // ========================================================================
    // ALGORITHM 2: CHRONOLOGICAL DATE EXTRACTION
    // ========================================================================
    /**
     * Extracts dates and links them to times if they appear nearby.
     */
    extractChronologicalDates() {
        let matches = [...this.fullText.matchAll(REGEX.date)];
        let validPairs = [];
        
        matches.forEach(m => {
            const dateStr = m[1];
            
            // Expand search radius around the date to find an associated time
            const contextStart = Math.max(0, m.index - 30);
            const contextEnd = Math.min(this.fullText.length, m.index + m[0].length + 50);
            const context = this.fullText.substring(contextStart, contextEnd).replace(/\|/g, ' ');

            // Ignore document generation dates
            if (!context.toLowerCase().includes("generated") && !context.toLowerCase().includes("printed")) {
                let timeMatch = context.match(REGEX.time);
                let timeStr = timeMatch ? timeMatch[0].trim() : "";
                
                // Fix duplicated times from bad PDF tables (e.g. "4:00 AM 4:00 AM")
                if (timeStr) {
                    const parts = timeStr.split(/\s+/);
                    if (parts.length >= 4 && parts[0] === parts[2] && parts[1] === parts[3]) {
                        timeStr = `${parts[0]} ${parts[1]}`;
                    }
                }

                validPairs.push({ date: dateStr, time: timeStr });
            }
        });

        // Deduplicate exact matches
        const uniquePairs = validPairs.filter((v, i, a) => 
            a.findIndex(t => (t.date === v.date && t.time === v.time)) === i
        );

        // Apply to state
        if (uniquePairs.length > 0) {
            this.parsedResult.pickupDate = uniquePairs[0].date;
            this.parsedResult.pickupTime = uniquePairs[0].time;
        }
        
        if (uniquePairs.length > 1 && this.parsedResult.drops.length > 0) {
            // Iterate through remaining dates and apply to drops
            for (let i = 1; i < uniquePairs.length && i <= this.parsedResult.drops.length; i++) {
                this.parsedResult.drops[i-1].date = uniquePairs[i].date;
                this.parsedResult.drops[i-1].time = uniquePairs[i].time;
            }
        }
    }

    // ========================================================================
    // ALGORITHM 3: SPECS (LOAD#, TEMP, COMMODITY)
    // ========================================================================
    extractSpecs() {
        const upperText = this.fullText.toUpperCase();

        // --- 1. LOAD NUMBER ---
        const loadMatch = upperText.match(/(?:LOAD\s*#|PO\s*#|PO:|REFERENCE\s*#|CONF\s*#|ORDER\s*#)\s*[:#]?\s*([A-Z0-9/-]{5,20})/);
        if (loadMatch) {
            // Strip out "CONF#" if it accidentally grouped
            this.parsedResult.puNumber = loadMatch[1].replace(/CONF#/g, '').trim();
        }

        // --- 2. TEMPERATURE ---
        const tempMatch = upperText.match(/(?:TEMPERATURE|TEMP)\s*[:\-]?\s*(\d{2,3})/);
        if (tempMatch) {
            this.parsedResult.temp = tempMatch[1] + "F";
        } else if (upperText.includes("REEFER") || upperText.includes("CONTINUOUS")) {
            this.parsedResult.temp = "REEFER";
        } else {
            this.parsedResult.temp = "DRY";
        }

        // --- 3. COMMODITY ---
        // First try standard keyword matching
        const commMatch = this.fullText.match(/(?:Commodity|Product|Description|Items)\s*[:\-]?\s*([A-Za-z\s]{4,30})/i);
        if (commMatch && !commMatch[1].toUpperCase().includes("WEIGHT")) {
            this.parsedResult.commodity = commMatch[1].trim();
        } else {
            // Deep Table Fallback (for brokers like SFL)
            // Hunts for rows containing Pallet/Pieces, then extracts the largest uppercase word
            for (let line of this.rawLines) {
                if (/Pallet|Pieces|Cases|Skids/i.test(line)) {
                    // Extract words that are fully uppercase and at least 4 letters long
                    const upperWords = line.match(/\b[A-Z]{4,}\b/g);
                    if (upperWords) {
                        // Filter out common table headers
                        const filtered = upperWords.filter(w => !["PALLET", "PIECES", "HAZMAT", "TOTAL", "WEIGHT"].includes(w));
                        if (filtered.length > 0) {
                            this.parsedResult.commodity = filtered[0]; // e.g., "JUICE"
                            break;
                        }
                    }
                }
            }
        }
    }
}

export default new EnterpriseRateConEngine();
