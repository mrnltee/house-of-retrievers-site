/**
 * The emails the site sends, as { subject, html, text }. Plain words, one
 * clear action each, the reverse logo on an ink band. Pure functions: no
 * sending here (see app/lib/email.js), so they can be tested and previewed.
 *
 * Voice: warm but grounded (see the content voice notes). Never promise a
 * date, a reply time or a benefit HOR hasn't set.
 */
import { compPassLine } from "./passQr.mjs";
import { HOME_URL } from "./siteSeo.mjs";
import { EVENTS_URL } from "./eventsHost.mjs";
import { formatWhen } from "./share.mjs";
import { paymentNotice } from "./eventPayments.mjs";
import { splitFurbabyNames } from "./attendeeNames.mjs";

const ORG = "The House of Retrievers’ Society, Inc.";
/**
 * The header is one image: the reverse logo already on its ink band
 * (public/email/header.png, 1120×238, shown at 560 wide). Gmail's dark mode
 * recolours backgrounds but never images, so a CSS band would flip to light
 * and hide the white Labrador and wordmark; a baked band can't.
 */
const HEADER = `${HOME_URL}/email/header.png`;
/** Same band with the logo centered, and a small logo badge for the sign-off. */
const HEADER_CENTER = `${HOME_URL}/email/header-center.png`;
const BADGE = `${HOME_URL}/email/badge.png`;

/**
 * Dark mode for the apps that ask (Apple Mail, Outlook.com, iOS Mail). Gmail
 * ignores this and inverts colours itself; the layout is built to survive that.
 */
const DARK_CSS = `:root{color-scheme:light dark;supported-color-schemes:light dark}
@media (prefers-color-scheme:dark){
  .em-bg{background:#26231e!important}
  .em-card{background:#161512!important}
  .em-h1{color:#F5F1E6!important}
  .em-p{color:#e4dfd2!important}
  .em-foot{color:#b3ad9f!important;border-top-color:#2e2b25!important}
  .em-link{color:#D9B66A!important}
}`;

