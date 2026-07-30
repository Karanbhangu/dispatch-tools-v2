import React, { useState, useEffect } from "react";
import Head from "next/head";
import styles from "../styles/Drivers.module.css";

export default function DriverConversion() {
  // State
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [passwordInput, setPasswordInput] = useState("");
  const [inputData, setInputData] = useState("");
  const [outputRows, setOutputRows] = useState([]);
  const [clipboardRawData, setClipboardRawData] = useState("");
  const [activeStep, setActiveStep] = useState(1);
  const [toast, setToast] = useState({
    show: false,
    message: "",
    type: "success",
  });

  // Initialization
  useEffect(() => {
    if (sessionStorage.getItem("isAppAuthenticated") === "true") {
      setIsAuthenticated(true);
    }
  }, []);

  const showToast = (message, type = "success") => {
    setToast({ show: true, message, type });
    setTimeout(() => setToast({ show: false, message, type }), 3000);
  };

  const tryUnlock = () => {
    if (passwordInput === "0099") {
      sessionStorage.setItem("isAppAuthenticated", "true");
      setIsAuthenticated(true);
    } else {
      showToast("Oops! Incorrect PIN", "error");
      setPasswordInput("");
    }
  };

  // --- LOGIC ENGINE ---
  const extractBlocks = (raw) => {
    let blocks = [];
    const re = /"([^"]+)"/g;
    let quoted;

    while ((quoted = re.exec(raw)) !== null) {
      blocks.push(quoted[1]);
    }

    if (blocks.length > 0) {
      return blocks
        .map((b) =>
          b
            .replace(/\r/g, "")
            .replace(/\n{2,}/g, "\n")
            .trim()
        )
        .filter((b) => b.length > 0);
    }

    const blockRegex = /((?:\d{3,8}[^]*?)(?=\n(?=(\d{3,8}\/|\d{3,8}\/|$))))/gm;
    let arr = [],
      m;
    while ((m = blockRegex.exec(raw)) !== null) {
      arr.push(m[1].trim());
    }

    if (arr.length > 0) return arr;

    return raw
      .split(/\n{2,}/)
      .map((b) => b.trim())
      .filter((b) => b.length > 0);
  };

  const processBlock = (lines) => {
    if (lines.length < 2) return null;

    const firstLine = lines[0].trim();
    let firstNum = "";
    const m = firstLine.match(/^(\d+)\s*\//);

    if (m) {
      firstNum = m[1];
    } else {
      const n = firstLine.replace(/[^\d]/g, "").substr(0, 4);
      firstNum = n;
    }

    let cityLineIdx = lines.findIndex((line) => line.includes("@"));
    let cityLine,
      cityStateRaw,
      timeOut = "";

    if (cityLineIdx >= 0) {
      cityLine = lines[cityLineIdx];
      cityStateRaw = cityLine.split("@")[0].trim();
      const tmatch = cityLine.match(/@ ?([0-9:]+)\s*([AP]M|am|pm)/i);

      if (tmatch) {
        let orig = tmatch[1] + " " + tmatch[2].toUpperCase();
        timeOut = orig.replace(/^0+/, "");
      } else if (
        cityLine.toLowerCase().includes("pm") ||
        cityLine.toLowerCase().includes("am")
      ) {
        const tt = cityLine.match(/(\d{1,2})(:\d{2})?\s?(am|pm)/i);
        if (tt)
          timeOut = (tt[1] + (tt[2] || "") + " " + tt[3].toUpperCase()).replace(
            /^0+/,
            ""
          );
      }
    } else {
      cityLine = lines[lines.length - 1];
      cityStateRaw = cityLine.trim();
    }

    let cleanCityState = cityStateRaw
      .replace(/,/g, " ")
      .replace(/\s+/g, " ")
      .trim();
    let parts = cleanCityState.split(" ");
    let cityState = "";

    if (parts.length >= 2) {
      let state = parts.pop();
      let city = parts.join(" ");
      cityState = (city + ", " + state).toUpperCase();
    } else {
      cityState = cleanCityState.toUpperCase();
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
    const rawStr = [firstNum, cityState, tempType, emptyCol, timeOut].join(
      "\t"
    );

    return {
      num: firstNum,
      city: cityState,
      temp: tempType,
      empty: emptyCol,
      time: timeOut,
      rawStr,
    };
  };

  const handleConvert = () => {
    let input = inputData.trim();
    if (!input) return;

    let blocks = extractBlocks(input);
    let parsedRows = [];
    let clipboardRows = [];

    for (const block of blocks) {
      const lines = block
        .replace(/^"+|"+$/g, "")
        .split("\n")
        .map((l) => l.trim())
        .filter((l) => l !== "");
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
      setActiveStep(2);
    } else {
      setOutputRows([]);
      setClipboardRawData("");
      setActiveStep(1);
      showToast("No valid blocks found to convert", "error");
    }
  };

  const handleCopy = () => {
    if (!clipboardRawData.trim()) return;

    navigator.clipboard
      .writeText(clipboardRawData)
      .then(() => {
        showToast("Copied to clipboard!");
        setActiveStep(3);
      })
      .catch(() => {
        showToast("Failed to copy", "error");
      });
  };

  const handleKeyDown = (e) => {
    if (e.ctrlKey && e.key === "Enter") {
      handleConvert();
    }
  };

  // Render Auth Overlay
  if (!isAuthenticated) {
    return (
      <div className={styles.modalOverlay}>
        <div className={styles.loginCard}>
          <span
            className="material-icons-round"
            style={{
              fontSize: "48px",
              color: "var(--primary, #4f46e5)",
              marginBottom: "10px",
              display: "inline-block",
            }}
          >
            lock_outline
          </span>
          <h2>System Access</h2>
          <input
            type="password"
            className={styles.loginInput}
            placeholder="••••"
            maxLength={4}
            autoFocus
            value={passwordInput}
            onChange={(e) => setPasswordInput(e.target.value)}
            onKeyPress={(e) => e.key === "Enter" && tryUnlock()}
          />
          <button
            onClick={tryUnlock}
            className={`${styles.btn} ${styles.btnPrimary}`}
            style={{ width: "100%" }}
          >
            Unlock System
          </button>
        </div>
      </div>
    );
  }

  return (
    <>
      <Head>
        <title>Driver's Data</title>
      </Head>
      <div className={styles.pageWrapper}>
        {/* LK Theme Decorations */}
        <div className={styles.lkDecorations}>
          <div
            className={styles.lkBubble}
            style={{ left: "5%", "--duration": "12s", animationDelay: "0s" }}
          >
            <img
              src="https://media1.tenor.com/m/Uv0A84D5aM8AAAAC/crayon-shin-chan-shin.gif"
              style={{ width: "80px" }}
              alt="shinchan"
            />
          </div>
          <div
            className={styles.lkBubble}
            style={{ left: "85%", "--duration": "15s", animationDelay: "3s" }}
          >
            <img
              src="https://media1.tenor.com/m/Uv0A84D5aM8AAAAC/crayon-shin-chan-shin.gif"
              style={{ width: "60px", transform: "scaleX(-1)" }}
              alt="shinchan"
            />
          </div>
          <div
            className={styles.lkBubble}
            style={{
              left: "20%",
              "--duration": "8s",
              fontSize: "40px",
              animationDelay: "1s",
            }}
          >
            🌸
          </div>
          <div
            className={styles.lkBubble}
            style={{
              left: "70%",
              "--duration": "11s",
              fontSize: "45px",
              animationDelay: "4s",
            }}
          >
            ✨
          </div>
          <div
            className={styles.lkBubble}
            style={{
              left: "45%",
              "--duration": "9s",
              fontSize: "35px",
              animationDelay: "2s",
            }}
          >
            🎀
          </div>
          <div
            className={styles.lkBubble}
            style={{
              left: "35%",
              "--duration": "14s",
              fontSize: "30px",
              animationDelay: "5s",
            }}
          >
            💖
          </div>
          <div
            className={styles.lkBubble}
            style={{
              left: "90%",
              "--duration": "10s",
              fontSize: "38px",
              animationDelay: "6s",
            }}
          >
            🦄
          </div>
          <div
            className={styles.lkBubble}
            style={{
              left: "60%",
              "--duration": "13s",
              fontSize: "32px",
              animationDelay: "1.5s",
            }}
          >
            🍭
          </div>
          <div
            className={styles.lkBubble}
            style={{
              left: "15%",
              "--duration": "16s",
              fontSize: "42px",
              animationDelay: "7s",
            }}
          >
            🌈
          </div>
          <div
            className={styles.lkBubble}
            style={{
              left: "75%",
              "--duration": "9s",
              fontSize: "28px",
              animationDelay: "0.5s",
            }}
          >
            🐶
          </div>
        </div>

        <div className={styles.containerHero}>
          <div className={styles.mainCard}>
            <div className={styles.progressRow}>
              <span
                className={`${styles.pillProgress} ${
                  activeStep === 1 ? styles.activePill : ""
                }`}
              >
                1. Paste Data
              </span>
              <span
                className={`${styles.pillProgress} ${
                  activeStep === 2 ? styles.activePill : ""
                }`}
              >
                2. Preview
              </span>
              <span
                className={`${styles.pillProgress} ${
                  activeStep === 3 ? styles.activePill : ""
                }`}
              >
                3. Copy Output
              </span>
            </div>

            <div className={styles.titleApp}>
              <span className={`material-icons-round ${styles.icon}`}>
                auto_awesome_mosaic
              </span>
              Shipping Block Converter
            </div>

            <label className={styles.label}>Input Data Blocks</label>
            <div className={styles.captionHelp}>
              Paste your raw shipping data (quoted or plain) directly from your
              sheets.
            </div>

            <textarea
              className={styles.textarea}
              autoComplete="off"
              placeholder="Paste blocks here..."
              value={inputData}
              onChange={(e) => setInputData(e.target.value)}
              onKeyDown={handleKeyDown}
            ></textarea>

            <div className={styles.btnRow}>
              <button
                className={`${styles.btn} ${styles.btnPrimary}`}
                onClick={handleConvert}
              >
                <span
                  className="material-icons-round"
                  style={{ fontSize: "18px" }}
                >
                  sync_alt
                </span>{" "}
                Convert
              </button>
              <button
                className={`${styles.btn} ${styles.copyBtn}`}
                onClick={handleCopy}
                disabled={outputRows.length === 0}
              >
                <span
                  className="material-icons-round"
                  style={{ fontSize: "18px" }}
                >
                  content_copy
                </span>{" "}
                Copy
              </button>
            </div>

            <div
              className={`${styles.outputbox} ${
                outputRows.length > 0 ? styles.outputboxVisible : ""
              }`}
            >
              <table className={styles.minimalTable}>
                <thead>
                  <tr>
                    <th>NUMBER</th>
                    <th>CITY, STATE</th>
                    <th>TEMP</th>
                    <th>-</th>
                    <th>TIME</th>
                  </tr>
                </thead>
                <tbody>
                  {outputRows.map((row, index) => (
                    <tr key={index}>
                      <td>
                        <strong>{row.num}</strong>
                      </td>
                      <td>{row.city}</td>
                      <td>{row.temp}</td>
                      <td>{row.empty}</td>
                      <td>{row.time}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>

        {/* Toast Notification */}
        <div
          className={`${styles.toast} ${toast.show ? styles.toastShow : ""}`}
        >
          <span
            className="material-icons-round"
            style={{
              color:
                toast.type === "error" ? "var(--danger)" : "var(--success)",
            }}
          >
            {toast.type === "success" ? "check_circle" : "error_outline"}
          </span>
          <span>{toast.message}</span>
        </div>
      </div>
    </>
  );
}
