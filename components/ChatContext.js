// components/ChatContext.js
import { createContext, useState, useEffect, useRef } from 'react';
import Pusher from 'pusher-js';

export const ChatContext = createContext();

export function ChatProvider({ children }) {
    const [messages, setMessages] = useState([]);
    const [unreadCount, setUnreadCount] = useState(0);
    const [username, setUsername] = useState("Dispatcher");
    const originalTitle = useRef("Dispatch Pro");

    // 1. Initial Load
    useEffect(() => {
        if (typeof document !== 'undefined') originalTitle.current = document.title;

        const loadPreferences = () => {
            const savedName = localStorage.getItem("dispatcher_name");
            if (savedName) setUsername(savedName);
        };

        const loadChatHistory = () => {
            const history = localStorage.getItem("dispatch_chat_history");
            if (history) {
                try { setMessages(JSON.parse(history)); } 
                catch (e) { console.error("Failed to parse chat history"); }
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
            setMessages((prev) => [...prev, data].slice(-100));
            
            if (window.location.pathname !== '/chat') {
                setUnreadCount(prev => prev + 1);
            }
        });

        return () => {
            pusher.unsubscribe('dispatch-tunnel');
            window.removeEventListener('preferencesUpdated', loadPreferences);
        };
    }, []);

    // 2. Auto-Save to LocalStorage
    useEffect(() => {
        if (messages.length > 0) {
            localStorage.setItem("dispatch_chat_history", JSON.stringify(messages));
        } else {
            localStorage.removeItem("dispatch_chat_history");
        }
    }, [messages]);

    // 3. Flashing Tab Title Effect
    useEffect(() => {
        let interval;
        if (unreadCount > 0) {
            let showUnread = true;
            interval = setInterval(() => {
                document.title = showUnread ? `(${unreadCount}) New Message${unreadCount > 1 ? 's' : ''}` : originalTitle.current;
                showUnread = !showUnread;
            }, 1000);
        } else {
            document.title = originalTitle.current;
        }
        return () => clearInterval(interval);
    }, [unreadCount]);

    const clearHistory = () => {
        setMessages([]);
    };

    const deleteSpecificMessages = (idsToRemove) => {
        setMessages(prev => prev.filter(msg => !idsToRemove.includes(msg.id)));
    };

    return (
        <ChatContext.Provider value={{ messages, unreadCount, setUnreadCount, username, clearHistory, deleteSpecificMessages }}>
            {children}
        </ChatContext.Provider>
    );
}
