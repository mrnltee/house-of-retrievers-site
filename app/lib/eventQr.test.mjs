import test from "node:test";
import assert from "node:assert/strict";
import jsQR from "jsqr";
import sharp from "sharp";
import { cleanEventSlug, eventNoticeAddress, eventNoticeKind, eventQrFilename, eventQrPath, eventQrSnippet, shortEventLink } from "./eventQr.mjs";
import { eventNotice } from "./emailTemplates.mjs";
import { eventQrPng, eventQrSvg } from "./eventQrRender.js";

test("event slugs are checked before they become a picture", () => {
  assert.equal(cleanEventSlug("Golden-Beginning-2026"), "golden-beginning-2026");
  assert.equal(cleanEventSlug("../admin"), "");
  assert.equal(cleanEventSlug("a b"), "");
  assert.equal(cleanEventSlug("-x"), "");
  assert.equal(cleanEventSlug("x".repeat(121)), "");
});

test("QR picture addresses and file names", () => {
  assert.equal(eventQrPath("walk"), "/api/event-qr/walk");
  assert.equal(eventQrPath("walk", { label: false, absolute: true }), "https://events.houseofretrieversph.org/api/event-qr/walk?label=0");
  assert.equal(eventQrPath("walk", { format: "svg", download: true }), "/api/event-qr/walk?format=svg&download=1");
  assert.equal(eventQrPath("../x"), "");
  assert.equal(eventQrFilename("walk"), "hor-event-qr-walk.png");
  assert.equal(eventQrFilename("walk", "svg"), "hor-event-qr-walk.svg");
  assert.equal(shortEventLink("walk"), "events.houseofretrieversph.org/walk");
});

test("Copy for email puts the QR with the link under it", () => {
  const { html, text } = eventQrSnippet({ slug: "walk", title: "Pack <Walk>" });
  assert.match(html, /<img src="https:\/\/events\.houseofretrieversph\.org\/api\/event-qr\/walk\?label=0"/);
  assert.ok(html.indexOf("<img") < html.indexOf(">events.houseofretrieversph.org/walk</a>"));
  assert.match(html, /Pack &lt;Walk&gt;/);
  assert.equal(text, "Pack <Walk>\nScan the QR code or open https://events.houseofretrieversph.org/walk");
});

test("who gets the notice, and which one", () => {
  assert.equal(eventNoticeAddress({}), "houseofretrieversph@gmail.com");
  assert.equal(eventNoticeAddress({ EVENT_NOTIFY_TO: "team@example.org" }), "team@example.org");
  assert.equal(eventNoticeAddress({ EVENT_NOTIFY_TO: "off" }), "");
  assert.equal(eventNoticeKind({ created: true, status: "draft" }), "created");
  assert.equal(eventNoticeKind({ created: true, status: "published" }), "created-live");
  assert.equal(eventNoticeKind({ status: "published" }), "live");
  assert.equal(eventNoticeKind({ status: "published", alreadyLive: true }), "");
  assert.equal(eventNoticeKind({ status: null }), "");
});

test("the notice shows the QR, then the link under it", () => {
  const event = { title: "Pack Walk", date: "2026-12-20", startTime: "08:00", venue: "BGC", city: "Taguig" };
  const mail = eventNotice({ kind: "created", event, by: "Nelly", qrSrc: "https://events.houseofretrieversph.org/api/event-qr/walk?label=0", eventLink: "https://events.houseofretrieversph.org/walk", adminLink: "https://admin.houseofretrieversph.org/events/1" });
  assert.equal(mail.subject, "New event created: Pack Walk");
  assert.match(mail.html, /draft/);
  assert.ok(mail.html.indexOf("api/event-qr/walk") < mail.html.indexOf(">events.houseofretrieversph.org/walk</a>"));
  assert.match(mail.text, /events\.houseofretrieversph\.org\/walk/);
  assert.match(mail.text, /by Nelly/);
  assert.equal(eventNotice({ kind: "live", event, qrSrc: "x", eventLink: "y", adminLink: "z" }).subject, "Event published: Pack Walk");
});

test("the QR picture scans to the event page", async () => {
  assert.throws(() => eventQrSvg("../x"));
  assert.match(eventQrSvg("walk"), /<title>events\.houseofretrieversph\.org\/walk<\/title>/);
  const png = await eventQrPng("golden-beginning-2026", { label: true, width: 600 });
  const { data, info } = await sharp(png).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const code = jsQR(new Uint8ClampedArray(data), info.width, info.height);
  assert.equal(code?.data, "https://events.houseofretrieversph.org/golden-beginning-2026");
});

test("the notice sent by hand says who sent it and whether it's live", () => {
  const event = { title: "Pack Walk", date: "2026-12-20" };
  const draft = eventNotice({ kind: "share", live: false, event, by: "Nelly", qrSrc: "q", eventLink: "https://events.houseofretrieversph.org/walk", adminLink: "a" });
  assert.equal(draft.subject, "QR code and link: Pack Walk");
  assert.match(draft.text, /Nelly sent this from the admin/);
  assert.match(draft.text, /draft/);
  assert.doesNotMatch(eventNotice({ kind: "share", live: true, event, qrSrc: "q", eventLink: "l", adminLink: "a" }).text, /draft/);
});
