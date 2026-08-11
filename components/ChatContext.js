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
    
    // New features state
    const [onlineUsers, setOnlineUsers] = useState([]);
    const [typingUsers, setTypingUsers] = useState(new Set());
    
    // Structure: { msgId: { 'fire': { emoji: {...}, users: ['Luke', 'John'] } } }
    const [globalReactions, setGlobalReactions] = useState({}); 
    
    const originalTitle = useRef("Dispatch Pro");
    const channelRef = useRef(null);

    // Universal helper to update reaction state (used both optimistically and from Pusher)
    const handleReactionUpdate = (messageId, emoji, reactionUsername, isRemoving) => {
        setGlobalReactions(prev => {
            const msgReactions = prev[messageId] ? { ...prev[messageId] } : {};
            const currentReaction = msgReactions[emoji.name] || { emoji, users: [] };
            
            let newUsers = [...currentReaction.users];
            if (isRemoving) {
                newUsers = newUsers.filter(u => u !== reactionUsername);
            } else {
                if (!newUsers.includes(reactionUsername)) newUsers.push(reactionUsername);
            }

            if (newUsers.length === 0) {
                delete msgReactions[emoji.name];
            } else {
                msgReactions[emoji.name] = { emoji, users: newUsers };
            }

            return { ...prev, [messageId]: msgReactions };
        });
    };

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
            authEndpoint: '/api/pusher/auth',
            auth: { params: { username: localStorage.getItem("dispatcher_name") || "Dispatcher" } }
        });

        const channel = pusher.subscribe('presence-dispatch-tunnel');
        channelRef.current = channel;

        channel.bind('pusher:subscription_succeeded', (members) => {
            const users = [];
            members.each(member => users.push(member.info.name));
            setOnlineUsers([...new Set(users)]);
        });

        channel.bind('pusher:member_added', (member) => {
            setOnlineUsers(prev => [...new Set([...prev, member.info.name])]);
        });

        channel.bind('pusher:member_removed', (member) => {
            setOnlineUsers(prev => prev.filter(name => name !== member.info.name));
        });

        channel.bind('new-message', (data) => {
            setMessages((prev) => [...prev, data].slice(-150));
            setTypingUsers(prev => {
                const newSet = new Set(prev);
                newSet.delete(data.username);
                return newSet;
            });
            if (window.location.pathname !== '/chat' || document.hidden) {
                setUnreadCount(prev => prev + 1);
            }
        });

        // Reaction Event from other users
        channel.bind('new-reaction', (data) => {
            // Ignore our own broadcasted events since we apply them optimistically
            if (data.username !== username) {
                handleReactionUpdate(data.messageId, data.emoji, data.username, data.isRemoving);
            }
        });

        channel.bind('client-typing', (data) => {
            if (data.username !== username) {
                setTypingUsers(prev => {
                    const newSet = new Set(prev);
                    if (data.isTyping) newSet.add(data.username);
                    else newSet.delete(data.username);
                    return newSet;
                });
            }
        });

        return () => {
            pusher.unsubscribe('presence-dispatch-tunnel');
            window.removeEventListener('preferencesUpdated', loadPreferences);
        };
    }, [username]);

    useEffect(() => { localStorage.setItem("dispatch_chat_history", JSON.stringify(messages)); }, [messages]);
    useEffect(() => { localStorage.setItem("dispatch_chat_favs", JSON.stringify(favorites)); }, [favorites]);

    const sendTypingEvent = (isTyping) => {
        if (channelRef.current) {
            try { channelRef.current.trigger('client-typing', { username, isTyping }); } catch (e) {}
        }
    };

    // Public method to trigger a reaction
    const sendReaction = async (messageId, emoji, reactionUsername, isRemoving) => {
        // 1. Optimistically update local UI instantly
        handleReactionUpdate(messageId, emoji, reactionUsername, isRemoving);
        
        // 2. Transmit to backend
        try {
            await fetch('/api/chat', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ action: 'reaction', messageId, emoji, username: reactionUsername, isRemoving })
            });
        } catch (e) {
            console.error("Failed to broadcast reaction");
        }
    };

    const saveToNotes = (text) => {
        const existingNotes = JSON.parse(localStorage.getItem('dispatch_notes') || '[]');
        const newNote = { id: Date.now(), content: `Saved from Chat: ${text}`, date: new Date().toISOString(), status: 'active' };
        localStorage.setItem('dispatch_notes', JSON.stringify([newNote, ...existingNotes]));
        window.dispatchEvent(new Event('notesUpdated'));
        toast.success("Saved to Dispatch Notes", { icon: "📝" });
    };

    const toggleFavorite = (id) => setFavorites(prev => prev.includes(id) ? prev.filter(favId => favId !== id) : [...prev, id]);
    
    const clearHistory = () => {
        setMessages([]);
        setGlobalReactions({}); 
    };
    
    const deleteMessage = (id) => {
        setMessages(prev => prev.filter(msg => msg.id !== id));
        setGlobalReactions(prev => {
            const newReactions = { ...prev };
            delete newReactions[id];
            return newReactions;
        });
    };

    useEffect(() => {
        let interval;
        let link = document.querySelector("link[rel~='icon']");
        if (!link) { link = document.createElement('link'); link.rel = 'icon'; document.head.appendChild(link); }
        if (!link.dataset.originalHref) link.dataset.originalHref = link.href || '/favicon.ico';
        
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
        return () => { clearInterval(interval); if (link.dataset.originalHref) link.href = link.dataset.originalHref; };
    }, [unreadCount]);

    return (
        <ChatContext.Provider value={{ 
            messages, unreadCount, setUnreadCount, username, clearHistory, 
            deleteMessage, saveToNotes, favorites, toggleFavorite,
            onlineUsers, typingUsers, sendTypingEvent, globalReactions, sendReaction
        }}>
            {children}
        </ChatContext.Provider>
    );
}
