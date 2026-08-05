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
    const [showEmojiPicker, setShowEmojiPicker] = useState(false);
    const [selectedMsgs, setSelectedMsgs] = useState([]);
    
    const messagesEndRef = useRef(null);
    const emojiPickerRef = useRef(null);

    // Clear unread count when chat opens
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
                
                {/* --- HEADER (DYNAMIC FOR SELECTION) --- */}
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
                                            {msg.text && <span>{msg.text}</span>}
                                        </div>
                                        <span className={styles.timestamp}>{msg.timestamp}</span>
                                    </div>
                                </div>
                            );
                        })
                    )}
                    <div ref={messagesEndRef} />
                </div>

                {/* --- INPUT AREA --- */}
                <div className={styles.inputAreaWrapper}>
                    <form className={styles.inputForm} onSubmit={sendMessage}>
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
                        <button type="submit" disabled={!inputText.trim() || isSending} className={styles.sendBtn}>
                            <span className="material-icons-round">arrow_upward</span>
                        </button>
                    </form>
                </div>
            </div>
        </div>
        </>
    );
}
