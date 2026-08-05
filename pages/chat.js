// pages/chat.js
import React, { useState, useEffect, useContext, useRef } from 'react';
import Head from 'next/head';
import { ChatContext } from '../components/ChatContext';
import EmojiPicker from 'emoji-picker-react';
import styles from '../styles/Chat.module.css';

export default function Chat() {
    const { messages, setUnread, username } = useContext(ChatContext);
    const [inputText, setInputText] = useState("");
    const [isSending, setIsSending] = useState(false);
    const [showEmojiPicker, setShowEmojiPicker] = useState(false);
    
    const messagesEndRef = useRef(null);
    const emojiPickerRef = useRef(null);

    useEffect(() => {
        setUnread(false);
    }, [setUnread, messages]);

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

    const onEmojiClick = (emojiObject) => {
        setInputText(prev => prev + emojiObject.emoji);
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
                
                <div className={styles.chatHeader}>
                    <div className={styles.headerLeft}>
                        <div className={styles.onlinePulse}></div>
                        <div>
                            <h2>Team Chat</h2>
                            <p className={styles.headerSubtitle}>Live Dispatch Grid</p>
                        </div>
                    </div>
                    <div className={styles.ephemeralBadge}>
                        <span className="material-icons-round">auto_delete</span> Temporary Session
                    </div>
                </div>

                <div className={styles.messagesArea}>
                    {messages.length === 0 ? (
                        <div className={styles.emptyState}>
                            <div className={styles.emptyIconWrapper}>
                                <span className="material-icons-round">forum</span>
                            </div>
                            <h3>No messages yet</h3>
                            <p>Say hi to the team. Messages disappear when you close this window.</p>
                        </div>
                    ) : (
                        messages.map((msg) => {
                            const isMe = msg.username === username;
                            return (
                                <div key={msg.id} className={`${styles.messageWrapper} ${isMe ? styles.myMessage : styles.theirMessage}`}>
                                    <div className={styles.messageContent}>
                                        {!isMe && <span className={styles.senderName}>{msg.username}</span>}
                                        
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

                <div className={styles.inputAreaWrapper}>
                    <form className={styles.inputForm} onSubmit={sendMessage}>
                        
                        <div className={styles.emojiWrapper} ref={emojiPickerRef}>
                            <button type="button" className={`${styles.iconBtn} ${showEmojiPicker ? styles.iconBtnActive : ''}`} onClick={() => setShowEmojiPicker(!showEmojiPicker)}>
                                <span className="material-icons-round">mood</span>
                            </button>
                            
                            {showEmojiPicker && (
                                <div className={styles.emojiPickerContainer}>
                                    <EmojiPicker onEmojiClick={onEmojiClick} autoFocusSearch={false} theme="light" />
                                </div>
                            )}
                        </div>

                        <input 
                            type="text" 
                            placeholder="Type a message..." 
                            value={inputText}
                            onChange={(e) => setInputText(e.target.value)}
                            className={styles.textInput}
                            autoComplete="off"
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
