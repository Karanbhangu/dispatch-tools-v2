import React, { useState, useEffect } from "react";
import Head from "next/head";
import { toast } from "sonner";
import { motion, AnimatePresence } from "framer-motion";
import styles from "../styles/Drivers.module.css";

export default function DriverConversion() {
  const [inputData, setInputData] = useState("");
  const [outputRows, setOutputRows] = useState([]);
  const [clipboardRawData, setClipboardRawData] = useState("");
  const [scanTimer, setScanTimer] = useState(null);
  
  // UX State Machine: 'input' | 'scanning' | 'results'
  const [uiState, setUiState] = useState("input");
  const [isFocused, setIsFocused] = useState(false);
  
  // TOGGLES & DYNAMIC DATA
  const [checkHighway, setCheckHighway] = useState(false);
  const [highwayTrucks, setHighwayTrucks] = useState([]);
  
  // MODAL STATES
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [truckInputText, setTruckInputText] = useState("");
  
  const [isCheckModalOpen, setIsCheckModalOpen] = useState(false);
  const [checkQuery, setCheckQuery] = useState("");

  // Load saved trucks on mount
  useEffect(() => {
      try {
          const saved = localStorage.getItem("dispatch_highway_trucks");
          if (saved) {
              setHighwayTrucks(JSON.parse(saved));
          } else {
              setHighwayTrucks(["1234", "5678"]);
          }
      } catch (e) {
          console.error("Failed to load trucks");
      }
  }, []);

  // --- LOGIC ENGINE ---
  const extractBlocks = (raw) => {
    let blocks = [];
    const re = /"([^"]+)"/g;
    let quoted;

    while ((quoted = re.exec(raw)) !== null) {
      blocks.push(quoted[1]);
    }

    if (blocks.length > 0) {
      return blocks.map((b) => b.replace(/\r/g, "").replace(/\n{2,}/g, "\n").trim()).filter((b) => b.length > 0);
    }

    const blockRegex = /((?:\d{3,8}[^]*?)(?=\n(?=(\d{3,8}\/|\d{3,8}>|$))))/gm;
    let arr = [], m;
    while ((m = blockRegex.exec(raw)) !== null) {
      arr.push(m[1].trim());
    }

    if (arr.length > 0) return arr;
    return raw.split(/\n{2,}/).map((b) => b.trim()).filter((b) => b.length > 0);
  };

  const processBlock = (lines) => {
    if (lines.length < 2) return null;

    const firstLine = lines[0].trim();
    let firstNum = "";

    // --- ROBUST TRUCK EXTRACTION (Handles Swaps like 1433>1460) ---
    if (firstLine.includes('/')) {
        let partBeforeSlash = firstLine.split('/')[0];
        let truckParts = partBeforeSlash.split('>');
        // Always grab the last part in case of a swap, and strip out non-digits
        firstNum = truckParts[truckParts.length - 1].replace(/[^\d]/g, "");
    } else {
        firstNum = firstLine.replace(/[^\d]/g, "").substr(0, 4);
    }

    let cityLineIdx = lines.findIndex((line) => line.includes("@"));
    let cityLine, cityStateRaw, timeOut = "";

    if (cityLineIdx >= 0) {
      cityLine = lines[cityLineIdx];
      cityStateRaw = cityLine.split("@")[0];
      const tmatch = cityLine.match(/@ ?([0-9:]+)\s*([AP]M|am|pm)/i);

      if (tmatch) {
        let orig = tmatch[1] + " " + tmatch[2].toUpperCase();
        timeOut = orig.replace(/^0+/, "");
      } else if (cityLine.toLowerCase().includes("pm") || cityLine.toLowerCase().includes("am")) {
        const tt = cityLine.match(/(\d{1,2})(:\d{2})?\s?(am|pm)/i);
        if (tt) timeOut = (tt[1] + (tt[2] || "") + " " + tt[3].toUpperCase()).replace(/^0+/, "");
      }
    } else {
      cityLine = lines[lines.length - 1];
      cityStateRaw = cityLine || "";
    }

    let cleanCity = cityStateRaw.replace(/,/g, " ").replace(/\s+/g, " ").trim();
    
    let parts = cleanCity.split(" ");
    let cityState = "";
    
    if (parts.length >= 2) {
      let state = parts.pop();
      let city = parts.join(" ");
      cityState = (city + ", " + state).toUpperCase();
    } else {
      cityState = cleanCity.toUpperCase();
    }

    let tempType = "V";
    for (const l of lines) {
      const tempMatch = l.match(/\(([^)]*)\)/);
      if (tempMatch && tempMatch[1].match(/\d+\s*F/i)) {
        tempType = "R";
        break;
      }
    }

    let emptyCol = "";
    let highwayStatus = "";
    
    if (checkHighway && highwayTrucks.includes(firstNum)) {
        highwayStatus = "ON HIGHWAY";
    }

    let rawStrArr = [firstNum, cityState, tempType, emptyCol, timeOut];
    if (checkHighway) rawStrArr.push(highwayStatus);
    const rawStr = rawStrArr.join("\t");

    return { num: firstNum, city: cityState, temp: tempType, empty: emptyCol, time: timeOut, status: highwayStatus, rawStr };
  };

  const handlePasteOrInput = (e) => {
    const val = e.target.value;
    setInputData(val);

    if (scanTimer) clearTimeout(scanTimer);

    if (val.trim() !== "") {
      setUiState("scanning");
      
      const timer = setTimeout(() => {
        executeConversion(val);
      }, 800);
      
      setScanTimer(timer);
    } else {
      setUiState("input");
    }
  };

  const executeConversion = (input) => {
    let blocks = extractBlocks(input.trim());
    let parsedRows = [];
    let clipboardRows = [];

    for (const block of blocks) {
      const lines = block.replace(/^"+|"+$/g, "").split("\n").map((l) => l.trim()).filter((l) => l !== "");
      if (lines.length >= 2) {
        let out = processBlock(lines);
        if (out) {
          parsedRows.push(out);
          clipboardRows.push(out.rawStr);
        }
      }
    }

    if (parsedRows.length > 0) {
      setOutputRows(parsedRows);
      setClipboardRawData(clipboardRows.join("\n"));
      setUiState("results");
      toast.success("Data successfully parsed.");
    } else {
      setOutputRows([]);
      setClipboardRawData("");
      setUiState("input");
      setInputData(""); 
      toast.error("No valid fleet data found to convert."); 
    }
  };

  const handleCopy = () => {
    if (!clipboardRawData.trim()) return;
    navigator.clipboard.writeText(clipboardRawData).then(() => {
        toast.success("Copied to clipboard! ✨");
      }).catch(() => toast.error("Failed to copy"));
  };

  const resetTool = () => {
    if (scanTimer) clearTimeout(scanTimer);
    setInputData("");
    setOutputRows([]);
    setClipboardRawData("");
    setUiState("input");
  };

  const openSettings = () => {
      setTruckInputText(highwayTrucks.join(", "));
      setIsSettingsOpen(true);
  };

  const saveTruckSettings = () => {
      const cleanedArray = Array.from(
          new Set(truckInputText.split(/[\n,\t\s]+/).map(t => t.trim()).filter(Boolean))
      );
      setHighwayTrucks(cleanedArray);
      localStorage.setItem("dispatch_highway_trucks", JSON.stringify(cleanedArray));
      setIsSettingsOpen(false);
      toast.success(`Saved ${cleanedArray.length} highway trucks!`);
      
      if (uiState === 'results') {
          executeConversion(inputData);
      }
  };

  const openCheckModal = () => {
      setCheckQuery("");
      setIsCheckModalOpen(true);
  };

  // Framer Motion Variants
  const tableVariants = { hidden: { opacity: 0 }, show: { opacity: 1, transition: { staggerChildren: 0.03 } } };
  const rowVariants = { hidden: { opacity: 0, y: 10 }, show: { opacity: 1, y: 0, transition: { type: "spring", stiffness: 400, damping: 30 } } };

  return (
    <>
      <Head>
         <title>Delivery to Driver | Dispatch Pro</title>
          <link rel="icon" type="image/svg+xml" href="https://api.iconify.design/material-symbols/local-shipping-rounded.svg?color=%23007aff" />
       </Head>
      
      <div className={styles.pageWrapper}>
        
        <div className={styles.topHeader}>
            <div className={styles.headerTitles}>
                <div className={styles.iconBox}><span className="material-icons-round">sync_alt</span></div>
                <div>
                    <h1 className={styles.pageTitle}>Delivery to Driver Converter</h1>
                    <p className={styles.pageSubtitle}>Paste raw delivery strings. Get clean, copyable driver rows instantly.</p>
                </div>
            </div>
            {uiState === "results" && (
                <div className={styles.headerActions}>
                    <button onClick={resetTool} className={styles.btnSecondary}>
                        <span className="material-icons-round" style={{ fontSize: "18px" }}>restart_alt</span> Start Over
                    </button>
                    <button onClick={handleCopy} className={styles.btnPrimary}>
                        <span className="material-icons-round" style={{ fontSize: "18px" }}>content_copy</span> Copy All
                    </button>
                </div>
            )}
        </div>

        <div className={styles.container}>
            <AnimatePresence mode="wait">
                
                {/* STAGE 1: SMART DROPZONE & TOGGLE */}
                {uiState === "input" && (
                    <motion.div 
                        key="input" className={styles.inputStage}
                        initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, scale: 0.95 }}
                        transition={{ duration: 0.3 }}
                    >
                        {/* THE MASTER TOGGLE */}
                        <div className={styles.toggleWrapper}>
                            <span className={styles.toggleLabel} onClick={() => setCheckHighway(!checkHighway)}>
                                Check Highway Status
                            </span>
                            <div className={`${styles.toggleSwitch} ${checkHighway ? styles.toggleSwitchActive : ''}`} onClick={() => setCheckHighway(!checkHighway)}>
                                <div className={styles.toggleKnob}></div>
                            </div>
                        </div>

                        <div className={`${styles.dropzone} ${isFocused ? styles.dropzoneFocused : ''}`}>
                            <span className={`material-icons-round ${styles.dropIcon} ${isFocused ? styles.dropIconFocused : ''}`}>
                                {isFocused ? 'keyboard_return' : 'content_paste'}
                            </span>
                            <h3>{isFocused ? 'Ready to Paste' : 'Insert Load Data'}</h3>
                            <p>{isFocused ? 'Press Ctrl+V to paste your manifest...' : 'Click anywhere in this box to paste your raw data strings.'}</p>
                            
                            <textarea
                                className={styles.hiddenTextarea}
                                value={inputData}
                                onChange={handlePasteOrInput}
                                onFocus={() => setIsFocused(true)}
                                onBlur={() => setIsFocused(false)}
                                autoFocus
                            ></textarea>
                        </div>
                    </motion.div>
                )}

                {/* STAGE 2: SCANNING TERMINAL */}
                {uiState === "scanning" && (
                    <motion.div 
                        key="scanning" className={styles.scanningStage}
                        initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, y: -20 }}
                        transition={{ type: "spring", stiffness: 400, damping: 25 }}
                    >
                        <div className={styles.scanHeader}>
                            <div className={styles.scanSpinner}></div>
                            <h2>Parsing Data...</h2>
                        </div>
                        <div className={styles.scanTerminal}>
                            <div className={styles.terminalOverlay}></div>
                            <pre>{inputData}</pre>
                        </div>
                    </motion.div>
                )}

                {/* STAGE 3: HYPER-CLEAN DATA TABLE */}
                {uiState === "results" && (
                    <motion.div key="results" className={styles.resultsStage} initial="hidden" animate="show" variants={tableVariants}>
                        <div className={styles.tableWrapper}>
                            <table className={styles.dataTable}>
                                <thead>
                                    <tr>
                                        <th>Number</th>
                                        <th>City, State</th>
                                        <th>Temp</th>
                                        <th>Empty</th>
                                        <th>Time</th>
                                        {checkHighway && <th>Status</th>}
                                    </tr>
                                </thead>
                                <tbody>
                                    {outputRows.map((row, idx) => (
                                        <motion.tr variants={rowVariants} key={idx}>
                                            <td className={styles.colTruck}>{row.num}</td>
                                            <td className={styles.colDest}>{row.city}</td>
                                            <td>
                                                <span className={`${styles.tempBadge} ${row.temp === 'R' ? styles.tempR : styles.tempV}`}>
                                                    {row.temp}
                                                </span>
                                            </td>
                                            <td className={styles.colEmpty}>{row.empty || '-'}</td>
                                            <td className={styles.colTime}>{row.time || '-'}</td>
                                            {checkHighway && (
                                                <td>
                                                    {row.status === "ON HIGHWAY" && (
                                                        <span className={styles.statusBadge}>
                                                            <span className={styles.pulseDot}></span> {row.status}
                                                        </span>
                                                    )}
                                                </td>
                                            )}
                                        </motion.tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    </motion.div>
                )}
            </AnimatePresence>
        </div>

        {/* --- DYNAMIC FLEET SETTINGS FAB GROUP --- */}
        <div className={styles.fabDock}>
            <motion.button 
                className={`${styles.fabButton} ${styles.fabSearch}`}
                onClick={openCheckModal}
                whileHover={{ scale: 1.02, translateY: -4 }}
                whileTap={{ scale: 0.98 }}
                title="Quick Check Truck"
            >
                <div className={styles.fabIconWrapperAlt}>
                    <span className="material-icons-round">search</span>
                </div>
                <span className={styles.fabText}>Quick Check</span>
            </motion.button>

            <motion.button 
                className={styles.fabButton}
                onClick={openSettings}
                whileHover={{ scale: 1.02, translateY: -4 }}
                whileTap={{ scale: 0.98 }}
                title="Configure Highway Fleet"
            >
                <div className={styles.fabIconWrapper}>
                    <span className="material-icons-round">local_shipping</span>
                </div>
                <span className={styles.fabText}>Fleet Settings</span>
            </motion.button>
        </div>

        {/* --- CHECK TRUCK MODAL (HUD STYLE) --- */}
        <AnimatePresence>
            {isCheckModalOpen && (
                <div className={styles.modalOverlay} onClick={() => setIsCheckModalOpen(false)}>
                    <motion.div 
                        className={styles.searchConsoleModal}
                        onClick={(e) => e.stopPropagation()}
                        initial={{ opacity: 0, scale: 0.9, y: 20 }}
                        animate={{ opacity: 1, scale: 1, y: 0 }}
                        exit={{ opacity: 0, scale: 0.9, y: 20 }}
                        transition={{ type: "spring", stiffness: 400, damping: 30 }}
                    >
                        <button className={styles.closeIconBtnFloat} onClick={() => setIsCheckModalOpen(false)}>
                            <span className="material-icons-round">close</span>
                        </button>
                        
                        <div className={styles.searchConsoleHeader}>
                            <span className="material-icons-round">radar</span>
                            <h2>Fleet Locator</h2>
                        </div>
                        
                        <div className={styles.searchConsoleBody}>
                            <input 
                                autoFocus
                                type="text"
                                className={styles.searchConsoleInput}
                                placeholder="Enter Truck #..."
                                value={checkQuery}
                                onChange={(e) => setCheckQuery(e.target.value)}
                            />
                            
                           <div className={styles.searchConsoleResult}>
                                {!checkQuery.trim() ? (
                                    <div className={styles.statusAwaiting}>
                                        <span className="material-icons-round" style={{fontSize: '18px'}}>keyboard</span> 
                                        READY FOR INPUT
                                    </div>
                                ) : highwayTrucks.includes(checkQuery.trim()) ? (
                                    <motion.div 
                                        className={styles.statusFound}
                                        initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }}
                                    >
                                        <div className={styles.pulseRing}></div>
                                        <span className="material-icons-round">verified</span>
                                        ON HIGHWAY FLEET
                                    </motion.div>
                                ) : (
                                    <motion.div 
                                        className={styles.statusMiss}
                                        initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }}
                                    >
                                        <span className="material-icons-round">location_city</span>
                                        LOCAL / UNASSIGNED
                                    </motion.div>
                                )}
                            </div>
                        </div>
                    </motion.div>
                </div>
            )}
        </AnimatePresence>

        {/* --- SETTINGS MODAL --- */}
        <AnimatePresence>
            {isSettingsOpen && (
                <div className={styles.modalOverlay} onClick={() => setIsSettingsOpen(false)}>
                    <motion.div 
                        className={styles.settingsModal}
                        onClick={(e) => e.stopPropagation()}
                        initial={{ opacity: 0, scale: 0.9, y: 20 }}
                        animate={{ opacity: 1, scale: 1, y: 0 }}
                        exit={{ opacity: 0, scale: 0.9, y: 20 }}
                        transition={{ type: "spring", stiffness: 400, damping: 30 }}
                    >
                        <div className={styles.modalHeader}>
                            <div className={styles.modalHeaderTitle}>
                                <span className={`material-icons-round ${styles.modalIcon}`}>settings</span>
                                <h2>Highway Fleet Configuration</h2>
                            </div>
                            <button className={styles.closeIconBtn} onClick={() => setIsSettingsOpen(false)}>
                                <span className="material-icons-round">close</span>
                            </button>
                        </div>

                        <div className={styles.modalBody}>
                            <p className={styles.modalSubtext}>
                                Enter your highway truck numbers below. You can paste them separated by commas, spaces, or newlines.
                            </p>
                            <textarea
                                className={styles.highwayTextarea}
                                value={truckInputText}
                                onChange={(e) => setTruckInputText(e.target.value)}
                                placeholder="e.g. 1301, 1319, 1395&#10;1416&#10;1419"
                            ></textarea>
                            <div className={styles.truckCountBadge}>
                                {truckInputText.split(/[\n,\t\s]+/).filter(Boolean).length} Trucks Recognized
                            </div>
                        </div>

                        <div className={styles.modalFooter}>
                            <button className={styles.btnSecondary} onClick={() => setIsSettingsOpen(false)}>Cancel</button>
                            <button className={styles.btnPrimary} onClick={saveTruckSettings}>
                                <span className="material-icons-round">save</span> Save Configuration
                            </button>
                        </div>
                    </motion.div>
                </div>
            )}
        </AnimatePresence>

      </div>
    </>
  );
}
