"use server";

import { createHash } from "node:crypto";
import { actionAdmin, Forbidden } from "../lib/admin/guard";
import { can } from "../lib/admin/roles.mjs";
import { logActivity } from "../lib/admin/log";
import { emailReady, sendEmail } from "../lib/email";
import { logSend } from "../lib/letterSendsStore";
import { CHRISTMAS_KEY, CHRISTMAS_RIGHTS, christmasEmail, readCards } from "../lib/christmasCard.mjs";
import { loadChristmasList } from "../lib/christmasCardStore";

const pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function cardAdmin() {
  const admin = await actionAdmin("letters:edit");
  if (!CHRISTMAS_RIGHTS.every((right) => can(admin, right))) throw new Forbidden("Your role can't do that.");
  if (!emailReady()) throw new Forbidden("Email isn't set up here, so nothing was sent.");
  return admin;
}

/**
 * Sends one lot of cards (CARDS_PER_CALL at most; the page calls again for the next lot). The page says who
 * (`keys`) and the wording; the address always comes from the database, and anyone who already has the card is
 * skipped. Returns { sent: [card id], failed: [{ id, reason }], stopped } — `stopped` once Resend's limit is reached.
 */
export async function sendChristmasCards(input, copyHor = true) {
  let admin;
  try { admin = await cardAdmin(); } catch (error) { if (error instanceof Forbidden) return { error: error.message }; throw error; }
  // Staging has a copy of the live list: a send there would reach real people without the live page knowing.
  if (process.env.VERCEL_ENV === "preview") return { error: "This is the staging copy, so nothing was sent. Send the cards from the live admin." };
  const { cards, error } = readCards(input);
  if (error) return { error };
  const byKey = new Map((await loadChristmasList()).map((p) => [p.key, p]));
  const sent = [];
  const failed = [];
  for (const card of cards) {
    const people = card.keys.map((key) => byKey.get(key)).filter(Boolean);
    const to = people[0]?.email;
    if (people.length !== card.keys.length || !to || people.some((p) => p.email !== to)) { failed.push({ id: card.id, reason: "Their record changed. Reload the page and try again." }); continue; }
    if (people.some((p) => p.sent)) { failed.push({ id: card.id, reason: "Already has the card." }); continue; }
    // The same people at the same address give the same key, so a retry within 24 hours can't send twice.
    const once = createHash("sha256").update([to, ...people.map((p) => p.key).sort()].join("\n")).digest("hex");
    const result = await sendEmail({ to, ...christmasEmail(card), horCopy: copyHor !== false, idempotencyKey: `${CHRISTMAS_KEY}/${once}` });
    if (!result.ok && /quota/i.test(result.error || "")) return { sent, failed, stopped: true };
    for (const p of people) {
      await logSend({ ref: p.refs[0], letterKey: CHRISTMAS_KEY, to, result, by: admin.email });
      if (result.ok) {
        p.sent = { status: "sent" };
        await logActivity(admin.email, "christmas.send", p.name, { to, ...(p.personId ? { personId: p.personId } : {}) });
      }
    }
    if (result.ok) sent.push(card.id);
    else failed.push({ id: card.id, reason: result.error || "Didn't go through." });
    await pause(350); // Resend allows a few requests a second
  }
  return { sent, failed };
}

/** The card as it stands in the window, sent only to the admin who pressed the button. */
export async function testChristmasCard(input) {
  let admin;
  try { admin = await cardAdmin(); } catch (error) { if (error instanceof Forbidden) return { error: error.message }; throw error; }
  const { cards, error } = readCards([input]);
  if (error) return { error };
  const mail = christmasEmail(cards[0]);
  const result = await sendEmail({ to: admin.email, ...mail, subject: `[Test] ${mail.subject}`, horCopy: false, idempotencyKey: `${CHRISTMAS_KEY}/test/${Date.now()}` });
  return result.ok ? { ok: `Test sent to ${admin.email}.` } : { error: result.error || "The test didn't go through." };
}
