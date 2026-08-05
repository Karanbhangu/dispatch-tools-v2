// pages/chat.js
import React, { useState, useEffect, useContext, useRef } from 'react';
import Head from 'next/head';
import { ChatContext } from '../components/ChatContext';
import styles from '../styles/Chat.module.css';

export default function Chat() {
    const { messages, setUnread, username } = useContext(ChatContext);
    const [inputText, setInputText] = useState("");
    const [isSending, setIsSending] = useState(false);
    const messagesEndRef = useRef(null);

    // Clear the red dot when this page opens
    useEffect(() => {
        setUnread(false);
    }, [setUnread, messages]); // Clears it even if a message arrives while looking at the page

    // Auto-scroll to bottom
    useEffect(() => {
        messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
    }, [messages]);

    const sendMessage = async (e) => {
        e.preventDefault();
        if (!inputText.trim() || isSending) return;

        setIsSending(true);
        const textToSend = inputText;
        setInputText(""); // Clear input instantly for snappy UI feel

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
        <Head><title>Dispatch Chat</title></Head>
        <div className={styles.pageWrapper}>
            <div className={styles.chatContainer}>
                
                <div className={styles.chatHeader}>
                    <h2><span className="material-icons-round">radar</span> Dispatch Comm Link</h2>
                    <span className={styles.onlineStatus}></span>
                </div>

                <div className={styles.messagesArea}>
                    {messages.length === 0 ? (
                        <div className={styles.emptyState}>
                            <span className="material-icons-round">wifi_tethering</span>
                            <p>Secure link established. Chat history is temporary.</p>
                        </div>
                    ) : (
                        messages.map((msg) => (
                            <div key={msg.id} className={`${styles.messageWrapper} ${msg.username === username ? styles.myMessage : styles.theirMessage}`}>
                                <div className={styles.messageContent}>
                                    {msg.username !== username && <span className={styles.senderName}>{msg.username}</span>}
                                    <div className={styles.bubble}>{msg.text}</div>
                                    <span className={styles.timestamp}>{msg.timestamp}</span>
                                </div>
                            </div>
                        ))
                    )}
                    <div ref={messagesEndRef} />
                </div>

                <form className={styles.inputArea} onSubmit={sendMessage}>
                    <input 
                        type="text" 
                        placeholder="Broadcast message..." 
                        value={inputText}
                        onChange={(e) => setInputText(e.target.value)}
                        className={styles.textInput}
                        autoComplete="off"
                    />
                    <button type="submit" disabled={!inputText.trim() || isSending} className={styles.sendBtn}>
                        <span className="material-icons-round">send</span>
                    </button>
                </form>
            </div>
        </div>
        </>
    );
}
