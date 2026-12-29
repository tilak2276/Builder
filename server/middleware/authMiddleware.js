import jwt from "jsonwebtoken";
import { User } from "../models/User.js";

export function isTokenIssuedBeforePasswordChange(decodedIat, passwordChangedAt) {
    if (!passwordChangedAt || typeof decodedIat !== "number") return false;
    const changedAtSec = Math.floor(new Date(passwordChangedAt).getTime() / 1000);
    return decodedIat < changedAtSec;
}

export async function authMiddleware(req, res, next) {
    const token = req.cookies.token;

    if (!token) {
        return res.status(401).json({ error: "Access denied. No session token provided." });
    }

    const jwtSecret = process.env.JWT_SECRET;
    if (!jwtSecret) {
        return res.status(500).json({ error: "Server authentication is misconfigured." });
    }

    let decoded;
    try {
        decoded = jwt.verify(token, jwtSecret);
    } catch {
        return res.status(401).json({ error: "Session expired or invalid. Please sign in again." });
    }

    const user = await User.findById(decoded.userId).select("passwordChangedAt");
    if (!user) {
        return res.status(401).json({ error: "Session expired or invalid. Please sign in again." });
    }

    if (isTokenIssuedBeforePasswordChange(decoded.iat, user.passwordChangedAt)) {
        return res.status(401).json({ error: "Password was changed. Please sign in again." });
    }

    req.user = decoded;
    next();
}