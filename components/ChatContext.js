// context/ChatContext.js
import { createContext, useState, useEffect } from 'react';
import Pusher from 'pusher-js';

export const ChatContext = createContext();

export function ChatProvider({ children }) {
    const [messages, setMessages] = useState([]);
    const [unread, setUnread] = useState(false);
    const [username, setUsername] = useState("Dispatcher");

    useEffect(() => {
        // 1. Grab the user's saved name from LocalStorage (Update the key to match yours)
        const savedName = localStorage.getItem("saved_name") || localStorage.getItem("userName");
        if (savedName) setUsername(savedName);

        // 2. Connect to the Pusher Tunnel
        const pusher = new Pusher(process.env.NEXT_PUBLIC_PUSHER_KEY, {
            cluster: process.env.NEXT_PUBLIC_PUSHER_CLUSTER,
        });

        const channel = pusher.subscribe('dispatch-tunnel');
        
        // 3. Listen for incoming messages
        channel.bind('new-message', (data) => {
            setMessages((prev) => [...prev, data]);
            
            // If they aren't looking at the chat page, turn on the red dot!
            if (window.location.pathname !== '/chat') {
                setUnread(true);
            }
        });

        return () => {
            pusher.unsubscribe('dispatch-tunnel');
        };
    }, []);

    return (
        <ChatContext.Provider value={{ messages, unread, setUnread, username }}>
            {children}
        </ChatContext.Provider>
    );
}
