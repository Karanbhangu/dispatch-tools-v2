import React, { useState, useEffect, useContext, useRef } from 'react';
import Head from 'next/head';
import { ChatContext } from '../components/ChatContext';
import EmojiPicker from 'emoji-picker-react';
import { motion, AnimatePresence } from 'framer-motion';
import { toast } from 'sonner';
import styles from '../styles/Chat.module.css';

const ANIMATED_EMOJIS = [
    { name: 'thumbs_up', url: 'https://fonts.gstatic.com/s/e/notoemoji/latest/1f44d/512.webp' },
    { name: 'heart', url: 'https://fonts.gstatic.com/s/e/notoemoji/latest/2764_fe0f/512.webp' },
    { name: 'laughing', url: 'https://fonts.gstatic.com/s/e/notoemoji/latest/1f602/512.webp' },
    { name: 'fire', url: 'https://fonts.gstatic.com/s/e/notoemoji/latest/1f525/512.webp' },
    { name: 'party', url: 'https://fonts.gstatic.com/s/e/notoemoji/latest/1f973/512.webp' },
    { name: 'hundred', url: 'https://fonts.gstatic.com/s/e/notoemoji/latest/1f4af/512.webp' },
    { name: 'rocket', url: 'https://fonts.gstatic.com/s/e/notoemoji/latest/1f680/512.webp' },
    { name: 'mind_blown', url: 'https://fonts.gstatic.com/s/e/notoemoji/latest/1f92f/512.webp' }
];

const NOTE_COLORS = ["#FDE047", "#FCA5A5", "#A7F3D0", "#C4B5FD", "#93C5FD"];

const getInitials = (name) => {
    if (!name) return "U";
    const parts = name.trim().split(' ');
    if (parts.length >= 2) return (parts[0][0] + parts[1][0]).toUpperCase();
    return name.substring(0, 2).toUpperCase();
};

const getGradient = (name) => {
    const colors = [
        'linear-gradient(135deg, #f97316 0%, #fb923c 100%)', 
        'linear-gradient(135deg, #3b82f6 0%, #60a5fa 100%)', 
        'linear-gradient(135deg, #10b981 0%, #34d399 100%)', 
        'linear-gradient(135deg, #8b5cf6 0%, #a78bfa 100%)', 
    ];
    let hash = 0;
    for (let i = 0; i < (name || "").length; i++) hash = name.charCodeAt(i) + ((hash << 5) - hash);
    return colors[Math.abs(hash) % colors.length];
};

