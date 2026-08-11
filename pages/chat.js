// pages/chat.js
import React, { useState, useEffect, useContext, useRef } from 'react';
import Head from 'next/head';
import { ChatContext } from '../components/ChatContext';
import EmojiPicker from 'emoji-picker-react';
import { motion, AnimatePresence } from 'framer-motion';
import styles from '../styles/Chat.module.css';

// Helper to generate initials from name (e.g., "Luke Harry" -> "LH")
const getInitials = (name) => {
    if (!name) return "U";
    const parts = name.trim().split(' ');
    if (parts.length >= 2) return (parts[0][0] + parts[1][0]).toUpperCase();
    return name.substring(0, 2).toUpperCase();
};

// Helper to generate a consistent gradient based on username
const getGradient = (name) => {
    const colors = [
        'linear-gradient(135deg, #f6d365 0%, #fda085 100%)',
        'linear-gradient(135deg, #f093fb 0%, #f5576c 100%)',
        'linear-gradient(135deg, #5ee7df 0%, #b490ca 100%)',
        'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
        'linear-gradient(135deg, #89f7fe 0%, #66a6ff 100%)',
        'linear-gradient(135deg, #43e97b 0%, #38f9d7 100%)',
        'linear-gradient(135deg, #fa709a 0%, #fee140 100%)',
    ];
    let hash = 0;
    for (let i = 0; i < (name || "").length; i++) hash = name.charCodeAt(i) + ((hash << 5) - hash);
    return colors[Math.abs(hash) % colors.length];
};