const esc = (text) => String(text ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
export const firstName = (name) => String(name || "").trim().split(/\s+/)[0] || "there";

/**
 * The shared frame. Tables and inline styles, because email apps ignore most
 * of CSS; widths and colours match the site (ink #0D0D0D, ivory #F5F1E6, gold #A78440).
 */
function frame({ preheader, greeting, heading, paragraphs, image, button, after = [], signoff = SIGNOFF, footnote, centered = true, showHeading = true, align = null }) {
  // `align` "left": the wording reads left-aligned inside the centred house frame (logo, QR and button stay centred).
  const textAlign = align === "left" || align === "right" ? align : centered ? "center" : "left";
  const p = (text) => `<p class="em-p" style="margin:0 0 16px;font:16px/1.6 Helvetica,Arial,sans-serif;color:#2b2a27;text-align:${textAlign}">${text}</p>`;
  const sign = signoff
    ? `<p class="em-p" style="margin:24px 0 16px;font:16px/1.6 Helvetica,Arial,sans-serif;color:#2b2a27;text-align:${textAlign}"><!--hor-signoff-->${signoff.join("<br>")}<!--/hor-signoff--></p>`
    : "";
  // The centered layout closes with the small logo badge and the org's full name.
  const foot = centered
    ? `<tr><td class="em-foot" align="center" style="padding:24px 28px 28px;border-top:1px solid #ede7d8;font:13px/1.55 Helvetica,Arial,sans-serif;color:#6b6960;text-align:center">
      <img src="${BADGE}" width="174" height="85" alt="${ORG}" style="display:block;margin:0 auto 12px;border:0">
      <!--hor-foot-->THORSI · ${ORG}<br>Reply to this email to reach the team.<!--/hor-foot-->${footnote ? `<br><br>${footnote}` : ""}
    </td></tr>`
    : `<tr><td class="em-foot" style="padding:18px 28px 26px;border-top:1px solid #ede7d8;font:13px/1.55 Helvetica,Arial,sans-serif;color:#6b6960">
      ${footnote ? `${footnote}<br><br>` : ""}<!--hor-foot-->${ORG} · <a class="em-link" href="${HOME_URL}" style="color:#7A5C1F">houseofretrieversph.org</a><br>Reply to this email to reach the team.<!--/hor-foot-->
    </td></tr>`;
  // A centered picture after the message (the check-in QR), with a caption under it.
  const picture = image
    ? `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:4px 0 18px"><tr><td align="center">
         <img src="${esc(image.src)}" width="${image.width || 200}" height="${image.height || image.width || 200}" alt="${esc(image.alt || "")}" style="display:block;margin:0 auto;border:0;border-radius:8px;background:${image.height ? "#0D0D0D" : "#ffffff"};${image.height ? "width:100%;max-width:" + image.width + "px;height:auto;" : ""}">
         ${image.caption ? `<p class="em-p" style="margin:10px 0 0;font:700 15px Helvetica,Arial,sans-serif;color:#2b2a27;letter-spacing:1px">${esc(image.caption)}</p>` : ""}
       </td></tr></table>`
    : "";
  const cta = button
    ? `<table role="presentation" cellpadding="0" cellspacing="0" style="margin:8px auto 24px"><tr><td style="border-radius:999px;background:#A78440">
         <a href="${esc(button.href)}" style="display:inline-block;padding:14px 26px;font:700 15px Helvetica,Arial,sans-serif;color:#0D0D0D;text-decoration:none;border-radius:999px">${esc(button.label)}</a>
       </td></tr></table>`
    : "";
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light dark"><meta name="supported-color-schemes" content="light dark"><title>${esc(heading)}</title><style>${DARK_CSS}</style></head>
<body class="em-bg" style="margin:0;padding:0;background:#F5F1E6">
<span style="display:none;max-height:0;overflow:hidden;opacity:0">${esc(preheader)}</span>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" class="em-bg" style="background:#F5F1E6"><tr><td align="center" style="padding:24px 12px">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" class="em-card" style="max-width:560px;background:#ffffff;border-radius:18px;overflow:hidden">
    <tr><td style="background:#0D0D0D;padding:0;line-height:0"><img src="${centered ? HEADER_CENTER : HEADER}" width="560" alt="${ORG}" style="display:block;border:0;width:100%;max-width:560px;height:auto"></td></tr>
    <tr><td align="${centered ? "center" : "left"}" style="padding:32px 28px 12px;text-align:${centered ? "center" : "left"}">
      ${greeting ? p(esc(greeting)) : ""}
      ${showHeading ? `<h1 class="em-h1" style="margin:0 0 18px;font:400 30px/1.15 Georgia,'Times New Roman',serif;color:#0D0D0D;text-align:${textAlign}">${esc(heading)}</h1>` : ""}
      ${paragraphs.map(p).join("\n      ")}
      ${picture}
      ${cta}
      ${after.map(p).join("\n      ")}
      ${sign}
    </td></tr>
    ${foot}
  </table>
</td></tr></table>
</body></html>`;
}

/** The plain-text twin every email needs (some apps show only this; spam filters check for it). */
function plain({ greeting, heading, paragraphs, image, button, after = [], signoff = SIGNOFF, footnote, centered = true, showHeading = true }) {
  const strip = (html) => String(html).replace(/<a class="em-text-link" href="([^"]+)"[^>]*>(.*?)<\/a>/g, "$2 ($1)").replace(/<br\s*\/?>/g, "\n").replace(/<[^>]+>/g, "").replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;/g, "'");
  const ending = centered
    ? [`THORSI · ${ORG}`, "Reply to this email to reach the team.", "", footnote ? strip(footnote) : ""]
    : [footnote ? strip(footnote) : "", `${ORG} · ${HOME_URL}`, "Reply to this email to reach the team."];
  return [
    ...(greeting ? [greeting, ""] : []),
    ...(showHeading ? [heading, ""] : []),
    ...paragraphs.map(strip).flatMap((x) => [x, ""]),
    ...(image?.caption ? [image.caption, ""] : []),
    ...(button ? [`${button.label}: ${button.href}`, ""] : []),
    ...after.map(strip).flatMap((x) => [x, ""]),
    ...(signoff ? [signoff.map(strip).join("\n"), ""] : []),
    ...ending,
  ].join("\n").replace(/\n{3,}/g, "\n\n").trim();
}

function build(parts) {
  return { subject: parts.subject, html: frame(parts), text: plain(parts) };
}

const NEXT_STEP = {
  Member: "Someone from the team will get in touch to welcome you and add you to the members' group chat. You don't need to do anything else for now.",
  Volunteer: "Someone from the team will get in touch about upcoming events where an extra pair of hands helps. You don't need a dog to volunteer.",
  Partner: "Someone from the team will get in touch to talk about what working together could look like.",
  Sponsor: "Someone from the team will get in touch to talk about the events and causes you'd like to support.",
};

/** HOR's sign-off, used on every email (from the registrant welcome HOR supplied). */
const SIGNOFF = [
  "With love and purpose,",
  `<strong>${ORG}</strong>`,
  "<em>Paws for a Purpose</em>",
  `<a class="em-link" href="${HOME_URL}" style="color:#7A5C1F">www.houseofretrieversph.org</a>`,
];

// ---------- Editable sign-off and footer (owner, 2026-11-04) ----------
// Every email is built with HOR's standard sign-off and footer (marked in the HTML);
// sendEmail swaps in the saved ones (Email templates → Sign-off and footer), and the
// admin previews do the same, so what you see is what goes out.

export const DEFAULT_EMAIL_FRAME = {
  signoff: `With love and purpose,\n**${ORG}**\n*Paws for a Purpose*\n[www.houseofretrieversph.org](${HOME_URL})`,
  footer: `${ORG} · [houseofretrieversph.org](${HOME_URL})\nReply to this email to reach the team.`,
};
export const EMAIL_FRAME_LIMITS = { signoff: 600, footer: 600 };
const FRAME_LINK = /\[([^\]\n]+)\]\(([^)\s]+)\)/g;

/** Typed sign-off and footer → { frame } or { error }. **bold**, *italic*, [text](https://… or mailto:…), one line per line. */
export function cleanEmailFrame(input = {}) {
  const frame = {};
  for (const [key, label] of [["signoff", "sign-off"], ["footer", "footer"]]) {
    const text = String(input[key] ?? "").replace(/\r\n?/g, "\n").replace(/\n{3,}/g, "\n\n").trim();
    if (text.length > EMAIL_FRAME_LIMITS[key]) return { error: `The ${label} is too long (${EMAIL_FRAME_LIMITS[key]} characters at most).` };
    for (const [, , href] of text.matchAll(FRAME_LINK)) if (!/^(https?:\/\/|mailto:)/i.test(href)) return { error: `Links in the ${label} must start with https:// or mailto:.` };
    frame[key] = text;
  }
  return { frame };
}

export const frameHtml = (text, link = "#7A5C1F") => esc(text)
  .replace(FRAME_LINK, (_, label, href) => `<a class="em-link" href="${href}" style="color:${link}">${label}</a>`)
  .replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>")
  .replace(/(^|[^*])\*([^*\n]+)\*/g, "$1<em>$2</em>")
  .replace(/\n/g, "<br>");
