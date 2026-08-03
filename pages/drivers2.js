import React, { useState, useEffect, useMemo } from "react";
import Head from "next/head";
import { toast } from "sonner";
import { motion, AnimatePresence } from "framer-motion";
import styles from "../styles/Drivers2.module.css";

export default function Drivers2Conversion() {
  const [inputData, setInputData] = useState("");
  const [outputRows, setOutputRows] = useState([]);
  const [clipboardRawData, setClipboardRawData] = useState("");
  
  // UX State Machine: 'input' | 'scanning' | 'results'
  const [uiState, setUiState] = useState("input");
  const [isFocused, setIsFocused] = useState(false);

  // --- LOGIC ENGINE ---
  const highwayTrucks = [
    "1301", "1319", "1395", "1416", "1419", "1423", "1429", "1430", "1431", "1434",
    "1435", "1437", "1441", "1443", "1444", "1445", "1446", "1448", "1449", "1452",
    "1454", "1457", "1459", "1460", "1461", "1462", "1464", "1465", "1466", "1472",
    "1478", "1479", "1485", "1486", "1489", "1490", "1493", "1494", "1497", "1500",
    "1501", "5101", "5103", "5105", "5110", "5112"
  ];

  // Auto-scan trigger
  useEffect(() => {
    if (inputData.trim() && uiState === "input") {
      setUiState("scanning");
      const timer = setTimeout(() => {
        executeConversion();
      }, 1200); // 1.2s scanning animation
      return () => clearTimeout(timer);
    }
  }, [inputData, uiState]);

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
      cityStateRaw = cityLine.split("@")[0].trim().replace(/\s+/g, " ");
      const tmatch = cityLine.match(/@ ?([0-9:]+)\s*([AP]M|pm|am)/i);

      if (tmatch) {
        let orig = tmatch[1] + " " + tmatch[2].toUpperCase();
        timeOut = orig.replace(/^0+/, "");
      } else if (cityLine.toLowerCase().includes("pm") || cityLine.toLowerCase().includes("am")) {
        const tt = cityLine.match(/(\d{1,2})(:\d{2})?\s?(am|pm)/i);
        if (tt) timeOut = (tt[1] + (tt[2] || "") + " " + tt[3].toUpperCase()).replace(/^0+/, "");
      }
    } else {
      cityLine = lines[lines.length - 1];
      cityStateRaw = cityLine.trim();
    }

    let parts = cityStateRaw.split(" ");
    let cityState = "";
    if (parts.length >= 2) {
      let state = parts.pop().replace(",", "");
      let city = parts.join(" ");
      cityState = (city + ", " + state).toUpperCase();
    } else {
      cityState = cityStateRaw.toUpperCase();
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
    let highwayStatus = highwayTrucks.includes(firstNum) ? "ON HIGHWAY" : "";

    const rawStr = [firstNum, cityState, tempType, emptyCol, timeOut, highwayStatus].join("\t");

    return { num: firstNum, city: cityState, temp: tempType, empty: emptyCol, time: timeOut, status: highwayStatus, rawStr };
  };

  const executeConversion = () => {
    let input = inputData.trim();
    if (!input) {
      setUiState("input");
      return;
    }

    let blocks = extractBlocks(input);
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
      toast.success("Manifest processed successfully.");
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
        toast.success("Manifest copied to clipboard!");
      }).catch(() => toast.error("Failed to copy"));
  };

  const resetTool = () => {
    setInputData("");
    setOutputRows([]);
    setClipboardRawData("");
    setUiState("input");
  };

  // Metrics Calculation
  const metrics = useMemo(() => {
    if (!outputRows.length) return { total: 0, highway: 0, reefer: 0, van: 0 };
    return {
        total: outputRows.length,
        highway: outputRows.filter(r => r.status === "ON HIGHWAY").length,
        reefer: outputRows.filter(r => r.temp === "R").length,
        van: outputRows.filter(r => r.temp === "V").length
    };
  }, [outputRows]);

  // Framer Motion Variants
  const listVariants = {
    hidden: { opacity: 0 },
    show: { opacity: 1, transition: { staggerChildren: 0.05 } }
  };
  const itemVariants = {
    hidden: { opacity: 0, y: 20, scale: 0.98 },
    show: { opacity: 1, y: 0, scale: 1, transition: { type: "spring", stiffness: 400, damping: 25 } }
  };

  return (
    <>
      <Head><title>Fleet Manifest | Dispatch Pro</title></Head>
      <div className={styles.pageWrapper}>
        
        {/* Dynamic Header */}
        <div className={styles.topHeader}>
            <div className={styles.headerTitles}>
                <div className={styles.iconBox}><span className="material-icons-round">local_shipping</span></div>
                <div>
                    <h1 className={styles.pageTitle}>Fleet Manifest Decoder</h1>
                    <p className={styles.pageSubtitle}>Automatically extract, parse, and format driver statuses.</p>
                </div>
            </div>
            {uiState === "results" && (
                <div className={styles.headerActions}>
                    <button onClick={resetTool} className={styles.btnSecondary}>
                        <span className="material-icons-round" style={{ fontSize: "18px" }}>restart_alt</span> Clear
                    </button>
                    <button onClick={handleCopy} className={styles.btnPrimary}>
                        <span className="material-icons-round" style={{ fontSize: "18px" }}>content_copy</span> Copy Manifest
                    </button>
                </div>
            )}
        </div>

        <div className={styles.container}>
            <AnimatePresence mode="wait">
                
                {/* STAGE 1: THE SMART DROPZONE */}
                {uiState === "input" && (
                    <motion.div 
                        key="input" className={styles.inputStage}
                        initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, scale: 0.95 }}
                        transition={{ duration: 0.3 }}
                    >
                        <div className={`${styles.dropzone} ${isFocused ? styles.dropzoneFocused : ''}`}>
                            <span className={`material-icons-round ${styles.dropIcon} ${isFocused ? styles.dropIconFocused : ''}`}>
                                {isFocused ? 'keyboard_return' : 'data_object'}
                            </span>
                            <h3>{isFocused ? 'Ready to Receive Data' : 'Insert Raw Fleet Data'}</h3>
                            <p>{isFocused ? 'Press Ctrl+V to paste your manifest...' : 'Click anywhere in this box to paste your tracking strings.'}</p>
                            
                            <textarea
                                className={styles.hiddenTextarea}
                                value={inputData}
                                onChange={(e) => setInputData(e.target.value)}
                                onFocus={() => setIsFocused(true)}
                                onBlur={() => setIsFocused(false)}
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
                            <h2>Processing Manifest...</h2>
                        </div>
                        <div className={styles.scanTerminal}>
                            <div className={styles.terminalOverlay}></div>
                            <pre>{inputData}</pre>
                        </div>
                    </motion.div>
                )}

                {/* STAGE 3: DASHBOARD & RESULTS */}
                {uiState === "results" && (
                    <motion.div key="results" className={styles.resultsStage} initial="hidden" animate="show" variants={listVariants}>
                        
                        {/* Telemetry Dashboard */}
                        <motion.div variants={itemVariants} className={styles.telemetryDash}>
                            <div className={styles.metricCard}>
                                <div className={styles.metricIcon}><span className="material-icons-round">groups</span></div>
                                <div className={styles.metricData}>
                                    <h4>Total Drivers</h4>
                                    <span>{metrics.total}</span>
                                </div>
                            </div>
                            <div className={styles.metricDivider}></div>
                            <div className={styles.metricCard}>
                                <div className={`${styles.metricIcon} ${styles.iconHighway}`}><span className="material-icons-round">add_road</span></div>
                                <div className={styles.metricData}>
                                    <h4>On Highway</h4>
                                    <span className={styles.textHighway}>{metrics.highway}</span>
                                </div>
                            </div>
                            <div className={styles.metricDivider}></div>
                            <div className={styles.metricCard}>
                                <div className={`${styles.metricIcon} ${styles.iconReefer}`}><span className="material-icons-round">ac_unit</span></div>
                                <div className={styles.metricData}>
                                    <h4>Reefers (R)</h4>
                                    <span className={styles.textReefer}>{metrics.reefer}</span>
                                </div>
                            </div>
                            <div className={styles.metricDivider}></div>
                            <div className={styles.metricCard}>
                                <div className={`${styles.metricIcon} ${styles.iconVan}`}><span className="material-icons-round">inventory_2</span></div>
                                <div className={styles.metricData}>
                                    <h4>Vans (V)</h4>
                                    <span className={styles.textVan}>{metrics.van}</span>
                                </div>
                            </div>
                        </motion.div>

                        {/* Driver Roster */}
                        <div className={styles.rosterGrid}>
                            {outputRows.map((row, idx) => (
                                <motion.div variants={itemVariants} key={idx} className={styles.driverCard}>
                                    <div className={styles.dcLeft}>
                                        <div className={styles.dcNumLabel}>TRUCK</div>
                                        <div className={styles.dcNum}>{row.num}</div>
                                    </div>
                                    
                                    <div className={styles.dcMid}>
                                        <div className={styles.dcDestination}>
                                            <span className="material-icons-round">place</span>
                                            {row.city}
                                        </div>
                                        <div className={styles.dcTime}>
                                            <span className="material-icons-round">schedule</span>
                                            {row.time || "N/A"}
                                        </div>
                                    </div>

                                    <div className={styles.dcRight}>
                                        {row.status === "ON HIGHWAY" && (
                                            <div className={styles.badgeHighway}>
                                                <span className={styles.pulseDot}></span> ON HIGHWAY
                                            </div>
                                        )}
                                        <div className={`${styles.badgeEquip} ${row.temp === 'R' ? styles.equipReefer : styles.equipVan}`}>
                                            <span className="material-icons-round">{row.temp === 'R' ? 'ac_unit' : 'inventory_2'}</span>
                                            {row.temp === 'R' ? 'REEFER' : 'VAN'}
                                        </div>
                                    </div>
                                </motion.div>
                            ))}
                        </div>
                    </motion.div>
                )}
            </AnimatePresence>
        </div>
      </div>
    </>
  );
}
