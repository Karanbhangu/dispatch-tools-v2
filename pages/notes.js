import React, { useState, useEffect, useRef } from "react";
import Head from "next/head";
import { toast } from "sonner";
import { motion, AnimatePresence } from "framer-motion";
import styles from "../styles/Notes.module.css";

// Premium Pastel Palette
const COLORS = [
  "#FDE047", // Creamy Yellow
  "#FCA5A5", // Soft Salmon/Peach
  "#A7F3D0", // Muted Mint
  "#C4B5FD", // Soft Lilac
  "#93C5FD", // Sky Blue
];

export default function NotesPage() {
  const [notes, setNotes] = useState([]);
  
  const [isComposing, setIsComposing] = useState(false);
  const [noteInput, setNoteInput] = useState("");
  const [editingIndex, setEditingIndex] = useState(-1);
  const [composerColor, setComposerColor] = useState(COLORS[0]);
  const [isMenuOpen, setIsMenuOpen] = useState(false);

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
            collapsed: true,
            id: crypto.randomUUID(), 
            color: COLORS[0],
          };
        }
        return { 
          ...note, 
          collapsed: note.collapsed !== undefined ? note.collapsed : true,
          id: note.id || crypto.randomUUID(),
          color: note.color || COLORS[0]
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
    setIsMenuOpen(false);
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
      updatedNotes[editingIndex].color = composerColor;
      toast.success("Note updated");
    } else {
      updatedNotes.unshift({ 
        text, 
        collapsed: true,
        id: crypto.randomUUID(),
        color: composerColor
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

  // Framer Motion variants for the dropping color palette
  const menuVariants = {
      hidden: { transition: { staggerChildren: 0.05, staggerDirection: -1 } },
      visible: { transition: { staggerChildren: 0.08, delayChildren: 0.1 } }
  };
  const dotVariants = {
      hidden: { opacity: 0, y: -20, scale: 0.5 },
      visible: { opacity: 1, y: 0, scale: 1, transition: { type: "spring", stiffness: 400, damping: 20 } }
  };

  return (
    <>
      <Head>
        <title>Notes | Dispatch Pro</title>
        <link rel="icon" type="image/svg+xml" href="https://api.iconify.design/material-symbols/edit-note-rounded.svg?color=%23007aff" />
      </Head>
      
      <div className={styles.appLayout}>
        
        <aside className={styles.sidebar}>
          {/* INLINE STYLES: Locks Docket to the top instantly on SSR */}
          <div 
  id="docket-hard-lock"
            className={styles.sidebarBrand} 
            style={{ 
                position: 'absolute', 
                top: '40px', 
                width: '100%', 
                textAlign: 'center', 
                margin: 0 
            }}
          >
            Docket
          </div>
          
          {/* INLINE STYLES: Pushes the + button down so it doesn't overlap */}
          <div 
            className={styles.addMenuWrapper}
            style={{ marginTop: '100px' }}
            onMouseEnter={() => setIsMenuOpen(true)}
            onMouseLeave={() => setIsMenuOpen(false)}
          >
            <motion.button 
                className={styles.fabAdd}
                animate={{ rotate: isMenuOpen ? 45 : 0 }}
                transition={{ type: "spring", stiffness: 300 }}
            >
                <span className="material-icons-round">add</span>
            </motion.button>
            
            <AnimatePresence>
                {isMenuOpen && (
                    <motion.div 
                        className={styles.colorPalette}
                        variants={menuVariants}
                        initial="hidden"
                        animate="visible"
                        exit="hidden"
                    >
                        {COLORS.map((color, i) => (
                            <motion.button 
                                key={i} 
                                variants={dotVariants}
                                whileHover={{ scale: 1.25 }}
                                className={styles.colorDot} 
                                style={{ backgroundColor: color }} 
                                onClick={() => handleInitiateCompose(color)}
                                title="Create Note"
                            />
                        ))}
                    </motion.div>
                )}
            </AnimatePresence>
          </div>
        </aside>

        <main className={styles.mainContent}>
            
            <header className={styles.header}>
                <div className={styles.headerContainer}>
                    <h1 className={styles.pageTitle}>Notes</h1>
                </div>
            </header>

            <motion.div layout transition={{ duration: 0.2, ease: "easeOut" }} className={styles.notesGrid}>
                <AnimatePresence>
                    {notes.map((note) => {
                        const originalIndex = notes.findIndex(n => n.id === note.id);
                        const isLongText = note.text.length > 150 || note.text.split('\n').length > 5;

                        return (
                            <motion.div
                                layout
                                key={note.id}
                                initial={{ opacity: 0, scale: 0.95 }}
                                animate={{ opacity: 1, scale: 1 }}
                                exit={{ opacity: 0, scale: 0.95 }}
                                transition={{ duration: 0.2, ease: "easeOut" }} 
                                className={`${styles.noteCard} ${note.collapsed ? styles.isCollapsed : styles.isExpanded}`}
                                style={{ backgroundColor: note.color }}
                            >
                                <div className={styles.cardActions}>
                                    <button onClick={() => copyNote(originalIndex)} title="Copy"><span className="material-icons-round">content_copy</span></button>
                                    <button onClick={() => deleteNote(originalIndex)} title="Delete"><span className="material-icons-round">delete</span></button>
                                </div>

                                <div className={styles.noteContentWrapper}>
                                    <div className={`${styles.noteText} ${note.collapsed ? styles.textCollapsed : styles.textExpanded}`}>
                                        {note.text}
                                    </div>
                                </div>
                                
                                {isLongText && (
                                    <button 
                                        className={styles.expandBtn} 
                                        onClick={() => toggleCollapse(note.id)}
                                    >
                                        {note.collapsed ? "Show more" : "Show less"}
                                    </button>
                                )}

                                <button className={styles.editFab} onClick={() => editNote(originalIndex)}>
                                    <span className="material-icons-round">edit</span>
                                </button>
                            </motion.div>
                        );
                    })}
                </AnimatePresence>
            </motion.div>

        </main>

        <AnimatePresence>
            {isComposing && (
                // Background overlay without onClick to prevent accidental closure
                <div className={styles.modalOverlay}>
                    <motion.div 
                        className={styles.composeModal}
                        style={{ backgroundColor: composerColor }}
                        onClick={e => e.stopPropagation()}
                        initial={{ opacity: 0, y: 15 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: 15 }}
                        transition={{ duration: 0.2, ease: "easeOut" }}
                    >
                        <div className={styles.modalTopBar}>
                            <span className={styles.modalLabel}>{editingIndex > -1 ? 'Edit Note' : 'New Note'}</span>
                            <div className={styles.inlineColorPicker}>
                                {COLORS.map(c => (
                                    <button 
                                        key={c}
                                        className={`${styles.miniColorDot} ${composerColor === c ? styles.activeColor : ''}`}
                                        style={{ backgroundColor: c }}
                                        onClick={() => setComposerColor(c)}
                                        type="button"
                                    />
                                ))}
                            </div>
                        </div>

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