export const frameText = (text) => String(text).replace(FRAME_LINK, (_, label, href) => (label === href ? href : `${label} (${href})`)).replace(/\*\*(.+?)\*\*/g, "$1").replace(/(^|[^*])\*([^*\n]+)\*/g, "$1$2");
const STANDARD_TEXT = {
  signoff: SIGNOFF.map((line) => line.replace(/<[^>]+>/g, "")).join("\n"),
  footers: [`THORSI · ${ORG}\nReply to this email to reach the team.`, `${ORG} · ${HOME_URL}\nReply to this email to reach the team.`],
};

/** An email ({ subject, html, text }) with the saved sign-off and footer in place of HOR's standard ones. */
export function applyEmailFrame(mail, frame) {
  if (!mail || !frame) return mail;
  const same = (key) => (frame[key] ?? DEFAULT_EMAIL_FRAME[key]) === DEFAULT_EMAIL_FRAME[key];
  if (same("signoff") && same("footer")) return mail;
  let { html = "", text = "" } = mail;
  if (!same("signoff")) {
    html = html.replace(/<!--hor-signoff-->[\s\S]*?<!--\/hor-signoff-->/g, `<!--hor-signoff-->${frameHtml(frame.signoff)}<!--/hor-signoff-->`);
    text = text.split(STANDARD_TEXT.signoff).join(frameText(frame.signoff));
  }
  if (!same("footer")) {
    html = html.replace(/<!--hor-foot-->[\s\S]*?<!--\/hor-foot-->/g, `<!--hor-foot-->${frameHtml(frame.footer)}<!--/hor-foot-->`);
    for (const standard of STANDARD_TEXT.footers) text = text.split(standard).join(frameText(frame.footer));
  }
  return { ...mail, html, text };
}

/**
 * Emails HOR can reword in the admin (Email templates). Each has a subject,
 * an optional greeting, a heading and a message; {{variables}} are filled in
 * per person. The frame (logo band, sign-off, footer) and any fixed parts
 * (an event's details, the pass button) stay as they are. These defaults are
 * HOR's own wording, used until someone saves their own.
 */
export const TEMPLATE_VARIABLES = {
  first_name: "First name, e.g. Juan",
  full_name: "Full name, e.g. Juan dela Cruz",
  furbaby_name: "Their furbaby's name, e.g. Mochi, or Mochi and Kaido (blank if none)",
  name_with_furbaby: "First name with their furbabies, e.g. Juan & Mochi, or just Juan when they have none",
  organization: "Their organization from the Join form (blank if none)",
  role: "member, volunteer, partner or sponsor",
  member_no: "Their number, e.g. HOR-26-0001 for a member or HORV-26-0001 for a volunteer (once Active)",
  event_title: "The event's name",
  event_date: "Date and time, e.g. Sat, Oct 17, 2026 · 1:00 PM–4:00 PM",
  event_venue: "Venue and city",
};

const RECEIVED_FOOTNOTE = "You're getting this because this email address was entered on the Join form at houseofretrieversph.org. If that wasn't you, reply and we'll remove it.";
const EVENTS_BUTTON = { label: "See upcoming events", href: EVENTS_URL };

const received = (kind, role, extraVar) => ({
  title: `${kind} application received`,
  when: `Sent straight away when someone sends the Join form as a ${kind} (first time only).`,
  variables: ["first_name", "full_name", extraVar],
  defaults: {
    subject: "Thanks for joining House of Retrievers, {{first_name}}",
    greeting: "",
    heading: "Thanks, {{first_name}}. We have your application.",
    message: [`You asked to join House of Retrievers as a ${role}. It's with the team now.`, NEXT_STEP[kind]].join("\n\n"),
  },
  preheader: `We have your ${role} application.`,
  button: EVENTS_BUTTON,
  footnote: RECEIVED_FOOTNOTE,
});

const EVENT_VARIABLES = ["first_name", "full_name", "furbaby_name", "name_with_furbaby", "event_title", "event_date", "event_venue"];
const EVENT_DEFAULTS = {
  subject: "You're going: {{event_title}}",
  greeting: "",
  heading: "See you there, {{first_name}}.",
  message: "Show this QR at the door (a screenshot works too). The team scans it to check you in.",
};

const REMINDER_DEFAULTS = {
  subject: "Reminder: {{event_title}}",
  greeting: "",
  heading: "See you soon, {{name_with_furbaby}}.",
  align: "left",
  message: "A friendly reminder that **{{event_title}}** is coming up. We can't wait to see you there.\n\nA few things to remember:\n\u2022 Show your QR pass below at the door (a screenshot works too).\n\u2022 Please arrive a little early so check-in is quick.",
};

