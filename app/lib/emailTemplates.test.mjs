import test from "node:test";
import assert from "node:assert/strict";
import { applicationReceived, eventReminder, firstName, rsvpConfirmed, unknownVariables, welcomeMember } from "./emailTemplates.mjs";

test("first names and escaping", () => {
  assert.equal(firstName("  Cybelle Latagan "), "Cybelle");
  assert.equal(firstName(""), "there");
  const mail = applicationReceived({ name: "<b>Eve</b>", kind: "Member" });
  assert.doesNotMatch(mail.html, /<b>Eve<\/b>/);
});

test("application received: per kind, and a plain-text twin", () => {
  const vol = applicationReceived({ name: "Chris Fab", kind: "Volunteer" });
  assert.equal(vol.subject, "Thanks for joining House of Retrievers, Chris");
  assert.match(vol.text, /You don't need a dog to volunteer/);
  assert.doesNotMatch(vol.text, /<[a-z]/);
  assert.equal(applicationReceived({ name: "Chris", kind: "Member", again: true }).subject, "We got your update");
});

test("a new member gets HOR's welcome; a repeat gets the short note", () => {
  const first = applicationReceived({ name: "Sheryl Luteria", kind: "Member" });
  assert.equal(first.subject, "Welcome to the House, Sheryl! 🤎");
  assert.match(first.text, /^Hi Sheryl,/);
  assert.match(first.text, /every paw has a purpose/);
  assert.match(first.text, /With love and purpose,/);
  assert.match(first.html, /email\/header-center\.png/);
  assert.match(first.html, /email\/badge\.png/);
  assert.doesNotMatch(first.text, /<[a-z]/);
  assert.doesNotMatch(applicationReceived({ name: "Sheryl", kind: "Member", again: true }).text, /every paw has a purpose/);
});

test("every email uses the house style: centered logo and HOR's sign-off", () => {
  for (const mail of [welcomeMember({ name: "Loren" }), applicationReceived({ name: "Chris", kind: "Volunteer" })]) {
    assert.match(mail.html, /email\/header-center\.png/);
    assert.match(mail.text, /With love and purpose,/);
    assert.match(mail.text, /Reply to this email to reach the team/);
  }
});

test("welcome carries the member number; RSVP the pass link and the event", () => {
  assert.match(welcomeMember({ name: "Loren", memberNo: "HOR-0007" }).html, /HOR-0007/);
  const rsvp = rsvpConfirmed({ name: "Ana", status: "confirmed", passUrl: "https://events.houseofretrieversph.org/r/ABC", event: { title: "Bedazzle Barkdate", date: "2026-10-17", startTime: "13:00", endTime: "16:00", venue: "Wiltlover Café", city: "Pasay" } });
  assert.equal(rsvp.subject, "You're going: Bedazzle Barkdate");
  assert.match(rsvp.html, /https:\/\/events\.houseofretrieversph\.org\/r\/ABC/);
  assert.match(rsvp.text, /Wiltlover Café, Pasay/);
  assert.match(rsvpConfirmed({ name: "Ana", status: "waitlist", passUrl: "x", event: { title: "T", date: "2026-10-17", venue: "V", city: "C" } }).subject, /waitlist/);
});

test("editable welcome emails: HOR's wording with variables, safely filled", async () => {
  const { renderTemplate, unknownVariables } = await import("./emailTemplates.mjs");
  const mail = renderTemplate("member-welcome", { subject: "Hi {{ first_name }}!", heading: "Welcome, {{full_name}}", message: "Your number: **{{member_no}}**\nwith {{furbaby_name}}\n\nSecond paragraph" }, { name: "Ana <b>Cruz</b>", memberNo: "HOR-26-0007", furbaby: "Mochi" });
  assert.equal(mail.subject, "Hi Ana!");
  assert.match(mail.html, /<strong style="white-space:nowrap">HOR-26-0007<\/strong><br>with Mochi/);
  assert.doesNotMatch(mail.html, /<b>Cruz/);
  assert.match(mail.text, /Second paragraph/);
  assert.deepEqual(unknownVariables("member-registered", { message: "{{first_name}} {{member_no}} {{oops}}" }), ["member_no", "oops"]);
  const fallback = renderTemplate("member-registered", { heading: "  ", message: "Hello" }, { name: "Juan" });
  assert.equal(fallback.subject, "Welcome to the House, Juan! 🤎");
});

test("every kind's Join reply and welcome can be reworded; own templates fill person and event", async () => {
  const { renderTemplate, receivedKey, welcomeKey, acceptanceEmail, EDITABLE_TEMPLATES, SAMPLE_PERSON, unknownVariables } = await import("./emailTemplates.mjs");
  assert.deepEqual(["Member", "Volunteer", "Partner", "Sponsor"].map(receivedKey), ["member-registered", "received-volunteer", "received-partner", "received-sponsor"]);
  for (const key of ["received-volunteer", "received-partner", "received-sponsor", "volunteer-welcome", "rsvp-confirmed"]) assert.ok(EDITABLE_TEMPLATES[key], key);
  const partner = applicationReceived({ name: "Ana Reyes", kind: "Partner", organization: "Pawsome Pet Shop", custom: { subject: "Hello {{organization}}", heading: "Hi {{first_name}}", message: "We got it." } });
  assert.equal(partner.subject, "Hello Pawsome Pet Shop");
  assert.equal(welcomeKey("Volunteer"), "volunteer-welcome");
  assert.match(welcomeMember({ name: "Ben", kind: "Volunteer", memberNo: "HORV-26-0003" }).text, /volunteer number is HORV-26-0003/);
  const accepted = acceptanceEmail({ person: { name: "Ana Reyes", kind: "Sponsor", organization: "Pawsome", memberNo: "HOR-NVTL-26-0001" }, custom: { subject: "Welcome, {{organization}}", heading: "Thanks, {{first_name}}", message: "You're a {{role}}: {{member_no}}" } });
  assert.equal(accepted.subject, "Welcome, Pawsome");
  assert.match(accepted.text, /You're a sponsor: HOR-NVTL-26-0001/);
  const ev = renderTemplate("custom:event", { subject: "Ready for {{event_title}}?", heading: "See you, {{first_name}}", message: "At {{event_venue}}" }, SAMPLE_PERSON, { button: { label: "Open my pass", href: "https://x.test/r/1" } });
  assert.equal(ev.subject, "Ready for Bedazzle Barkdate?");
  assert.match(ev.text, /At Wiltlover Café, Pasay/);
  assert.match(ev.html, /x\.test\/r\/1/);
  assert.deepEqual(unknownVariables("custom:event", { message: "{{member_no}}" }), ["member_no"]);
  const own = rsvpConfirmed({ name: "Ana", status: "confirmed", passUrl: "p", ref: "custom:event", custom: { subject: "Own {{event_title}}", heading: "H", message: "M" }, event: SAMPLE_PERSON.event });
  assert.equal(own.subject, "Own Bedazzle Barkdate");
});

test("paid events: spot held, then the pass with QR and the matched payment, or a request for a new receipt", async () => {
  const { spotHeld, receiptRejected, passQrImage } = await import("./emailTemplates.mjs");
  const event = { title: "Bedazzle Barkdate", date: "2026-10-17", startTime: "13:00", endTime: "16:00", venue: "Wiltlover Café", city: "Pasay", isCharity: false, onsitePayment: true };
  const held = spotHeld({ name: "Ana Reyes", event, passUrl: "https://x.test/r/ABC", ticket: "Human + 1 · ₱795" });
  assert.equal(held.subject, "Your spot is held: Bedazzle Barkdate");
  assert.match(held.text, /non-refundable/);
  assert.match(held.text, /On-site payment.*regular rate/);
  assert.doesNotMatch(held.text, /fundraising event/);
  assert.match(held.text, /approved payment methods/);
  assert.doesNotMatch(held.text, /GCash, Maya, GoTyme or QR Ph/);
  assert.match(held.html, /Pay and upload proof/);
  const pass = rsvpConfirmed({ name: "Ana", status: "confirmed", passUrl: "https://x.test/r/7KQ2MPX4RT", code: "7KQ2MPX4RT", paidLine: "GCash · Ref 1012 · ₱795", event });
  assert.match(pass.html, /api\/pass-qr\/7KQ2MPX4RT/);
  assert.match(pass.text, /We matched your payment \(GCash · Ref 1012 · ₱795\)/);
  assert.match(pass.text, /Code 7KQ2M PX4RT/);
  const no = receiptRejected({ name: "Ana", event, passUrl: "p", reason: "Can't <read> it" });
  assert.doesNotMatch(no.html, /<read>/);
  assert.match(no.text, /Your spot is still held/);
  assert.match(spotHeld({ name: "Ana Reyes", event: { ...event, isCharity: true, onsitePayment: false }, passUrl: "p", ticket: "Regular · ₱995" }).text, /fundraising event/);
  assert.match(spotHeld({ name: "Ana Reyes", event, passUrl: "p", deadline: "Sat, Oct 18 · 1:00 PM" }).text, /by Sat, Oct 18/);
  assert.equal(passQrImage("7KQ2MPX4RT").caption, "Code 7KQ2M PX4RT");
});

test("a changed ticket gets its own payment request, naming the new ticket and replacing the old one", async () => {
  const { spotHeld } = await import("./emailTemplates.mjs");
  const event = { title: "Bedazzle Barkdate", date: "2026-10-17", venue: "Wiltlover Café", city: "Pasay" };
  const mail = spotHeld({ name: "Ana Reyes", event, passUrl: "p", ticket: "Regular · ₱1,950", deadline: "Sat, Oct 18 · 1:00 PM", updated: true });
  assert.equal(mail.subject, "Your ticket was updated: Bedazzle Barkdate");
  assert.match(mail.text, /updated your RSVP to Regular · ₱1,950/);
  assert.match(mail.text, /replaces the payment details we sent before/);
  assert.match(mail.text, /by Sat, Oct 18/);
  assert.doesNotMatch(mail.text, /ran out/);
});

test("reminder heading names the furbabies when there are any, and nothing dangles when there aren't", () => {
  const event = { title: "Golden Beginning", date: "2026-11-30", startTime: "15:00", venue: "Novotel", city: "Quezon City" };
  const heading = (furbaby, custom = null) => eventReminder({ name: "Sheryl Luteria", furbaby, event, passUrl: "#", code: "7KQ2MPX4RT", custom }).html.match(/See you soon, [^<]*/)?.[0];
  assert.equal(heading("Kaido"), "See you soon, Sheryl &amp; Kaido.");
  assert.equal(heading("Kaido, Mochi"), "See you soon, Sheryl, Kaido &amp; Mochi.");
  assert.equal(heading(""), "See you soon, Sheryl.");
  const own = { heading: "See you soon, {{first_name}} & {{furbaby_name}}!" };
  assert.equal(heading("", own), "See you soon, Sheryl!");
  assert.equal(heading("Kaido and Mochi", own), "See you soon, Sheryl &amp; Kaido and Mochi!");
  const msg = (furbaby) => eventReminder({ name: "Sheryl", furbaby, event, passUrl: "#", custom: { message: "Bring water for {{furbaby_name}}. Come with {{furbaby_name}} early." } }).text;
  assert.match(msg("Kaido"), /Bring water for Kaido\. Come with Kaido early\./);
  assert.match(msg(""), /Bring water for \. Come early\./);
  assert.deepEqual(unknownVariables("event-reminder", { heading: "{{name_with_furbaby}} {{furbaby_name}} {{furbaby}}" }), ["furbaby"]);
});

test("left-aligned wording keeps the house frame centred", () => {
  const event = { title: "Golden Beginning", date: "2026-11-30", startTime: "15:00", venue: "Novotel", city: "Quezon City" };
  const left = eventReminder({ name: "Sheryl", event, passUrl: "#", code: "7KQ2MPX4RT", custom: { align: "left", message: "Hi\n• one" } }).html;
  assert.match(left, /<h1 class="em-h1" style="[^"]*text-align:left/);
  assert.match(left, /<p class="em-p" style="[^"]*text-align:left">Hi<br>• one<\/p>/);
  assert.match(left, /<td align="center"><img|<td align="center">\s*<img/);
  const centre = eventReminder({ name: "Sheryl", event, passUrl: "#", custom: { align: "center", message: "Hi" } }).html;
  assert.match(centre, /<h1 class="em-h1" style="[^"]*text-align:center/);
});

test("reminders default to left-aligned text, and right works too", () => {
  const event = { title: "Golden Beginning", date: "2026-11-30", startTime: "15:00", venue: "Novotel", city: "Quezon City" };
  const h1 = (custom) => eventReminder({ name: "Sheryl", event, passUrl: "#", custom }).html.match(/<h1 class="em-h1" style="[^"]*text-align:(\w+)/)[1];
  assert.equal(h1(null), "left");
  assert.equal(h1({ align: null }), "left");
  assert.equal(h1({ align: "right" }), "right");
  assert.equal(h1({ align: "center" }), "center");
  assert.equal(rsvpConfirmed({ name: "Sheryl", event, status: "confirmed", passUrl: "#" }).html.match(/<h1 class="em-h1" style="[^"]*text-align:(\w+)/)[1], "center");
});
