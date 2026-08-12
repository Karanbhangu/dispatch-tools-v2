import React, { useState, useEffect, useRef } from "react";
import Head from "next/head";
import { toast } from "sonner";
import { motion, AnimatePresence } from "framer-motion";
import styles from "../styles/Notes.module.css";

const COLORS = [
  "#fde68a", // Yellow
  "#fca5a5", // Coral Red
  "#c4b5fd", // Purple
  "#67e8f9", // Cyan
  "#86efac", // Mint Green
];

export default function NotesPage() {
  const [notes, setNotes] = useState([]);
  const [isShowingHidden, setIsShowingHidden] = useState(false);
  
  const [isComposing, setIsComposing] = useState(false);
  const [noteInput, setNoteInput] = useState("");
  const [editingIndex, setEditingIndex] = useState(-1);
  const [composerColor, setComposerColor] = useState(COLORS[0]);

  const noteInputRef = useRef(null);

  useEffect(() => {
    loadNotes();
  }, []);

  const loadNotes = () => {
    try {
      let rawNotes = JSON.parse(localStorage.getItem("m_notes") || "[]");
      const standardized = rawNotes.map((note) => {
        if (typeof note === "string") {
          return { 
            text: note, 
            hidden: false, 
            collapsed: true,
            id: crypto.randomUUID(), 
            color: COLORS[Math.floor(Math.random() * COLORS.length)],
            date: Date.now() 
          };
        }
        return { 
          ...note, 
          hidden: note.hidden || false, 
          collapsed: note.collapsed !== undefined ? note.collapsed : true,
          id: note.id || crypto.randomUUID(),
          color: note.color || COLORS[0],
          date: note.date || Date.now()
        };
      });
      setNotes(standardized);
    } catch (error) {
      console.error("Failed to parse notes from local storage.");
      setNotes([]);
    }
  };

  const handleInitiateCompose = (color) => {
    setComposerColor(color);
    setNoteInput("");
    setEditingIndex(-1);
    setIsComposing(true);
    setTimeout(() => noteInputRef.current?.focus(), 100);
  };

  const saveNote = () => {
    const text = noteInput.trim();
    if (!text) {
      setIsComposing(false);
      return;
    }

    let updatedNotes = [...notes];
    if (editingIndex > -1) {
      updatedNotes[editingIndex].text = text;
      toast.success("Note updated");
    } else {
      updatedNotes.unshift({ 
        text, 
        hidden: false, 
        collapsed: true,
        id: crypto.randomUUID(),
        color: composerColor,
        date: Date.now()
      });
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
    setComposerColor(notes[idx].color);
    setIsComposing(true);
    setTimeout(() => noteInputRef.current?.focus(), 100);
  };

  const changeNoteColor = (idx, newColor) => {
    let updated = [...notes];
    updated[idx].color = newColor;
    localStorage.setItem("m_notes", JSON.stringify(updated));
    setNotes(updated);
  };

  const toggleHideNote = (idx) => {
    let updated = [...notes];
    updated[idx].hidden = !updated[idx].hidden;
    localStorage.setItem("m_notes", JSON.stringify(updated));
    setNotes(updated);
    toast.success(updated[idx].hidden ? "Note hidden" : "Note visible");
  };

  const deleteNote = (idx) => {
    if(window.confirm("Delete this note?")) {
        let updated = [...notes];
        updated.splice(idx, 1);
        localStorage.setItem("m_notes", JSON.stringify(updated));
        setNotes(updated);
        toast.success("Note deleted");
    }
  };

  const copyNote = (idx) => {
    navigator.clipboard
      .writeText(notes[idx].text)
      .then(() => toast.success("Copied to clipboard"));
  };

  const toggleCollapse = (id) => {
      const updated = notes.map(n => n.id === id ? { ...n, collapsed: !n.collapsed } : n);
      setNotes(updated);
      localStorage.setItem("m_notes", JSON.stringify(updated));
  };

  const formatDate = (timestamp) => {
      const date = new Date(timestamp);
      return new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', year: 'numeric' }).format(date);
  };

  const visibleNotes = notes.filter((n) => !n.hidden || isShowingHidden);

  return (
    <>
      <Head>
        <title>Notes | Dispatch Pro</title>
      </Head>
      
      <div className={styles.appLayout}>
        
        <aside className={styles.sidebar}>
          <div className={styles.sidebarBrand}>Docket</div>
          
          <div className={styles.addMenuWrapper}>
            <button className={styles.fabAdd}>
                <span className="material-icons-round">add</span>
            </button>
            <div className={styles.colorPalette}>
                {COLORS.map((color, i) => (
                    <button 
                        key={i} 
                        className={styles.colorDot} 
                        style={{ backgroundColor: color }}
                        onClick={() => handleInitiateCompose(color)}
                        title="Create Note"
                    />
                ))}
            </div>
          </div>
        </aside>

        <main className={styles.mainContent}>
            
            <header className={styles.header}>
                <div className={styles.headerBottom}>
                    <h1 className={styles.pageTitle}>Notes</h1>
                    <button 
                        className={styles.toggleHiddenBtn} 
                        onClick={() => setIsShowingHidden(!isShowingHidden)}
                    >
                        <span className="material-icons-round" style={{ fontSize: '18px' }}>
                            {isShowingHidden ? 'visibility_off' : 'visibility'}
                        </span>
                        {isShowingHidden ? "Hide Hidden" : "Show Hidden"}
                    </button>
                </div>
            </header>

            {/* Strict flex container to isolate height expansions */}
            <motion.div layout className={styles.notesGrid}>
                <AnimatePresence>
                    {visibleNotes.map((note) => {
                        const originalIndex = notes.findIndex(n => n.id === note.id);
                        const isLongText = note.text.length > 200 || note.text.split('\n').length > 6;

                        return (
                            <motion.div
                                layout
                                key={note.id}
                                initial={{ opacity: 0, scale: 0.9 }}
                                animate={{ opacity: 1, scale: 1 }}
                                exit={{ opacity: 0, scale: 0.9 }}
                                transition={{ duration: 0.25, ease: "easeOut" }}
                                className={`${styles.noteCard} ${note.collapsed ? styles.isCollapsed : styles.isExpanded}`}
                                style={{ backgroundColor: note.color }}
                            >
                                {/* Always Visible Top Bar */}
                                <div className={styles.cardTopBar}>
                                    <div className={styles.inlineColorPicker}>
                                        {COLORS.map(c => (
                                            <button 
                                                key={c}
                                                className={`${styles.miniColorDot} ${note.color === c ? styles.activeColor : ''}`}
                                                style={{ backgroundColor: c }}
                                                onClick={() => changeNoteColor(originalIndex, c)}
                                            />
                                        ))}
                                    </div>
                                    <div className={styles.cardActions}>
                                        {note.hidden && <span className={styles.hiddenIndicator} title="Hidden Note"><span className="material-icons-round">visibility_off</span></span>}
                                        <button onClick={() => copyNote(originalIndex)} title="Copy"><span className="material-icons-round">content_copy</span></button>
                                        <button onClick={() => toggleHideNote(originalIndex)} title={note.hidden ? "Unhide" : "Hide"}><span className="material-icons-round">{note.hidden ? 'visibility' : 'visibility_off'}</span></button>
                                        <button onClick={() => deleteNote(originalIndex)} title="Delete"><span className="material-icons-round">delete</span></button>
                                    </div>
                                </div>

                                <div className={styles.noteContentWrapper}>
                                    <div className={`${styles.noteText} ${note.collapsed ? styles.textCollapsed : styles.textExpanded}`}>
                                        {note.text}
                                    </div>
                                    
                                    {isLongText && (
                                        <button 
                                            className={styles.expandBtn} 
                                            onClick={() => toggleCollapse(note.id)}
                                        >
                                            {note.collapsed ? "Show more" : "Show less"}
                                        </button>
                                    )}
                                </div>
                                
                                <div className={styles.cardFooter}>
                                    <span className={styles.dateStamp}>{formatDate(note.date)}</span>
                                    <button className={styles.editFab} onClick={() => editNote(originalIndex)}>
                                        <span className="material-icons-round">edit</span>
                                    </button>
                                </div>
                            </motion.div>
                        );
                    })}
                </AnimatePresence>
            </motion.div>

        </main>

        <AnimatePresence>
            {isComposing && (
                <div className={styles.modalOverlay} onClick={() => setIsComposing(false)}>
                    <motion.div 
                        className={styles.composeModal}
                        style={{ backgroundColor: composerColor }}
                        onClick={e => e.stopPropagation()}
                        initial={{ opacity: 0, y: 20 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: 20 }}
                        transition={{ duration: 0.2, ease: "easeOut" }}
                    >
                        <textarea 
                            ref={noteInputRef}
                            className={styles.composeTextarea}
                            value={noteInput}
                            onChange={(e) => setNoteInput(e.target.value)}
                            placeholder="Type your note here..."
                        />
                        <div className={styles.composeActions}>
                            <button className={styles.btnCancel} onClick={() => setIsComposing(false)}>Cancel</button>
                            <button className={styles.btnSave} onClick={saveNote}>Save</button>
                        </div>
                    </motion.div>
                </div>
            )}
        </AnimatePresence>

      </div>
    </>
  );
}