export const EDITABLE_TEMPLATES = {
  "member-registered": {
    title: "New member registration",
    when: "Sent straight away when someone sends the Join form as a Member (first time only).",
    variables: ["first_name", "full_name", "furbaby_name"],
    defaults: {
      subject: "Welcome to the House, {{first_name}}! 🤎",
      greeting: "Hi {{first_name}},",
      heading: "Welcome to the House! ⚡️",
      message: [
        "Thank you for registering with The House of Retrievers’ Society, Inc. We’ve successfully received your membership registration.",
        "What started as a shared love for dogs has grown into a community built on friendship, kindness, and a genuine desire to give back.",
        "We’re happy you’ve chosen to be part of this journey.",
        "Here at the House, we believe that every paw has a purpose. Whether it’s making new friends, sharing meaningful experiences, or lending a helping paw, there’s so much we can do together.",
        "We look forward to creating more memories and making a difference with you.",
        "**Welcome home! 🤎**",
      ].join("\n\n"),
    },
    preheader: "We've received your membership registration.",
    footnote: "You're getting this because this email address was entered on the Join form. If that wasn't you, just reply and we'll remove it.",
  },
  "received-volunteer": received("Volunteer", "volunteer", "furbaby_name"),
  "received-partner": received("Partner", "partner", "organization"),
  "received-sponsor": received("Sponsor", "sponsor", "organization"),
  "member-welcome": {
    title: "Welcome to the pack (made Active)",
    when: "The standard email when an admin sets a Member to Active, or uses “Send the welcome email again”. You can pick one of your own Acceptance templates instead.",
    variables: ["first_name", "full_name", "furbaby_name", "member_no"],
    defaults: {
      subject: "Welcome to House of Retrievers, {{first_name}}",
      greeting: "",
      heading: "Welcome to the pack, {{first_name}}.",
      message: [
        "You're now a member of House of Retrievers. Your member number is **{{member_no}}**.",
        "Events are where it all happens: runs, care visits, workshops and fundraisers. RSVP on the events page with this email address and you'll get your pass straight away.",
        "There is always room for one more good human. Thanks for being one.",
      ].join("\n\n"),
    },
    preheader: "You're in.",
    button: EVENTS_BUTTON,
    footnote: "You're getting this because you joined House of Retrievers.",
  },
  "volunteer-welcome": {
    title: "Welcome, volunteer (made Active)",
    when: "The standard email when an admin sets a Volunteer to Active, or uses “Send the welcome email again”. You can pick one of your own Acceptance templates instead.",
    variables: ["first_name", "full_name", "furbaby_name", "member_no"],
    defaults: {
      subject: "Welcome to the team, {{first_name}}",
      greeting: "",
      heading: "Welcome to the team, {{first_name}}.",
      message: [
        "You're now a House of Retrievers volunteer. Your volunteer number is **{{member_no}}**.",
        "Someone from the team will get in touch before the events where an extra pair of hands helps. You'll find them all on the events page.",
        "Thank you for giving your time. It's what makes every event happen.",
      ].join("\n\n"),
    },
    preheader: "You're on the team.",
    button: EVENTS_BUTTON,
    footnote: "You're getting this because you signed up to volunteer with House of Retrievers.",
  },
  "rsvp-confirmed": {
    title: "RSVP confirmed (standard)",
    when: "The pass: sent when someone gets a spot on a free event, or when their payment is approved on a paid one, for events that don't pick one of your Event templates. The event's details, the check-in QR, the payment line and the “Open my pass” button are added automatically.",
    variables: EVENT_VARIABLES,
    defaults: EVENT_DEFAULTS,
    event: true,
  },
  "event-reminder": {
    title: "Event reminder & guidelines",
    when: "Sent by an admin from an event's Registrations page (\u201cEmail participants\u201d), one by one or to everyone who has a pass. Edit the wording here, or tweak it for one event right before sending. The event's details, the check-in QR and the pass button are added automatically.",
    variables: EVENT_VARIABLES,
    defaults: REMINDER_DEFAULTS,
    event: true,
  },
};

/** Kinds of template HOR can add on the Email templates page. */
export const CUSTOM_KINDS = {
  acceptance: {
    title: "Acceptance",
    when: "Send it from a person's profile when you accept them (volunteer, partner, sponsor or member), or pick it when setting a member to Active.",
    variables: ["first_name", "full_name", "furbaby_name", "organization", "role", "member_no"],
    defaults: {
      subject: "Welcome aboard, {{first_name}}!",
      greeting: "Hi {{first_name}},",
      heading: "You're in! 🤎",
      message: "Thank you for joining House of Retrievers as a {{role}}. We're glad to have you with us.\n\nSomeone from the team will be in touch with the next steps.",
    },
    preheader: "Welcome to House of Retrievers.",
    button: EVENTS_BUTTON,
    footnote: "You're getting this because you joined House of Retrievers.",
  },
  event: {
    title: "Event confirmation",
    when: "Pick it in the event editor's Confirmation section. It's the pass everyone at that event gets (on a paid event, once their payment is approved). The event's details, the check-in QR and the pass button are added automatically.",
    variables: EVENT_VARIABLES,
    defaults: EVENT_DEFAULTS,
    event: true,
  },
  reminder: {
    title: "Event reminder",
    when: "Pick it when you use “Email participants” on an event's registrations page (or send one person a reminder). Write one per event or occasion, e.g. the guidelines for a park meet-up. The event's details, the check-in QR and the pass button are added automatically.",
    variables: EVENT_VARIABLES,
    defaults: REMINDER_DEFAULTS,
    event: true,
  },
  own: {
    title: "Own email",
    when: "Pick it when you tick \u201cWrite my own email (email only)\u201d in a letter send window (Brand tracker, Guest list, Beneficiaries\u2026). Use [Salutation] and the other fill-ins to greet each recipient; you can still change the wording before sending.",
    letter: true,
    variables: [],
    defaults: { subject: "A note from House of Retrievers", greeting: "", heading: "", message: "Dear [Salutation],\n\nWrite your message here." },
  },
};

/** A built-in key, or "custom:acceptance" / "custom:event" / "custom:reminder" / "custom:own". */
export function templateDef(ref) {
  if (String(ref).startsWith("custom:")) return CUSTOM_KINDS[String(ref).slice(7)] || null;
  return EDITABLE_TEMPLATES[ref] || null;
}

export const TEMPLATE_LIMITS = { subject: 150, greeting: 120, heading: 150, message: 4000, details: 600 };

/** "left", "right" or "center" for the wording of an editable email. */
export const textAlign = (value) => (value === "left" || value === "right" ? value : "center");

/** The event box in event emails until HOR rewords it (Email templates → "Event details"). */
export const EVENT_DETAILS_DEFAULT = "**{{event_title}}**\n{{event_date}}\n{{event_venue}}";

const VAR_RE = /\{\{\s*([a-z_]+)\s*\}\}/g;

