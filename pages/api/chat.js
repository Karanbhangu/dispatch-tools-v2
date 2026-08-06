// pages/chat.js
import React, { useState, useEffect, useContext, useRef } from 'react';
import Head from 'next/head';
import { ChatContext } from '../components/ChatContext';
import EmojiPicker from 'emoji-picker-react';
import styles from '../styles/Chat.module.css';

export default function Chat() {
    const { messages, setUnreadCount, username, clearHistory, deleteMessage, saveToNotes, favorites, toggleFavorite } = useContext(ChatContext);
    const [inputText, setInputText] = useState("");
    const [isSending, setIsSending] = useState(false);
    const [showEmojiPicker, setShowEmojiPicker] = useState(false);
    
    // UI States
    const [activeMenuId, setActiveMenuId] = useState(null);
    const [replyingTo, setReplyingTo] = useState(null);
    const [selectedImage, setSelectedImage] = useState(null);
    const [imagePreviewUrl, setImagePreviewUrl] = useState(null);
    
    const messagesEndRef = useRef(null);
    const emojiPickerRef = useRef(null);
    const fileInputRef = useRef(null);

    useEffect(() => { setUnreadCount(0); }, [setUnreadCount, messages]);
    useEffect(() => { messagesEndRef.current?.scrollIntoView({ behavior: "smooth" }); }, [messages]);

    // Close menus on outside click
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

    // --- Actions ---
    const handleAction = (action, msg) => {
        setActiveMenuId(null);
        if (action === 'reply') {
            setReplyingTo({ id: msg.id, text: msg.text, username: msg.username });
            document.getElementById("chatInput").focus();
        }
        if (action === 'note') saveToNotes(msg.text);
        if (action === 'delete') deleteMessage(msg.id);
        if (action === 'favorite') toggleFavorite(msg.id);
    };

    // --- Inputs & Attachments ---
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
                body: JSON.stringify({ username, text: textToSend, imageUrl: uploadedUrl, replyTo: replyData })
            });
        } catch (error) {}
        setIsSending(false);
    };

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
                            <p className={styles.headerSubtitle}>Live Dispatch Grid</p>
                        </div>
                    </div>
                    <div className={styles.headerActions}>
                        <span className={styles.hintText}>Type @Urgent to page</span>
                        <button className={styles.clearBtn} onClick={() => window.confirm("Clear all history?") && clearHistory()} title="Clear History">
                            <span className="material-icons-round">delete_sweep</span>
                        </button>
                    </div>
                </div>

                <div className={styles.messagesArea}>
                    {messages.length === 0 ? (
                        <div className={styles.emptyState}>
                            <div className={styles.emptyIconWrapper}>
                                <span className="material-icons-round">forum</span>
                            </div>
                            <h3>Secure Channel Open</h3>
                            <p>All data is local. Use @Urgent to alert the team.</p>
                        </div>
                    ) : (
                        messages.map((msg, index) => {
                            const isMe = msg.username === username;
                            const isConsecutive = index > 0 && messages[index - 1].username === msg.username && !msg.replyTo;
                            const isFav = favorites.includes(msg.id);

                            return (
                                <div key={msg.id} className={`${styles.messageWrapper} ${isMe ? styles.myMessage : styles.theirMessage} ${isConsecutive ? styles.consecutive : ''}`}>
                                    
                                    {/* 3 DOTS MENU (LEFT for me, RIGHT for them) */}
                                    <div className={`${styles.msgOptions} ${isMe ? styles.optionsLeft : styles.optionsRight}`}>
                                        <button className={styles.dotsBtn} onClick={() => setActiveMenuId(activeMenuId === msg.id ? null : msg.id)}>
                                            <span className="material-icons-round">more_vert</span>
                                        </button>
                                        
                                        {activeMenuId === msg.id && (
                                            <div className={`${styles.dropdownMenu} ${isMe ? styles.dropdownLeft : styles.dropdownRight}`}>
                                                <button onClick={() => handleAction('reply', msg)}>
                                                    <span className="material-icons-round">reply</span> Reply
                                                </button>
                                                <button onClick={() => handleAction('favorite', msg)}>
                                                    <span className="material-icons-round" style={{color: isFav ? '#fbbf24' : 'inherit'}}>{isFav ? 'star' : 'star_border'}</span> {isFav ? 'Unfavorite' : 'Favorite'}
                                                </button>
                                                {msg.text && (
                                                    <button onClick={() => handleAction('note', msg)}>
                                                        <span className="material-icons-round">note_add</span> Save to Notes
                                                    </button>
                                                )}
                                                <div className={styles.dropdownDivider}></div>
                                                <button className={styles.deleteAction} onClick={() => handleAction('delete', msg)}>
                                                    <span className="material-icons-round">delete</span> Delete
                                                </button>
                                            </div>
                                        )}
                                    </div>

                                    <div className={styles.messageContent}>
                                        {(!isMe && !isConsecutive) && (
                                            <span className={styles.senderName}>
                                                {msg.username} {isFav && <span className="material-icons-round" style={{fontSize: '12px', color: '#fbbf24'}}>star</span>}
                                            </span>
                                        )}
                                        
                                        <div className={`${styles.bubble} ${isMe ? styles.myBubble : styles.theirBubble} ${msg.isUrgent ? styles.urgentBubble : ''}`}>
                                            {/* Render Reply Quote Block */}
                                            {msg.replyTo && (
                                                <div className={styles.quoteBlock}>
                                                    <span className={styles.quoteAuthor}>{msg.replyTo.username}</span>
                                                    <p>{msg.replyTo.text}</p>
                                                </div>
                                            )}

                                            {msg.imageUrl && (
                                                <img src={msg.imageUrl} alt="Attachment" className={styles.chatImage} />
                                            )}

                                            {msg.text && (
                                                <span>
                                                    {msg.text.split(/(@urgent)/i).map((part, i) => 
                                                        part.toLowerCase() === '@urgent' 
                                                            ? <strong key={i} className={styles.urgentText}>{part}</strong> 
                                                            : part
                                                    )}
                                                </span>
                                            )}
                                        </div>
                                        <span className={styles.timestamp}>{msg.timestamp}</span>
                                    </div>
                                </div>
                            );
                        })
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
                    
                    {/* Active Draft/Reply Previews */}
                    {(imagePreviewUrl || replyingTo) && (
                        <div className={styles.draftZone}>
                            {replyingTo && (
                                <div className={styles.replyingToBar}>
                                    <div>
                                        <span className="material-icons-round">reply</span>
                                        Replying to <strong>{replyingTo.username}</strong>: {replyingTo.text}
                                    </div>
                                    <button onClick={() => setReplyingTo(null)}><span className="material-icons-round">close</span></button>
                                </div>
                            )}
                            
                            {imagePreviewUrl && (
                                <div className={styles.imagePreviewContainer}>
                                    <img src={imagePreviewUrl} alt="Preview" className={styles.imagePreview} />
                                    <button className={styles.removePreviewBtn} onClick={clearAttachment} type="button">
                                        <span className="material-icons-round">close</span>
                                    </button>
                                </div>
                            )}
                        </div>
                    )}

                    <form className={styles.inputForm} onSubmit={sendMessage}>
                        <input type="file" accept="image/*" ref={fileInputRef} hidden onChange={handleFileSelect} />
                        <button type="button" className={styles.iconBtn} onClick={() => fileInputRef.current?.click()} title="Attach Image">
                            <span className="material-icons-round">attach_file</span>
                        </button>

                        <div className={styles.emojiWrapper} ref={emojiPickerRef}>
                            <button type="button" className={`${styles.iconBtn} ${showEmojiPicker ? styles.iconBtnActive : ''}`} onClick={() => setShowEmojiPicker(!showEmojiPicker)}>
                                <span className="material-icons-round">mood</span>
                            </button>
                            {showEmojiPicker && (
                                <div className={styles.emojiPickerContainer}>
                                    <EmojiPicker onEmojiClick={(e) => setInputText(p => p + e.emoji)} autoFocusSearch={false} theme="light" />
                                </div>
                            )}
                        </div>
                        
                        <input 
                            id="chatInput" type="text" placeholder="Message the team... (@Urgent to page)" value={inputText}
                            onChange={(e) => setInputText(e.target.value)} onPaste={handlePaste}
                            className={styles.textInput} autoComplete="off"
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