export default function Chat() {
    const { 
        messages, setUnreadCount, username, clearHistory, deleteMessage, 
        saveToNotes, favorites, toggleFavorite, onlineUsers, typingUsers, sendTypingEvent 
    } = useContext(ChatContext);
    
    const [inputText, setInputText] = useState("");
    const [isSending, setIsSending] = useState(false);
    const [showEmojiPicker, setShowEmojiPicker] = useState(false);
    
    const [activeMenuId, setActiveMenuId] = useState(null);
    const [replyingTo, setReplyingTo] = useState(null);
    const [selectedImage, setSelectedImage] = useState(null);
    const [imagePreviewUrl, setImagePreviewUrl] = useState(null);

    // --- NEW FEATURES STATE ---
    const [retention, setRetention] = useState('refresh'); // 'refresh', '1h', '24h'
    const [mentionQuery, setMentionQuery] = useState(null);
    const [localReactions, setLocalReactions] = useState({}); // { msgId: ['👍', '❤️'] }
    
    const messagesEndRef = useRef(null);
    const emojiPickerRef = useRef(null);
    const fileInputRef = useRef(null);
    const typingTimeoutRef = useRef(null);
    const inputRef = useRef(null);

    // Auto Focus Input
    useEffect(() => { inputRef.current?.focus(); }, []);
    useEffect(() => { setUnreadCount(0); }, [setUnreadCount, messages]);
    useEffect(() => { messagesEndRef.current?.scrollIntoView({ behavior: "smooth" }); }, [messages, typingUsers]);

    useEffect(() => {
        const handleClickOutside = (e) => {
            if (emojiPickerRef.current && !emojiPickerRef.current.contains(e.target)) setShowEmojiPicker(false);
            if (!e.target.closest(`.${styles.msgOptions}`)) setActiveMenuId(null);
        };
        document.addEventListener("mousedown", handleClickOutside);
        return () => document.removeEventListener("mousedown", handleClickOutside);
    }, []);

    useEffect(() => {
        return () => { if (imagePreviewUrl) URL.revokeObjectURL(imagePreviewUrl); };
    }, [imagePreviewUrl]);

    // Handle Typing & Mentions
    const handleInputChange = (e) => {
        const val = e.target.value;
        setInputText(val);
        sendTypingEvent(true);

        // Check for mentions
        const words = val.split(" ");
        const lastWord = words[words.length - 1];
        if (lastWord.startsWith("@") && lastWord.length > 0) {
            setMentionQuery(lastWord.substring(1).toLowerCase());
        } else {
            setMentionQuery(null);
        }

        if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);
        typingTimeoutRef.current = setTimeout(() => { sendTypingEvent(false); }, 2000);
    };

    const handleMentionSelect = (user) => {
        const words = inputText.split(" ");
        words.pop(); // remove the partial @query
        const newText = [...words, `@${user} `].join(" ");
        setInputText(newText);
        setMentionQuery(null);
        inputRef.current?.focus();
    };

    const handleAction = (action, msg) => {
        setActiveMenuId(null);
        if (action === 'reply') { setReplyingTo({ id: msg.id, text: msg.text, username: msg.username }); inputRef.current?.focus(); }
        if (action === 'note') saveToNotes(msg.text);
        if (action === 'delete') deleteMessage(msg.id);
        if (action === 'favorite') toggleFavorite(msg.id);
    };

    const handleReaction = async (msgId, emoji) => {
        // Update locally for instant feel
        setLocalReactions(prev => {
            const existing = prev[msgId] || [];
            if (existing.includes(emoji)) return prev;
            return { ...prev, [msgId]: [...existing, emoji] };
        });

        // Broadcast reaction to backend
        try {
            await fetch('/api/chat', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ action: 'reaction', messageId: msgId, emoji })
            });
        } catch(e) {}
    };

    const handleFileSelect = (e) => {
        const file = e.target.files[0];
        if (!file) return;
        setSelectedImage(file);
        setImagePreviewUrl(URL.createObjectURL(file));
        setShowEmojiPicker(false);
        if (fileInputRef.current) fileInputRef.current.value = "";
    };

    const handlePaste = (e) => {
        const items = (e.clipboardData || e.originalEvent.clipboardData).items;
        for (let i = 0; i < items.length; i++) {
            if (items[i].type.indexOf("image") === 0) {
                const file = items[i].getAsFile();
                setSelectedImage(file);
                setImagePreviewUrl(URL.createObjectURL(file));
                e.preventDefault();
                break;
            }
        }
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
        sendTypingEvent(false); 
        if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);

        const textToSend = inputText;
        const imageToSend = selectedImage;
        const replyData = replyingTo;
        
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
                body: JSON.stringify({ action: 'message', username, text: textToSend, imageUrl: uploadedUrl, replyTo: replyData })
            });
        } catch (error) {}
        
        setIsSending(false);
        setTimeout(() => inputRef.current?.focus(), 50); // Re-focus after sending
    };

    // --- RENDER HELPERS ---
    const formatOnlineUsers = () => {
        if (!onlineUsers || onlineUsers.length === 0) return "Connecting...";
        const names = onlineUsers.map(u => (typeof u === 'string' ? u : u.name)).join(', ');
        return names.length > 40 ? names.substring(0, 37) + '...' : names;
    };

    // Filter messages based on auto-deletion selection
    const now = Date.now();
    const activeMessages = messages.filter(msg => {
        if (retention === '1h') return (now - msg.id) < 3600000;
        if (retention === '24h') return (now - msg.id) < 86400000;
        return true; // 'refresh' keeps them in memory
    });

    // Parses text to beautifully highlight @mentions and @urgent
    const renderMessageText = (text) => {
        const regex = /(@\w+)/gi;
        return text.split(regex).map((part, i) => {
            if (part.toLowerCase() === '@urgent') return <strong key={i} className={styles.urgentText}>{part}</strong>;
            if (part.startsWith('@')) return <span key={i} className={styles.mentionText}>{part}</span>;
            return part;
        });
    };

    const renderOptions = (msg, isMe, isFav) => (
        <div className={`${styles.msgOptions} ${activeMenuId === msg.id ? styles.menuOpen : ''}`}>
            <button className={styles.dotsBtn} onClick={() => setActiveMenuId(activeMenuId === msg.id ? null : msg.id)}>
                <span className="material-icons-round">more_vert</span>
            </button>
            {activeMenuId === msg.id && (
                <div className={`${styles.dropdownMenu} ${isMe ? styles.dropdownLeft : styles.dropdownRight}`}>
                    <button onClick={() => handleAction('reply', msg)}><span className="material-icons-round">reply</span> Reply</button>
                    <button onClick={() => handleAction('favorite', msg)}><span className="material-icons-round" style={{color: isFav ? '#fbbf24' : 'inherit'}}>{isFav ? 'star' : 'star_border'}</span> {isFav ? 'Unfavorite' : 'Favorite'}</button>
                    {msg.text && <button onClick={() => handleAction('note', msg)}><span className="material-icons-round">note_add</span> Save to Notes</button>}
                    <div className={styles.dropdownDivider}></div>
                    <button className={styles.deleteAction} onClick={() => handleAction('delete', msg)}><span className="material-icons-round">delete</span> Delete</button>
                </div>
            )}
        </div>
    );

    return (
        <>
        <Head>
            <title>Team Chat</title>
            <link rel="icon" type="image/svg+xml" href="https://api.iconify.design/material-symbols/forum-rounded.svg?color=%23007aff" />
        </Head>
        
        <div className={styles.pageWrapper}>
            <div className={styles.chatContainer}>
                
                <div className={styles.chatHeader}>
                    <div className={styles.headerLeft}>
                        <div className={styles.onlinePulse}></div>
                        <div>
                            <h2>Team Chat</h2>
                            <p className={styles.headerSubtitle}>{formatOnlineUsers()}</p>
                        </div>
                    </div>
                    <div className={styles.headerActions}>
                        <select className={styles.retentionSelect} value={retention} onChange={e => setRetention(e.target.value)} title="Message Auto-Delete Timer">
                            <option value="refresh">Delete on Close</option>
                            <option value="1h">Delete after 1 Hour</option>
                            <option value="24h">Delete after 24 Hours</option>
                        </select>
                        <button className={styles.clearBtn} onClick={() => window.confirm("Clear all history?") && clearHistory()} title="Clear History">
                            <span className="material-icons-round">delete_sweep</span>
                        </button>
                    </div>
                </div>

                <div className={styles.messagesArea}>
                    {activeMessages.length === 0 ? (
                        <div className={styles.emptyState}>
                            <div className={styles.emptyIconWrapper}><span className="material-icons-round">forum</span></div>
                            <h3>Secure Channel Open</h3>
                            <p>All data is local. Use @Urgent to alert the team or @Name to mention a user.</p>
                        </div>
                    ) : (
                        activeMessages.map((msg, index) => {
                            const isMe = msg.username === username;
                            const isConsecutive = index > 0 && activeMessages[index - 1].username === msg.username && !msg.replyTo;
                            const isFav = favorites.includes(msg.id);
                            const msgReactions = localReactions[msg.id] || [];

                            return (
                                <div key={msg.id} className={`${styles.messageWrapper} ${isMe ? styles.myMessage : styles.theirMessage} ${isConsecutive ? styles.consecutive : ''}`}>
                                    {isMe && renderOptions(msg, isMe, isFav)}
                                    
                                    {/* Sender Avatar */}
                                    {(!isMe && !isConsecutive) && (
                                        <div className={styles.avatar} style={{ background: getGradient(msg.username) }}>
                                            {getInitials(msg.username)}
                                        </div>
                                    )}
                                    {(!isMe && isConsecutive) && <div style={{width: 36, flexShrink: 0}}></div>}

                                    <div className={styles.messageContent}>
                                        {(!isMe && !isConsecutive) && (
                                            <span className={styles.senderName}>
                                                {msg.username} {isFav && <span className="material-icons-round" style={{fontSize: '12px', color: '#fbbf24'}}>star</span>}
                                            </span>
                                        )}
                                        
                                        <div className={`${styles.bubbleWrapper}`}>
                                            {/* Hover Reaction Bar */}
                                            <div className={`${styles.reactionBar} ${isMe ? styles.reactionBarRight : styles.reactionBarLeft}`}>
                                                {["👍", "❤️", "😂", "😮", "😢"].map(emoji => (
                                                    <motion.button 
                                                        key={emoji} className={styles.reactionBtn}
                                                        whileHover={{ scale: 1.3, originY: 1 }}
                                                        onClick={() => handleReaction(msg.id, emoji)}
                                                    >
                                                        {emoji}
                                                    </motion.button>
                                                ))}
                                            </div>

                                            <div className={`${styles.bubble} ${isMe ? styles.myBubble : styles.theirBubble} ${msg.isUrgent ? styles.urgentBubble : ''}`}>
                                                {msg.replyTo && (
                                                    <div className={styles.quoteBlock}>
                                                        <span className={styles.quoteAuthor}>{msg.replyTo.username}</span>
                                                        <p>{msg.replyTo.text}</p>
                                                    </div>
                                                )}
                                                {msg.imageUrl && <img src={msg.imageUrl} alt="Attachment" className={styles.chatImage} />}
                                                {msg.text && <span>{renderMessageText(msg.text)}</span>}
                                            </div>
                                            
                                            {/* Active Reactions Display */}
                                            {msgReactions.length > 0 && (
                                                <div className={`${styles.activeReactions} ${isMe ? styles.reactionsEnd : styles.reactionsStart}`}>
                                                    {msgReactions.map((r, i) => <span key={i}>{r}</span>)}
                                                </div>
                                            )}
                                        </div>
                                        <span className={styles.timestamp}>{msg.timestamp}</span>
                                    </div>
                                    {!isMe && renderOptions(msg, isMe, isFav)}
                                </div>
                            );
                        })
                    )}
                    
                    {/* TYPING INDICATOR */}
                    {typingUsers.size > 0 && (
                        <div className={`${styles.messageWrapper} ${styles.theirMessage}`}>
                            <div className={styles.avatar} style={{ background: '#cbd5e1' }}><span className="material-icons-round" style={{fontSize:'18px', color:'white'}}>more_horiz</span></div>
                            <div className={styles.messageContent}>
                                <div className={`${styles.bubble} ${styles.theirBubble} ${styles.typingBubble}`}>
                                    <span className={styles.typingDots}><span>.</span><span>.</span><span>.</span></span>
                                    <span className={styles.typingText}>
                                        {Array.from(typingUsers).join(', ')} {typingUsers.size > 1 ? 'are' : 'is'} typing
                                    </span>
                                </div>
                            </div>
                        </div>
                    )}
                    
                    {isSending && (
                        <div className={`${styles.messageWrapper} ${styles.myMessage}`}>
                            <div className={styles.messageContent}>
                                <div className={`${styles.bubble} ${styles.myBubble} ${styles.uploadingBubble}`}>
                                    <span className="material-icons-round">sync</span> Transmitting...
                                </div>
                            </div>
                        </div>
                    )}
                    <div ref={messagesEndRef} />
                </div>

                <div className={styles.inputAreaWrapper}>
                    {/* MENTION POPUP */}
                    <AnimatePresence>
                        {mentionQuery !== null && (
                            <motion.div 
                                className={styles.mentionPopup}
                                initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 10 }}
                            >
                                {onlineUsers
                                    .map(u => typeof u === 'string' ? u : u.name)
                                    .filter(u => u.toLowerCase().includes(mentionQuery))
                                    .map((user, i) => (
                                        <button key={i} className={styles.mentionItem} onClick={() => handleMentionSelect(user)}>
                                            <div className={styles.avatarSmall} style={{ background: getGradient(user) }}>{getInitials(user)}</div>
                                            {user}
                                        </button>
                                    ))
                                }
                            </motion.div>
                        )}
                    </AnimatePresence>

                    {(imagePreviewUrl || replyingTo) && (
                        <div className={styles.draftZone}>
                            {replyingTo && (
                                <div className={styles.replyingToBar}>
                                    <div><span className="material-icons-round">reply</span> Replying to <strong>{replyingTo.username}</strong>: {replyingTo.text}</div>
                                    <button onClick={() => setReplyingTo(null)}><span className="material-icons-round">close</span></button>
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
                        <input type="file" accept="image/*" ref={fileInputRef} hidden onChange={handleFileSelect} />
                        <button type="button" className={styles.iconBtn} onClick={() => fileInputRef.current?.click()} title="Attach Image"><span className="material-icons-round">attach_file</span></button>

                        <div className={styles.emojiWrapper} ref={emojiPickerRef}>
                            <button type="button" className={`${styles.iconBtn} ${showEmojiPicker ? styles.iconBtnActive : ''}`} onClick={() => setShowEmojiPicker(!showEmojiPicker)}><span className="material-icons-round">mood</span></button>
                            {showEmojiPicker && (
                                <div className={styles.emojiPickerContainer}>
                                    <EmojiPicker onEmojiClick={(e) => { setInputText(p => p + e.emoji); inputRef.current?.focus(); }} autoFocusSearch={false} theme="light" />
                                </div>
                            )}
                        </div>
                        
                        <input 
                            id="chatInput" ref={inputRef} type="text" placeholder="Message the team... (@Name to mention)" value={inputText}
                            onChange={handleInputChange} onPaste={handlePaste}
                            className={styles.textInput} autoComplete="off" autoFocus
                        />
                        <button type="submit" disabled={(!inputText.trim() && !selectedImage) || isSending} className={styles.sendBtn}>
                            <span className="material-icons-round">send</span>
                        </button>
                    </form>
                </div>
            </div>
        </div>
        </>
    );
}
