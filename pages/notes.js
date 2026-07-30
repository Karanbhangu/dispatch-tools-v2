import React, { useState, useEffect, useRef } from "react";
import Head from "next/head";
import { toast } from "sonner";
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
  const [confirmModal, setConfirmModal] = useState({
    show: false,
    title: "",
    message: "",
    icon: "",
    isDanger: false,
    onConfirm: null,
  });

  const noteInputRef = useRef(null);

  // Initialization (Auth & Load Notes)
  useEffect(() => {
    if (sessionStorage.getItem("isAppAuthenticated") === "true") {
      setIsAuthenticated(true);
    }
    loadNotes();
  }, []);

  // Helpers
  const tryUnlock = () => {
    if (passwordInput === "0099") {
      sessionStorage.setItem("isAppAuthenticated", "true");
      setIsAuthenticated(true);
    } else {
      toast.error("Authentication Failed");
      setPasswordInput("");
    }
  };

  const loadNotes = () => {
    try {
      let rawNotes = JSON.parse(localStorage.getItem("m_notes") || "[]");
      const standardized = rawNotes.map((note) => {
        if (typeof note === "string")
          return { text: note, collapsed: true, hidden: false };
        return { ...note, hidden: note.hidden || false };
      });
      setNotes(standardized);
    } catch (error) {
      console.error("Failed to parse notes from local storage.");
      setNotes([]);
    }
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
      toast.success("Note updated securely");
    } else {
      updatedNotes.unshift({ text, collapsed: true, hidden: false });
      toast.success("Note saved");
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
        toast.success(`Note ${currentlyHidden ? "unhidden" : "hidden"} successfully`);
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
        toast.success("Note deleted");
      },
    });
  };

  const copyNote = (idx) => {
    navigator.clipboard
      .writeText(notes[idx].text)
      .then(() => toast.success("Copied to clipboard"))
      .catch(() => toast.error("Failed to copy to clipboard"));
  };

  const visibleNotes = notes.filter((n) => !n.hidden || isShowingHidden);

  return (
    <>
      <Head>
        <title>Notes</title>
      </Head>
      <div className={styles.pageWrapper}>
        
        {/* Auth Overlay */}
        {!isAuthenticated && (
          <div className={styles.modalOverlay}>
            <div className={styles.loginCard}>
              <span
                className="material-icons-round"
                style={{
                  fontSize: "48px",
                  color: "var(--ios-blue, #007aff)",
                  marginBottom: "16px",
                }}
              >
                lock
              </span>
              <h2>System Access</h2>
              <p style={{ color: "var(--text-muted, #86868b)", marginBottom: "32px" }}>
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
                    ? "var(--ios-red, #ff3b30)"
                    : "var(--ios-blue, #007aff)",
                }}
              >
                {confirmModal.icon}
              </span>
              <h2>{confirmModal.title}</h2>
              <p style={{ color: "var(--text-muted, #86868b)", marginBottom: "32px" }}>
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
                      ? "var(--ios-red, #ff3b30)"
                      : "var(--ios-blue, #007aff)",
                    color: "#ffffff",
                    borderColor: "transparent"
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
      </div>
    </>
  );
}