/** Variable names used in `fields` that the template doesn't offer. */
export function unknownVariables(ref, fields) {
  const allowed = new Set(templateDef(ref)?.variables || []);
  const found = new Set();
  for (const value of Object.values(fields || {})) for (const [, name] of String(value || "").matchAll(VAR_RE)) if (!allowed.has(name)) found.add(name);
  return [...found];
}

/**
 * With no furbaby, "{{first_name}} & {{furbaby_name}}" (or "and" / "with")
 * reads "Sheryl" instead of "Sheryl & ".
 */
function dropEmptyFurbaby(text, vars) {
  if (vars.furbaby_name) return String(text || "");
  return String(text || "").replace(/[ \t]*(?:&|\band\b|\bwith\b)[ \t]*\{\{\s*furbaby_name\s*\}\}/gi, "");
}

/** Plain text with {{variables}} filled in. */
function fillPlain(text, vars) {
  return dropEmptyFurbaby(text, vars).replace(VAR_RE, (_, name) => String(vars[name] ?? ""));
}

/** "Mochi", "Mochi and Kaido", "Mochi, Kaido and Pao". */
function furbabyList(line) {
  const names = splitFurbabyNames(line);
  return names.length <= 1 ? names.join("") : `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}`;
}

/** "Juan", "Juan & Mochi", "Juan, Mochi & Kaido". */
function nameWithFurbaby(first, line) {
  const names = splitFurbabyNames(line);
  if (!names.length) return first;
  return `${[first, ...names.slice(0, -1)].join(", ")} & ${names[names.length - 1]}`;
}

/**
 * The message as email paragraphs: a blank line starts a new paragraph, a
 * single line break stays a line break, **text** is bold. Variables are
 * filled after escaping, so a name can never inject markup.
 */
