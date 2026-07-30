import React, { useState, useEffect, useRef } from "react";
import Head from "next/head";
import styles from "../styles/Notes.module.css";

export default function NotesPage() {
  // Auth State
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [passwordInput, setPasswordInput] = useState("");

  // App State
  const [notes, setNotes] = useState([]);
  const [isShowingHidden, setIsShowingHidden] = useState(false);
  const [isComposing, setIsComposing] = useState(false);
  const [noteInput, setNoteInput] = useState("");
  const [editingIndex, setEditingIndex] = useState(-1);

  // UI State
  const [toast, setToast] = useState({
    show: false,
    message: "",
    type: "success",
  });
  const [confirmModal, setConfirmModal] = useState({
    show: false,
    title: "",
    message: "",
    icon: "",
    isDanger: false,
    onConfirm: null,
  });

  const canvasRef = useRef(null);
  const noteInputRef = useRef(null);

  // Initialization (Auth & Load Notes)
  useEffect(() => {
    if (sessionStorage.getItem("isAppAuthenticated") === "true") {
      setIsAuthenticated(true);
    }
    loadNotes();
  }, []);

  // WebGL Fluid Background Engine (Raw WebGL - No dependencies needed)
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const gl =
      canvas.getContext("webgl") || canvas.getContext("experimental-webgl");
    if (!gl) return;

    const vsSource = `attribute vec2 a_position; void main() { gl_Position = vec4(a_position, 0.0, 1.0); }`;
    const fsSource = `
            precision highp float;
            uniform vec2 u_resolution;
            uniform float u_time;
            uniform float u_theme; 

            void main() {
                vec2 st = gl_FragCoord.xy / u_resolution.xy;
                st.x *= u_resolution.x / u_resolution.y;

                vec2 p = st * 3.0;
                
                float len;
                for (int i = 0; i < 3; i++) {
                    len = length(p);
                    p.x += cos(p.y + u_time * 0.05 + float(i)) / float(i + 1) + 0.3;
                    p.y += sin(p.x + u_time * 0.08 + float(i)) / float(i + 1) - 1.4;
                }

                // SUBTLE Light Theme Colors
                vec3 lightBase = vec3(0.97, 0.97, 0.98);
                vec3 lightBlob1 = vec3(0.92, 0.94, 0.98); 
                vec3 lightBlob2 = vec3(0.98, 0.92, 0.95); 
                vec3 lightBlob3 = vec3(0.95, 0.93, 0.98); 

                // SUBTLE Dark Theme Colors
                vec3 darkBase = vec3(0.04, 0.04, 0.05);
                vec3 darkBlob1 = vec3(0.06, 0.08, 0.12); 
                vec3 darkBlob2 = vec3(0.10, 0.05, 0.08); 
                vec3 darkBlob3 = vec3(0.08, 0.06, 0.12); 

                vec3 col1 = mix(lightBlob1, darkBlob1, u_theme);
                vec3 col2 = mix(lightBlob2, darkBlob2, u_theme);
                vec3 col3 = mix(lightBlob3, darkBlob3, u_theme);
                vec3 baseCol = mix(lightBase, darkBase, u_theme);

                vec3 finalColor = baseCol;
                finalColor = mix(finalColor, col1, clamp(sin(p.x) * 0.5 + 0.5, 0.0, 1.0));
                finalColor = mix(finalColor, col2, clamp(cos(p.y) * 0.5 + 0.5, 0.0, 1.0));
                finalColor = mix(finalColor, col3, clamp(sin(p.x + p.y) * 0.5 + 0.5, 0.0, 1.0));

                gl_FragColor = vec4(finalColor, 1.0);
            }
        `;

    function createShader(gl, type, source) {
      const shader = gl.createShader(type);
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      return shader;
    }

    const vertexShader = createShader(gl, gl.VERTEX_SHADER, vsSource);
    const fragmentShader = createShader(gl, gl.FRAGMENT_SHADER, fsSource);
    const program = gl.createProgram();
    gl.attachShader(program, vertexShader);
    gl.attachShader(program, fragmentShader);
    gl.linkProgram(program);
    gl.useProgram(program);

    const positionBuffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, positionBuffer);
    gl.bufferData(
      gl.ARRAY_BUFFER,
      new Float32Array([
        -1.0, -1.0, 1.0, -1.0, -1.0, 1.0, -1.0, 1.0, 1.0, -1.0, 1.0, 1.0,
      ]),
      gl.STATIC_DRAW
    );

    const positionLocation = gl.getAttribLocation(program, "a_position");
    gl.enableVertexAttribArray(positionLocation);
    gl.vertexAttribPointer(positionLocation, 2, gl.FLOAT, false, 0, 0);

    const timeLocation = gl.getUniformLocation(program, "u_time");
    const resolutionLocation = gl.getUniformLocation(program, "u_resolution");
    const themeLocation = gl.getUniformLocation(program, "u_theme");

    let animationFrameId;
    let currentThemeValue = document.body.classList.contains("dark")
      ? 1.0
      : 0.0;

    function resizeCanvas() {
      canvas.width = window.innerWidth;
      canvas.height = window.innerHeight;
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.uniform2f(resolutionLocation, canvas.width, canvas.height);
    }

    window.addEventListener("resize", resizeCanvas);
    resizeCanvas();

    function renderWebGL(time) {
      // Smoothly transition background theme on the fly
      const targetThemeValue = document.body.classList.contains("dark")
        ? 1.0
        : 0.0;
      currentThemeValue += (targetThemeValue - currentThemeValue) * 0.05;

      gl.uniform1f(timeLocation, time * 0.001);
      gl.uniform1f(themeLocation, currentThemeValue);
      gl.drawArrays(gl.TRIANGLES, 0, 6);
      animationFrameId = requestAnimationFrame(renderWebGL);
    }
    renderWebGL(0);

    return () => {
      window.removeEventListener("resize", resizeCanvas);
      cancelAnimationFrame(animationFrameId);
    };
  }, [isAuthenticated]); // Re-run if auth state changes so canvas attaches properly

  // Helpers
  const showToast = (message, type = "success") => {
    setToast({ show: true, message, type });
    setTimeout(() => setToast({ show: false, message, type }), 2500);
  };

  const tryUnlock = () => {
    if (passwordInput === "0099") {
      sessionStorage.setItem("isAppAuthenticated", "true");
      setIsAuthenticated(true);
    } else {
      showToast("Authentication Failed", "error");
      setPasswordInput("");
    }
  };

  const loadNotes = () => {
    let rawNotes = JSON.parse(localStorage.getItem("m_notes") || "[]");
    const standardized = rawNotes.map((note) => {
      if (typeof note === "string")
        return { text: note, collapsed: true, hidden: false };
      return { ...note, hidden: note.hidden || false };
    });
    setNotes(standardized);
  };

  // Notes Actions
  const handleToggleCompose = () => {
    if (!isComposing) {
      setIsComposing(true);
      setNoteInput("");
      setEditingIndex(-1);
      setTimeout(() => noteInputRef.current?.focus(), 100);
    } else {
      setIsComposing(false);
    }
  };

  const saveNote = () => {
    const text = noteInput.trim();
    if (!text) return;

    let updatedNotes = [...notes];
    if (editingIndex > -1) {
      updatedNotes[editingIndex].text = text;
      showToast("Note updated securely");
    } else {
      updatedNotes.unshift({ text, collapsed: true, hidden: false });
      showToast("Note saved");
    }

    localStorage.setItem("m_notes", JSON.stringify(updatedNotes));
    setNotes(updatedNotes);
    setIsComposing(false);
    setNoteInput("");
    setEditingIndex(-1);
  };

  const editNote = (idx) => {
    setEditingIndex(idx);
    setNoteInput(notes[idx].text);
    setIsComposing(true);
    setTimeout(() => {
      noteInputRef.current?.focus();
      window.scrollTo({ top: 0, behavior: "smooth" });
    }, 100);
  };

  const toggleCollapse = (idx) => {
    let updated = [...notes];
    updated[idx].collapsed = !updated[idx].collapsed;
    localStorage.setItem("m_notes", JSON.stringify(updated));
    setNotes(updated);
  };

  const toggleHideNote = (idx, e) => {
    e.stopPropagation();
    const currentlyHidden = notes[idx].hidden;
    const action = currentlyHidden ? "unhide" : "hide";

    setConfirmModal({
      show: true,
      title: currentlyHidden ? "Unhide Note" : "Hide Note",
      message: `Are you sure you want to ${action} this note?`,
      icon: currentlyHidden ? "visibility" : "visibility_off",
      isDanger: false,
      onConfirm: () => {
        let updated = [...notes];
        updated[idx].hidden = !currentlyHidden;
        localStorage.setItem("m_notes", JSON.stringify(updated));
        setNotes(updated);
        setConfirmModal((prev) => ({ ...prev, show: false }));
        showToast(
          `Note ${currentlyHidden ? "unhidden" : "hidden"} successfully`
        );
      },
    });
  };

  const deleteNote = (idx) => {
    setConfirmModal({
      show: true,
      title: "Delete Note",
      message:
        "Are you sure you want to delete this note? This action cannot be undone.",
      icon: "delete_outline",
      isDanger: true,
      onConfirm: () => {
        let updated = [...notes];
        updated.splice(idx, 1);
        localStorage.setItem("m_notes", JSON.stringify(updated));
        setNotes(updated);
        setConfirmModal((prev) => ({ ...prev, show: false }));
        showToast("Note deleted");
      },
    });
  };

  const copyNote = (idx) => {
    navigator.clipboard
      .writeText(notes[idx].text)
      .then(() => showToast("Copied to clipboard"));
  };

  const visibleNotes = notes.filter((n) => !n.hidden || isShowingHidden);

  return (
    <>
      <Head>
        <title>Notes</title>
      </Head>
      <div className={styles.pageWrapper}>
        <canvas ref={canvasRef} className={styles.liquidCanvas}></canvas>

        {/* Auth Overlay */}
        {!isAuthenticated && (
          <div className={styles.modalOverlay}>
            <div className={styles.loginCard}>
              <span
                className="material-icons-round"
                style={{
                  fontSize: "48px",
                  color: "var(--ios-blue)",
                  marginBottom: "16px",
                }}
              >
                lock
              </span>
              <h2>System Access</h2>
              <p style={{ color: "var(--text-muted)", marginBottom: "32px" }}>
                Enter your authorization PIN
              </p>
              <input
                type="password"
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
                Unlock Dashboard
              </button>
            </div>
          </div>
        )}

        {/* Custom Confirm Dialog */}
        {confirmModal.show && (
          <div className={styles.modalOverlay}>
            <div className={styles.loginCard}>
              <span
                className="material-icons-round"
                style={{
                  fontSize: "48px",
                  marginBottom: "16px",
                  color: confirmModal.isDanger
                    ? "var(--ios-red)"
                    : "var(--ios-blue)",
                }}
              >
                {confirmModal.icon}
              </span>
              <h2>{confirmModal.title}</h2>
              <p style={{ color: "var(--text-muted)", marginBottom: "32px" }}>
                {confirmModal.message}
              </p>
              <div
                style={{
                  display: "flex",
                  gap: "12px",
                  justifyContent: "center",
                  width: "100%",
                }}
              >
                <button
                  className={`${styles.btn} ${styles.btnSecondary}`}
                  style={{ flex: 1 }}
                  onClick={() =>
                    setConfirmModal({ ...confirmModal, show: false })
                  }
                >
                  Cancel
                </button>
                <button
                  className={`${styles.btn} ${styles.btnPrimary}`}
                  style={{
                    flex: 1,
                    background: confirmModal.isDanger
                      ? "var(--ios-red)"
                      : "var(--ios-blue)",
                  }}
                  onClick={confirmModal.onConfirm}
                >
                  Confirm
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Main Content */}
        {isAuthenticated && (
          <div className={styles.container}>
            <div className={styles.header}>
              <h1>Notes</h1>
              <div style={{ display: "flex", gap: "12px" }}>
                <button
                  className={`${styles.btn} ${styles.btnSecondary}`}
                  onClick={() => setIsShowingHidden(!isShowingHidden)}
                >
                  <span
                    className="material-icons-round"
                    style={{ fontSize: "18px" }}
                  >
                    {isShowingHidden ? "visibility_off" : "visibility"}
                  </span>
                  {isShowingHidden ? "Hide Hidden" : "Show Hidden"}
                </button>
                <button
                  className={`${styles.btn} ${styles.btnPrimary}`}
                  onClick={handleToggleCompose}
                >
                  <span
                    className="material-icons-round"
                    style={{ fontSize: "20px" }}
                  >
                    add
                  </span>{" "}
                  New Note
                </button>
              </div>
            </div>

            {isComposing && (
              <div className={styles.composeArea}>
                <textarea
                  ref={noteInputRef}
                  value={noteInput}
                  onChange={(e) => setNoteInput(e.target.value)}
                  placeholder="Type your note here..."
                ></textarea>
                <div className={styles.composeActions}>
                  <button
                    className={`${styles.btn} ${styles.btnSecondary}`}
                    onClick={() => setIsComposing(false)}
                  >
                    Discard
                  </button>
                  <button
                    className={`${styles.btn} ${styles.btnPrimary}`}
                    onClick={saveNote}
                  >
                    {editingIndex > -1 ? "Update Note" : "Save Note"}
                  </button>
                </div>
              </div>
            )}

            <div className={styles.notesGrid}>
              {visibleNotes.length === 0 ? (
                <div className={styles.emptyState}>
                  <span
                    className={`material-icons-round ${styles.emptyStateIcon}`}
                  >
                    edit_document
                  </span>
                  <h3>No notes available</h3>
                  <p>Click "New Note" to create your first entry.</p>
                </div>
              ) : (
                notes.map((note, idx) => {
                  if (note.hidden && !isShowingHidden) return null;

                  return (
                    <div
                      key={idx}
                      className={`${styles.noteCard} ${
                        note.collapsed ? styles.isCollapsed : styles.isExpanded
                      }`}
                    >
                      <div
                        className={styles.noteArrow}
                        onClick={() => toggleCollapse(idx)}
                        title="Expand/Collapse"
                      >
                        <span className="material-icons-round">
                          expand_more
                        </span>
                      </div>

                      <div className={styles.noteContent}>
                        {note.hidden && (
                          <div className={styles.hiddenBadge}>
                            <span
                              className="material-icons-round"
                              style={{ fontSize: "12px" }}
                            >
                              visibility_off
                            </span>{" "}
                            Hidden File
                          </div>
                        )}
                        <div className={styles.noteTextContainer}>
                          <div className={styles.noteText}>{note.text}</div>
                        </div>
                      </div>

                      <div className={styles.noteActions}>
                        <button
                          className={styles.btnIcon}
                          onClick={() => editNote(idx)}
                          title="Edit"
                        >
                          <span className="material-icons-round">edit</span>
                        </button>
                        <button
                          className={styles.btnIcon}
                          onClick={(e) => toggleHideNote(idx, e)}
                          title={note.hidden ? "Unhide Note" : "Hide Note"}
                        >
                          <span className="material-icons-round">
                            {note.hidden ? "visibility" : "visibility_off"}
                          </span>
                        </button>
                        <button
                          className={styles.btnIcon}
                          onClick={() => copyNote(idx)}
                          title="Copy"
                        >
                          <span className="material-icons-round">
                            content_copy
                          </span>
                        </button>
                        <button
                          className={`${styles.btnIcon} ${styles.btnIconDanger}`}
                          onClick={() => deleteNote(idx)}
                          title="Delete"
                        >
                          <span className="material-icons-round">
                            delete_outline
                          </span>
                        </button>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        )}

        {/* Toast Notification */}
        <div
          className={`${styles.toast} ${toast.show ? styles.toastShow : ""}`}
        >
          <span
            className="material-icons-round"
            style={{
              color:
                toast.type === "error" ? "var(--ios-red)" : "var(--ios-blue)",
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
