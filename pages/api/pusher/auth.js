// pages/api/pusher/auth.js
import Pusher from 'pusher';

const pusher = new Pusher({
    appId: process.env.PUSHER_APP_ID,
    key: process.env.NEXT_PUBLIC_PUSHER_KEY,
    secret: process.env.PUSHER_SECRET,
    cluster: process.env.NEXT_PUBLIC_PUSHER_CLUSTER,
    useTLS: true,
});

export default function handler(req, res) {
    if (req.method !== 'POST') return res.status(405).end();

    const socketId = req.body.socket_id;
    const channel = req.body.channel_name;
    const username = req.body.username || `Dispatcher_${Math.floor(Math.random() * 1000)}`;

    try {
        // Authorize the presence channel
        const presenceData = {
            user_id: `user_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
            user_info: { name: username }
        };
        const authResponse = pusher.authorizeChannel(socketId, channel, presenceData);
        res.send(authResponse);
    } catch (error) {
        console.error("Pusher Auth Error:", error);
        res.status(500).send("Auth error");
    }
}
