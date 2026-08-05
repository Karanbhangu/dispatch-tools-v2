// pages/chat.js
import React, { useState, useEffect, useContext, useRef } from 'react';
import Head from 'next/head';
import { ChatContext } from '../components/ChatContext';
import EmojiPicker from 'emoji-picker-react';
import styles from '../styles/Chat.module.css';

export default function Chat() {
    const { messages, setUnreadCount, username, clearHistory, deleteSpecificMessages } = useContext(ChatContext);
    const [inputText, setInputText] = useState("");
    const [isSending, setIsSending] = useState(false);
    const [isUploading, setIsUploading] = useState(false);
    const [showEmojiPicker, setShowEmojiPicker] = useState(false);
    const [selectedMsgs, setSelectedMsgs] = useState([]);
    
    const messagesEndRef = useRef(null);
    const emojiPickerRef = useRef(null);
    const fileInputRef = useRef(null);

    useEffect(() => {
        setUnreadCount(0);
    }, [setUnreadCount, messages]);

    useEffect(() => {
        messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
    }, [messages]);

    useEffect(() => {
        const handleClickOutside = (event) => {
            if (emojiPickerRef.current && !emojiPickerRef.current.contains(event.target)) {
                setShowEmojiPicker(false);
            }
        };
        document.addEventListener("mousedown", handleClickOutside);
        return () => document.removeEventListener("mousedown", handleClickOutside);
    }, []);

    const toggleSelection = (id) => {
        setSelectedMsgs(prev => 
            prev.includes(id) ? prev.filter(msgId => msgId !== id) : [...prev, id]
        );
    };

    const handleDeleteSelected = () => {
        deleteSpecificMessages(selectedMsgs);
        setSelectedMsgs([]);
    };

    const handleImageUpload = async (e) => {
        const file = e.target.files[0];
        if (!file) return;

        setIsUploading(true);
        setShowEmojiPicker(false);

        const formData = new FormData();
        formData.append("image", file);

        try {
            // Upload to ImgBB with a 3600 second (1 hour) expiration timer
            const imgbbRes = await fetch(`https://api.imgbb.com/1/upload?key=${process.env.NEXT_PUBLIC_IMGBB_KEY}&expiration=3600`, {
                method: "POST",
                body: formData
            });
            const imgData = await imgbbRes.json();
            
            if (imgData.success) {
                await fetch('/api/chat', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ username, text: "", imageUrl: imgData.data.url })
                });
            } else {
                console.error("ImgBB Upload Failed");
            }
        } catch (error) {
            console.error("Failed to upload image:", error);
        }
        
        setIsUploading(false);
        if (fileInputRef.current) fileInputRef.current.value = "";
    };

    const sendMessage = async (e) => {
        e.preventDefault();
        if (!inputText.trim() || isSending) return;

        setIsSending(true);
        const textToSend = inputText;
        setInputText(""); 
        setShowEmojiPicker(false);

        try {
            await fetch('/api/chat', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ username, text: textToSend })
            });
        } catch (error) {
            console.error("Failed to send:", error);
        }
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
                
                {/* --- HEADER --- */}
                {selectedMsgs.length > 0 ? (
                    <div className={`${styles.chatHeader} ${styles.chatHeaderSelected}`}>
                        <div className={styles.headerLeft}>
                            <button className={styles.cancelBtn} onClick={() => setSelectedMsgs([])}>
                                <span className="material-icons-round">close</span>
                            </button>
                            <h2>{selectedMsgs.length} Selected</h2>
                        </div>
                        <div className={styles.headerActions}>
                            <button className={styles.deleteSelectedBtn} onClick={handleDeleteSelected}>
                                <span className="material-icons-round">delete</span> Delete
                            </button>
                        </div>
                    </div>
                ) : (
                    <div className={styles.chatHeader}>
                        <div className={styles.headerLeft}>
                            <div className={styles.onlinePulse}></div>
                            <div>
                                <h2>Team Chat</h2>
                                <p className={styles.headerSubtitle}>Live Dispatch Grid</p>
                            </div>
                        </div>
                        <div className={styles.headerActions}>
                            <button className={styles.clearBtn} onClick={() => window.confirm("Clear all history?") && clearHistory()} title="Clear Chat History">
                                <span className="material-icons-round">delete_sweep</span>
                            </button>
                        </div>
                    </div>
                )}

                {/* --- MESSAGES AREA --- */}
                <div className={styles.messagesArea}>
                    {messages.length === 0 ? (
                        <div className={styles.emptyState}>
                            <div className={styles.emptyIconWrapper}>
                                <span className="material-icons-round">forum</span>
                            </div>
                            <h3>No messages yet</h3>
                            <p>Say hi to the team. Messages are saved locally on your device.</p>
                        </div>
                    ) : (
                        messages.map((msg, index) => {
                            const isMe = msg.username === username;
                            const isConsecutive = index > 0 && messages[index - 1].username === msg.username;
                            const isSelected = selectedMsgs.includes(msg.id);

                            return (
                                <div 
                                    key={msg.id} 
                                    onClick={() => toggleSelection(msg.id)}
                                    className={`
                                        ${styles.messageWrapper} 
                                        ${isMe ? styles.myMessage : styles.theirMessage} 
                                        ${isConsecutive ? styles.consecutive : ''}
                                        ${isSelected ? styles.messageSelected : ''}
                                    `}
                                >
                                    <div className={styles.messageContent}>
                                        {(!isMe && !isConsecutive) && <span className={styles.senderName}>{msg.username}</span>}
                                        <div className={`${styles.bubble} ${isMe ? styles.myBubble : styles.theirBubble}`}>
                                            {msg.imageUrl && (
                                                <img src={msg.imageUrl} alt="Shared link" className={styles.chatImage} />
                                            )}
                                            {msg.text && <span>{msg.text}</span>}
                                        </div>
                                        <span className={styles.timestamp}>{msg.timestamp}</span>
                                    </div>
                                </div>
                            );
                        })
                    )}
                    
                    {/* Uploading Status Indicator */}
                    {isUploading && (
                        <div className={`${styles.messageWrapper} ${styles.myMessage}`}>
                            <div className={styles.messageContent}>
                                <div className={`${styles.bubble} ${styles.myBubble} ${styles.uploadingBubble}`}>
                                    <span className="material-icons-round">cloud_upload</span> Sending image...
                                </div>
                            </div>
                        </div>
                    )}
                    <div ref={messagesEndRef} />
                </div>

                {/* --- INPUT AREA --- */}
                <div className={styles.inputAreaWrapper}>
                    <form className={styles.inputForm} onSubmit={sendMessage}>
                        
                        <input type="file" accept="image/*" ref={fileInputRef} hidden onChange={handleImageUpload} />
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
                            type="text" placeholder="Message the team..." value={inputText}
                            onChange={(e) => setInputText(e.target.value)} className={styles.textInput} autoComplete="off"
                        />
                        <button type="submit" disabled={(!inputText.trim() && !isUploading) || isSending} className={styles.sendBtn}>
                            <span className="material-icons-round">arrow_upward</span>
                        </button>
                    </form>
                </div>
            </div>
        </div>
        </>
    );
}