export default function Chat() {
    const { 
        messages, setUnreadCount, username, clearHistory, deleteMessage, 
        onlineUsers, typingUsers, sendTypingEvent,
        globalReactions, sendReaction 
    } = useContext(ChatContext);

    const [activeChat, setActiveChat] = useState('Team');
    const [inputText, setInputText] = useState("");
    const [isSending, setIsSending] = useState(false);
    const [showEmojiPicker, setShowEmojiPicker] = useState(false);

    // --- WHATSAPP MOBILE RESPONSIVE STATE ---
    const [showMobileList, setShowMobileList] = useState(true); 

    const [activeMenuId, setActiveMenuId] = useState(null);
    const [replyingTo, setReplyingTo] = useState(null);
    const [selectedImage, setSelectedImage] = useState(null);
    const [imagePreviewUrl, setImagePreviewUrl] = useState(null);
    const [zoomedImage, setZoomedImage] = useState(null);

    const [mentionQuery, setMentionQuery] = useState(null);
    const [unreadMap, setUnreadMap] = useState({}); 

    const [noteToSave, setNoteToSave] = useState(null);
    const [noteColor, setNoteColor] = useState(NOTE_COLORS[0]);

    const messagesEndRef = useRef(null);
    const emojiPickerRef = useRef(null);
    const fileInputRef = useRef(null);
    const typingTimeoutRef = useRef(null);
    const inputRef = useRef(null);
    const activeChatRef = useRef(activeChat);

    const displayMessages = messages.filter(msg => {
        if (activeChat === 'Team') return !msg.recipient; 
        return msg.recipient === activeChat || (msg.username === activeChat && msg.recipient === username);
    });

    const otherUsers = Array.from(new Set(onlineUsers.map(u => typeof u === 'string' ? u : (u.username || u.name))))
                             .filter(u => u && u !== username);

    // --- BLUE TICKS (READ RECEIPT) ENGINE ---
    useEffect(() => {
        if (!activeChat || displayMessages.length === 0) return;
        
        // Find messages from others that I haven't marked as read yet
        const unreadMsgs = displayMessages.filter(m => 
            m.username !== username && 
            !(globalReactions[m.id]?.read_receipt?.users || []).includes(username)
        );

        // Send a hidden reaction to tell the network I read it
        unreadMsgs.forEach(m => {
            sendReaction(m.id, { name: 'read_receipt', url: 'hidden' }, username, false);
        });
    }, [displayMessages, activeChat, username, globalReactions, sendReaction]);

    useEffect(() => {
        activeChatRef.current = activeChat;
        setUnreadMap(prev => ({ ...prev, [activeChat]: 0 }));
        inputRef.current?.focus();
    }, [activeChat]);

    useEffect(() => {
        if (messages.length === 0) return;
        const lastMsg = messages[messages.length - 1];
        if (lastMsg.username === username) return; 

        const chatOrigin = lastMsg.recipient ? lastMsg.username : 'Team';

        if (activeChatRef.current !== chatOrigin) {
            setUnreadMap(prev => ({
                ...prev,
                [chatOrigin]: (prev[chatOrigin] || 0) + 1
            }));
        }
    }, [messages, username]);

    useEffect(() => { setUnreadCount(0); }, [setUnreadCount, messages]);
    useEffect(() => { messagesEndRef.current?.scrollIntoView({ behavior: "smooth" }); }, [messages, typingUsers, globalReactions, activeChat]);

    useEffect(() => {
        const handleClickOutside = (e) => {
            if (emojiPickerRef.current && !emojiPickerRef.current.contains(e.target)) setShowEmojiPicker(false);
            if (!e.target.closest(`.${styles.msgOptions}`)) setActiveMenuId(null);
        };
        document.addEventListener("mousedown", handleClickOutside);
        return () => document.removeEventListener("mousedown", handleClickOutside);
    }, []);

    const handleInputChange = (e) => {
        const val = e.target.value;
        setInputText(val);

        sendTypingEvent(true, activeChat === 'Team' ? null : activeChat);

        const cursorPosition = e.target.selectionStart;
        const textBeforeCursor = val.slice(0, cursorPosition);
        const lastWord = textBeforeCursor.split(/\s+/).pop();

        if (lastWord.startsWith('@')) setMentionQuery(lastWord.slice(1).toLowerCase());
        else setMentionQuery(null);

        if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);
        typingTimeoutRef.current = setTimeout(() => { 
            sendTypingEvent(false, activeChat === 'Team' ? null : activeChat); 
        }, 2000);
    };

    const handlePaste = (e) => {
        const items = (e.clipboardData || e.originalEvent?.clipboardData)?.items;
        if (!items) return;
        for (let i = 0; i < items.length; i++) {
            if (items[i].type.indexOf("image") === 0) {
                const file = items[i].getAsFile();
                if (file) {
                    setSelectedImage(file);
                    setImagePreviewUrl(URL.createObjectURL(file));
                    e.preventDefault();
                    break;
                }
            }
        }
    };

    const handleMentionSelect = (targetUser) => {
        const words = inputText.split(" ");
        words.pop();
        setInputText([...words, `@${targetUser} `].join(" "));
        setMentionQuery(null);
        setTimeout(() => inputRef.current?.focus(), 10);
    };

    const handleAction = (action, msg) => {
        setActiveMenuId(null);
        if (action === 'reply') { setReplyingTo({ id: msg.id, text: msg.text, username: msg.username }); inputRef.current?.focus(); }
        if (action === 'note' && msg.text) {
            setNoteToSave(msg.text);
            setNoteColor(NOTE_COLORS[0]);
        }
        if (action === 'delete') deleteMessage(msg.id);
    };

    const confirmSaveNote = () => {
        if (!noteToSave) return;
        try {
            let rawNotes = JSON.parse(localStorage.getItem("m_notes") || "[]");
            rawNotes.unshift({
                text: noteToSave,
                collapsed: true,
                id: crypto.randomUUID(),
                color: noteColor
            });
            localStorage.setItem("m_notes", JSON.stringify(rawNotes));
            if(toast) toast.success("Saved to Notes");
        } catch (error) {
            console.error("Failed to save note:", error);
        }
        setNoteToSave(null);
    };

    const handleFileSelect = (e) => {
        const file = e.target.files[0];
        if (!file) return;
        setSelectedImage(file);
        setImagePreviewUrl(URL.createObjectURL(file));
        setShowEmojiPicker(false);
        if (fileInputRef.current) fileInputRef.current.value = "";
    };

    const clearAttachment = () => {
        setSelectedImage(null);
        if (imagePreviewUrl) URL.revokeObjectURL(imagePreviewUrl);
        setImagePreviewUrl(null);
    };

    const sendMessage = async (e) => {
        e.preventDefault();
        if ((!inputText.trim() && !selectedImage) || isSending) return;

        setIsSending(true);
        sendTypingEvent(false, activeChat === 'Team' ? null : activeChat); 
        if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);

        const textToSend = inputText;
        const imageToSend = selectedImage;
        const replyData = replyingTo;
        const targetRecipient = activeChat === 'Team' ? null : activeChat;

        setInputText(""); 
        clearAttachment();
        setReplyingTo(null);
        setShowEmojiPicker(false);

        let uploadedUrl = null;
        if (imageToSend) {
            const formData = new FormData();
            formData.append("image", imageToSend);
            try {
                const imgbbRes = await fetch(`https://api.imgbb.com/1/upload?key=${process.env.NEXT_PUBLIC_IMGBB_KEY}&expiration=3600`, { method: "POST", body: formData });
                const imgData = await imgbbRes.json();
                if (imgData.success) uploadedUrl = imgData.data.url;
            } catch (error) { console.error("ImgBB Upload Failed"); }
        }

        try {
            await fetch('/api/chat', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ 
                    action: 'message', 
                    username, 
                    text: textToSend, 
                    imageUrl: uploadedUrl, 
                    replyTo: replyData,
                    recipient: targetRecipient 
                })
            });
        } catch (error) {}

        setIsSending(false);
        setTimeout(() => inputRef.current?.focus(), 20);
    };

    const renderMessageText = (text) => {
        const regex = /(@\w[\w\s]*)/gi;
        return text.split(regex).map((part, i) => {
            if (part.toLowerCase() === '@urgent') return <strong key={i} className={styles.urgentText}>{part}</strong>;
            if (part.startsWith('@')) return <span key={i} className={styles.mentionText}>{part}</span>;
            return part;
        });
    };

    const isTypingInChat = (chatName) => {
        const typists = Object.entries(typingUsers).filter(([u, rec]) => chatName === 'Team' ? rec === null : rec === username && u === chatName);
        return typists.length > 0;
    };

    const currentlyTyping = Object.entries(typingUsers)
        .filter(([u, rec]) => activeChat === 'Team' ? rec === null : rec === username && u === activeChat)
        .map(([u]) => u);

    const renderOptions = (msg, isMe) => (
        <div className={`${styles.msgOptions} ${activeMenuId === msg.id ? styles.menuOpen : ''}`}>
            <button className={styles.dotsBtn} onClick={() => setActiveMenuId(activeMenuId === msg.id ? null : msg.id)}>
                <span className="material-icons-round">more_vert</span>
            </button>
            {activeMenuId === msg.id && (
                <div className={`${styles.dropdownMenu} ${isMe ? styles.dropdownLeft : styles.dropdownRight}`}>
                    <button onClick={() => handleAction('reply', msg)}><span className="material-icons-round">reply</span> Reply</button>
                    {msg.text && <button onClick={() => handleAction('note', msg)}><span className="material-icons-round">note_add</span> Save to Notes</button>}
                    <div className={styles.dropdownDivider}></div>
                    <button className={styles.deleteAction} onClick={() => handleAction('delete', msg)}><span className="material-icons-round">delete</span> Delete</button>
                </div>
            )}
        </div>
    );

    return (
        <div className={styles.pageWrapper}>
            <Head>
                <title>Messages | Dispatch Pro</title>
                <link rel="icon" type="image/svg+xml" href="https://api.iconify.design/material-symbols/forum-rounded.svg?color=%23007aff" />
            </Head>

            <AnimatePresence>
                {noteToSave && (
                    <div className={styles.modalOverlay} onClick={() => setNoteToSave(null)}>
                        <motion.div 
                            className={styles.noteModal}
                            style={{ backgroundColor: noteColor }}
                            onClick={e => e.stopPropagation()}
                            initial={{ opacity: 0, y: 15 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 15 }} transition={{ duration: 0.2 }}
                        >
                            <div className={styles.modalHeader}>
                                <h3>Save to Notes</h3>
                                <div className={styles.colorPickerContainer}>
                                    {NOTE_COLORS.map(c => (
                                        <button key={c} className={`${styles.colorSwatch} ${noteColor === c ? styles.activeSwatch : ''}`} style={{ backgroundColor: c }} onClick={() => setNoteColor(c)} type="button" />
                                    ))}
                                </div>
                            </div>
                            <div className={styles.notePreviewBlock}>"{noteToSave}"</div>
                            <div className={styles.modalActions}>
                                <button className={styles.btnCancel} onClick={() => setNoteToSave(null)}>Cancel</button>
                                <button className={styles.btnSave} onClick={confirmSaveNote}>Save Note</button>
                            </div>
                        </motion.div>
                    </div>
                )}
            </AnimatePresence>

            <AnimatePresence>
                {zoomedImage && (
                    <motion.div className={styles.imageZoomOverlay} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setZoomedImage(null)}>
                        <button className={styles.zoomCloseBtn} onClick={() => setZoomedImage(null)}><span className="material-icons-round">close</span></button>
                        <motion.img src={zoomedImage} alt="Zoomed" className={styles.zoomedImg} initial={{ scale: 0.9 }} animate={{ scale: 1 }} exit={{ scale: 0.9 }} onClick={(e) => e.stopPropagation()} />
                    </motion.div>
                )}
            </AnimatePresence>

            <div 
                className={styles.chatWindow} 
                style={{ 
                    '--mobile-sidebar-display': showMobileList ? 'flex' : 'none', 
                    '--mobile-chat-display': showMobileList ? 'none' : 'flex' 
                }}
            >
                {/* --- SIDEBAR --- */}
                <div className={styles.sidebar}>
                    <div className={styles.sidebarHeader}>
                        <h2>Messages</h2>
                    </div>

                    <div className={styles.chatList}>
                        <div className={styles.sectionLabel}>Pinned Message</div>
                        <div className={`${styles.chatListItem} ${activeChat === 'Team' ? styles.activeChat : ''}`} onClick={() => { setActiveChat('Team'); setShowMobileList(false); }}>
                            <div className={styles.chatAvatar} style={{ background: getGradient('Team') }}>T</div>
                            <div className={styles.chatInfo}>
                                <div className={styles.chatNameRow}><h4>Team Chat</h4><span className={styles.chatTime}>Just now</span></div>
                                <div className={styles.chatSnippetRow}>
                                    <div className={styles.chatSnippet}>{isTypingInChat('Team') ? <span className={styles.typingTextGreen}>Someone is typing...</span> : "General team discussion"}</div>
                                    {unreadMap['Team'] > 0 && <div className={styles.unreadBadge}>{unreadMap['Team']}</div>}
                                </div>
                            </div>
                        </div>

                        <div className={styles.sectionLabel} style={{ marginTop: '20px' }}>All Message</div>

                        {otherUsers.map(user => (
                            <div key={user} className={`${styles.chatListItem} ${activeChat === user ? styles.activeChat : ''}`} onClick={() => { setActiveChat(user); setShowMobileList(false); }}>
                                <div className={styles.chatAvatar} style={{ background: getGradient(user) }}>{getInitials(user)}<div className={styles.onlineIndicator}></div></div>
                                <div className={styles.chatInfo}>
                                    <div className={styles.chatNameRow}><h4>{user}</h4><span className={styles.chatTime}>Online</span></div>
                                    <div className={styles.chatSnippetRow}>
                                        <div className={styles.chatSnippet}>{isTypingInChat(user) ? <span className={styles.typingTextGreen}>Typing...</span> : "Click to chat"}</div>
                                        {unreadMap[user] > 0 && <div className={styles.unreadBadge}>{unreadMap[user]}</div>}
                                    </div>
                                </div>
                            </div>
                        ))}
                        {otherUsers.length === 0 && <div className={styles.noUsers}>No other users online</div>}
                    </div>
                </div>

                {/* --- MAIN CHAT --- */}
                <div className={styles.mainChat}>
                    <div className={styles.chatTopBar}>
                        <div className={styles.topBarLeft}>
                            {/* Mobile Back Button */}
                            <button className={styles.mobileBackBtn} onClick={() => setShowMobileList(true)}>
                                <span className="material-icons-round">arrow_back_ios_new</span>
                            </button>
                            
                            <div className={styles.chatAvatar} style={{ background: getGradient(activeChat) }}>{activeChat === 'Team' ? 'T' : getInitials(activeChat)}</div>
                            <div>
                                <h3>{activeChat === 'Team' ? 'Team Chat' : activeChat}</h3>
                                <p className={styles.topBarStatus}>{currentlyTyping.length > 0 && activeChat === 'Team' ? `${currentlyTyping.join(', ')} typing...` : currentlyTyping.length > 0 ? "Typing..." : activeChat === 'Team' ? `${otherUsers.length + 1} members` : "Online"}</p>
                            </div>
                        </div>
                        <div className={styles.topBarRight}>
                            {activeChat === 'Team' && (
                                <div className={styles.memberAvatars}>
                                    {otherUsers.slice(0, 3).map((u, i) => <div key={i} className={styles.miniAvatar} style={{ background: getGradient(u) }} title={u}>{getInitials(u)}</div>)}
                                    {otherUsers.length > 3 && <div className={styles.miniAvatarCount}>+{otherUsers.length - 3}</div>}
                                </div>
                            )}
                            <button className={styles.clearBtn} onClick={() => window.confirm("Clear all history?") && clearHistory()} title="Clear History"><span className="material-icons-round">delete_sweep</span></button>
                        </div>
                    </div>

                    <div className={styles.messagesArea}>
                        <AnimatePresence mode="wait">
                            <motion.div 
                                key={activeChat}
                                className={styles.chatScrollContent}
                                initial={{ opacity: 0, x: 10 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -10 }} transition={{ duration: 0.15, ease: "easeOut" }}
                            >
                                <div className={styles.dateDivider}><span>Today, {new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}</span></div>

                                {displayMessages.length === 0 ? (
                                    <div className={styles.emptyStateWrapper}>
                                        <span className={`material-icons-round ${styles.emptyStateIcon}`}>forum</span>
                                        <h3 className={styles.emptyStateText}>Start a secure conversation with <strong>{activeChat}</strong></h3>
                                    </div>
                                ) : (
                                    displayMessages.map((msg, index) => {
                                        const isMe = msg.username === username;
                                        const isConsecutive = index > 0 && displayMessages[index - 1].username === msg.username && !msg.replyTo;
                                        
                                        const msgReactionsMap = globalReactions[msg.id] || {};
                                        // Filter out the hidden read receipt so it doesn't show in the normal reaction list
                                        const finalReactions = Object.values(msgReactionsMap).filter(r => r.emoji.name !== 'read_receipt');
                                        
                                        // Calculate Blue Ticks
                                        const readers = msgReactionsMap['read_receipt']?.users || [];
                                        const isRead = activeChat === 'Team' 
                                            ? (otherUsers.length > 0 && otherUsers.every(u => readers.includes(u))) 
                                            : readers.includes(activeChat);

                                        return (
                                            <motion.div 
                                                layout
                                                initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}
                                                key={msg.id} className={`${styles.messageWrapper} ${isMe ? styles.myMessage : styles.theirMessage} ${isConsecutive ? styles.consecutive : ''}`}
                                            >
                                                {isMe && renderOptions(msg, isMe)}

                                                {!isMe && !isConsecutive && <div className={styles.msgAvatar} style={{ background: getGradient(msg.username) }}>{getInitials(msg.username)}</div>}
                                                {!isMe && isConsecutive && <div style={{width: 36, flexShrink: 0}}></div>}

                                                <div className={styles.messageContent}>
                                                    {!isMe && !isConsecutive && <span className={styles.senderName}>{msg.username} <span className={styles.msgTime}>{msg.timestamp}</span></span>}
                                                    {isMe && !isConsecutive && <span className={styles.senderNameMe}><span className={styles.msgTime}>{msg.timestamp}</span> You</span>}

                                                    <div className={styles.bubbleWrapper}>
                                                        <div className={`${styles.reactionBar} ${isMe ? styles.reactionBarRight : styles.reactionBarLeft}`}>
                                                            {ANIMATED_EMOJIS.map(item => {
                                                                const hasReacted = msgReactionsMap[item.name]?.users.includes(username);
                                                                return (
                                                                    <motion.button key={item.name} className={`${styles.reactionBtn} ${hasReacted ? styles.reactionBtnActive : ''}`} whileHover={{ scale: 1.3 }} onClick={() => sendReaction(msg.id, item, username, hasReacted)} type="button">
                                                                        <img src={item.url} alt={item.name} className={styles.animatedEmojiSmall} />
                                                                    </motion.button>
                                                                )
                                                            })}
                                                        </div>

                                                        <div className={`${styles.bubble} ${isMe ? styles.myBubble : styles.theirBubble} ${msg.isUrgent ? styles.urgentBubble : ''}`}>
                                                            {msg.replyTo && (
                                                                <div className={styles.quoteBlock}>
                                                                    <span className={styles.quoteAuthor}>{msg.replyTo.username}</span>
                                                                    <p>{msg.replyTo.text}</p>
                                                                </div>
                                                            )}
                                                            {msg.imageUrl && <img src={msg.imageUrl} alt="Attachment" className={styles.chatImage} onClick={() => setZoomedImage(msg.imageUrl)} />}
                                                            {msg.text && (
                                                                <div className={styles.textWithTicks}>
                                                                    <span>{renderMessageText(msg.text)}</span>
                                                                    {isMe && (
                                                                        <span className={`${styles.readTicks} ${isRead ? styles.ticksBlue : styles.ticksGray}`}>
                                                                            {isRead ? 'done_all' : 'done'}
                                                                        </span>
                                                                    )}
                                                                </div>
                                                            )}
                                                        </div>

                                                        {finalReactions.length > 0 && (
                                                            <div className={`${styles.activeReactions} ${isMe ? styles.reactionsEnd : styles.reactionsStart}`}>
                                                                {finalReactions.map((r, i) => {
                                                                    const iHaveReacted = r.users.includes(username);
                                                                    return (
                                                                        <button key={i} type="button" className={`${styles.reactionBadge} ${styles.tooltip} ${iHaveReacted ? styles.reactionBadgeActive : ''}`} data-tooltip={r.users.join(', ')} onClick={() => sendReaction(msg.id, r.emoji, username, iHaveReacted)}>
                                                                            <img src={r.emoji.url} alt={r.emoji.name} className={styles.animatedEmojiBadge} />
                                                                            {r.users.length > 1 && <span className={styles.reactionCount}>{r.users.length}</span>}
                                                                        </button>
                                                                    )
                                                                })}
                                                            </div>
                                                        )}
                                                    </div>
                                                </div>
                                                {!isMe && renderOptions(msg, isMe)}
                                            </motion.div>
                                        );
                                    })
                                )}

                                {currentlyTyping.length > 0 && (
                                    <motion.div layout initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className={`${styles.messageWrapper} ${styles.theirMessage}`}>
                                        <div className={styles.msgAvatar} style={{ background: 'var(--text-muted)' }}><span className="material-icons-round" style={{fontSize:'18px', color:'white'}}>more_horiz</span></div>
                                        <div className={styles.messageContent}>
                                            <div className={`${styles.bubble} ${styles.theirBubble} ${styles.typingBubble}`}>
                                                <span className={styles.typingDots}><span>.</span><span>.</span><span>.</span></span>
                                            </div>
                                        </div>
                                    </motion.div>
                                )}
                                <div ref={messagesEndRef} />
                            </motion.div>
                        </AnimatePresence>
                    </div>

                    <div className={styles.inputAreaWrapper}>
                        <AnimatePresence>
                            {mentionQuery !== null && (
                                <motion.div className={styles.mentionPopup} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 10 }}>
                                    {onlineUsers.map(u => (typeof u === 'string' ? u : (u.username || u.name))).filter(Boolean).filter(u => u.toLowerCase().includes(mentionQuery)).map((user, i) => (
                                        <button key={i} type="button" className={styles.mentionItem} onClick={() => handleMentionSelect(user)}>
                                            <div className={styles.avatarSmall} style={{ background: getGradient(user) }}>{getInitials(user)}</div><span>{user}</span>
                                        </button>
                                    ))}
                                </motion.div>
                            )}
                        </AnimatePresence>

                        {(imagePreviewUrl || replyingTo) && (
                            <div className={styles.draftZone}>
                                {replyingTo && (
                                    <div className={styles.replyingToBar}>
                                        <div><span className="material-icons-round">reply</span> Replying to <strong>{replyingTo.username}</strong>: {replyingTo.text}</div>
                                        <button onClick={() => setReplyingTo(null)} type="button"><span className="material-icons-round">close</span></button>
                                    </div>
                                )}
                                {imagePreviewUrl && (
                                    <div className={styles.imagePreviewContainer}>
                                        <img src={imagePreviewUrl} alt="Preview" className={styles.imagePreview} />
                                        <button className={styles.removePreviewBtn} onClick={clearAttachment} type="button"><span className="material-icons-round">close</span></button>
                                    </div>
                                )}
                            </div>
                        )}

                        <form className={styles.inputForm} onSubmit={sendMessage}>
                            <input id="chatInput" ref={inputRef} type="text" placeholder={`Message ${activeChat === 'Team' ? 'the team' : activeChat}...`} value={inputText} onChange={handleInputChange} onPaste={handlePaste} className={styles.textInput} autoComplete="off" />
                            <div className={styles.inputRightActions}>
                                <button type="button" className={styles.iconBtnText} onClick={() => fileInputRef.current?.click()}><span className="material-icons-round">image</span></button>
                                <input type="file" accept="image/*" ref={fileInputRef} hidden onChange={handleFileSelect} />

                                <div className={styles.emojiWrapper} ref={emojiPickerRef}>
                                    <button type="button" className={`${styles.iconBtnText} ${showEmojiPicker ? styles.iconBtnTextActive : ''}`} onClick={() => setShowEmojiPicker(!showEmojiPicker)}>
                                        <span className="material-icons-round">sentiment_satisfied</span>
                                    </button>
                                    {showEmojiPicker && (
                                        <div className={styles.emojiPickerContainer}>
                                            <EmojiPicker onEmojiClick={(e) => { setInputText(p => p + e.emoji); inputRef.current?.focus(); }} theme="auto" />
                                        </div>
                                    )}
                                </div>

                                <button type="submit" disabled={(!inputText.trim() && !selectedImage) || isSending} className={styles.iconBtnTextActive}><span className="material-icons-round">near_me</span></button>
                            </div>
                        </form>
                    </div>
                </div>
            </div>
        </div>
    );
}
