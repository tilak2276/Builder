const RESEND_API_URL = "https://api.resend.com/emails";

export async function sendPasswordResetEmail({ to, resetUrl }) {
    const apiKey = process.env.RESEND_API_KEY?.trim();
    const from = process.env.EMAIL_FROM?.trim() || "BuilderAI <onboarding@resend.dev>";

    if (!apiKey) {
        return { sent: false, reason: "not_configured" };
    }

    const res = await fetch(RESEND_API_URL, {
        method: "POST",
        headers: {
            Authorization: `Bearer ${apiKey}`,
            "Content-Type": "application/json",
        },
        body: JSON.stringify({
            from,
            to: [to],
            subject: "Reset your BuilderAI password",
            text: `Reset your BuilderAI password using this one-time link (expires in 15 minutes):\n\n${resetUrl}\n\nIf you did not request this, you can ignore this email.`,
            html: `
                <div style="font-family:system-ui,-apple-system,sans-serif;max-width:480px;margin:0 auto;padding:24px;color:#171614;">
                    <h2 style="font-size:20px;font-weight:600;margin:0 0 12px;">Reset your password</h2>
                    <p style="font-size:14px;line-height:1.6;color:#5e5a54;margin:0 0 20px;">
                        Click the button below to set a new password for your BuilderAI account. This one-time link expires in 15 minutes.
                    </p>
                    <a href="${resetUrl}" style="display:inline-block;background:#d94826;color:#ffffff;text-decoration:none;font-size:14px;font-weight:500;padding:10px 18px;border-radius:8px;">
                        Reset password
                    </a>
                    <p style="font-size:12px;line-height:1.5;color:#78736b;margin:20px 0 0;word-break:break-all;">
                        Or copy this link:<br />${resetUrl}
                    </p>
                    <p style="font-size:12px;color:#78736b;margin:16px 0 0;">
                        If you didn't request this, you can safely ignore this email.
                    </p>
                </div>
            `.trim(),
        }),
    });

    if (!res.ok) {
        const body = await res.text().catch(() => "");
        throw new Error(`Resend API error (${res.status}): ${body || res.statusText}`);
    }

    return { sent: true };
}
