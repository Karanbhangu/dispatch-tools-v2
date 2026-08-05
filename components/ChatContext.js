// components/ChatContext.js
import { createContext, useState, useEffect } from 'react';
import Pusher from 'pusher-js';

export const ChatContext = createContext();

export function ChatProvider({ children }) {
    const [messages, setMessages] = useState([]);
    const [unread, setUnread] = useState(false);
    const [username, setUsername] = useState("Dispatcher");

    // 1. Initial Load (Name & Chat History)
    useEffect(() => {
        const loadPreferences = () => {
            const savedName = localStorage.getItem("dispatcher_name");
            if (savedName) setUsername(savedName);
        };

        const loadChatHistory = () => {
            const history = localStorage.getItem("dispatch_chat_history");
            if (history) {
                try {
                    setMessages(JSON.parse(history));
                } catch (e) {
                    console.error("Failed to parse chat history");
                }
            }
        };

        loadPreferences();
        loadChatHistory();
        window.addEventListener('preferencesUpdated', loadPreferences);

        const pusher = new Pusher(process.env.NEXT_PUBLIC_PUSHER_KEY, {
            cluster: process.env.NEXT_PUBLIC_PUSHER_CLUSTER,
        });

        const channel = pusher.subscribe('dispatch-tunnel');
        
        channel.bind('new-message', (data) => {
            setMessages((prev) => {
                // Keep only the last 100 messages to prevent local storage bloat
                const updated = [...prev, data].slice(-100);
                return updated;
            });
            
            if (window.location.pathname !== '/chat') {
                setUnread(true);
            }
        });

        return () => {
            pusher.unsubscribe('dispatch-tunnel');
            window.removeEventListener('preferencesUpdated', loadPreferences);
        };
    }, []);

    // 2. Auto-Save to LocalStorage whenever messages change
    useEffect(() => {
        if (messages.length > 0) {
            localStorage.setItem("dispatch_chat_history", JSON.stringify(messages));
        }
    }, [messages]);

    const clearHistory = () => {
        setMessages([]);
        localStorage.removeItem("dispatch_chat_history");
    };

    return (
        <ChatContext.Provider value={{ messages, unread, setUnread, username, clearHistory }}>
            {children}
        </ChatContext.Provider>
    );
}
