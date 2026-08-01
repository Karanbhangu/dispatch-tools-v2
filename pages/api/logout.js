export default function handler(req, res) {
    // Overwrite the cookie with an immediate expiration (Max-Age=0)
    res.setHeader('Set-Cookie', 'dispatch_auth=; HttpOnly; Path=/; Max-Age=0; SameSite=Strict');
    return res.status(200).json({ success: true });
}