import { sql } from "./db";
import { christmasList } from "./christmasCard.mjs";
import { hasEnded } from "./eventTime.mjs";
import { refreshSends } from "./letterSendsStore";

/**
 * Everyone who could get the Christmas card, read live: all People records and every sign-up (not deleted) for an
 * event that has ended. `sent` is their latest card that wasn't refused, including one sent as an ordinary letter
 * named "Christmas 2026" (its key holds the same words), so nobody gets it twice.
 */
export async function loadChristmasList({ refresh = false } = {}) {
  const [people, signups] = await Promise.all([
    sql("SELECT id, kind, name, email, membership, member_year, member_no, furbaby_name, furbaby_rainbow FROM people"),
    sql(
      `SELECT r.id, r.name, r.email, r.furbaby_name, r.status, r.fee_status, r.checked_in_at,
              e.title AS event_title, e.date AS event_date, e.start_time, e.end_time, e.all_day, e.fee_required
         FROM registrations r JOIN events e ON e.id = r.event_id
        WHERE r.deleted_at IS NULL ORDER BY e.date DESC, r.created_at`,
    ),
  ]);
  const registrations = signups.filter((r) => hasEnded({ date: r.event_date, startTime: r.start_time, endTime: r.end_time, allDay: r.all_day }));
  const list = christmasList({ people, registrations });
  const query = "SELECT ref, status, sent_at FROM letter_sends WHERE letter_key LIKE '%christmas-2026%' AND status NOT IN ('failed', 'bounced') ORDER BY sent_at";
  let sends = await sql(query);
  if (refresh && sends.length) {
    await refreshSends([...new Set(sends.map((s) => s.ref))]);
    sends = await sql(query);
  }
  const sentTo = new Map(sends.map((s) => [s.ref, { status: s.status, at: new Date(s.sent_at).toISOString() }]));
  return list.map((p) => ({ ...p, sent: p.refs.map((ref) => sentTo.get(ref)).find(Boolean) || null }));
}
