import { sql } from "./db";
import { sendEmail, emailReady } from "./email";
import { eventNotice } from "./emailTemplates.mjs";
import { eventUrl } from "./share.mjs";
import { ADMIN_URL } from "./adminHost.mjs";
import { eventNoticeAddress, eventNoticeKind, eventQrFilename, eventQrPath } from "./eventQr.mjs";
import { eventQrPng } from "./eventQrRender.js";

/**
 * Tells HoR's inbox about a new event, or a draft published for the first time (owner, 4 Dec 2026),
 * with the event's QR code and link. A first publish is claimed through events.live_notified_at
 * (migration 126), so unpublishing and publishing again doesn't send another. Never throws:
 * the event is saved whatever happens to the email. Returns the kind sent, or "".
 */
export async function notifyEventSaved(eventId, { created = false, status = null, by = "" } = {}) {
  try {
    const to = eventNoticeAddress();
    if (!to || !emailReady()) return "";
    if (!created && status !== "published") return "";
    const [event] = await sql("SELECT id, title, slug, date, start_time, end_time, all_day, venue, city, status, live_notified_at FROM events WHERE id = $1", [eventId]);
    if (!event) return "";
    let kind = eventNoticeKind({ created, status: event.status, alreadyLive: Boolean(event.live_notified_at) });
    if (!kind) return "";
    if (kind !== "created") {
      // Claim the first-publish notice, so two saves at once send one.
      const claimed = await sql("UPDATE events SET live_notified_at = now() WHERE id = $1 AND status = 'published' AND live_notified_at IS NULL RETURNING id", [eventId]);
      if (!claimed.length) return "";
    }
    const sent = await sendNotice(event, kind, by, `event-${kind}/${event.id}`);
    return sent?.ok ? kind : "";
  } catch (error) {
    console.warn("event notice not sent", error?.message);
    return "";
  }
}

async function sendNotice(event, kind, by, idempotencyKey) {
  const png = await eventQrPng(event.slug).catch(() => null);
  const mail = eventNotice({
    kind,
    event: { title: event.title, date: event.date, startTime: event.start_time, endTime: event.end_time, allDay: event.all_day, venue: event.venue, city: event.city },
    live: event.status === "published",
    by,
    qrSrc: eventQrPath(event.slug, { label: false, absolute: true }),
    eventLink: eventUrl(event.slug),
    adminLink: `${ADMIN_URL}/events/${event.id}`,
    attached: Boolean(png),
  });
  return sendEmail({
    to: eventNoticeAddress(),
    ...mail,
    idempotencyKey,
    ...(png ? { attachments: [{ filename: eventQrFilename(event.slug), content: png }] } : {}),
  });
}

/**
 * Send the event's QR code and link to HoR's inbox by hand (the editor's Share card). Each press sends
 * one, so it can be resent. Returns { ok } or { ok: false, error } in plain words.
 */
export async function sendEventQrToHor(eventId, { by = "" } = {}) {
  if (!eventNoticeAddress()) return { ok: false, error: "Event notices are switched off (EVENT_NOTIFY_TO is off)." };
  if (!emailReady()) return { ok: false, error: "Email isn't set up, so nothing was sent." };
  const [event] = await sql("SELECT id, title, slug, date, start_time, end_time, all_day, venue, city, status FROM events WHERE id = $1", [eventId]);
  if (!event) return { ok: false, error: "That event no longer exists." };
  const sent = await sendNotice(event, "share", by, `event-share/${event.id}/${Date.now()}`);
  return sent?.ok ? { ok: true } : { ok: false, error: `The email couldn't be sent${sent?.error ? ` (${sent.error})` : ""}.` };
}
