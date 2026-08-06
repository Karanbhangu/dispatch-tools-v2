// components/ChatContext.js
import { createContext, useState, useEffect, useRef } from 'react';
import Pusher from 'pusher-js';
import { toast } from 'sonner';

export const ChatContext = createContext();

export function ChatProvider({ children }) {
    const [messages, setMessages] = useState([]);
    const [favorites, setFavorites] = useState([]);
    const [unreadCount, setUnreadCount] = useState(0);
    const [username, setUsername] = useState("Dispatcher");
    const originalTitle = useRef("Dispatch Pro");

    useEffect(() => {
        if (typeof document !== 'undefined') originalTitle.current = document.title;

        const loadPreferences = () => {
            const savedName = localStorage.getItem("dispatcher_name");
            if (savedName) setUsername(savedName);
        };

        const loadLocalData = () => {
            const history = localStorage.getItem("dispatch_chat_history");
            const favs = localStorage.getItem("dispatch_chat_favs");
            if (history) try { setMessages(JSON.parse(history)); } catch (e) {}
            if (favs) try { setFavorites(JSON.parse(favs)); } catch (e) {}
        };

        loadPreferences();
        loadLocalData();
        window.addEventListener('preferencesUpdated', loadPreferences);

        const pusher = new Pusher(process.env.NEXT_PUBLIC_PUSHER_KEY, {
            cluster: process.env.NEXT_PUBLIC_PUSHER_CLUSTER,
        });

        const channel = pusher.subscribe('dispatch-tunnel');
        
        channel.bind('new-message', (data) => {
            setMessages((prev) => [...prev, data].slice(-150)); // Keep last 150 messages
            
            // Increment unread count if not currently looking at the chat
            if (window.location.pathname !== '/chat' || document.hidden) {
                setUnreadCount(prev => prev + 1);
            }
        });

        return () => {
            pusher.unsubscribe('dispatch-tunnel');
            window.removeEventListener('preferencesUpdated', loadPreferences);
        };
    }, []);

    // Save to local storage whenever messages or favorites change
    useEffect(() => {
        localStorage.setItem("dispatch_chat_history", JSON.stringify(messages));
    }, [messages]);

    useEffect(() => {
        localStorage.setItem("dispatch_chat_favs", JSON.stringify(favorites));
    }, [favorites]);

    // --- ECOSYSTEM INTEGRATION ---
    const saveToNotes = (text) => {
        const existingNotes = JSON.parse(localStorage.getItem('dispatch_notes') || '[]');
        const newNote = {
            id: Date.now(),
            content: `Saved from Chat: ${text}`,
            date: new Date().toISOString(),
            status: 'active'
        };
        localStorage.setItem('dispatch_notes', JSON.stringify([newNote, ...existingNotes]));
        
        // Dispatch event so the Notes page updates instantly if it's open in another tab
        window.dispatchEvent(new Event('notesUpdated'));
        toast.success("Saved to Dispatch Notes", { icon: "📝" });
    };

    const toggleFavorite = (id) => {
        setFavorites(prev => 
            prev.includes(id) ? prev.filter(favId => favId !== id) : [...prev, id]
        );
    };

    const clearHistory = () => setMessages([]);
    const deleteMessage = (id) => setMessages(prev => prev.filter(msg => msg.id !== id));

    // Flashing Tab Title & Favicon (Silent Visual Alert)
    useEffect(() => {
        let interval;
        let link = document.querySelector("link[rel~='icon']");
        
        if (!link) { 
            link = document.createElement('link'); 
            link.rel = 'icon'; 
            document.head.appendChild(link); 
        }
        
        if (!link.dataset.originalHref) {
            link.dataset.originalHref = link.href || '/favicon.ico';
        }
        
        const baseFavicon = link.dataset.originalHref;
        const alertFavicon = "https://api.iconify.design/material-symbols/mark-chat-unread-rounded.svg?color=%23ef4444";

        if (unreadCount > 0) {
            let showUnread = true;
            const triggerFlash = () => {
                document.title = showUnread ? `(${unreadCount}) New Message` : originalTitle.current;
                link.href = showUnread ? alertFavicon : baseFavicon;
                showUnread = !showUnread;
            };
            
            triggerFlash();
            interval = setInterval(triggerFlash, 500);
        } else {
            document.title = originalTitle.current;
            link.href = link.dataset.originalHref || baseFavicon;
        }
        
        return () => { 
            clearInterval(interval); 
            if (link.dataset.originalHref) link.href = link.dataset.originalHref; 
        };
    }, [unreadCount]);

    return (
        <ChatContext.Provider value={{ 
            messages, unreadCount, setUnreadCount, username, clearHistory, 
            deleteMessage, saveToNotes, favorites, toggleFavorite 
        }}>
            {children}
        </ChatContext.Provider>
    );
}
