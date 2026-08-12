import React, { useState, useEffect, useRef } from "react";
import Head from "next/head";
import { toast } from "sonner";
import { motion, AnimatePresence } from "framer-motion";
import styles from "../styles/Notes.module.css";

export default function NotesPage() {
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

  // Initialization (Load Notes)
  useEffect(() => {
    loadNotes();
  }, []);

  const loadNotes = () => {
    try {
      let rawNotes = JSON.parse(localStorage.getItem("m_notes") || "[]");
      const standardized = rawNotes.map((note) => {
        if (typeof note === "string")
          return { text: note, collapsed: true, hidden: false, id: crypto.randomUUID() };
        return { ...note, hidden: note.hidden || false, id: note.id || crypto.randomUUID() };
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
      updatedNotes.unshift({ text, collapsed: true, hidden: false, id: crypto.randomUUID() });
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
      message: "Are you sure you want to delete this note? This action cannot be undone.",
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
        <title>Dispatch Notes | Dispatch Pro</title>
        <link rel="icon" type="image/svg+xml" href="https://api.iconify.design/material-symbols/edit-note-rounded.svg?color=%23007aff" />
      </Head>
      
      <div className={styles.pageWrapper}>

        {/* Custom Glassmorphism Confirm Dialog */}
        <AnimatePresence>
            {confirmModal.show && (
            <div className={styles.modalOverlay} onClick={() => setConfirmModal({ ...confirmModal, show: false })}>
                <motion.div 
                    className={styles.confirmDialog}
                    onClick={(e) => e.stopPropagation()}
                    initial={{ opacity: 0, scale: 0.9, y: 20 }}
                    animate={{ opacity: 1, scale: 1, y: 0 }}
                    exit={{ opacity: 0, scale: 0.9, y: 20 }}
                    transition={{ type: "spring", stiffness: 400, damping: 30 }}
                >
                <div className={styles.confirmIconWrapper} style={{ background: confirmModal.isDanger ? 'rgba(239, 68, 68, 0.1)' : 'rgba(0, 122, 255, 0.1)' }}>
                    <span className={`material-icons-round ${styles.confirmIcon}`} style={{ color: confirmModal.isDanger ? 'var(--danger)' : 'var(--primary)' }}>
                        {confirmModal.icon}
                    </span>
                </div>
                <h3>{confirmModal.title}</h3>
                <p>{confirmModal.message}</p>
                <div className={styles.confirmActions}>
                    <button className={styles.btnSecondary} onClick={() => setConfirmModal({ ...confirmModal, show: false })}>
                        Cancel
                    </button>
                    <button 
                        className={confirmModal.isDanger ? styles.btnDangerSolid : styles.btnPrimary}
                        onClick={confirmModal.onConfirm}
                    >
                        Confirm
                    </button>
                </div>
                </motion.div>
            </div>
            )}
        </AnimatePresence>

        {/* Main Content */}
        <div className={styles.container}>
          
          <div className={styles.stickyHeader}>
              <div className={styles.headerTitle}>
                <div className={styles.headerIconWrapper}>
                    <span className="material-icons-round">edit_note</span>
                </div>
                <h1>Secure Notes</h1>
              </div>
              <div className={styles.headerActions}>
                <button className={styles.btnToggleView} onClick={() => setIsShowingHidden(!isShowingHidden)}>
                  <span className="material-icons-round">
                    {isShowingHidden ? "visibility_off" : "visibility"}
                  </span>
                  {isShowingHidden ? "Hide Hidden" : "Show Hidden"}
                </button>
                <button className={styles.btnPrimary} onClick={handleToggleCompose}>
                  <span className="material-icons-round">add</span>
                  New Note
                </button>
              </div>
          </div>

          <AnimatePresence>
              {isComposing && (
                <motion.div 
                    className={styles.composeAreaWrapper}
                    initial={{ opacity: 0, height: 0, scale: 0.95 }}
                    animate={{ opacity: 1, height: "auto", scale: 1 }}
                    exit={{ opacity: 0, height: 0, scale: 0.95 }}
                    transition={{ type: "spring", stiffness: 350, damping: 28 }}
                >
                  <div className={styles.composeArea}>
                    <div className={styles.composeHeader}>
                        <span className="material-icons-round">draw</span>
                        <span>{editingIndex > -1 ? "Editing Note" : "Create New Note"}</span>
                    </div>
                    <textarea
                      ref={noteInputRef}
                      value={noteInput}
                      onChange={(e) => setNoteInput(e.target.value)}
                      placeholder="Start typing your note here..."
                      autoFocus
                    ></textarea>
                    <div className={styles.composeActions}>
                      <button className={styles.btnGhost} onClick={() => setIsComposing(false)}>
                        Discard
                      </button>
                      <button className={styles.btnPrimary} onClick={saveNote} disabled={!noteInput.trim()}>
                        <span className="material-icons-round">save</span>
                        {editingIndex > -1 ? "Update Note" : "Save Note"}
                      </button>
                    </div>
                  </div>
                </motion.div>
              )}
          </AnimatePresence>

          <motion.div layout className={styles.notesGrid}>
            <AnimatePresence mode="popLayout">
                {visibleNotes.length === 0 ? (
                <motion.div 
                    key="empty"
                    className={styles.emptyState}
                    initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}
                >
                    <div className={styles.emptyStateArt}>
                        <span className="material-icons-round">post_add</span>
                    </div>
                    <h3>No notes captured yet</h3>
                    <p>Keep track of important dispatch details, routing info, or quick reminders.</p>
                    <button className={styles.btnPrimary} onClick={handleToggleCompose}>
                        <span className="material-icons-round">add</span> Create Note
                    </button>
                </motion.div>
                ) : (
                notes.map((note, idx) => {
                    if (note.hidden && !isShowingHidden) return null;

                    return (
                    <motion.div
                        layout
                        key={note.id || idx}
                        initial={{ opacity: 0, y: 20, scale: 0.95 }}
                        animate={{ opacity: 1, y: 0, scale: 1 }}
                        exit={{ opacity: 0, scale: 0.9 }}
                        transition={{ type: "spring", stiffness: 400, damping: 30 }}
                        className={styles.noteCard}
                    >
                        {/* Hidden Badge overlay */}
                        {note.hidden && (
                            <div className={styles.hiddenBadge}>
                                <span className="material-icons-round">visibility_off</span> Hidden
                            </div>
                        )}

                        <div className={styles.noteContent}>
                            <div className={`${styles.noteTextContainer} ${note.collapsed ? styles.isCollapsed : styles.isExpanded}`}>
                                <div className={styles.noteText}>{note.text}</div>
                            </div>
                            
                            {/* Simple toggle if text is long. We assume it's collapsible if it has content */}
                            {note.text.length > 150 && (
                                <button className={styles.btnTextToggle} onClick={() => toggleCollapse(idx)}>
                                    {note.collapsed ? "Show More" : "Show Less"}
                                </button>
                            )}
                        </div>

                        <div className={styles.noteFooter}>
                            <div className={styles.actionGroup}>
                                <button className={styles.btnAction} onClick={() => editNote(idx)} title="Edit">
                                    <span className="material-icons-round">edit</span> Edit
                                </button>
                                <button className={styles.btnAction} onClick={() => copyNote(idx)} title="Copy">
                                    <span className="material-icons-round">content_copy</span> Copy
                                </button>
                            </div>
                            
                            <div className={styles.actionGroup}>
                                <button className={styles.btnActionIconOnly} onClick={(e) => toggleHideNote(idx, e)} title={note.hidden ? "Unhide" : "Hide"}>
                                    <span className="material-icons-round">{note.hidden ? "visibility" : "visibility_off"}</span>
                                </button>
                                <button className={`${styles.btnActionIconOnly} ${styles.btnDangerHover}`} onClick={() => deleteNote(idx)} title="Delete">
                                    <span className="material-icons-round">delete_outline</span>
                                </button>
                            </div>
                        </div>
                    </motion.div>
                    );
                })
                )}
            </AnimatePresence>
          </motion.div>
        </div>
      </div>
    </>
  );
}
