// components/ChatContext.js
import { createContext, useState, useEffect } from 'react';
import Pusher from 'pusher-js';

export const ChatContext = createContext();

export function ChatProvider({ children }) {
    const [messages, setMessages] = useState([]);
    const [unread, setUnread] = useState(false);
    const [username, setUsername] = useState("Dispatcher");

    useEffect(() => {
        // FIXED: Now accurately targeting your app's specific local storage key
        const loadName = () => {
            const savedName = localStorage.getItem("dispatcher_name");
            if (savedName) {
                setUsername(savedName);
            }
        };

        // Load immediately on mount
        loadName();

        // Listen in case they change their name in Profile Settings without refreshing
        window.addEventListener('preferencesUpdated', loadName);

        // Connect to the Pusher Tunnel
        const pusher = new Pusher(process.env.NEXT_PUBLIC_PUSHER_KEY, {
            cluster: process.env.NEXT_PUBLIC_PUSHER_CLUSTER,
        });

        const channel = pusher.subscribe('dispatch-tunnel');
        
        // Listen for incoming messages
        channel.bind('new-message', (data) => {
            setMessages((prev) => [...prev, data]);
            
            // If they aren't looking at the chat page, turn on the red dot!
            if (window.location.pathname !== '/chat') {
                setUnread(true);
            }
        });

        return () => {
            pusher.unsubscribe('dispatch-tunnel');
            window.removeEventListener('preferencesUpdated', loadName);
        };
    }, []);

    return (
        <ChatContext.Provider value={{ messages, unread, setUnread, username }}>
            {children}
        </ChatContext.Provider>
    );
}
