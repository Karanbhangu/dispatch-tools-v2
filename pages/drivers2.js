import React, { useState, useEffect } from "react";
import Head from "next/head";
import styles from "../styles/Drivers2.module.css";

export default function Drivers2Conversion() {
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
  const highwayTrucks = [
    "1301",
    "1319",
    "1395",
    "1416",
    "1419",
    "1423",
    "1429",
    "1430",
    "1431",
    "1434",
    "1435",
    "1437",
    "1441",
    "1443",
    "1444",
    "1445",
    "1446",
    "1448",
    "1449",
    "1452",
    "1454",
    "1457",
    "1459",
    "1460",
    "1461",
    "1462",
    "1464",
    "1465",
    "1466",
    "1472",
    "1478",
    "1479",
    "1485",
    "1486",
    "1489",
    "1490",
    "1493",
    "1494",
    "1497",
    "1500",
    "1501",
    "5101",
    "5103",
    "5105",
    "5110",
    "5112",
    "6",
    "06",
    "7",
    "07",
    "8",
    "08",
    "9",
    "09",
  ];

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

    const blockRegex = /((?:\d{3,8}[^]*?)(?=\n(?=(\d{3,8}\/|\d{3,8}>|$))))/gm;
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
      cityStateRaw = cityLine.split("@")[0].trim().replace(/\s+/g, " ");
      const tmatch = cityLine.match(/@ ?([0-9:]+)\s*([AP]M|pm|am)/i);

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

    // Check Highway Status
    let highwayStatus = "";
    if (highwayTrucks.includes(firstNum)) {
      highwayStatus = "ON HIGHWAY";
    }

    const rawStr = [
      firstNum,
      cityState,
      tempType,
      emptyCol,
      timeOut,
      highwayStatus,
    ].join("\t");

    return {
      num: firstNum,
      city: cityState,
      temp: tempType,
      empty: emptyCol,
      time: timeOut,
      status: highwayStatus,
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
        <title>Driver's Data 2</title>
      </Head>{" "}
      <div className={styles.pageWrapper}>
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
                local_shipping
              </span>
              Drivers 2
            </div>

            <label className={styles.label}>Input Data Blocks</label>
            <div className={styles.captionHelp}>
              Paste your shipping data blocks (quoted or not, as copied from
              Google Sheets)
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
                    <th>STATUS</th>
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
                      <td>
                        {row.status ? (
                          <span className={styles.statusHighlight}>
                            {row.status}
                          </span>
                        ) : (
                          row.status
                        )}
                      </td>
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
