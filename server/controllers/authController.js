import { User } from "../models/User.js";
import jwt from 'jsonwebtoken'
import crypto from "crypto";
import { sendPasswordResetEmail } from "../services/email.js";

const JWT_SECRET = process.env.JWT_SECRET;
if (!JWT_SECRET) {
    throw new Error("JWT_SECRET environment variable is required");
}

const isProduction = process.env.NODE_ENV === "production" || process.env.VERCEL === "1";

const getCookieOptions = (maxAge) => ({
    httpOnly: true,
    secure: isProduction,
    // Cross-origin Vercel deployments (client.vercel.app -> server.vercel.app) require SameSite=None + Secure
    sameSite: isProduction ? "none" : "lax",
    maxAge,
    path: "/",
});

// Helper to set cookie
const setSessionCookie = (res, payload)=>{
    const token = jwt.sign(payload, JWT_SECRET, {expiresIn: "30d"})
    res.cookie('token', token, getCookieOptions(30 * 24 * 60 * 60 * 1000)) // 30 days
}

export async function register(req, res){
    const {name, email, password} = req.body

    if(!name || !email || !password){
        res.status(400).json({error: "Name, email, and password are required"})
        return;
    }

    const trimmedEmail = email.toLowerCase().trim();
    const existing = await User.findOne({email: trimmedEmail})
    if(existing){
        res.status(400).json({error: "An account with this email already exists"})
        return;
    }

    const user = await User.create({
        name,
        email: trimmedEmail,
        password
    })

    setSessionCookie(res, {userId: user._id.toString(), email: user.email})

    res.status(201).json({
        user: {
            _id: user._id,
            name: user.name,
            email: user.email
        }
    })
}

export async function login(req, res){
    const {email, password} = req.body

    if(!email || !password){
        res.status(400).json({error: "Email and password are required"})
        return;
    }

    const user = await User.findOne({email: email.toLowerCase().trim()})
    if(!user){
        res.status(401).json({error: "Invalid email or password"})
        return;
    }

    if (!user.password) {
        res.status(401).json({ error: "This account uses GitHub sign-in. Please continue with GitHub." });
        return;
    }

    const isValid = await user.comparePassword(password)
    if (!isValid) {
        res.status(401).json({ error: "Invalid email or password" });
        return;
    }

    setSessionCookie(res, {userId: user._id.toString(), email: user.email})

    res.status(200).json({
        user: {
            _id: user._id,
            name: user.name,
            email: user.email,
            avatar: user.avatar || null,
        }
    })
}

export async function logout(_req, res){
    res.cookie("token", "", getCookieOptions(0))
    res.json({success: true})
}

export async function me(req, res){
    const user = await User.findById(req.user.userId).select("-password -resetPasswordTokenHash -resetPasswordExpiresAt -passwordChangedAt");
    if(!user){
        res.status(404).json({ error: "User not found" });
        return;
    }
    res.json({user})
}

const getClientUrl = () =>
    (process.env.CLIENT_URL || process.env.ORIGINS?.split(",")[0] || "http://localhost:5173")
        .trim()
        .replace(/\/+$/, "");

const getServerUrl = () =>
    (process.env.SERVER_URL || `http://localhost:${process.env.PORT || 3000}`)
        .trim()
        .replace(/\/+$/, "");

const safeCompare = (a, b) => {
    if (typeof a !== "string" || typeof b !== "string") return false;
    const bufA = Buffer.from(a);
    const bufB = Buffer.from(b);
    if (bufA.length !== bufB.length) return false;
    return crypto.timingSafeEqual(bufA, bufB);
};

export function githubStart(_req, res) {
    const clientId = process.env.GITHUB_CLIENT_ID?.trim();
    const clientSecret = process.env.GITHUB_CLIENT_SECRET?.trim();
    const clientUrl = getClientUrl();

    if (!clientId || !clientSecret) {
        return res.redirect(`${clientUrl}/login?error=oauth_not_configured`);
    }

    const state = crypto.randomBytes(16).toString("hex");
    res.cookie("oauth_state", state, getCookieOptions(10 * 60 * 1000));

    const params = new URLSearchParams({
        client_id: clientId,
        redirect_uri: `${getServerUrl()}/api/auth/github/callback`,
        scope: "read:user user:email",
        state,
    });

    return res.redirect(`https://github.com/login/oauth/authorize?${params.toString()}`);
}

