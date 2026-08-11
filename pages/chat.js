import React, { useState, useEffect, useContext, useRef } from 'react';
import Head from 'next/head';
import { ChatContext } from '../components/ChatContext';
import EmojiPicker from 'emoji-picker-react';
import { motion, AnimatePresence } from 'framer-motion';
import styles from '../styles/Chat.module.css';

// 8 Premium 3D Animated Emojis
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

const getInitials = (name) => {
    if (!name) return "U";
    const parts = name.trim().split(' ');
    if (parts.length >= 2) return (parts[0][0] + parts[1][0]).toUpperCase();
    return name.substring(0, 2).toUpperCase();
};

const getGradient = (name) => {
    const colors = [
        'linear-gradient(135deg, #007aff 0%, #00c6ff 100%)',
        'linear-gradient(135deg, #6366f1 0%, #a855f7 100%)',
        'linear-gradient(135deg, #f43f5e 0%, #fb7185 100%)',
        'linear-gradient(135deg, #10b981 0%, #059669 100%)',
        'linear-gradient(135deg, #f59e0b 0%, #d97706 100%)',
    ];
    let hash = 0;
    for (let i = 0; i < (name || "").length; i++) hash = name.charCodeAt(i) + ((hash << 5) - hash);
    return colors[Math.abs(hash) % colors.length];
};

