"use client";

import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { CARDS_PER_CALL, CARD_LIMITS, FOOTER, MESSAGE, SUBJECT, cardsFor, christmasEmail } from "../../../../lib/christmasCard.mjs";
import { EMAIL_LIMITS } from "../../../../lib/emailUsage.mjs";
import { statusHint, statusLabel, statusTone } from "../../../../lib/letterSends.mjs";
import { sendChristmasCards, testChristmasCard } from "../../../christmasActions";
import Icon from "../../../../components/Icon";
import ConfirmButton from "../../ConfirmButton";

const day = (iso) => new Intl.DateTimeFormat("en-PH", { month: "short", day: "numeric", timeZone: "Asia/Manila" }).format(new Date(iso));
const plural = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
const and = (names) => (names.length <= 1 ? names.join("") : `${names.slice(0, -1).join(", ")} and ${names.at(-1)}`);
const TONE = { Came: "good", Registered: "", Cancelled: "", Waitlist: "", "Not paid": "" };

const FILTERS = [
  ["all", "Everyone", () => true],
  ["guests", "Event sign-ups only", (p) => !p.label],
  ["people", "On People", (p) => Boolean(p.label)],
  ["shared", "Shared emails", (p) => p.shared > 1],
  ["sent", "Card sent", (p) => Boolean(p.sent)],
  ["none", "No email", (p) => !p.email],
];
const text = (a, b) => (!a ? (b ? 1 : 0) : !b ? -1 : a.localeCompare(b, "en", { sensitivity: "base" }));
const SORTS = {
  name: ["Name A–Z", (a, b) => text(a.name, b.name)],
  furbaby: ["Furbaby A–Z", (a, b) => text(a.furbabies[0], b.furbabies[0])],
  email: ["Email A–Z", (a, b) => text(a.email, b.email)],
  event: ["Latest event first", (a, b) => text(b.events[0]?.date, a.events[0]?.date)],
};

/**
 * The card's recipients as one table: search, filter, sort, tick. People sharing an email get one card together or
 * one each; every card's subject, greeting and message can be changed, and the footer for all of them. Changes stay on this page until they're sent.
 */