export async function githubCallback(req, res) {
    const clientUrl = getClientUrl();
    const { code, state } = req.query;
    const savedState = req.cookies?.oauth_state;
    res.cookie("oauth_state", "", getCookieOptions(0));

    if (!code || !state || !safeCompare(String(state), String(savedState || ""))) {
        return res.redirect(`${clientUrl}/login?error=github_auth_failed`);
    }

    const clientId = process.env.GITHUB_CLIENT_ID?.trim();
    const clientSecret = process.env.GITHUB_CLIENT_SECRET?.trim();
    if (!clientId || !clientSecret) {
        return res.redirect(`${clientUrl}/login?error=oauth_not_configured`);
    }

    try {
        const tokenRes = await fetch("https://github.com/login/oauth/access_token", {
            method: "POST",
            headers: {
                Accept: "application/json",
                "Content-Type": "application/json",
            },
            body: JSON.stringify({
                client_id: clientId,
                client_secret: clientSecret,
                code: String(code),
                redirect_uri: `${getServerUrl()}/api/auth/github/callback`,
            }),
        });

        const tokenData = await tokenRes.json();
        const accessToken = tokenData.access_token;
        if (!tokenRes.ok || !accessToken) {
            return res.redirect(`${clientUrl}/login?error=github_auth_failed`);
        }

        const ghHeaders = {
            Authorization: `Bearer ${accessToken}`,
            Accept: "application/vnd.github+json",
            "User-Agent": "BuilderAI",
        };

        const [profileRes, emailsRes] = await Promise.all([
            fetch("https://api.github.com/user", { headers: ghHeaders }),
            fetch("https://api.github.com/user/emails", { headers: ghHeaders }),
        ]);

        if (!profileRes.ok || !emailsRes.ok) {
            return res.redirect(`${clientUrl}/login?error=github_auth_failed`);
        }

        const profile = await profileRes.json();
        const emails = await emailsRes.json();
        const verifiedEmailEntry = Array.isArray(emails)
            ? emails.find((e) => e.primary && e.verified) || emails.find((e) => e.verified)
            : null;
        const email = verifiedEmailEntry?.email?.toLowerCase().trim();

        if (!email || !profile?.id) {
            return res.redirect(`${clientUrl}/login?error=github_email_required`);
        }

        const githubId = String(profile.id);
        const displayName = (profile.name || profile.login || email.split("@")[0]).trim();
        const avatar = profile.avatar_url || null;

        let user = await User.findOne({ githubId });
        if (!user) {
            user = await User.findOne({ email });
            if (user) {
                user.githubId = githubId;
                if (!user.avatar && avatar) user.avatar = avatar;
                await user.save();
            } else {
                user = await User.create({
                    name: displayName,
                    email,
                    githubId,
                    avatar,
                });
            }
        } else if (avatar && user.avatar !== avatar) {
            user.avatar = avatar;
            await user.save();
        }

        setSessionCookie(res, { userId: user._id.toString(), email: user.email });
        return res.redirect(`${clientUrl}/`);
    } catch (err) {
        console.error("[Auth] GitHub OAuth callback failed:", err);
        return res.redirect(`${clientUrl}/login?error=github_auth_failed`);
    }
}

const RESET_TOKEN_TTL_MS = 15 * 60 * 1000;
const hashResetToken = (token) => crypto.createHash("sha256").update(token).digest("hex");

export async function forgotPassword(req, res) {
    const trimmedEmail = req.body.email.toLowerCase().trim();
    const user = await User.findOne({ email: trimmedEmail });

    // Always return the same message to prevent email enumeration
    const genericMessage = "If an account exists for that email, a password reset link has been sent.";

    if (!user || !user.password) {
        return res.json({ message: genericMessage });
    }

    const rawToken = crypto.randomBytes(32).toString("hex");
    user.resetPasswordTokenHash = hashResetToken(rawToken);
    user.resetPasswordExpiresAt = new Date(Date.now() + RESET_TOKEN_TTL_MS);
    await user.save();

    const appOrigin =
        process.env.ORIGINS?.split(",")[0]?.trim().replace(/\/+$/, "") || "http://localhost:5173";
    const resetUrl = `${appOrigin}/reset-password?token=${rawToken}`;

    try {
        const result = await sendPasswordResetEmail({ to: trimmedEmail, resetUrl });
        if (!result.sent && !isProduction) {
            console.log(`[Auth] RESEND_API_KEY not set — password reset link for ${trimmedEmail}: ${resetUrl}`);
        }
    } catch (err) {
        console.error("[Auth] Failed to send password reset email:", err);
        if (!isProduction) {
            console.log(`[Auth] Fallback reset link for ${trimmedEmail}: ${resetUrl}`);
        }
    }

    return res.json({ message: genericMessage });
}

export async function resetPassword(req, res) {
    const { token, password } = req.body;
    const tokenHash = hashResetToken(token);

    const user = await User.findOne({
        resetPasswordTokenHash: tokenHash,
        resetPasswordExpiresAt: { $gt: new Date() },
    });

    if (!user) {
        return res.status(400).json({ error: "Reset link is invalid or has expired." });
    }

    user.password = password;
    user.passwordChangedAt = new Date();
    user.resetPasswordTokenHash = null;
    user.resetPasswordExpiresAt = null;
    await user.save();

    return res.json({ message: "Password updated successfully. You can now sign in." });
}