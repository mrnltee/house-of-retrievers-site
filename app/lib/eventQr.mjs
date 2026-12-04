/**
 * Event QR codes (owner, 4 Dec 2026): every event's public page as a QR code, with
 * its short link printed under it, so a poster, a chat or an email can be scanned
 * or clicked. Served by /api/event-qr/<slug> (app/lib/eventQrRender.js draws it).
 * The QR holds only the public event link, which depends on the slug alone, so a
 * picture can be cached for good; an event whose address changes keeps old QRs
 * working through the slug redirects.
 */
import { EVENTS_URL } from "./eventsHost.mjs";
import { eventUrl } from "./share.mjs";
import { HOR_INBOX } from "./horCopy.mjs";

/** A slug as event pages use it ("golden-beginning-2026"), or "" when it isn't one. */
export function cleanEventSlug(raw) {
  const slug = String(raw ?? "").trim().toLowerCase();
  return slug.length <= 120 && /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug) ? slug : "";
}

/** "events.houseofretrieversph.org/golden-beginning", the line printed under the QR. */
export const shortEventLink = (slug) => eventUrl(slug).replace(/^https?:\/\//, "");

/**
 * The picture's address. `label`: the short link printed under the code; `format`: png or svg
 * (vector, for print); `download`: saved as a file instead of shown. Relative unless `absolute`
 * (emails need the full address; the admin uses its own host so previews work too).
 */
export function eventQrPath(slug, { label = true, format = "png", download = false, absolute = false } = {}) {
  const clean = cleanEventSlug(slug);
  if (!clean) return "";
  const query = new URLSearchParams();
  if (!label) query.set("label", "0");
  if (format === "svg") query.set("format", "svg");
  if (download) query.set("download", "1");
  const q = query.toString();
  return `${absolute ? EVENTS_URL : ""}/api/event-qr/${clean}${q ? `?${q}` : ""}`;
}

/** "hor-event-qr-golden-beginning.png" */
export const eventQrFilename = (slug, format = "png") => `hor-event-qr-${cleanEventSlug(slug) || "event"}.${format === "svg" ? "svg" : "png"}`;

const esc = (text) => String(text ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

/**
 * What "Copy for email" puts on the clipboard: the QR (a hosted picture, which Gmail and other
 * mail apps keep when pasted) with the link right under it, and the plain-text twin.
 */
export function eventQrSnippet({ slug, title = "" }) {
  const clean = cleanEventSlug(slug);
  if (!clean) return { html: "", text: "" };
  const url = eventUrl(clean);
  const alt = `QR code for ${title || "the event page"}`;
  const html = `<table role="presentation" cellpadding="0" cellspacing="0" style="margin:8px 0"><tr><td align="center" style="text-align:center">`
    + `<a href="${esc(url)}"><img src="${esc(eventQrPath(clean, { label: false, absolute: true }))}" width="180" height="180" alt="${esc(alt)}" style="display:block;margin:0 auto;border:0;width:180px;height:180px"></a>`
    + `<div style="margin-top:6px;font:14px/1.4 Helvetica,Arial,sans-serif"><a href="${esc(url)}" style="color:#7A5C1F">${esc(shortEventLink(clean))}</a></div>`
    + `</td></tr></table>`;
  const text = `${title ? `${title}\n` : ""}Scan the QR code or open ${url}`;
  return { html, text };
}

/**
 * Who hears about a new or newly published event: HoR's inbox, or EVENT_NOTIFY_TO
 * (Vercel env). "off" stops the notices.
 */
export function eventNoticeAddress(env = process.env) {
  const value = String(env.EVENT_NOTIFY_TO ?? "").trim();
  if (!value) return HOR_INBOX;
  return /^(off|none|no)$/i.test(value) ? "" : value;
}

/**
 * Which notice an event save sends: "created" (a new event, saved as a draft), "created-live" (a new
 * event published straight away), "live" (a draft published for the first time) or "" (nothing).
 * `alreadyLive`: a first-publish notice went out before (events.live_notified_at).
 */
export function eventNoticeKind({ created = false, status = "", alreadyLive = false }) {
  if (created) return status === "published" ? "created-live" : "created";
  return status === "published" && !alreadyLive ? "live" : "";
}