export default function Chat() {
    const { 
        messages, setUnreadCount, username, clearHistory, deleteMessage, 
        saveToNotes, favorites, toggleFavorite, onlineUsers, typingUsers, sendTypingEvent,
        globalReactions, sendReaction // Pulled from updated ChatContext
    } = useContext(ChatContext);
    
    const [inputText, setInputText] = useState("");
    const [isSending, setIsSending] = useState(false);
    const [showEmojiPicker, setShowEmojiPicker] = useState(false);
    
    const [activeMenuId, setActiveMenuId] = useState(null);
    const [replyingTo, setReplyingTo] = useState(null);
    const [selectedImage, setSelectedImage] = useState(null);
    const [imagePreviewUrl, setImagePreviewUrl] = useState(null);

    // Retention State synced with LocalStorage
    const [retention, setRetention] = useState('refresh');
    const [mentionQuery, setMentionQuery] = useState(null);

    // Local fallback for instant UI response before Pusher bounces back
    const [localReactions, setLocalReactions] = useState({});

    const messagesEndRef = useRef(null);
    const emojiPickerRef = useRef(null);
    const fileInputRef = useRef(null);
    const typingTimeoutRef = useRef(null);
    const inputRef = useRef(null);

    useEffect(() => {
        const savedPolicy = localStorage.getItem('chat_retention_policy');
        if (savedPolicy) setRetention(savedPolicy);
        inputRef.current?.focus();
    }, []);

    const handleRetentionChange = (e) => {
        const val = e.target.value;
        setRetention(val);
        localStorage.setItem('chat_retention_policy', val);
    };

    useEffect(() => { setUnreadCount(0); }, [setUnreadCount, messages]);
    useEffect(() => { messagesEndRef.current?.scrollIntoView({ behavior: "smooth" }); }, [messages, typingUsers, globalReactions]);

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

    const handleInputChange = (e) => {
        const val = e.target.value;
        setInputText(val);
        sendTypingEvent(true);

        const cursorPosition = e.target.selectionStart;
        const textBeforeCursor = val.slice(0, cursorPosition);
        const words = textBeforeCursor.split(/\s+/);
        const lastWord = words[words.length - 1];

        if (lastWord.startsWith('@')) {
            setMentionQuery(lastWord.slice(1).toLowerCase());
        } else {
            setMentionQuery(null);
        }

        if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);
        typingTimeoutRef.current = setTimeout(() => { sendTypingEvent(false); }, 2000);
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
        if (action === 'note') saveToNotes(msg.text);
        if (action === 'delete') deleteMessage(msg.id);
        if (action === 'favorite') toggleFavorite(msg.id);
    };

    const handleReaction = async (msgId, animatedEmoji) => {
        // 1. Instant optimistic UI update locally
        setLocalReactions(prev => {
            const existing = prev[msgId] || [];
            if (existing.some(e => e.name === animatedEmoji.name)) return prev;
            return { ...prev, [msgId]: [...existing, animatedEmoji] };
        });

        // 2. Broadcast to everyone via context/API
        if (sendReaction) {
            sendReaction(msgId, animatedEmoji);
        } else {
            try {
                await fetch('/api/chat', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ action: 'reaction', messageId: msgId, emoji: animatedEmoji })
                });
            } catch(e) {}
        }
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
        setTimeout(() => inputRef.current?.focus(), 20);
    };

    const formatOnlineUsers = () => {
        if (!onlineUsers || onlineUsers.length === 0) return "Connecting...";
        const names = onlineUsers
            .map(u => (typeof u === 'string' ? u : (u.username || u.name || "User")))
            .filter(Boolean);

        if (names.length === 0) return "1 Online";
        const fullString = names.join(", ");
        return fullString.length > 35 ? fullString.substring(0, 35) + "..." : fullString;
    };

    const now = Date.now();
    const activeMessages = messages.filter(msg => {
        if (retention === '1h') return (now - msg.id) < 3600000;
        if (retention === '24h') return (now - msg.id) < 86400000;
        if (retention === '1d') return (now - msg.id) < 86400000;
        return true; 
    });

    const renderMessageText = (text) => {
        const regex = /(@\w[\w\s]*)/gi;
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
            <title>Team Chat | Dispatch Pro</title>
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
                        <select className={styles.retentionSelect} value={retention} onChange={handleRetentionChange} title="Auto-delete messages timer">
                            <option value="refresh">Delete on Close/Refresh</option>
                            <option value="1h">Auto-delete after 1 Hour</option>
                            <option value="24h">Auto-delete after 24 Hours</option>
                            <option value="1d">Auto-delete after 1 Day</option>
                        </select>
                        <button className={styles.clearBtn} onClick={() => window.confirm("Clear all chat history?") && clearHistory()} title="Clear History">
                            <span className="material-icons-round">delete_sweep</span>
                        </button>
                    </div>
                </div>

                <div className={styles.messagesArea}>
                    {activeMessages.length === 0 ? (
                        <div className={styles.emptyState}>
                            <div className={styles.emptyIconWrapper}><span className="material-icons-round">forum</span></div>
                            <h3>Secure Channel Open</h3>
                            <p>All chat history is ephemeral. Type @Name to mention a teammate or @Urgent to page everyone.</p>
                        </div>
                    ) : (
                        activeMessages.map((msg, index) => {
                            const isMe = msg.username === username;
                            const isConsecutive = index > 0 && activeMessages[index - 1].username === msg.username && !msg.replyTo;
                            const isFav = favorites.includes(msg.id);
                            
                            // Merge globally broadcasted reactions with local optimistic reactions
                            const contextReactions = globalReactions?.[msg.id] || [];
                            const localMsgReactions = localReactions[msg.id] || [];
                            
                            // Deduplicate by emoji name
                            const combinedReactionsMap = new Map();
                            [...contextReactions, ...localMsgReactions].forEach(r => combinedReactionsMap.set(r.name, r));
                            const finalReactions = Array.from(combinedReactionsMap.values());

                            return (
                                <div key={msg.id} className={`${styles.messageWrapper} ${isMe ? styles.myMessage : styles.theirMessage} ${isConsecutive ? styles.consecutive : ''}`}>
                                    {isMe && renderOptions(msg, isMe, isFav)}
                                    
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
                                        
                                        <div className={styles.bubbleWrapper}>
                                            <div className={`${styles.reactionBar} ${isMe ? styles.reactionBarRight : styles.reactionBarLeft}`}>
                                                {ANIMATED_EMOJIS.map(item => (
                                                    <motion.button 
                                                        key={item.name} className={styles.reactionBtn}
                                                        whileHover={{ scale: 1.3 }}
                                                        onClick={() => handleReaction(msg.id, item)}
                                                        type="button"
                                                    >
                                                        <img src={item.url} alt={item.name} className={styles.animatedEmojiSmall} />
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
                                            
                                            {finalReactions.length > 0 && (
                                                <div className={`${styles.activeReactions} ${isMe ? styles.reactionsEnd : styles.reactionsStart}`}>
                                                    {finalReactions.map((r, i) => (
                                                        <span key={i} className={styles.reactionBadge}>
                                                            <img src={r.url} alt={r.name} className={styles.animatedEmojiBadge} />
                                                        </span>
                                                    ))}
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
                    <AnimatePresence>
                        {mentionQuery !== null && (
                            <motion.div 
                                className={styles.mentionPopup}
                                initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 10 }}
                            >
                                {onlineUsers
                                    .map(u => (typeof u === 'string' ? u : (u.username || u.name)))
                                    .filter(Boolean)
                                    .filter(u => u.toLowerCase().includes(mentionQuery))
                                    .map((user, i) => (
                                        <button key={i} type="button" className={styles.mentionItem} onClick={() => handleMentionSelect(user)}>
                                            <div className={styles.avatarSmall} style={{ background: getGradient(user) }}>{getInitials(user)}</div>
                                            <span>{user}</span>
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
