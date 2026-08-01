import bcrypt from 'bcryptjs';

export default async function handler(req, res) {
    if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });
    
    const { pin } = req.body;
    const hashedPin = process.env.PIN_HASH; 
    
    if (!pin || !hashedPin) {
        return res.status(500).json({ error: 'Server misconfiguration' });
    }

    try {
        // Compare the plain text PIN from the client against the server hash
        const isValid = await bcrypt.compare(pin, hashedPin);

        if (isValid) {
            // Issue a secure, HttpOnly cookie that JavaScript cannot touch
            res.setHeader('Set-Cookie', 'dispatch_auth=secure_verified; HttpOnly; Path=/; Max-Age=28800; SameSite=Strict');
            return res.status(200).json({ success: true });
        } else {
            return res.status(401).json({ success: false, message: 'Invalid PIN' });
        }
    } catch (error) {
        return res.status(500).json({ error: 'Internal server error' });
    }
}