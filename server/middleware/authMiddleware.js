import jwt from "jsonwebtoken";

export function authMiddleware(req, res, next){
    const token = req.cookies.token;

    if(!token){
        return res.status(401).json({ error: "Access denied. No session token provided." });
    }

    try {
        const jwtSecret = process.env.JWT_SECRET;
        if (!jwtSecret) {
            return res.status(500).json({ error: "Server authentication is misconfigured." });
        }
        const decoded = jwt.verify(token, jwtSecret);
        req.user = decoded;
        next()
    } catch (err) {
        res.status(401).json({ error: "Session expired or invalid. Please sign in again." });
    }
}