export default function handler(req, res) {
    // Force instant deletion using a past expiration date
    res.setHeader('Set-Cookie', 'dispatch_auth=deleted; HttpOnly; Path=/; Expires=Thu, 01 Jan 1970 00:00:00 GMT; SameSite=Strict');
    return res.status(200).json({ success: true });
}
