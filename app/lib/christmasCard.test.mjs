import { test } from "node:test";
import assert from "node:assert/strict";
import { CARDS_PER_CALL, FOOTER, MESSAGE, SUBJECT, cardsFor, christmasEmail, christmasGreeting, christmasList, readCards } from "./christmasCard.mjs";

const person = (over) => ({ id: "p1", kind: "Member", name: "Juan dela Cruz", email: "juan@example.com", membership: "active", furbaby_name: "Mochi", ...over });
const signup = (over) => ({ id: "r1", name: "Juan dela Cruz", email: "juan@example.com", furbaby_name: "Mochi", status: "confirmed", fee_status: "paid", fee_required: true, event_title: "Pack walk", event_date: "2026-11-01", ...over });

test("greets by first name and furbabies, and never with a blank", () => {
  const g = (name, ...furbabies) => christmasGreeting([{ name, furbabies }]);
  assert.equal(g("Juan dela Cruz", "Mochi"), "Dear Mochi, Juan, & PAWmily,");
  assert.equal(g("Juan", "Khalee", "Audrey"), "Dear Khalee, Audrey, Juan, & PAWmily,");
  assert.equal(g(" JUAN  CRUZ ", "", "MOCHI"), "Dear Mochi, Juan, & PAWmily,");
  assert.equal(g("JP Santos"), "Dear JP & PAWmily,");
  assert.equal(g("Ma. teresa Reyes"), "Dear Ma. Teresa & PAWmily,");
  assert.equal(g("Lolo Ben Cruz", "Pao"), "Dear Pao, Lolo Ben, & PAWmily,");
  assert.equal(g("Tita"), "Dear Tita & PAWmily,");
  assert.equal(g("", "Mochi"), "Dear Mochi & PAWmily,");
  assert.equal(christmasGreeting(), "Dear friend,");
});

test("one row per person across events and People; different names on one email stay apart", () => {
  const list = christmasList({
    people: [person()],
    registrations: [signup(), signup({ id: "r2", email: "JUAN@example.com ", name: "juan  Dela Cruz", furbaby_name: "Mochi & Fudge" }), signup({ id: "r3", name: "Maria Cruz", furbaby_name: "" })],
  });
  assert.equal(list.length, 2);
  const [juan, maria] = list;
  assert.deepEqual(juan.furbabies, ["Mochi", "Fudge"]);
  assert.deepEqual(juan.refs, ["person:p1", "registration:r1", "registration:r2"]);
  assert.equal(juan.events.length, 2);
  assert.equal(juan.shared, 2);
  assert.match(juan.label, /^Member/);
  assert.equal(maria.label, "");
});

test("a furbaby over the rainbow bridge is never named, even when an RSVP names them", () => {
  const list = christmasList({ people: [person({ furbaby_name: "Khalee, Audrey", furbaby_rainbow: [true, false] })], registrations: [signup({ name: "Maria", furbaby_name: "khalee" })] });
  assert.deepEqual(list.map((p) => p.furbabies), [["Audrey"], []]);
});

test("who starts ticked: not people who left, or whose sign-ups never went through", () => {
  const ready = (input) => christmasList(input)[0].ready;
  assert.equal(ready({ registrations: [signup()] }), true);
  assert.equal(ready({ registrations: [signup({ status: "cancelled" })] }), false);
  assert.equal(ready({ registrations: [signup({ fee_status: "waiting" })] }), false);
  assert.equal(ready({ registrations: [signup({ fee_status: "waiting", checked_in_at: "2026-11-01" })] }), true);
  assert.equal(ready({ people: [person({ membership: "left" })], registrations: [signup()] }), false);
  assert.equal(ready({ people: [person({ kind: "Partner", membership: null })] }), true);
  assert.equal(ready({ registrations: [signup({ email: "none" })] }), false);
});

test("a shared email gets one card together, or one each", () => {
  const list = christmasList({ registrations: [signup(), signup({ id: "r2", name: "Maria Cruz", furbaby_name: "Mochi, Pao" }), signup({ id: "r3", name: "Ben", email: "ben@example.com", furbaby_name: "" })] });
  const together = cardsFor(list);
  assert.equal(together.length, 2);
  assert.equal(together.find((c) => c.id === "juan@example.com").greeting, "Dear Mochi, Pao, Juan, Maria, & PAWmily,");
  const apart = cardsFor(list, new Set(["juan@example.com"]));
  assert.deepEqual(apart.map((c) => c.greeting), ["Dear Ben & PAWmily,", "Dear Mochi, Juan, & PAWmily,", "Dear Mochi, Pao, Maria, & PAWmily,"]);
});

test("posted cards are checked before anything is sent", () => {
  const ok = { id: "a", keys: ["a|b", "a|b"], greeting: " Dear  Juan, ", message: "Hi" };
  assert.deepEqual(readCards([ok]).cards, [{ id: "a", keys: ["a|b"], subject: SUBJECT, greeting: "Dear Juan,", message: "Hi", footer: FOOTER }], "no subject or footer sent: the standard ones");
  assert.equal(readCards([{ ...ok, subject: " Merry\r\nChristmas " }]).cards[0].subject, "Merry Christmas", "a subject is one line");
  for (const bad of [null, [], [{ ...ok, keys: [] }], [{ ...ok, footer: " " }], [{ ...ok, footer: "[Here](javascript:alert(1))" }], [{ ...ok, footer: "x".repeat(601) }], [{ ...ok, subject: " " }], [{ ...ok, subject: "x".repeat(151) }], [{ ...ok, greeting: " " }], [{ ...ok, message: "" }], [{ ...ok, greeting: "x".repeat(241) }], Array(CARDS_PER_CALL + 1).fill(ok)]) assert.ok(readCards(bad).error);
});

test("the email escapes what people typed and has no empty placeholders", () => {
  const mail = christmasEmail({ greeting: "Dear <b>Juan</b>,", message: "One & two\n\nThree" });
  assert.ok(!mail.html.includes("<b>Juan"));
  assert.ok(mail.html.includes("One &amp; two</p>") && mail.html.includes("Three</p>"));
  assert.ok(!/undefined|null|\{\{/.test(mail.html + mail.text));
  assert.ok(christmasEmail().text.includes(MESSAGE));
  assert.equal(christmasEmail().subject, SUBJECT);
  const own = christmasEmail({ subject: "Salamat & Merry Christmas" });
  assert.ok(own.subject === "Salamat & Merry Christmas" && own.html.includes("<title>Salamat &amp; Merry Christmas</title>"));
  assert.match(mail.html, /src="https:\/\/www\.houseofretrieversph\.org\/email\/christmas-2026\.jpg"/);
});

test("the footer keeps bold, italics and links, and escapes the rest", () => {
  const standard = christmasEmail();
  assert.ok(standard.html.includes("<strong>The House of Retrievers’ Society, Inc.</strong>") && standard.html.includes('href="https://www.instagram.com/houseofretrieversph/"'));
  assert.ok(!/\*\*|\]\(/.test(standard.html + standard.text), "no markup left showing");
  const own = christmasEmail({ footer: "**Shey** & <i>team</i>" }).html;
  assert.ok(own.includes("<strong>Shey</strong> &amp; &lt;i&gt;team&lt;/i&gt;"));
});
