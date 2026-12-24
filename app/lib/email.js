import { applyEmailFrame } from "./emailTemplates.mjs";
import { loadEmailFrame } from "./emailSettings";
import { withHorCopy } from "./horCopy.mjs";
import { recordUsage } from "./emailUsageStore";
/**
 * Sends one email through Resend. Needs RESEND_API_KEY and EMAIL_FROM
 * (falls back to ADMIN_ALERT_FROM); EMAIL_REPLY_TO is where replies go.
 * Until those are set it sends nothing and returns { skipped: true }, so
 * forms and RSVPs keep working without email. The From address must be on
 * the domain verified in Resend.
 */
export function emailReady() {
  return Boolean(process.env.RESEND_API_KEY && (process.env.EMAIL_FROM || process.env.ADMIN_ALERT_FROM));
}

/**
 * `idempotencyKey` ("<event>/<id>") stops a retry from sending twice: Resend
 * returns the first result for the same key within 24 hours. `attachments`:
 * [{ filename, content: Buffer, contentId? }] (a letter's PDF; contentId makes a picture inline, shown with src="cid:<id>"). `cc`: more addresses copied in (a guest's representative); `bcc`: blind copies; `replyTo`: where replies go instead of EMAIL_REPLY_TO.
 */
export async function sendEmail({ to, cc = [], bcc = [], subject, html, text, idempotencyKey, attachments, replyTo, horCopy = true }) {
  // HOR's saved sign-off and footer (Email templates), in place of the standard ones.
  ({ html, text } = applyEmailFrame({ html, text }, await loadEmailFrame()));
  const key = process.env.RESEND_API_KEY;
  const from = process.env.EMAIL_FROM || process.env.ADMIN_ALERT_FROM;
  if (!key || !from || !to) return { skipped: true };
  // HoR's own inbox is copied in on everything the site sends (owner, 19 Nov 2026; app/lib/horCopy.mjs).
  // `horCopy: false` only where the admin chose to leave it off (the Christmas card: a copy each would use up the day's emails).
  if (horCopy) ({ cc, bcc } = withHorCopy({ to, cc, bcc }));
  try {
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${key}`,
        "Content-Type": "application/json",
        ...(idempotencyKey ? { "Idempotency-Key": String(idempotencyKey).slice(0, 256) } : {}),
      },
      body: JSON.stringify({
        from,
        to: [to],
        ...(cc.length ? { cc } : {}),
        ...(bcc.length ? { bcc } : {}),
        subject,
        html,
        text,
        ...(attachments?.length ? { attachments: attachments.map((a) => ({ filename: a.filename, content: Buffer.from(a.content).toString("base64"), ...(a.contentId ? { content_id: a.contentId } : {}) })) } : {}),
        // `replyTo` (a form sender) wins over the standard reply address.
        ...(replyTo || process.env.EMAIL_REPLY_TO ? { reply_to: replyTo || process.env.EMAIL_REPLY_TO } : {}),
      }),
      signal: AbortSignal.timeout(attachments?.length ? 20000 : 10000),
    });
    // For the email limit counter: Resend counts every address, copies included.
    await recordUsage(response, response.ok ? 1 + cc.length + bcc.length : 0);
    if (!response.ok) {
      const body = (await response.text()).slice(0, 200);
      console.warn("email not sent", response.status, body);
      let message = "";
      try { message = JSON.parse(body)?.message || ""; } catch {}
      return { ok: false, error: `${response.status}${message ? `: ${message}` : ""}`.slice(0, 300) };
    }
    // Resend's id for this email, so its delivery can be checked later.
    const { id = null } = await response.json().catch(() => ({}));
    return { ok: true, id };
  } catch (error) {
    console.warn("email not sent", error?.message);
    return { ok: false, error: String(error?.message || "Couldn't reach the mail service").slice(0, 300) };
  }
}

/**
 * Resend's latest event for one email ("delivered", "bounced"…), or null when
 * it can't be read (no key, a send-only key, or the service is down).
 */
export async function emailLastEvent(id) {
  const key = process.env.RESEND_API_KEY;
  if (!key || !id) return null;
  try {
    const response = await fetch(`https://api.resend.com/emails/${encodeURIComponent(id)}`, {
      headers: { Authorization: `Bearer ${key}` },
      signal: AbortSignal.timeout(5000),
    });
    if (!response.ok) return null;
    const body = await response.json();
    return body?.last_event || null;
  } catch {
    return null;
  }
}
