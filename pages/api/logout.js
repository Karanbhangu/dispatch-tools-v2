export default function handler(req, res) {
    // This instantly expires and destroys the cookie
    res.setHeader('Set-Cookie', 'dispatch_auth=; HttpOnly; Path=/; Max-Age=0; SameSite=Strict');
    return res.status(200).json({ success: true });
}