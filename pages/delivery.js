import React, { useState, useEffect, useMemo } from "react";
import Head from "next/head";
import { toast } from "sonner";
import { motion, AnimatePresence } from "framer-motion";
import styles from "../styles/Delivery.module.css";

export default function DeliveryConversion() {
  const [inputData, setInputData] = useState("");
  const [dayData, setDayData] = useState(null);
  const [isGenerated, setIsGenerated] = useState(false);
  
  // UX States
  const [isFocused, setIsFocused] = useState(false);
  const [showRawPreview, setShowRawPreview] = useState(false);

  const daysOrder = [
    "MONDAY", "TUESDAY", "WEDNESDAY", "THURSDAY", "FRIDAY", "SATURDAY", "SUNDAY",
  ];

  // Calculate rows instantly for the UI
  const rowsDetected = useMemo(() => {
    if (!inputData.trim()) return 0;
    return inputData.split(/\n/).filter(r => r.trim().length > 0).length;
  }, [inputData]);

  // Handle the 1.5s preview delay when data is pasted
  useEffect(() => {
    if (inputData.trim() && !isGenerated) {
        setShowRawPreview(true);
        const timer = setTimeout(() => {
            setShowRawPreview(false);
        }, 1500); // 1.5 seconds of preview
        return () => clearTimeout(timer);
    }
  }, [inputData, isGenerated]);

  const handleConvert = () => {
    const raw = inputData.trim();
    if (!raw) {
        toast.error("Please paste some data first");
        return;
    }

    let parsedDayData = {};
    daysOrder.forEach((d) => (parsedDayData[d] = []));

    const rows = raw.split(/\n/);
    let validRowsProcessed = 0;

    rows.forEach((row) => {
      const parts = row.split(/\t/);
      if (parts.length < 15) return;
      
      validRowsProcessed++;

      const workOrder = parts[0].trim();
      const driverId = parts[11].trim();
      const truckNum = parts[13].trim().toUpperCase();
      const equipment = parts[14].trim().toUpperCase();

      const route = parts[4] || "";
      let destSegments = [];
      if (route.includes(">")) {
        const segments = route.split(/>+/);
        destSegments = segments.slice(1).map((s) => s.replace(/-+$/, "").trim());
      } else {
        destSegments = [route.trim()];
      }

      const dayStr = (parts[8] || "").trim().toUpperCase();
      let parsedDays = [dayStr];
      if (destSegments.length > 1) {
        if (dayStr.includes(",")) parsedDays = dayStr.split(",").map((d) => d.trim());
        else if (dayStr.includes("/")) parsedDays = dayStr.split("/").map((d) => d.trim());
      }

      const timeStr = (parts[9] || "").trim().toUpperCase();
      let parsedTimes = [timeStr];
      if (destSegments.length > 1) {
        if (timeStr.includes(",")) parsedTimes = timeStr.split(",").map((t) => t.trim());
        else if (timeStr.includes("/")) parsedTimes = timeStr.split("/").map((t) => t.trim());
      }

      let dropsByDay = {};

      destSegments.forEach((destRaw, i) => {
        let cleanDestCity = destRaw.replace(/,/g, " ").replace(/\s+/g, " ").trim();
        let locationParts = cleanDestCity.split(" ");
        let destCity = "";
        if (locationParts.length >= 2) {
          let state = locationParts.pop();
          let city = locationParts.join(" ");
          destCity = (city + ", " + state).toUpperCase();
        } else {
          destCity = cleanDestCity.toUpperCase();
        }

        let rawDay = parsedDays[i] || parsedDays[0] || "UNKNOWN";
        let matchedDay = daysOrder.find((d) => rawDay.includes(d)) || rawDay;
        let dropTime = parsedTimes[i] || parsedTimes[parsedTimes.length - 1] || "UNKNOWN";

        let delSuffix = "";
        if (destSegments.length > 1) {
          const ordinals = ["1ST", "2ND", "3RD", "4TH", "5TH", "6TH", "7TH", "8TH"];
          delSuffix = (ordinals[i] || i + 1 + "TH") + " DEL";
        }

        if (!dropsByDay[matchedDay]) dropsByDay[matchedDay] = [];
        dropsByDay[matchedDay].push({ wo: workOrder, loc: destCity, time: dropTime, suffix: delSuffix });
      });

      for (let day in dropsByDay) {
        let drops = dropsByDay[day];
        let rawLines = [`${driverId}/${truckNum} (S/${equipment})`];
        
        drops.forEach((d) => {
          let suffixStr = d.suffix ? ` ${d.suffix}` : "";
          rawLines.push(`${d.wo} ()${suffixStr}`);
          rawLines.push(`${d.loc} @ ${d.time}`);
        });

        if (parsedDayData[day]) {
          parsedDayData[day].push({
            rawString: rawLines.join("\n"),
            driver: driverId,
            truck: truckNum,
            equip: equipment,
            drops: drops,
          });
        }
      }
    });

    if (validRowsProcessed === 0) {
        toast.error("No valid data rows found to process");
    } else {
        setDayData(parsedDayData);
        setIsGenerated(true);
        toast.success("Grid generated successfully.");
    }
  };

  const copyToClipboard = (day) => {
    const data = dayData[day];
    if (!data || data.length === 0) return;
    const clipboardString = data.map((item) => `"${item.rawString}"`).join("\n");

    navigator.clipboard.writeText(clipboardString)
      .then(() => toast.success(`${day} copied to clipboard.`))
      .catch(() => toast.error("Failed to copy"));
  };

  const resetTool = () => {
      setInputData("");
      setDayData(null);
      setIsGenerated(false);
      setShowRawPreview(false);
  };

  const activeDays = dayData ? daysOrder.filter((day) => dayData[day] && dayData[day].length > 0) : [];

  return (
    <>
      <Head><title>Delivery Planner | Dispatch Pro</title></Head>
      
      <div className={styles.mainWrapper}>
        {/* LK Theme Background Decorations */}
        <div className={styles.lkDecorations}>
          <div className={styles.lkBubble} style={{ left: "5%", "--duration": "12s", animationDelay: "0s" }}><img src="https://media1.tenor.com/m/Uv0A84D5aM8AAAAC/crayon-shin-chan-shin.gif" style={{ width: "80px" }} alt="shinchan" /></div>
          <div className={styles.lkBubble} style={{ left: "85%", "--duration": "15s", animationDelay: "3s" }}><img src="https://media1.tenor.com/m/Uv0A84D5aM8AAAAC/crayon-shin-chan-shin.gif" style={{ width: "60px", transform: "scaleX(-1)" }} alt="shinchan" /></div>
          <div className={styles.lkBubble} style={{ left: "20%", "--duration": "8s", fontSize: "40px", animationDelay: "1s" }}>🌸</div>
          <div className={styles.lkBubble} style={{ left: "70%", "--duration": "11s", fontSize: "45px", animationDelay: "4s" }}>✨</div>
          <div className={styles.lkBubble} style={{ left: "45%", "--duration": "9s", fontSize: "35px", animationDelay: "2s" }}>🎀</div>
          <div className={styles.lkBubble} style={{ left: "35%", "--duration": "14s", fontSize: "30px", animationDelay: "5s" }}>💖</div>
        </div>

        <div className={styles.topHeader}>
            <div>
                {/* UPGRADED CLEAR HEADINGS */}
                <h1 className={styles.pageTitle}>Load to Delivery Converter</h1>
                <p className={styles.pageSubtitle}>Quickly format and organize your raw load data into clear daily itineraries.</p>
            </div>
            {isGenerated && (
                <button onClick={resetTool} className={styles.btnSecondary}>
                    <span className="material-icons-round" style={{ fontSize: "16px" }}>restart_alt</span> Start Over
                </button>
            )}
        </div>

        <div className={styles.container}>
          <AnimatePresence mode="wait">
            {!isGenerated && (
              <motion.div 
                key="input-stage"
                className={styles.inputStage}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.95, filter: "blur(4px)" }}
                transition={{ duration: 0.3 }}
              >
                <AnimatePresence mode="wait">
                    {!inputData ? (
                        <motion.div 
                            key="dropzone"
                            className={`${styles.dropzone} ${isFocused ? styles.dropzoneFocused : ''}`}
                            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
                        >
                            {/* DYNAMIC UX FEEDBACK */}
                            <span className={`material-icons-round ${styles.dropIcon} ${isFocused ? styles.dropIconFocused : ''}`}>
                                {isFocused ? 'keyboard_return' : 'content_paste'}
                            </span>
                            <h3>{isFocused ? 'Ready to Paste' : 'Paste Load Data'}</h3>
                            <p>{isFocused ? 'Press Ctrl+V or Cmd+V to insert your data...' : 'Click inside here to paste your spreadsheet rows.'}</p>
                            
                            <textarea
                                className={styles.hiddenTextarea}
                                value={inputData}
                                onChange={(e) => setInputData(e.target.value)}
                                onFocus={() => setIsFocused(true)}
                                onBlur={() => setIsFocused(false)}
                            ></textarea>
                        </motion.div>
                    ) : showRawPreview ? (
                        <motion.div 
                            key="preview"
                            className={styles.rawPreviewState}
                            initial={{ opacity: 0, scale: 0.98 }}
                            animate={{ opacity: 1, scale: 1 }}
                            exit={{ opacity: 0, scale: 0.98 }}
                        >
                            <div className={styles.rawHeader}>
                                <div className={styles.rawSpinner}></div>
                                <span>Scanning {rowsDetected} rows...</span>
                            </div>
                            <pre className={styles.rawTextPreview}>{inputData}</pre>
                        </motion.div>
                    ) : (
                        <motion.div 
                            key="loaded"
                            className={styles.loadedState}
                            initial={{ opacity: 0, scale: 0.98 }}
                            animate={{ opacity: 1, scale: 1 }}
                        >
                            <div className={styles.loadedHeader}>
                                <span className={`material-icons-round ${styles.successIcon}`}>check_circle</span>
                                <div>
                                    <h3>Data Successfully Loaded</h3>
                                    <p>{rowsDetected} raw rows detected and ready for processing.</p>
                                </div>
                            </div>
                            <div className={styles.loadedActions}>
                                <button onClick={() => setInputData("")} className={styles.btnSecondary}>Clear Data</button>
                                <button onClick={handleConvert} className={styles.btnPrimary}>
                                    <span className="material-icons-round" style={{ fontSize: "18px" }}>auto_awesome</span> Generate Deliveries
                                </button>
                            </div>
                        </motion.div>
                    )}
                </AnimatePresence>
              </motion.div>
            )}

            {isGenerated && dayData && (
              <motion.div 
                key="kanban-stage"
                className={styles.kanbanBoard}
                initial={{ opacity: 0, x: 20 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ duration: 0.4, ease: "easeOut" }}
              >
                {activeDays.length === 0 ? (
                  <div className={styles.emptyState}>
                    <span className={`material-icons-round ${styles.emptyStateIcon}`}>inbox</span>
                    <div className={styles.shinchanEmpty}>
                      <img src="https://media1.tenor.com/m/Z-sB-5M1_R0AAAAC/shin-chan-dance.gif" alt="Shinchan Dancing" />
                      <h3>Shinchan says: No Data Processed! 👦🏻✨</h3>
                    </div>
                    <h3 className={styles.normalEmpty}>No valid deliveries extracted.</h3>
                  </div>
                ) : (
                  activeDays.map((day, index) => {
                    const data = dayData[day];
                    return (
                      <motion.div 
                        key={day} 
                        className={styles.kanbanColumn}
                        initial={{ opacity: 0, y: 20 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: index * 0.05 }}
                      >
                        <div className={styles.kanbanHeader}>
                          <div className={styles.kHeaderLeft}>
                            <h3 className={styles.kTitle}>{day}</h3>
                            <span className={styles.kBadge}>{data.length}</span>
                          </div>
                          <button className={styles.kActionBtn} title="Copy Day" onClick={() => copyToClipboard(day)}>
                            <span className="material-icons-round">content_copy</span>
                          </button>
                        </div>
                        
                        <div className={styles.kanbanContent}>
                          {data.map((item, idx) => (
                            <div key={idx} className={styles.proCard}>
                              <div className={styles.proCardHeader}>
                                <div className={styles.proCardTitle}>
                                  <span className="material-icons-round">local_shipping</span>
                                  {item.driver} / {item.truck}
                                </div>
                                <div className={styles.proCardBadge}>{item.equip}</div>
                              </div>
                              
                              <div className={styles.proTimeline}>
                                {item.drops.map((drop, dIdx) => (
                                  <div key={dIdx} className={styles.proNode}>
                                    <div className={styles.proNodeIndicator}>
                                        <div className={styles.proNodeDot}></div>
                                        {dIdx !== item.drops.length - 1 && <div className={styles.proNodeLine}></div>}
                                    </div>
                                    <div className={styles.proNodeContent}>
                                      <div className={styles.proNodeCity}>{drop.loc}</div>
                                      <div className={styles.proNodeMeta}>
                                        <span className={styles.metaItem}>
                                          <span className="material-icons-round">schedule</span>{drop.time}
                                        </span>
                                        <span className={styles.metaItem}>
                                          <span className="material-icons-round">tag</span>{drop.wo}
                                          {drop.suffix && <span className={styles.metaHighlight}>{drop.suffix}</span>}
                                        </span>
                                      </div>
                                    </div>
                                  </div>
                                ))}
                              </div>
                            </div>
                          ))}
                        </div>
                      </motion.div>
                    );
                  })
                )}
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>
    </>
  );
}