export default function ChristmasList({ people, base, ready, copyTo, usage }) {
  const router = useRouter();
  const [q, setQ] = useState("");
  const [filter, setFilter] = useState("all");
  const [event, setEvent] = useState("");
  const [sort, setSort] = useState("name");
  const [ticked, setTicked] = useState(() => new Set(people.filter((p) => p.ready).map((p) => p.key)));
  const [separate, setSeparate] = useState(() => new Set());
  const [edits, setEdits] = useState({});
  const [footer, setFooter] = useState(FOOTER);
  const [copyHor, setCopyHor] = useState(true);
  const [open, setOpen] = useState("");
  const [progress, setProgress] = useState(null);
  const [result, setResult] = useState(null);
  const stop = useRef(false);

  const can = (p) => Boolean(p.email) && !p.sent;
  const picked = people.filter((p) => can(p) && ticked.has(p.key));
  const withEdit = (card) => ({ ...card, subject: SUBJECT, message: MESSAGE, footer, ...edits[card.id], edited: Boolean(edits[card.id]) });
  const cards = cardsFor(picked, separate).map(withEdit);
  // The card a row is on: with the others ticked at that email, or on its own when it isn't ticked.
  const cardOf = (p) => cards.find((c) => c.people.some((x) => x.key === p.key)) || withEdit(cardsFor([p], new Set([p.email]))[0]);
  const sharedEmails = [...new Set(people.filter((p) => p.shared > 1 && can(p)).map((p) => p.email))];

  const events = useMemo(() => {
    const seen = new Map();
    for (const p of people) for (const key of new Set(p.events.map((e) => `${e.date}|${e.title}`))) seen.set(key, (seen.get(key) || 0) + 1);
    return [...seen].sort(([a], [b]) => b.localeCompare(a));
  }, [people]);
  const words = q.toLowerCase().split(/\s+/).filter(Boolean);
  const rows = people
    .filter(FILTERS.find(([key]) => key === filter)[2])
    .filter((p) => !event || p.events.some((e) => `${e.date}|${e.title}` === event))
    .filter((p) => { const found = [p.name, p.email, p.label, ...p.furbabies, ...p.events.map((e) => e.title)].join(" ").toLowerCase(); return words.every((w) => found.includes(w)); })
    .sort((a, b) => SORTS[sort][1](a, b) || text(a.name, b.name));
  const tickable = rows.filter(can);
  const allTicked = tickable.length > 0 && tickable.every((p) => ticked.has(p.key));

  const edited = cards.some((c) => c.edited);
  const unsent = edited || (footer !== FOOTER && cards.length > 0);
  const ownSubjects = cards.filter((c) => c.subject !== SUBJECT).length;
  const sending = Boolean(progress);
  useEffect(() => {
    if (!unsent && !sending) return undefined;
    const warn = (e) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [unsent, sending]);

  function tick(list, on) {
    setTicked((old) => { const next = new Set(old); for (const p of list) if (on) next.add(p.key); else next.delete(p.key); return next; });
  }
  function split(email, on) {
    setSeparate((old) => { const next = new Set(old); if (on) next.add(email); else next.delete(email); return next; });
  }

  // Started with setTimeout, outside the form action: React holds an action's updates back until it ends, which hid the progress.
  async function sendAll() {
    stop.current = false;
    setResult(null);
    const done = { sent: 0, failed: [], note: "" };
    for (let i = 0; i < cards.length && !stop.current; i += CARDS_PER_CALL) {
      setProgress({ at: i, of: cards.length });
      const lot = cards.slice(i, i + CARDS_PER_CALL);
      let r;
      try { r = await sendChristmasCards(lot.map((c) => ({ id: c.id, keys: c.people.map((p) => p.key), subject: c.subject, greeting: c.greeting, message: c.message, footer: c.footer })), copyHor); }
      catch { r = { error: "The connection dropped. Anyone who already got the card is marked below; press Send for the rest." }; }
      if (r.error) { done.note = r.error; break; }
      done.sent += r.sent.length;
      done.failed.push(...r.failed.map((f) => ({ ...f, who: and(lot.find((c) => c.id === f.id)?.people.map((p) => p.name) || []) })));
      if (r.stopped) { done.note = "That's all Resend will send today. The rest are still ticked: come back after 8:00 AM Manila time and press Send again."; break; }
    }
    if (stop.current) done.note = "Stopped. The rest are still ticked.";
    setProgress(null);
    setResult(done);
    router.refresh();
  }

  const emails = cards.length * (copyHor && copyTo ? 2 : 1);
  // What Resend still takes today; a paid plan has no daily limit.
  const left = usage ? usage.day.left ?? Infinity : EMAIL_LIMITS.day;
  const until = `before ${usage?.resets || "8:00 AM"}`;
  const openPerson = people.find((p) => p.key === open);

  return (
    <div className="xmas">
      <p className="small muted">
        {plural(people.length, "person", "people")} at {plural(new Set(people.map((p) => p.email).filter(Boolean)).size, "email address", "email addresses")}. People who left, and sign-ups that were cancelled, waitlisted or never paid, start unticked.
      </p>

      <div className="tabs small-tabs" role="group" aria-label="Show">
        {FILTERS.map(([key, label, test]) => {
          const n = people.filter(test).length;
          return n || key === "all" ? <button key={key} type="button" data-confirm="not-needed-read-only" aria-pressed={filter === key} onClick={() => setFilter(key)}>{label} · {n}</button> : null;
        })}
      </div>

      <div className="tracker-tools">
        <label className="tracker-search"><span className="sr-only">Search</span><input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search name, furbaby or email…" autoComplete="off" /></label>
        {events.length > 1 && (
          <label className="tracker-sort"><span className="sr-only">Event</span>
            <select value={event} onChange={(e) => setEvent(e.target.value)}>
              <option value="">All past events</option>
              {events.map(([key, n]) => <option key={key} value={key}>{key.slice(11)} · {n}</option>)}
            </select>
          </label>
        )}
        <label className="tracker-sort"><span className="sr-only">Sort</span>
          <select value={sort} onChange={(e) => setSort(e.target.value)}>{Object.entries(SORTS).map(([key, [label]]) => <option key={key} value={key}>{label}</option>)}</select>
        </label>
        <p className="small muted tracker-shown" aria-live="polite">{rows.length !== people.length ? `Showing ${rows.length} of ${people.length}.` : ""}</p>
      </div>

      {sharedEmails.length > 0 && (
        <div className="xmas-shared">
          <p className="small"><strong>{plural(sharedEmails.length, "email is", "emails are")} shared by more than one person.</strong> Send each one a single card for everyone, or a card per person. You can also choose email by email in the table.</p>
          <div className="seg" role="group" aria-label="Every shared email">
            <button type="button" data-confirm="not-needed-read-only" disabled={sending} aria-pressed={separate.size === 0} onClick={() => setSeparate(new Set())}>One card together</button>
            <button type="button" data-confirm="not-needed-read-only" disabled={sending} aria-pressed={sharedEmails.every((e) => separate.has(e))} onClick={() => setSeparate(new Set(sharedEmails))}>One card each</button>
          </div>
        </div>
      )}

      <div className="table-wrap">
        <table className="stack-table xmas-table">
          <thead>
            <tr>
              <th className="st-pick"><input type="checkbox" aria-label="Pick everyone showing" checked={allTicked} disabled={!tickable.length || sending} onChange={(e) => tick(tickable, e.target.checked)} /></th>
              <th>Name</th><th>Furbaby</th><th>Email</th><th>Past events</th><th>Their card</th>
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 && <tr><td colSpan={6} className="empty">Nobody matches. Try fewer or different words.</td></tr>}
            {rows.map((p) => {
              const card = p.email ? cardOf(p) : null;
              const others = card?.people.filter((x) => x.key !== p.key).map((x) => x.name) || [];
              return (
                <tr key={p.key}>
                  <td className="st-pick">{can(p) && <input type="checkbox" aria-label={`Send to ${p.name}`} checked={ticked.has(p.key)} disabled={sending} onChange={(e) => tick([p], e.target.checked)} />}</td>
                  <td className="st-1"><strong>{p.personId ? <a href={`${base}/people/${p.personId}`}>{p.name}</a> : p.name}</strong>{p.label && <><br /><span className="small muted">{p.label}</span></>}</td>
                  <td className="st-2" data-label="Furbaby">{p.furbabies.length ? p.furbabies.join(", ") : <span className="muted">—</span>}</td>
                  <td className="st-3" data-label="Email">
                    {p.email || <span className="muted">No email</span>}
                    {p.shared > 1 && !p.sent && (
                      <span className="xmas-share small">Shared by {p.shared} · <button type="button" className="linkish small" data-confirm="not-needed-read-only" disabled={sending} aria-label={`${separate.has(p.email) ? "Send one card together" : "Send one card each"} to ${p.email}`} onClick={() => split(p.email, !separate.has(p.email))}>{separate.has(p.email) ? "Send together" : "Send one each"}</button></span>
                    )}
                  </td>
                  <td className="st-4" data-label="Past events">
                    {p.events.length === 0 && <span className="muted">—</span>}
                    {p.events.map((e, i) => <span key={i} className="xmas-event">{e.title} <span className={`chip ${TONE[e.status]}`}>{e.status}</span></span>)}
                  </td>
                  <td className="st-5" data-label="Their card">
                    {p.sent ? <><span className={`chip ${statusTone(p.sent.status)}`} title={statusHint(p.sent.status)}>{statusLabel(p.sent.status)}</span> <span className="small muted">{day(p.sent.at)}</span></> : card ? (
                      <>
                        <span className="xmas-greeting">{card.greeting}</span>
                        {card.edited && <span className="chip">Edited</span>}
                        {others.length > 0 && <span className="small muted xmas-with">One card with {and(others)}</span>}
                        <button type="button" className="btn ghost small" data-confirm="not-needed-read-only" disabled={sending} aria-label={`Preview and edit ${p.name}'s card`} onClick={() => setOpen(p.key)}>Preview &amp; edit</button>
                      </>
                    ) : <span className="muted">—</span>}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {result && (
        <div role="status" className={`banner ${result.sent && !result.failed.length ? "ok" : "alert"}`}>
          <strong>{result.sent ? `Sent ${plural(result.sent, "card")}.` : "No cards were sent."}</strong> {result.note}
          {result.failed.length > 0 && <ul>{result.failed.map((f) => <li key={f.id}>{f.who}: {f.reason}</li>)}</ul>}
        </div>
      )}

      <form className={`access-savebar xmas-bar${cards.length ? " has-changes" : ""}`} data-bottom-bar="" role="region" aria-label="Send the card">
        {sending ? (
          <>
            <p role="status"><strong>Sending {progress.at + 1}–{Math.min(progress.at + CARDS_PER_CALL, progress.of)} of {progress.of}…</strong> Keep this page open.</p>
            <button type="button" className="btn ghost" data-confirm="not-needed-stops-sending" onClick={() => { stop.current = true; }}>Stop after these</button>
          </>
        ) : (
          <>
            <div>
              <p aria-live="polite"><strong>{plural(cards.length, "card")}</strong> for {plural(picked.length, "person", "people")}</p>
              {copyTo && <label className="small xmas-copy"><input type="checkbox" checked={copyHor} onChange={(e) => setCopyHor(e.target.checked)} /> Copy HoR&apos;s inbox on every card</label>}
              {emails > left && <p className="small xmas-limit">That&apos;s {emails} emails{copyHor && copyTo ? ", counting the copies" : ""}. Only {left} can go out {until}, so the send stops there and the rest stay ticked.</p>}
              {!ready && <p className="small">Email isn&apos;t set up here, so nothing can be sent.</p>}
            </div>
            <ConfirmButton
              className="btn gold" disabled={!cards.length || !ready} formAction={() => { setTimeout(sendAll); }}
              title={`Send ${plural(cards.length, "Christmas card")}?`} yes={`Yes, send ${cards.length === 1 ? "it" : "them"}`}
              items={[ownSubjects ? `Subject: your own on ${plural(ownSubjects, "card")}${ownSubjects < cards.length ? `, “${SUBJECT}” on the rest` : ""}` : `Subject: ${SUBJECT}`, `${plural(cards.length, "email")} to ${plural(picked.length, "person", "people")}`, ...(edited ? [`${plural(cards.filter((c) => c.edited).length, "card")} with your own wording`] : []), ...(footer !== FOOTER ? ["Your own footer on every card"] : []), copyHor && copyTo ? `HoR's inbox is copied in on each one (${copyTo})` : "HoR's inbox isn't copied in", "Anyone who already has the card is skipped"]}
              note={`${emails > left ? `That's ${emails} emails and only ${left} can go out ${until}, so the send stops there. ` : ""}Emails can't be taken back once they're sent.`}
            >Send {plural(cards.length, "card")}</ConfirmButton>
          </>
        )}
      </form>

      {openPerson && (
        <CardDialog key={cardOf(openPerson).id} card={cardOf(openPerson)} person={openPerson} together={!separate.has(openPerson.email)} ready={ready} onFooter={setFooter}
          onSplit={(on) => split(openPerson.email, on)} onClose={() => setOpen("")}
          onEdit={(change) => setEdits((old) => { const next = { ...old }; if (change) next[cardOf(openPerson).id] = change; else delete next[cardOf(openPerson).id]; return next; })} />
      )}
    </div>
  );
}

/** One card: its wording beside the email as it will arrive. Changes are kept as they're typed. */
function CardDialog({ card, person, together, ready, onSplit, onEdit, onFooter, onClose }) {
  const dialog = useRef(null);
  const [test, setTest] = useState(null);
  useEffect(() => { if (!dialog.current.open) dialog.current.showModal(); }, []);
  const change = (field, value) => onEdit({ subject: card.subject, greeting: card.greeting, message: card.message, [field]: value });
  // The picture comes from this site, so it shows before the card is live on the public one.
  const html = christmasEmail({ subject: card.subject, greeting: card.greeting, message: card.message, footer: card.footer, imageUrl: "/email/christmas-2026.jpg" }).html;
  const names = card.people.map((p) => p.name);
  async function sendTest() {
    setTest({ ok: "Sending the test…" });
    setTest(await testChristmasCard({ id: card.id, keys: card.people.map((p) => p.key), subject: card.subject, greeting: card.greeting, message: card.message, footer: card.footer }).catch(() => ({ error: "The test didn't go through. Try again." })));
  }
  return (
    <dialog ref={dialog} className="confirm-dialog edit-dialog xmas-dialog" aria-labelledby="xmas-title" onClose={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="confirm-body">
        <div className="invite-head">
          <div>
            <h2 id="xmas-title">Card for {and(names)}</h2>
            <p className="small muted">To {card.email}</p>
          </div>
          <button type="button" className="btn ghost small" data-confirm="not-needed-read-only" onClick={() => dialog.current.close()}><Icon name="close" /> Close</button>
        </div>
        <div className="xmas-edit">
          <form className="form">
            {person.shared > 1 && (
              <div className="field"><span id="xmas-share-label">{person.shared} people share this email</span>
                <div className="seg" role="group" aria-labelledby="xmas-share-label">
                  <button type="button" data-confirm="not-needed-read-only" aria-pressed={together} onClick={() => onSplit(false)}>One card together</button>
                  <button type="button" data-confirm="not-needed-read-only" aria-pressed={!together} onClick={() => onSplit(true)}>One card each</button>
                </div>
              </div>
            )}
            <label className="field"><span>Subject</span><input type="text" value={card.subject} maxLength={CARD_LIMITS.subject} required onChange={(e) => change("subject", e.target.value)} /></label>
            <label className="field"><span>Greeting</span><input type="text" value={card.greeting} maxLength={CARD_LIMITS.greeting} required onChange={(e) => change("greeting", e.target.value)} /></label>
            <label className="field"><span>Message <small>Leave an empty line to start a new paragraph.</small></span><textarea rows={15} value={card.message} maxLength={CARD_LIMITS.message} required onChange={(e) => change("message", e.target.value)} /></label>
            {card.edited && <button type="button" className="linkish small" data-confirm="not-needed-read-only" onClick={() => onEdit(null)}>Go back to the standard wording</button>}
            <details className="xmas-footer">
              <summary><strong>Footer</strong> <span className="small muted">Same on every card</span><Icon name="chevronDown" /></summary>
              <label className="field"><span className="sr-only">Footer</span><textarea rows={10} value={card.footer} maxLength={CARD_LIMITS.footer} required aria-describedby="xmas-footer-help" onChange={(e) => onFooter(e.target.value)} /></label>
              <p id="xmas-footer-help" className="small muted">Write **bold**, *italic* and links as [text](https://…). Each line stays a line.</p>
              {card.footer !== FOOTER && <button type="button" className="linkish small" data-confirm="not-needed-read-only" onClick={() => onFooter(FOOTER)}>Go back to the standard footer</button>}
            </details>
            <p className="small muted">The subject, greeting and message change only {names.length > 1 ? "their" : `${names[0]}'s`} card; the footer changes every card. Changes are kept on this page until the cards are sent.</p>
            <div className="xmas-dialog-actions">
              <button type="button" className="btn dark" data-confirm="not-needed-read-only" onClick={() => dialog.current.close()}>Done</button>
              <ConfirmButton className="btn ghost" disabled={!ready} title="Send yourself a test?" yes="Yes, send the test" items={["This card goes to your own email address, marked [Test]", `Nothing goes to ${and(names)}`]}
                formAction={() => { setTimeout(sendTest); }}>Send me a test</ConfirmButton>
            </div>
            {test && <p role="status" className={`banner ${test.error ? "alert" : "ok"} small`}>{test.error || test.ok}</p>}
          </form>
          {/* allow-same-origin lets the picture load on staging and locally; scripts stay blocked. */}
          <iframe title={`Preview of the card for ${and(names)}`} className="template-frame" srcDoc={html} sandbox="allow-same-origin" />
        </div>
      </div>
    </dialog>
  );
}
