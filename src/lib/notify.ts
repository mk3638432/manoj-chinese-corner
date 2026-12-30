import { getOwnerEmail } from "./access";

/**
 * Sends an instant email alert to the owner via Resend REST API whenever a new
 * Google account requests access. Safely no-ops if RESEND_API_KEY is not set.
 */
export async function sendAccessRequestNotification(requester: {
  email: string;
  name?: string | null;
}): Promise<void> {
  const apiKey = process.env.RESEND_API_KEY?.trim();
  if (!apiKey) return;

  const ownerEmail = getOwnerEmail();
  const from =
    process.env.RESEND_FROM_EMAIL?.trim() || "Manoj Chinese Corner <onboarding@resend.dev>";
  const appUrl =
    process.env.NEXT_PUBLIC_APP_URL?.trim() || "https://manoj-chinese-corner.vercel.app";

  const timeIST = new Date().toLocaleString("en-IN", {
    timeZone: "Asia/Kolkata",
    dateStyle: "medium",
    timeStyle: "short",
  });

  const html = `
    <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; max-width: 480px; margin: 0 auto; padding: 24px; border: 1px solid #e2e8f0; border-radius: 16px;">
      <h2 style="margin: 0 0 8px; color: #0f172a; font-size: 18px;">New Access Request — Manoj Chinese Corner</h2>
      <p style="margin: 0 0 16px; color: #475569; font-size: 14px;">Someone tried to sign in to your dashboard and is waiting for your approval:</p>
      <div style="background: #f8fafc; border-radius: 12px; padding: 14px; margin-bottom: 18px; font-size: 14px; color: #0f172a;">
        <div><strong>Name:</strong> ${requester.name || "—"}</div>
        <div><strong>Email:</strong> ${requester.email}</div>
        <div><strong>Time:</strong> ${timeIST} IST</div>
      </div>
      <a href="${appUrl}/settings#access" style="display: inline-block; background: #059669; color: #ffffff; text-decoration: none; padding: 11px 18px; border-radius: 10px; font-weight: 600; font-size: 14px;">
        Approve or Block in Settings →
      </a>
    </div>
  `;

  try {
    await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from,
        to: [ownerEmail],
        subject: `Access Request: ${requester.email} (Manoj Chinese Corner)`,
        html,
      }),
    });
  } catch (err) {
    console.error("Failed to send access request email alert:", err);
  }
}
