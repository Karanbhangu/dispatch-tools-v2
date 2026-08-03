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
  
  // THE NEW MASTER TOGGLE
  const [checkHighway, setCheckHighway] = useState(false);

  // --- LOGIC ENGINE ---
  const highwayTrucks = [
    "1301", "1319", "1395", "1416", "1419", "1423", "1429", "1430", "1431", "1434",
    "1435", "1437", "1441", "1443", "1444", "1445", "1446", "1448", "1449", "1452",
    "1454", "1457", "1459", "1460", "1461", "1462", "1464", "1465", "1466", "1472",
    "1478", "1479", "1485", "1486", "1489", "1490", "1493", "1494", "1497", "1500",
    "1501", "5101", "5103", "5105", "5110", "5112"
  ];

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
    const m = firstLine.match(/^(\d+)\s*\//);

    if (m) firstNum = m[1];
    else firstNum = firstLine.replace(/[^\d]/g, "").substr(0, 4);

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

    // Scrub commas into spaces to fix double-name city formatting (e.g. "M TOWNSHIP,NJ")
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
    
    // Highway Logic Check
    if (checkHighway && highwayTrucks.includes(firstNum)) {
        highwayStatus = "ON HIGHWAY";
    }

    // Dynamic Row Construction (5 columns vs 6 columns)
    let rawStrArr = [firstNum, cityState, tempType, emptyCol, timeOut];
    if (checkHighway) rawStrArr.push(highwayStatus);
    const rawStr = rawStrArr.join("\t");

    return { num: firstNum, city: cityState, temp: tempType, empty: emptyCol, time: timeOut, status: highwayStatus, rawStr };
  };

  // ZERO-CLICK AUTO SCANNER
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

  // Framer Motion Variants
  const tableVariants = {
    hidden: { opacity: 0 },
    show: { opacity: 1, transition: { staggerChildren: 0.03 } }
  };
  const rowVariants = {
    hidden: { opacity: 0, y: 10 },
    show: { opacity: 1, y: 0, transition: { type: "spring", stiffness: 400, damping: 30 } }
  };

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
      </div>
    </>
  );
}
