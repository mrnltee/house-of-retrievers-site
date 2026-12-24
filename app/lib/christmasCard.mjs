import { splitFurbabyNames } from "./attendeeNames.mjs";
import { peopleMatch } from "./admin/people.mjs";
import { EMAIL_FRAME_LIMITS, cleanEmailFrame, frameHtml, frameText } from "./emailTemplates.mjs";
import { reminderEligibility } from "./eventReminders.mjs";
import { HOME_URL } from "./siteSeo.mjs";

/**
 * HoR's Christmas 2026 card, "There's always room for one more" (owner, 24 Dec 2026; design files and copy in
 * docs/christmas-2026/HANDOFF.md), and who gets it: everyone on People plus everyone who signed up for a past
 * event. Pure functions, used by the page's preview and by the send, so the two can't differ.
 */
export const CHRISTMAS_KEY = "christmas-2026";
export const CHRISTMAS_IMAGE = `${HOME_URL.replace(/\/$/, "")}/email/christmas-2026.jpg`;
/** The list shows members' and registrants' emails, so it needs the right to see both, and to send. */
export const CHRISTMAS_RIGHTS = ["letters:edit", "people:view", "registrations:view"];
/** Cards per server call; the page sends the next lot until everyone picked is done. */
export const CARDS_PER_CALL = 10;
export const CARD_LIMITS = { subject: 150, greeting: 240, message: 1200, footer: EMAIL_FRAME_LIMITS.footer };

const ORG = "The House of Retrievers’ Society, Inc.";
export const SUBJECT = "🐾 This one’s for you";
const PREHEADER = "Merry Christmas from the whole pack.";
const HEADLINE = "There’s always room for one more.";
// Owner, 24 Dec 2026. Not everyone on the list has come to an event or has a dog with them, so it doesn't assume either.
export const MESSAGE = [
  "Big dogs, small dogs, loud dogs, shy dogs, and the people who love them.",
  "This HOUSE started with a few retriever families. It became a pack because you showed up.",
  "Thank you for the walks and gatherings, for the help you gave, and for being kind to dogs and people you had only just met. Whether you came every time, came once, or cheered us on from afar, it meant so much to us.",
  "Our dogs show us how to love: stay close and be happy every time someone comes through the door. That’s the love we’re sending you this Christmas.",
  "We can’t wait for more walks, more belly rubs, and more time together in the new year. Come as you are. We saved you a spot.",
].join("\n\n");
const CLOSING = "Merry Christmas from the whole pack";
/** The same on every card. Written like the other emails' footer: **bold**, *italic*, [text](https://…). */
export const FOOTER = `We’d love to hear from you. Just hit reply.

**${ORG}**
*Paws for a Purpose*
[Website](${HOME_URL}) · [Instagram](https://www.instagram.com/houseofretrieversph/) · [Facebook](https://www.facebook.com/houseofretrieversph)`;
const ALT = `${HEADLINE} Nine illustrated dogs, two Aspins among them, sit in a row with a gap left open between them, under a Filipino parol.`;

const tidy = (v) => String(v ?? "").trim().replace(/\s+/g, " ");
const norm = (v) => tidy(v).toLowerCase();
const esc = (v) => String(v).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
export const looksLikeEmail = (email) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(tidy(email));

