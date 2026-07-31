import React, { useState } from "react";
import Head from "next/head";
import { toast } from "sonner";
import styles from "../styles/Delivery.module.css";

export default function DeliveryConversion() {
  // State
  const [inputData, setInputData] = useState("");
  const [dayData, setDayData] = useState(null);

  const daysOrder = [
    "MONDAY",
    "TUESDAY",
    "WEDNESDAY",
    "THURSDAY",
    "FRIDAY",
    "SATURDAY",
    "SUNDAY",
  ];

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
        destSegments = segments
          .slice(1)
          .map((s) => s.replace(/-+$/, "").trim());
      } else {
        destSegments = [route.trim()];
      }

      const dayStr = (parts[8] || "").trim().toUpperCase();
      let parsedDays = [dayStr];
      if (destSegments.length > 1) {
        if (dayStr.includes(","))
          parsedDays = dayStr.split(",").map((d) => d.trim());
        else if (dayStr.includes("/"))
          parsedDays = dayStr.split("/").map((d) => d.trim());
      }

      const timeStr = (parts[9] || "").trim().toUpperCase();
      let parsedTimes = [timeStr];
      if (destSegments.length > 1) {
        if (timeStr.includes(","))
          parsedTimes = timeStr.split(",").map((t) => t.trim());
        else if (timeStr.includes("/"))
          parsedTimes = timeStr.split("/").map((t) => t.trim());
      }

      let dropsByDay = {};

      destSegments.forEach((destRaw, i) => {
        let cleanDestCity = destRaw
          .replace(/,/g, " ")
          .replace(/\s+/g, " ")
          .trim();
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

        let dropTime =
          parsedTimes[i] || parsedTimes[parsedTimes.length - 1] || "UNKNOWN";

        let delSuffix = "";
        if (destSegments.length > 1) {
          const ordinals = [
            "1ST",
            "2ND",
            "3RD",
            "4TH",
            "5TH",
            "6TH",
            "7TH",
            "8TH",
          ];
          delSuffix = (ordinals[i] || i + 1 + "TH") + " DEL";
        }

        if (!dropsByDay[matchedDay]) dropsByDay[matchedDay] = [];

        dropsByDay[matchedDay].push({
          wo: workOrder,
          loc: destCity,
          time: dropTime,
          suffix: delSuffix,
        });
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
        toast.success("Data processed successfully!");
    }
  };

  const copyToClipboard = (day) => {
    const data = dayData[day];
    if (!data || data.length === 0) return;
    const clipboardString = data
      .map((item) => `"${item.rawString}"`)
      .join("\n");

    navigator.clipboard
      .writeText(clipboardString)
      .then(() => {
        toast.success(`${day} copied flawlessly! ✨`);
      })
      .catch(() => {
        toast.error("Failed to copy");
      });
  };

  // Derived state for rendering
  const activeDays = dayData
    ? daysOrder.filter((day) => dayData[day] && dayData[day].length > 0)
    : [];

  return (
    <>
      <Head>
        <title>Delivery Data</title>
      </Head>
      <div className={styles.mainWrapper}>
        {/* LK Theme Background Decorations */}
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

        <div className={styles.container}>
          <div className={styles.mainCard}>
            <h1 className={styles.title}>
              <span className={`material-icons-round ${styles.titleIcon}`}>
                bolt
              </span>
              Logistics Converter Pro
            </h1>
            <textarea
              className={styles.textarea}
              value={inputData}
              onChange={(e) => setInputData(e.target.value)}
              placeholder="Paste your raw spreadsheet rows here to begin the magic... ✨"
            ></textarea>
            <button onClick={handleConvert} className={styles.btnPrimary}>
              <span
                className="material-icons-round"
                style={{ fontSize: "22px" }}
              >
                auto_awesome
              </span>{" "}
              Generate Intelligent Grid
            </button>
          </div>

          <div className={styles.dayGrid}>
            {dayData && activeDays.length === 0 ? (
              <div className={styles.emptyState}>
                <span
                  className={`material-icons-round ${styles.emptyStateIcon}`}
                >
                  inbox
                </span>
                <div className={styles.shinchanEmpty}>
                  <img
                    src="https://media1.tenor.com/m/Z-sB-5M1_R0AAAAC/shin-chan-dance.gif"
                    style={{
                      width: "140px",
                      borderRadius: "24px",
                      boxShadow: "0 10px 25px rgba(244, 114, 182, 0.4)",
                      border: "4px solid #ff9a9e",
                      marginBottom: "20px",
                    }}
                    alt="Shinchan Dancing"
                  />
                  <h3
                    style={{
                      color: "#6a0572",
                      fontWeight: "800",
                      fontSize: "1.2rem",
                    }}
                  >
                    Shinchan says: No Data Processed! 👦🏻✨
                  </h3>
                </div>
                <h3 className={styles.normalEmpty}>No Data Processed</h3>
              </div>
            ) : (
              activeDays.map((day, index) => {
                const data = dayData[day];
                return (
                  <div
                    key={day}
                    className={styles.dayColumn}
                    style={{ animationDelay: `${index * 0.08}s` }}
                  >
                    <div className={styles.dayHeader}>
                      <div
                        style={{
                          display: "flex",
                          alignItems: "center",
                          gap: "10px",
                        }}
                      >
                        <h3 className={styles.dayHeaderTitle}>{day}</h3>
                        <span className={styles.deliveryCount}>
                          {data.length}
                        </span>
                      </div>
                      <button
                        className={styles.copyDayBtn}
                        title="Copy Day"
                        onClick={() => copyToClipboard(day)}
                      >
                        <span
                          className="material-icons-round"
                          style={{ fontSize: "18px" }}
                        >
                          content_copy
                        </span>
                      </button>
                    </div>
                    <div className={styles.dayContent}>
                      {data.map((item, idx) => (
                        <div key={idx} className={styles.shipmentCard}>
                          <div className={styles.scHeader}>
                            <div className={styles.scTruck}>
                              {item.driver} / {item.truck}
                            </div>
                            <div className={styles.scBadge}>{item.equip}</div>
                          </div>
                          <div className={styles.routeTimeline}>
                            {item.drops.map((drop, dIdx) => (
                              <div key={dIdx} className={styles.timelineStop}>
                                <div className={styles.timelineDot}></div>
                                <div className={styles.timelineContent}>
                                  <div className={styles.scLocation}>
                                    {drop.loc}
                                  </div>
                                  <div className={styles.scDetails}>
                                    <span className={styles.scTime}>
                                      <span
                                        className={`material-icons-round ${styles.scTimeIcon}`}
                                      >
                                        schedule
                                      </span>
                                      {drop.time}
                                    </span>
                                    <span className={styles.scWo}>
                                      <span
                                        className={`material-icons-round ${styles.scWoIcon}`}
                                      >
                                        tag
                                      </span>
                                      {drop.wo}
                                      {drop.suffix && (
                                        <strong className={styles.scSuffix}>
                                          {drop.suffix}
                                        </strong>
                                      )}
                                    </span>
                                  </div>
                                </div>
                              </div>
                            ))}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      </div>
    </>
  );
}
