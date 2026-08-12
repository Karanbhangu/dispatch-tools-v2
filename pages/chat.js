// pages/chat.js
import React, { useState, useEffect, useContext, useRef } from 'react';
import Head from 'next/head';
import { ChatContext } from '../components/ChatContext';
import EmojiPicker from 'emoji-picker-react';
import { motion, AnimatePresence } from 'framer-motion';
import styles from '../styles/Chat.module.css';

const ANIMATED_EMOJIS = [
    { name: 'thumbs_up', url: 'https://fonts.gstatic.com/s/e/notoemoji/latest/1f44d/512.webp' },
    { name: 'heart', url: 'https://fonts.gstatic.com/s/e/notoemoji/latest/2764_fe0f/512.webp' },
    { name: 'laughing', url: 'https://fonts.gstatic.com/s/e/notoemoji/latest/1f602/512.webp' },
    { name: 'fire', url: 'https://fonts.gstatic.com/s/e/notoemoji/latest/1f525/512.webp' }
];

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
        saveToNotes, favorites, toggleFavorite, onlineUsers, typingUsers, sendTypingEvent,
        globalReactions, sendReaction 
    } = useContext(ChatContext);
    
    const [activeChat, setActiveChat] = useState('Team');
    const [inputText, setInputText] = useState("");
    const [isSending, setIsSending] = useState(false);
    const [showEmojiPicker, setShowEmojiPicker] = useState(false);
    
    const [activeMenuId, setActiveMenuId] = useState(null);
    const [replyingTo, setReplyingTo] = useState(null);
    const [selectedImage, setSelectedImage] = useState(null);
    const [imagePreviewUrl, setImagePreviewUrl] = useState(null);
    
    const [mentionQuery, setMentionQuery] = useState(null);
    const [unreadMap, setUnreadMap] = useState({}); // Tracks unread msgs per channel/user

    const messagesEndRef = useRef(null);
    const emojiPickerRef = useRef(null);
    const fileInputRef = useRef(null);
    const typingTimeoutRef = useRef(null);
    const inputRef = useRef(null);
    const activeChatRef = useRef(activeChat);

    // Keep active chat ref synced for the unread listener
    useEffect(() => {
        activeChatRef.current = activeChat;
        // Clear unreads for the chat we just opened
        setUnreadMap(prev => ({ ...prev, [activeChat]: 0 }));
        inputRef.current?.focus();
    }, [activeChat]);

    // Unread Badge Listener
    useEffect(() => {
        if (messages.length === 0) return;
        const lastMsg = messages[messages.length - 1];
        
        if (lastMsg.username === username) return; // Don't flag our own messages

        const chatOrigin = lastMsg.recipient ? lastMsg.username : 'Team';

        if (activeChatRef.current !== chatOrigin) {
            setUnreadMap(prev => ({
                ...prev,
                [chatOrigin]: (prev[chatOrigin] || 0) + 1
            }));
        }
    }, [messages, username]);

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

    const handleInputChange = (e) => {
        const val = e.target.value;
        setInputText(val);
        sendTypingEvent(true);

        const cursorPosition = e.target.selectionStart;
        const textBeforeCursor = val.slice(0, cursorPosition);
        const lastWord = textBeforeCursor.split(/\s+/).pop();

        if (lastWord.startsWith('@')) setMentionQuery(lastWord.slice(1).toLowerCase());
        else setMentionQuery(null);

        if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);
        typingTimeoutRef.current = setTimeout(() => { sendTypingEvent(false); }, 2000);
    };

    const handleAction = (action, msg) => {
        setActiveMenuId(null);
        if (action === 'reply') { setReplyingTo({ id: msg.id, text: msg.text, username: msg.username }); inputRef.current?.focus(); }
        if (action === 'delete') deleteMessage(msg.id);
    };

    const handleFileSelect = (e) => {
        const file = e.target.files[0];
        if (!file) return;
        setSelectedImage(file);
        setImagePreviewUrl(URL.createObjectURL(file));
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
        sendTypingEvent(false); 
        if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);

        const textToSend = inputText;
        const imageToSend = selectedImage;
        const replyData = replyingTo;
        
        // Route message to individual if not in Team chat
        const targetRecipient = activeChat === 'Team' ? null : activeChat;
        
        setInputText(""); 
        clearAttachment();
        setReplyingTo(null);

        let uploadedUrl = null;
        if (imageToSend) {
            uploadedUrl = URL.createObjectURL(imageToSend); 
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
                    recipient: targetRecipient // Includes routing property
                })
            });
        } catch (error) {}
        
        setIsSending(false);
        setTimeout(() => inputRef.current?.focus(), 20);
    };

    // Filter UI to only display messages for the currently selected chat room
    const displayMessages = messages.filter(msg => {
        if (activeChat === 'Team') return !msg.recipient; // Show global team messages
        return msg.recipient === activeChat || (msg.username === activeChat && msg.recipient === username);
    });

    // Generate online user list (excluding ourselves)
    const otherUsers = Array.from(new Set(onlineUsers.map(u => typeof u === 'string' ? u : (u.username || u.name))))
                             .filter(u => u && u !== username);

    return (
        <div className={styles.appContainer}>
            <Head>
                <title>Messages | Dispatch Pro</title>
            </Head>
            
            {/* --- SIDEBAR --- */}
            <div className={styles.sidebar}>
                <div className={styles.sidebarHeader}>
                    <h2>Messages</h2>
                    <div className={styles.sidebarHeaderIcons}>
                        <button><span className="material-icons-round">edit</span></button>
                        <button><span className="material-icons-round">search</span></button>
                    </div>
                </div>

                <div className={styles.chatList}>
                    <div className={styles.sectionLabel}>Pinned Message</div>
                    
                    {/* Team Chat Item */}
                    <div 
                        className={`${styles.chatListItem} ${activeChat === 'Team' ? styles.activeChat : ''}`}
                        onClick={() => setActiveChat('Team')}
                    >
                        <div className={styles.chatAvatar} style={{ background: getGradient('Team') }}>T</div>
                        <div className={styles.chatInfo}>
                            <div className={styles.chatNameRow}>
                                <h4>Team Chat</h4>
                                <span className={styles.chatTime}>Just now</span>
                            </div>
                            <div className={styles.chatSnippetRow}>
                                <div className={styles.chatSnippet}>
                                    {typingUsers.size > 0 ? <span className={styles.typingTextGreen}>Someone is typing...</span> : "General team discussion"}
                                </div>
                                {unreadMap['Team'] > 0 && <div className={styles.unreadBadge}>{unreadMap['Team']}</div>}
                            </div>
                        </div>
                    </div>

                    <div className={styles.sectionLabel} style={{ marginTop: '20px' }}>All Message</div>
                    
                    {/* Direct Messages List */}
                    {otherUsers.map(user => (
                        <div 
                            key={user}
                            className={`${styles.chatListItem} ${activeChat === user ? styles.activeChat : ''}`}
                            onClick={() => setActiveChat(user)}
                        >
                            <div className={styles.chatAvatar} style={{ background: getGradient(user) }}>
                                {getInitials(user)}
                                <div className={styles.onlineIndicator}></div>
                            </div>
                            <div className={styles.chatInfo}>
                                <div className={styles.chatNameRow}>
                                    <h4>{user}</h4>
                                    <span className={styles.chatTime}>Online</span>
                                </div>
                                <div className={styles.chatSnippetRow}>
                                    <div className={styles.chatSnippet}>
                                        {typingUsers.has(user) ? <span className={styles.typingTextGreen}>Typing...</span> : "Click to chat"}
                                    </div>
                                    {unreadMap[user] > 0 && <div className={styles.unreadBadge}>{unreadMap[user]}</div>}
                                </div>
                            </div>
                        </div>
                    ))}
                    
                    {otherUsers.length === 0 && (
                        <div className={styles.noUsers}>No other users online</div>
                    )}
                </div>
            </div>

            {/* --- MAIN CHAT AREA --- */}
            <div className={styles.mainChat}>
                
                <div className={styles.chatTopBar}>
                    <div className={styles.topBarLeft}>
                        <div className={styles.chatAvatar} style={{ background: getGradient(activeChat) }}>
                            {activeChat === 'Team' ? 'T' : getInitials(activeChat)}
                        </div>
                        <div>
                            <h3>{activeChat === 'Team' ? 'Team Chat' : activeChat}</h3>
                            <p className={styles.topBarStatus}>
                                {typingUsers.size > 0 && activeChat === 'Team' 
                                    ? `${Array.from(typingUsers).join(', ')} typing...` 
                                    : typingUsers.has(activeChat) 
                                        ? "Typing..." 
                                        : activeChat === 'Team' ? `${otherUsers.length + 1} members` : "Online"}
                            </p>
                        </div>
                    </div>
                    <div className={styles.topBarRight}>
                        {activeChat === 'Team' && (
                            <div className={styles.memberAvatars}>
                                {otherUsers.slice(0, 3).map((u, i) => (
                                    <div key={i} className={styles.miniAvatar} style={{ background: getGradient(u) }} title={u}>{getInitials(u)}</div>
                                ))}
                                {otherUsers.length > 3 && <div className={styles.miniAvatarCount}>+{otherUsers.length - 3}</div>}
                            </div>
                        )}
                        <button className={styles.iconBtn}><span className="material-icons-round">videocam</span></button>
                        <button className={styles.iconBtn}><span className="material-icons-round">call</span></button>
                        <button className={styles.iconBtn}><span className="material-icons-round">more_horiz</span></button>
                    </div>
                </div>

                <div className={styles.messagesArea}>
                    <div className={styles.dateDivider}><span>Today, {new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}</span></div>

                    {displayMessages.length === 0 ? (
                        <div className={styles.emptyState}>Start a secure conversation with {activeChat}</div>
                    ) : (
                        displayMessages.map((msg, index) => {
                            const isMe = msg.username === username;
                            const isConsecutive = index > 0 && displayMessages[index - 1].username === msg.username;

                            return (
                                <div key={msg.id} className={`${styles.messageWrapper} ${isMe ? styles.myMessage : styles.theirMessage} ${isConsecutive ? styles.consecutive : ''}`}>
                                    
                                    {!isMe && !isConsecutive && (
                                        <div className={styles.msgAvatar} style={{ background: getGradient(msg.username) }}>
                                            {getInitials(msg.username)}
                                        </div>
                                    )}
                                    {!isMe && isConsecutive && <div style={{width: 36, flexShrink: 0}}></div>}

                                    <div className={styles.messageContent}>
                                        {!isMe && !isConsecutive && (
                                            <span className={styles.senderName}>{msg.username} <span className={styles.msgTime}>{msg.timestamp}</span></span>
                                        )}
                                        {isMe && !isConsecutive && (
                                            <span className={styles.senderNameMe}><span className={styles.msgTime}>{msg.timestamp}</span> You</span>
                                        )}

                                        <div className={`${styles.bubble} ${isMe ? styles.myBubble : styles.theirBubble}`}>
                                            {msg.imageUrl && <img src={msg.imageUrl} alt="Attachment" className={styles.chatImage} />}
                                            {msg.text && <span>{msg.text}</span>}
                                        </div>
                                    </div>
                                    
                                    {isMe && !isConsecutive && (
                                        <div className={styles.msgAvatar} style={{ background: '#0f172a' }}>
                                            {getInitials(username)}
                                        </div>
                                    )}
                                    {isMe && isConsecutive && <div style={{width: 36, flexShrink: 0}}></div>}
                                </div>
                            );
                        })
                    )}
                    <div ref={messagesEndRef} />
                </div>

                {/* --- INPUT AREA --- */}
                <div className={styles.inputAreaWrapper}>
                    <form className={styles.inputForm} onSubmit={sendMessage}>
                        <button type="button" className={styles.iconBtnText}><span className="material-icons-round">mic</span></button>
                        
                        <input 
                            id="chatInput" ref={inputRef} type="text" 
                            placeholder={`Message ${activeChat === 'Team' ? 'the team' : activeChat}...`} 
                            value={inputText}
                            onChange={handleInputChange}
                            className={styles.textInput} autoComplete="off"
                        />
                        
                        <div className={styles.inputRightActions}>
                            <button type="button" className={styles.iconBtnText} onClick={() => fileInputRef.current?.click()}><span className="material-icons-round">image</span></button>
                            <input type="file" accept="image/*" ref={fileInputRef} hidden onChange={handleFileSelect} />
                            
                            <button type="button" className={styles.iconBtnText} onClick={() => setShowEmojiPicker(!showEmojiPicker)}>
                                <span className="material-icons-round">sentiment_satisfied</span>
                            </button>
                            
                            <button type="submit" disabled={!inputText.trim() && !selectedImage} className={styles.iconBtnTextActive}>
                                <span className="material-icons-round">near_me</span>
                            </button>
                            <button type="button" className={styles.iconBtnText}><span className="material-icons-round">location_on</span></button>
                        </div>

                        {showEmojiPicker && (
                            <div className={styles.emojiPickerContainer}>
                                <EmojiPicker onEmojiClick={(e) => { setInputText(p => p + e.emoji); }} theme="light" />
                            </div>
                        )}
                    </form>
                </div>
            </div>
        </div>
    );
}