/** "MOCHI" / "mochi" → "Mochi"; mixed case and short initials ("JP", "McCoy") stay as typed. */
const nice = (word) => ((word.length > 2 && word === word.toUpperCase()) || word === word.toLowerCase() ? word.toLowerCase().replace(/(^|[\s'’-])(\p{L})/gu, (_, a, b) => a + b.toUpperCase()) : word);

const TITLE = /^(lolo|lola|tito|tita|kuya|ate|ma|dr|dra|atty|engr|mr|mrs|ms|fr|rev|hon)$/i;

/** The name a card greets: "Juan", and "Ma. Teresa", "Dr. Juan" or "Lolo Ben" when the first word isn't the whole of it. */
function firstName(name) {
  const [first = "", second = ""] = tidy(name).split(" ");
  return second && (first.endsWith(".") || TITLE.test(first)) ? `${nice(first)} ${nice(second)}` : nice(first);
}

/** Drops blanks and repeats, whatever their case. */
function unique(names) {
  const seen = new Set();
  return names.map(tidy).filter((n) => n && !seen.has(norm(n)) && seen.add(norm(n)));
}

/** Dogs first (owner, 24 Dec 2026): "Dear Mochi, Juan, & PAWmily,"; "Dear Juan & PAWmily," with no furbaby; everyone when one email is for several. */
export function christmasGreeting(people = []) {
  const hoomans = unique(people.map((p) => firstName(p.name)));
  const all = [...unique(people.flatMap((p) => p.furbabies || []).map(nice)), ...hoomans];
  if (!all.length) return "Dear friend,";
  return `Dear ${all.join(", ")}${all.length > 1 ? "," : ""} & PAWmily,`;
}

/** How a sign-up went, for the table. */
function signupStatus(r) {
  if (r.checked_in_at) return "Came";
  if (r.status === "cancelled") return "Cancelled";
  if (r.status === "waitlist") return "Waitlist";
  return reminderEligibility({ ...r, email: "x" }, { feeRequired: Boolean(r.fee_required) }).ok ? "Registered" : "Not paid";
}

/**
 * People records and past-event registrations → one row per person: the same name on the same email is one
 * person, however many events they came to. Different names sharing an email stay separate rows (`shared` says
 * how many). Furbabies are everyone's named across those records, never one marked 🌈 on People at that email.
 * `ready` is who starts ticked: not someone who left, or whose sign-ups were all cancelled, waitlisted or unpaid.
 */
export function christmasList({ people = [], registrations = [] } = {}) {
  const rows = new Map();
  const rowFor = (name, email) => {
    const key = `${norm(email)}|${norm(name)}`;
    if (!rows.has(key)) rows.set(key, { key, name: tidy(name), email: looksLikeEmail(email) ? norm(email) : "", furbabies: [], refs: [], records: [], events: [] });
    return rows.get(key);
  };
  const gone = new Set();
  for (const p of people) {
    const row = rowFor(p.name, p.email);
    row.records.push(p);
    row.refs.push(`person:${p.id}`);
    splitFurbabyNames(p.furbaby_name).forEach((dog, i) => (p.furbaby_rainbow?.[i] ? gone.add(`${norm(p.email)}|${norm(dog)}`) : row.furbabies.push(dog)));
  }
  for (const r of registrations) {
    const row = rowFor(r.name, r.email);
    row.refs.push(`registration:${r.id}`);
    row.furbabies.push(...splitFurbabyNames(r.furbaby_name));
    row.events.push({ title: r.event_title, date: r.event_date, status: signupStatus(r) });
  }
  const perEmail = new Map();
  for (const row of rows.values()) if (row.email) perEmail.set(row.email, (perEmail.get(row.email) || 0) + 1);
  return [...rows.values()].map(({ records, ...row }) => {
    const match = peopleMatch(records);
    return {
      ...row,
      furbabies: unique(row.furbabies).filter((dog) => !gone.has(`${row.email}|${norm(dog)}`)),
      personId: match?.person.id || "",
      label: match?.label || "",
      shared: perEmail.get(row.email) || 0,
      ready: Boolean(row.email) && (records.some((p) => p.membership !== "left") || (!records.length && row.events.some((e) => ["Came", "Registered"].includes(e.status)))),
    };
  }).sort((a, b) => a.name.localeCompare(b.name, "en", { sensitivity: "base" }));
}

/**
 * The people picked → the emails to send. People sharing an email get one card together, unless that email is in
 * `separate`. A card's id is the email (together) or the person's key, and is what an edit is saved under.
 */
export function cardsFor(people, separate = new Set()) {
  const cards = new Map();
  for (const p of people) {
    if (!p.email) continue;
    const id = p.shared > 1 && !separate.has(p.email) ? p.email : p.key;
    if (!cards.has(id)) cards.set(id, { id, email: p.email, people: [] });
    cards.get(id).people.push(p);
  }
  return [...cards.values()].map((c) => ({ ...c, greeting: christmasGreeting(c.people) }));
}

/** What the page posted → [{ keys, subject, greeting, message, footer }], or { error }. Emails are never taken from the page. */
export function readCards(input) {
  const list = Array.isArray(input) ? input : [];
  if (!list.length || list.length > CARDS_PER_CALL) return { error: "Pick who gets the card first." };
  const cards = [];
  for (const c of list) {
    const keys = [...new Set((Array.isArray(c?.keys) ? c.keys : []).filter((k) => typeof k === "string"))];
    // A page opened before the subject and footer could be edited sends neither: those cards keep the standard ones.
    const subject = c?.subject === undefined ? SUBJECT : tidy(c.subject);
    const greeting = tidy(c?.greeting);
    const message = String(c?.message ?? "").replace(/\r\n?/g, "\n").trim();
    const { frame, error } = cleanEmailFrame({ footer: c?.footer === undefined ? FOOTER : c.footer });
    if (error) return { error };
    if (!keys.length || !subject || !greeting || !message || !frame.footer) return { error: "A card is missing its subject, greeting, message or footer." };
    if (subject.length > CARD_LIMITS.subject || greeting.length > CARD_LIMITS.greeting || message.length > CARD_LIMITS.message) return { error: "A subject, greeting or message is too long." };
    cards.push({ id: String(c.id || keys[0]), keys, subject, greeting, message, footer: frame.footer });
  }
  return { cards };
}

/** { subject, html, text } for sendEmail(). A blank line in `message` starts a new paragraph. */
export function christmasEmail({ subject = SUBJECT, greeting = "Dear friend,", message = MESSAGE, footer = FOOTER, imageUrl = CHRISTMAS_IMAGE } = {}) {
  const font = "font-family:'Trebuchet MS',Arial,sans-serif;";
  const paragraphs = message.split(/\n{2,}/).map((p) => p.trim()).filter(Boolean)
    .map((p) => `<p style="margin:0 0 20px;${font}font-size:18px;line-height:1.65;color:#FBF0D8">${esc(p).replace(/\n/g, "<br>")}</p>`).join("\n");
  const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="color-scheme" content="dark only">
<meta name="supported-color-schemes" content="dark">
<title>${esc(subject)}</title>
<style>:root{color-scheme:dark only}</style>
</head>
<body style="margin:0;padding:0;background:#F5F1E6">
<div style="display:none;max-height:0;overflow:hidden;opacity:0">${esc(PREHEADER)}${"&#847;&zwnj;&nbsp;".repeat(60)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="#F5F1E6" style="background:#F5F1E6">
<tr><td align="center" style="padding:24px 0">
<!--[if mso]><table role="presentation" width="600" cellpadding="0" cellspacing="0" border="0"><tr><td><![endif]-->
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="#A03521" style="max-width:600px;background:#A03521">
<tr><td style="padding:0"><img src="${esc(imageUrl)}" width="600" alt="${esc(ALT)}" style="display:block;width:100%;max-width:600px;height:auto;border:0;${font}font-size:22px;line-height:1.4;color:#FBF0D8"></td></tr>
<tr><td style="padding:32px 32px 12px;text-align:left">
<p style="margin:0 0 20px;${font}font-size:20px;line-height:1.5;color:#F9D98C">${esc(greeting)}</p>
${paragraphs}
<p style="margin:0 0 20px;${font}font-size:18px;line-height:1.5;font-weight:bold;color:#F9D98C">${esc(CLOSING).replace(/ (?=\S+$)/, "&nbsp;")}</p>
</td></tr>
<tr><td style="padding:8px 32px 36px"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr><td style="border-top:1px solid #C9745A;padding-top:20px;text-align:left;${font}font-size:15px;line-height:1.7;color:#F4DDBD">${frameHtml(footer, "#F9D98C")}</td></tr></table></td></tr>
</table>
<!--[if mso]></td></tr></table><![endif]-->
</td></tr>
</table>
</body>
</html>
`;
  const text = [greeting, HEADLINE, message, CLOSING, frameText(footer)].join("\n\n") + "\n";
  return { subject, html, text };
}
