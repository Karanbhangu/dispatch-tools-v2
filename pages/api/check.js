export default function handler(req, res) {
    // Read the HttpOnly cookie directly from the request header
    const authCookie = req.cookies.dispatch_auth;

    if (authCookie === 'secure_verified') {
        return res.status(200).json({ authenticated: true });
    }
    
    return res.status(401).json({ authenticated: false });
}