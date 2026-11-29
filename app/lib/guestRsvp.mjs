/**
 * Guest tracker → RSVP list (owner, 2026-11-17). Pure rules, tested in guestRsvp.test.mjs; the database side
 * is guestRsvpStore.js.
 */

/** Which complimentary type a guest gets: VIP for guests of honor, celebrities, corporate sponsors and VIP furparents, else Guest. */
const VIP_CATEGORIES = new Set(["politician", "celebrity", "vip", "corporate"]);
export function compTypeForGuest(guest = {}) {
  if (guest.category === "organizer") return "organizer";
  if (VIP_CATEGORIES.has(guest.category)) return "vip";
  if (/^\s*vip\b/i.test(String(guest.specification || ""))) return "vip";
  return "guest";
}

/** "  Dr.  Paolo   LIM " → "dr. paolo lim": how names are compared for duplicates (case and spacing ignored). */
export const nameKey = (name) => String(name || "").trim().replace(/\s+/g, " ").toLowerCase();

/**
 * What a reply change does to the RSVP list. `linked` is the registration the tracker knows about (or null),
 * `made` whether the tracker created it, `sameName` an active registration at the event with the same name.
 * Returns { op: "none" | "link" | "create" | "restore" | "cancel", id? }.
 */
export function rsvpChange({ reply, linked = null, made = false, sameName = null }) {
  const active = (r) => r && !r.deleted_at && r.status !== "cancelled";
  if (reply === "yes") {
    if (active(linked)) return { op: "none", id: linked.id };
    if (sameName) return { op: "link", id: sameName.id };
    if (linked && made && !linked.deleted_at && linked.status === "cancelled") return { op: "restore", id: linked.id };
    return { op: "create" };
  }
  // No reply yet / Can't make it: only an RSVP the tracker made, not yet checked in, is cancelled again.
  if (active(linked) && made && !linked.checked_in_at) return { op: "cancel", id: linked.id };
  return { op: "none" };
}

const emailKey = (email) => String(email || "").trim().toLowerCase();

/**
 * Which registration on the event's RSVP list is this guest (owner, 2026-11-29)? `regs` are the event's active
 * registrations, `taken` the ids already linked to other guests. In order: the registration the tracker linked;
 * one with the same name (case and spacing ignored); one with the guest's email, only when exactly one active
 * registration has it (a household email can register several people). Returns { by: "linked" | "name" |
 * "email" | "none", reg }.
 */
export function rsvpMatch(guest = {}, regs = [], taken = new Set()) {
  const free = regs.filter((r) => !taken.has(r.id));
  if (guest.rsvp_id && guest.on_rsvps) {
    const reg = regs.find((r) => r.id === guest.rsvp_id);
    if (reg) return { by: "linked", reg };
  }
  const name = nameKey(guest.name);
  const byName = name && free.find((r) => nameKey(r.name) === name);
  if (byName) return { by: "name", reg: byName };
  const email = emailKey(guest.email);
  const byEmail = email ? free.filter((r) => emailKey(r.email) === email) : [];
  if (byEmail.length === 1) return { by: "email", reg: byEmail[0] };
  return { by: "none", reg: null };
}
