export type EmailPayload = {
  to: string;
  subject: string;
  heading: string;
  body: string;
  actionLabel?: string;
  actionUrl?: string;
  footnote?: string;
};

export type EmailResult = {
  delivered: boolean;
  mode: "resend" | "webhook" | "sandbox";
  id?: string;
};

function escapeHtml(value: string) {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

export function renderEmailHtml(payload: EmailPayload) {
  const paragraphs = payload.body
    .split("\n")
    .filter((line) => line.trim())
    .map((line) => `<p style="margin:0 0 14px;color:#d6d2e4;font-size:15px;line-height:1.65;">${escapeHtml(line)}</p>`)
    .join("");
  const button =
    payload.actionLabel && payload.actionUrl
      ? `<p style="margin:24px 0;"><a href="${escapeHtml(payload.actionUrl)}" style="display:inline-block;padding:12px 24px;border-radius:999px;background:linear-gradient(135deg,#9f7aea,#6d4aff);color:#ffffff;text-decoration:none;font-weight:600;font-size:14px;">${escapeHtml(payload.actionLabel)}</a></p>`
      : "";
  const footnote = payload.footnote
    ? `<p style="margin:24px 0 0;padding-top:16px;border-top:1px solid #2b2442;color:#8e86a8;font-size:12px;line-height:1.5;">${escapeHtml(payload.footnote)}</p>`
    : "";
  return `<!doctype html>
<html lang="th">
<body style="margin:0;padding:32px 16px;background:#090714;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;">
  <div style="max-width:560px;margin:0 auto;background:#130e24;border:1px solid #2b2442;border-radius:16px;padding:32px;">
    <p style="margin:0 0 8px;letter-spacing:0.18em;font-size:11px;color:#a78bfa;font-weight:700;">CONDOVERSE</p>
    <h1 style="margin:0 0 18px;color:#ffffff;font-size:22px;line-height:1.35;">${escapeHtml(payload.heading)}</h1>
    ${paragraphs}
    ${button}
    ${footnote}
  </div>
</body>
</html>`;
}

export function isRealEmailConfigured() {
  return Boolean(process.env.RESEND_API_KEY?.trim() || process.env.WEBHOOK_EMAIL_URL?.trim());
}

export async function sendEmail(payload: EmailPayload): Promise<EmailResult> {
  const from = process.env.EMAIL_FROM?.trim() || "CondoVerse <noreply@condoverse.local>";
  const html = renderEmailHtml(payload);

  if (process.env.RESEND_API_KEY?.trim()) {
    try {
      const response = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${process.env.RESEND_API_KEY.trim()}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          from,
          to: [payload.to],
          subject: payload.subject,
          html,
          text: `${payload.heading}\n\n${payload.body}${payload.actionUrl ? `\n\n${payload.actionLabel || "Open"}: ${payload.actionUrl}` : ""}`,
        }),
      });
      if (!response.ok) {
        console.error("[CondoVerse Email] Resend error:", response.status);
        return { delivered: false, mode: "resend" };
      }
      const data = (await response.json()) as { id?: string };
      return { delivered: true, mode: "resend", id: data.id };
    } catch (error) {
      console.error("[CondoVerse Email] Resend exception:", error instanceof Error ? error.message : "unknown");
      return { delivered: false, mode: "resend" };
    }
  }

  if (process.env.WEBHOOK_EMAIL_URL?.trim()) {
    try {
      const response = await fetch(process.env.WEBHOOK_EMAIL_URL.trim(), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ from, ...payload, html }),
      });
      return { delivered: response.ok, mode: "webhook" };
    } catch {
      return { delivered: false, mode: "webhook" };
    }
  }

  // Sandbox / local development fallback: log email preview without failing
  console.info(
    `[CondoVerse Email:Sandbox] to=${payload.to} subject="${payload.subject}"${payload.actionUrl ? ` url=${payload.actionUrl}` : ""}`,
  );
  return { delivered: true, mode: "sandbox" };
}