function messageParagraphs(text, vars) {
  return dropEmptyFurbaby(text, vars)
    .replace(/\r\n?/g, "\n")
    .split(/\n{2,}/)
    .map((para) => para.trim())
    .filter(Boolean)
    .map((para) =>
      esc(para)
        .replace(/\*\*(.+?)\*\*/g, '<strong style="white-space:nowrap">$1</strong>')
        // [Partnership Portfolio](https://…) becomes a link (https only).
        .replace(/\[([^\]\n]{1,120})\]\((https:\/\/[^\s()<>"]+)\)/g, '<a class="em-text-link" href="$2" style="color:#7A5C1F;text-decoration:underline">$1</a>')
        .replace(/\n/g, "<br>")
        .replace(VAR_RE, (_, name) => esc(vars[name] ?? "")),
    );
}

const ROLES = { Member: "member", Volunteer: "volunteer", Partner: "partner", Sponsor: "sponsor" };

/** Everything a template can mention about a person (and an event). */
function variablesFor(person = {}) {
  const event = person.event;
  return {
    first_name: firstName(person.name),
    full_name: String(person.name || "").trim() || "there",
    furbaby_name: furbabyList(person.furbaby),
    name_with_furbaby: nameWithFurbaby(firstName(person.name), person.furbaby),
    organization: String(person.organization || "").trim(),
    role: ROLES[person.kind] || "member",
    member_no: person.memberNo || "",
    event_title: event?.title || "",
    event_date: event ? formatWhen(event) : "",
    event_venue: event ? [event.venue, event.city].filter(Boolean).join(", ") : "",
  };
}

/** Sample person for previews and tests. */
export const SAMPLE_PERSON = {
  name: "Juan dela Cruz",
  furbaby: "Mochi",
  organization: "Pawsome Pet Shop",
  kind: "Volunteer",
  memberNo: "HOR-26-0001",
  event: { title: "Bedazzle Barkdate", date: "2026-10-17", startTime: "13:00", endTime: "16:00", venue: "Wiltlover Café", city: "Pasay" },
};

/**
 * Builds an editable email from saved (or default) wording. Event templates
 * get the event box before the message, then `extras` (fee note, pass button).
 */
export function renderTemplate(ref, custom, person, extras = {}) {
  const t = templateDef(ref);
  const fields = { ...t.defaults, ...Object.fromEntries(Object.entries(custom || {}).filter(([, v]) => typeof v === "string")) };
  const vars = variablesFor(person);
  // NULL/unset = the standard box; saved empty = no box.
  const detailsText = typeof custom?.details === "string" ? custom.details : EVENT_DETAILS_DEFAULT;
  const eventBox = t.event && person?.event ? messageParagraphs(detailsText, vars).map((html) => html.replace(/ style="white-space:nowrap"/g, "")) : [];
  return build({
    subject: fillPlain(fields.subject, vars).replace(/\s+/g, " ").trim() || fillPlain(t.defaults.subject, vars),
    preheader: t.event ? `${vars.event_date} · ${vars.event_venue}` : t.preheader,
    greeting: fillPlain(fields.greeting, vars).trim() || undefined,
    heading: fillPlain(fields.heading, vars).trim() || fillPlain(t.defaults.heading, vars),
    paragraphs: [...eventBox, ...messageParagraphs(fields.message, vars), ...(extras.paragraphs || [])],
    image: extras.image,
    button: extras.button || t.button,
    after: extras.after,
    footnote: extras.footnote || t.footnote,
    align: textAlign(typeof custom?.align === "string" ? custom.align : t.defaults.align),
  });
}

/** Sent straight away when someone sends the Join form. */
export function applicationReceived({ name, kind, again = false, furbaby = "", organization = "", custom = null }) {
  const role = ROLES[kind] || "member";
  if (!again) {
    const key = kind === "Member" ? "member-registered" : `received-${role}`;
    if (EDITABLE_TEMPLATES[key]) return renderTemplate(key, custom, { name, kind, furbaby, organization });
  }
  return build({
    subject: "We got your update",
    preheader: "We've added it to what you sent before.",
    heading: `Got it, ${firstName(name)}.`,
    paragraphs: [`You sent the Join form again, so we've added your new details to your ${role} application.`, NEXT_STEP[kind] || NEXT_STEP.Member],
    button: EVENTS_BUTTON,
    footnote: RECEIVED_FOOTNOTE,
  });
}

/** Template key for the Join email a kind gets (first time). */
export const receivedKey = (kind) => (kind === "Member" ? "member-registered" : `received-${ROLES[kind] || "member"}`);

/** The standard welcome for a kind made Active. */
export const welcomeKey = (kind) => (kind === "Volunteer" ? "volunteer-welcome" : "member-welcome");

/**
 * Sent when an admin makes a member or volunteer Active: the standard welcome
 * for their kind, or an Acceptance template (`ref` "custom:acceptance").
 */
export function welcomeMember({ name, memberNo, furbaby = "", organization = "", kind = "Member", custom = null, ref = welcomeKey(kind) }) {
  return renderTemplate(ref, custom, { name, memberNo, furbaby, organization, kind });
}

/**
 * The covering email for a letter (Settings → Letters): written like a letter,
 * left-aligned with no big heading (the subject is already the inbox line, and
 * a heading under "Dear …," read oddly; owner, 2026-10-31). The filled-in cover text (a first "Dear …," paragraph
 * becomes the greeting), and a note that the letter is attached as a PDF.
 */
export function letterCoverEmail({ subject, cover, filename, attached = true }) {
  const text = String(cover || "").replace(/\r\n?/g, "\n").trim();
  const [first = "", ...rest] = text.split(/\n{2,}/);
  const greeting = /^dear\b/i.test(first) ? first.trim() : "";
  return build({
    subject,
    preheader: attached ? "Our letter is attached." : messagePreview(greeting ? rest.join(" ") : text),
    greeting: greeting || undefined,
    heading: subject,
    showHeading: false,
    centered: false,
    paragraphs: messageParagraphs(greeting ? rest.join("\n\n") : text, {}),
    // Opening the PDF with "Open with Google Docs" rebuilds it and loses the layout and
    // the fill-in fields (owner, 2026-10-28), so point to a PDF viewer.
    // An email-only letter (no PDF, owner 2026-11-04) has no attachment note.
    footnote: attached ? `Our letter is attached as a PDF (${filename}). To fill in its form, open it in a PDF viewer such as Adobe Acrobat Reader (free), Preview on a Mac, or Microsoft Edge, rather than Google Docs, which changes the layout. Reply to this email to talk to the team.` : undefined,
  });
}

/** The Content-ID of the guest's card picture inside an invitation email. */
export const INVITATION_CARD_CID = "invitation-card";

/**
 * An invitation card email (owner, 2026-11-11): the personal note (a first
 * "Dear …," paragraph becomes the greeting), the guest's own card under it,
 * the rest of the note, and a line saying the full invitation is attached.
 * `cardSrc` is the inline picture (cid:) when sending; previews pass a URL.
 */
export function invitationEmail({ subject, cover, filename, name = "", cardSrc = `cid:${INVITATION_CARD_CID}` }) {
  const text = String(cover || "").replace(/\r\n?/g, "\n").trim();
  const blocks = text.split(/\n{2,}/);
  const greeting = /^dear\b/i.test(blocks[0] || "") ? blocks.shift().trim() : "";
  const paragraphs = messageParagraphs(blocks.join("\n\n"), {});
  // The card sits after the opening line, so the guest sees it right away.
  const [lead = "", ...after] = paragraphs;
  const image = { src: cardSrc, width: 480, height: 600, alt: `Invitation card${name ? ` for ${name}` : ""}` };
  // The footer already says to reply to reach the team, so this line only names the attachment.
  const footnote = `Your full invitation is attached as a PDF (${filename}).`;
  const parts = { subject, greeting: greeting || undefined, heading: subject, showHeading: false, centered: true, paragraphs: lead ? [lead] : [], image, after, footnote };
  return { subject, html: invitationFrame({ ...parts, preheader: messagePreview(blocks.join(" ")) }), text: plain(parts) };
}

/**
 * The invitation email, dressed like HOR's card (owner, 2026-11-11): black with
 * gold rules and serif type, the logo band on top, the card in the middle.
 * Declared dark-only, so mail apps don't recolour it in dark mode. The sign-off
 * and footer keep their markers, so HOR's saved ones (applyEmailFrame) still apply.
 */
function invitationFrame({ preheader, greeting, paragraphs, image, after = [], footnote, heading }) {
  const GOLD = "#C9A04E";
  const IVORY = "#EFE9DA";
  const MUTED = "#A9A294";
  const serif = "Georgia,'Times New Roman',serif";
  const p = (html) => `<p style="margin:0 0 16px;font:17px/1.65 ${serif};color:${IVORY};text-align:center">${html}</p>`;
  const rule = `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:6px 0 22px"><tr><td style="padding:0 64px"><div style="height:1px;line-height:1px;font-size:0;background:${GOLD}">&nbsp;</div></td></tr></table>`;
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="dark"><meta name="supported-color-schemes" content="dark"><title>${esc(heading)}</title>
<style>:root{color-scheme:dark;supported-color-schemes:dark} a{color:${GOLD}} .em-text-link{color:${GOLD}!important}</style></head>
<body style="margin:0;padding:0;background:#000000">
<span style="display:none;max-height:0;overflow:hidden;opacity:0">${esc(preheader)}</span>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#000000" bgcolor="#000000"><tr><td align="center" style="padding:24px 12px">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" bgcolor="#0D0D0D" style="max-width:560px;background:#0D0D0D;border:1px solid #3a3122;border-radius:18px;overflow:hidden">
    <tr><td style="padding:0;line-height:0;background:#0D0D0D"><img src="${HEADER_CENTER}" width="560" alt="${ORG}" style="display:block;border:0;width:100%;max-width:560px;height:auto"></td></tr>
    <tr><td align="center" style="padding:8px 32px 0;text-align:center">
      <p style="margin:0 0 10px;font:12px/1.4 ${serif};letter-spacing:4px;text-transform:uppercase;color:${GOLD}">You are cordially invited</p>
      ${rule}
      ${greeting ? `<p style="margin:0 0 18px;font:italic 24px/1.35 ${serif};color:${GOLD};text-align:center">${esc(greeting)}</p>` : ""}
      ${paragraphs.map(p).join("\n      ")}
    </td></tr>
    <tr><td align="center" style="padding:6px 24px 22px">
      <img src="${esc(image.src)}" width="${image.width}" height="${image.height}" alt="${esc(image.alt)}" style="display:block;margin:0 auto;border:1px solid ${GOLD};border-radius:6px;width:100%;max-width:${image.width}px;height:auto;background:#000000">
    </td></tr>
    <tr><td align="center" style="padding:0 32px 8px;text-align:center">
      ${after.map(p).join("\n      ")}
      ${rule}
      <p style="margin:0 0 26px;font:italic 17px/1.6 ${serif};color:${GOLD};text-align:center"><!--hor-signoff-->${SIGNOFF.join("<br>")}<!--/hor-signoff--></p>
    </td></tr>
    <tr><td align="center" style="padding:20px 32px 26px;border-top:1px solid #2a2419;font:13px/1.55 Helvetica,Arial,sans-serif;color:${MUTED};text-align:center">
      <!--hor-foot-->THORSI · ${ORG}<br>Reply to this email to reach the team.<!--/hor-foot-->${footnote ? `<br><br>${esc(footnote)}` : ""}
    </td></tr>
  </table>
</td></tr></table>
</body></html>`;
}

const messagePreview = (text) => String(text || "").replace(/\[([^\]]+)\]\(https:\/\/[^)]+\)/g, "$1").replace(/\*\*/g, "").replace(/\s+/g, " ").trim().slice(0, 110);

/** An Acceptance template sent to anyone in People. */
export function acceptanceEmail({ person, custom }) {
  return renderTemplate("custom:acceptance", custom, person);
}

const RSVP_FOOTNOTE = `You're getting this because this email address was used to RSVP at ${EVENTS_URL.replace("https://", "")}.`;
const eventBox = (event) => `<strong>${esc(event.title)}</strong><br>${esc(formatWhen(event))}<br>${esc([event.venue, event.city].filter(Boolean).join(", "))}`;

/** The check-in QR as a picture in the email (served by /api/pass-qr/[code]). */
// A complimentary guest's QR is printed in gold, with "VIP · Complimentary" under the code.
export const passQrImage = (code, comp = null) => {
  const line = compPassLine(comp);
  return { src: `${EVENTS_URL}/api/pass-qr/${code}${line ? "?tone=comp" : ""}`, width: 200, alt: `Check-in QR code ${code}${line ? `, ${line}` : ""}`, caption: `Code ${code.slice(0, 5)} ${code.slice(5)}${line ? ` · ${line}` : ""}` };
};

/**
 * The pass: sent when someone RSVPs and gets a spot on a free event, or when
 * an admin approves their payment on a paid one (`paidLine` says what was
 * matched). Uses the event's chosen template, HOR's saved standard wording,
 * or the default; the QR picture, pass button and fixed lines are added.
 * The waitlist note is fixed.
 */
export function rsvpConfirmed({ name, furbaby = "", event, status, passUrl, code = "", comp = null, paidLine = "", consentRequired = false, custom = null, ref = "rsvp-confirmed" }) {
  const waitlist = status === "waitlist";
  const after = ["Can't make it after all? Reply to this email so someone else can have the spot."];
  if (!waitlist) {
    return renderTemplate(ref, custom, { name, furbaby, event }, {
      paragraphs: [
        ...(paidLine ? [`We matched your payment (${esc(paidLine)}). Thank you!`] : []),
        ...(consentRequired ? ["Please review and acknowledge the event guidelines before viewing your QR pass."] : []),
      ],
      image: code ? passQrImage(code, comp) : undefined,
      button: { label: consentRequired ? "Review and acknowledge" : "Open my pass", href: passUrl },
      after: paidLine ? [...after, paymentNotice(event)] : after,
      footnote: RSVP_FOOTNOTE,
    });
  }
  const when = formatWhen(event);
  const where = [event.venue, event.city].filter(Boolean).join(", ");
  return build({
    subject: `You're on the waitlist: ${event.title}`,
    preheader: `${when} · ${where}`,
    heading: `You're on the waitlist, ${firstName(name)}.`,
    paragraphs: [eventBox(event), "The event is full right now. If a spot opens, we'll email you, and your pass below will show it."],
    button: { label: "Open my waitlist pass", href: passUrl },
    after,
    footnote: RSVP_FOOTNOTE,
  });
}

/**
 * Event reminder / guidelines: HOR's saved (or per-send edited) wording, the
 * event box, the check-in QR and the pass button, like the pass email. With an
 * acknowledgement to complete first, the button goes there and the QR waits.
 */
export function eventReminder({ name, furbaby = "", event, passUrl, code = "", comp = null, consentRequired = false, custom = null }) {
  return renderTemplate("event-reminder", custom, { name, furbaby, event }, {
    paragraphs: consentRequired ? ["Please review and acknowledge the event guidelines before viewing your QR pass."] : [],
    image: code && !consentRequired ? passQrImage(code, comp) : undefined,
    button: { label: consentRequired ? "Review and acknowledge" : "Open my pass", href: passUrl },
    after: ["Can't make it after all? Reply to this email so someone else can have the spot."],
    footnote: RSVP_FOOTNOTE,
  });
}

/** Paid event: sent straight after the RSVP. The spot is held; the pass comes once the payment is approved. */
export function spotHeld({ name, event, passUrl, ticket = "", deadline = "", again = false, updated = false }) {
  // `updated`: the team changed their ticket or amount, so this replaces the first payment request.
  const first = firstName(name);
  return build({
    subject: updated ? `Your ticket was updated: ${event.title}` : again ? `Your spot is still available: ${event.title}` : `Your spot is held: ${event.title}`,
    preheader: updated ? "Here's the new amount to pay. Upload your receipt to get your QR pass." : again ? "We're holding it for you again. Pay and upload your receipt to keep it." : "Pay and upload your receipt to get your QR pass.",
    heading: updated ? `Your ticket was updated, ${first}.` : again ? `Your spot is still available, ${first}.` : `Your spot is held, ${first}.`,
    paragraphs: [
      eventBox(event),
      ...(updated ? [`The team updated your RSVP${ticket ? ` to <strong style="white-space:nowrap">${esc(ticket)}</strong>` : ""}. This replaces the payment details we sent before, and your spot is still held.`] : again ? ["The time to pay for your RSVP ran out, but there's still room, so we're holding your spot for you again."] : []),
      `To confirm it, pay${ticket ? ` <strong style="white-space:nowrap">${esc(ticket)}</strong>` : ""} using one of the approved payment methods on your RSVP page, then upload your reference number and confirmation screenshot there.`,
      ...(updated ? ["Already sent a receipt for the old amount? Reply to this email and the team will sort out the difference with you."] : []),
      deadline
        ? `Please do this by <strong>${esc(deadline)}</strong>, or the spot may go to someone else. We'll email your QR pass once the team has matched your payment.`
        : "We'll email your QR pass once the team has matched your payment. Your spot stays held in the meantime.",
    ],
    button: { label: "Pay and upload proof", href: passUrl },
    after: [paymentNotice(event), "Can't make it after all? Reply to this email so someone else can have the spot."],
    footnote: RSVP_FOOTNOTE,
  });
}

/** An admin couldn't match the receipt: their reason, and the way back to upload a new one. */
export function receiptRejected({ name, event, passUrl, reason }) {
  return build({
    subject: `We need another look at your payment: ${event.title}`,
    preheader: "Your spot is still held.",
    heading: `One more step, ${firstName(name)}.`,
    paragraphs: [
      eventBox(event),
      `From the team: <em>${esc(reason)}</em>`,
      "Your spot is still held. Upload a new screenshot on your RSVP page and we'll check it again.",
    ],
    button: { label: "Upload a new receipt", href: passUrl },
    after: [paymentNotice(event)],
    footnote: RSVP_FOOTNOTE,
  });
}

/**
 * The notice HoR's inbox gets when an event is created or first published (owner, 4 Dec 2026):
 * the event box, its QR code (a hosted picture, so Gmail shows it) with the link right under it,
 * and a link back to the event in the admin. `kind`: "created" (a draft), "created-live" or "live".
 * The same QR, with the link printed under it, is attached as a PNG for posters and emails.
 */
export function eventNotice({ kind = "created", event, by = "", qrSrc, eventLink, adminLink, attached = true, live: isLive = null }) {
  // `kind` "share": sent by hand from the editor's Share card (`live` says whether it's published).
  const live = kind === "share" ? Boolean(isLive) : kind !== "created";
  const shortLink = String(eventLink || "").replace(/^https?:\/\//, "");
  const who = by ? ` by ${esc(by)}` : "";
  const status = kind === "share"
    ? `${by ? `${esc(by)} sent this from the admin. ` : ""}${live ? "It's on the events page." : "It's still a <strong>draft</strong>, so the link and QR code below start working once it's published."}`
    : kind === "created"
    ? `It was created${who} and is still a <strong>draft</strong>, so the link and QR code below start working once it's published. The address stays the same.`
    : kind === "created-live"
      ? `It was created and published${who}, so it's on the events page now.`
      : `It was published${who}, so it's on the events page now.`;
  return build({
    subject: kind === "share" ? `QR code and link: ${event.title}` : kind === "created" ? `New event created: ${event.title}` : kind === "created-live" ? `New event published: ${event.title}` : `Event published: ${event.title}`,
    preheader: live ? "It's live. Here's its QR code and link to share." : "Saved as a draft. Here's its QR code and link for when it goes live.",
    heading: kind === "share" ? "Here's the event's QR code." : kind === "created" ? "A new event was created." : kind === "created-live" ? "A new event is live." : "An event is live.",
    paragraphs: [eventBox(event), status, "Scan the code or use the link to open the event page."],
    image: qrSrc ? { src: qrSrc, width: 220, alt: `QR code for ${event.title}` } : undefined,
    after: [
      `<a class="em-link" href="${esc(eventLink)}" style="color:#7A5C1F;font-weight:700">${esc(shortLink)}</a>`,
      ...(attached ? ["The QR code is attached as a picture, with the link printed under it, ready for posters, chats and emails."] : []),
      `<a class="em-text-link" href="${esc(adminLink)}" style="color:#7A5C1F">Open the event in the admin</a>`,
    ],
    signoff: null,
    footnote: kind === "share" ? "Sent to HoR's inbox from an event's Share card in the admin." : "Sent to HoR's inbox whenever an event is created or first published in the admin.",
  });
}
