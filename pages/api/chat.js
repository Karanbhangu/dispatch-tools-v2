// pages/api/chat.js
import Pusher from 'pusher';

const pusher = new Pusher({
    appId: process.env.PUSHER_APP_ID,
    key: process.env.NEXT_PUBLIC_PUSHER_KEY,
    secret: process.env.PUSHER_SECRET,
    cluster: process.env.NEXT_PUBLIC_PUSHER_CLUSTER,
    useTLS: true,
});

export default async function handler(req, res) {
    if (req.method !== 'POST') return res.status(405).end();
    
    // We now extract "recipient" from the incoming request
    const { action, username, text, imageUrl, replyTo, messageId, emoji, isRemoving, recipient } = req.body;

    try {
        if (action === 'reaction') {
            await pusher.trigger('presence-dispatch-tunnel', 'new-reaction', { 
                messageId, emoji, username, isRemoving 
            });
            return res.status(200).json({ success: true });
        }

        const isUrgent = text && text.toLowerCase().includes('@urgent');
        
        await pusher.trigger('presence-dispatch-tunnel', 'new-message', {
            id: Date.now(),
            username: username || "Unknown Dispatcher",
            text: text || "",
            imageUrl: imageUrl || null,
            replyTo: replyTo || null, 
            recipient: recipient || null, // Broadcast the intended recipient
            isUrgent: isUrgent,
            timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
        });
        
        return res.status(200).json({ success: true });
    } catch (error) {
        console.error("Pusher Error:", error);
        return res.status(500).json({ error: "Failed to broadcast data" });
    }
}
