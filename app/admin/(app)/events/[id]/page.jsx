import { notFound } from "next/navigation";
import HowTo from "../../HowTo";
import { PAGE_GUIDES } from "../../../../lib/admin/howToGuides.mjs";
import { sql } from "../../../../lib/db";
import { adminBase, pageAdmin } from "../../../../lib/admin/guard";
import { Avatar } from "../../ImageField";
import { listPhotographers, eventPhotographerIds } from "../../../../lib/photographersStore";
import { setEventPhotographers } from "../../../photographerActions";
import { can } from "../../../../lib/admin/roles.mjs";
import { Flash, NotAllowed, PageHead, isoDate } from "../../ui";
import EventForm from "../EventForm";
import EditorNav from "../EditorNav";
import EventQrPanel from "../EventQrPanel";
import { eventNoticeAddress } from "../../../../lib/eventQr.mjs";
import { deleteEvent } from "../../../actions";
import EventAlbum from "../EventAlbum";
import { isPastDate } from "../../../../lib/admin/events.mjs";
import { cloudinaryConfig, photoUrl } from "../../../../lib/cloudinary.mjs";
import ShareMenu from "../../../../components/ShareMenu";
import { toPublicEvent } from "../../../../lib/admin/events.mjs";
import { eventUrl, shareCaption } from "../../../../lib/share.mjs";
import ConfirmButton from "../../ConfirmButton";
import Icon from "../../../../components/Icon";
import { participantsLabel, showsGuestList } from "../../../../lib/eventCategories.mjs";

export default async function EditEventPage({ params, searchParams }) {
  const { id } = await params;
  const query = await searchParams;
  const { admin, allowed } = await pageAdmin("events:view");
  if (!allowed) return <NotAllowed />;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const [event] = await sql("SELECT * FROM events WHERE id = $1", [id]);
  if (!event) notFound();
  const base = await adminBase();
  const [{ count: registrations }] = await sql("SELECT count(*)::int AS count FROM registrations WHERE event_id = $1", [id]);

  return (
    <>
      <a className="btn small ghost page-back" href={`${base}/events`}><Icon name="arrowLeft" /> All events</a>
      <PageHead title={event.title} lead={`Status: ${event.status}`}><HowTo guide={PAGE_GUIDES.eventEditor[0]} guides={PAGE_GUIDES.eventEditor} className="btn ghost" />
        {can(admin, "supporters:view") && <a className="btn ghost" href={`${base}/events/${event.id}/brands`}>Brands &amp; partnerships</a>}
        {showsGuestList(event.category) && can(admin, "guests:view") && <a className="btn ghost" href={`${base}/events/${event.id}/guests`}>Guest tracker</a>}
        {can(admin, "donors:view") && <a className="btn ghost" href={`${base}/events/${event.id}/donors`}>Donors</a>}
        {event.registration === "required" && <a className="btn ghost" href={`${base}/registrations/${event.id}`}>{participantsLabel(event.category)}</a>}
        {event.status === "published" && <a className="btn ghost" href={eventUrl(event.slug)} target="_blank" rel="noreferrer">View event page</a>}
      </PageHead>
      <Flash params={query} />
      <EditorNav sections={[
        ...(event.status !== "cancelled" ? [{ id: "ev-share", label: "Share" }] : []),
        { id: "ev-basics", label: "Basics" }, { id: "ev-photos", label: "Photos" }, { id: "ev-about", label: "About" },
        { id: "ev-registration", label: "Registration" }, { id: "ev-pricing", label: "Pricing" }, { id: "ev-confirmation", label: "Confirmation" },
        { id: "ev-checkin", label: "Check-in" }, { id: "ev-more", label: "More options" }, { id: "ev-album", label: "Album" }, { id: "ev-photos-by", label: "Photos by" },
      ]} />
      {event.status !== "cancelled" && <ShareCard event={event} />}
      <EventForm event={event} autoDescribe={Boolean(process.env.GEMINI_API_KEY)} />
      <div id="ev-album" className="editor-anchor"><AlbumCard event={event} /></div>
      <div id="ev-photos-by" className="editor-anchor"><PhotosByCard event={event} base={base} canEdit={can(admin, "events:edit")} /></div>
      <DeleteEventCard event={event} registrations={registrations} />
    </>
  );
}

/** The event's QR code, and for a published event its share links, a ready caption and the cover for Instagram. */
function ShareCard({ event }) {
  const live = event.status === "published";
  const shared = toPublicEvent(event);
  return (
    <section className="card" id="ev-share">
      <div className="page-head" style={{ alignItems: "center" }}>
        <h2>{live ? "Share this event" : "QR code and link"}</h2>
        <a className="small" href={eventUrl(event.slug)} target="_blank" rel="noreferrer">{eventUrl(event.slug).replace("https://", "")}</a>
      </div>
      <EventQrPanel id={event.id} slug={event.slug} title={event.title} live={live} inbox={eventNoticeAddress()} />
      {live && (
        <>
          <ShareMenu event={shared} inline />
          <details>
            <summary className="linkish">Caption for Instagram</summary>
            <textarea readOnly rows={9} defaultValue={shareCaption(shared)} style={{ marginTop: 8 }} aria-label="Caption for Instagram" />
          </details>
          {event.image && (
            <p className="small muted">
              Instagram posts need the picture too: <a className="linkish" href={event.image} download={`${event.slug}.jpg`}>download the cover photo</a>.
            </p>
          )}
        </>
      )}
    </section>
  );
}

/**
 * Delete for good, set apart from the editor. A ticked box stands in for a
 * confirmation dialog. Blocked once anyone has registered: cancel instead.
 */
function DeleteEventCard({ event, registrations }) {
  return (
    <section className="card danger-zone">
      <h2>Delete this event</h2>
      {registrations > 0 ? (
        <p className="small">
          {registrations} {registrations === 1 ? "person has" : "people have"} registered, so this event can't be deleted. Use <strong>Cancel event</strong> above instead: it comes off the events page and their records stay.
        </p>
      ) : (
        <form action={deleteEvent} className="form">
          <input type="hidden" name="id" value={event.id} />
          <p className="small">Removes the event, its page, its cover photo and its album photos for good. This can't be undone. Links to it will show "not found".</p>
          <label className="check"><input type="checkbox" name="confirm" required /> I want to delete "{event.title}" for good</label>
          <div className="actions">
            <ConfirmButton
              className="btn danger"
              title={`Delete “${event.title}” for good?`}
              items={["The event and its public page are deleted", "Its cover and album photos are removed", "Shared links to it stop working"]}
              note="This can't be undone."
              yes="Yes, delete it for good"
              tone="danger"
            >Delete event</ConfirmButton>
          </div>
        </form>
      )}
    </section>
  );
}

/** "Photos by" (owner, 2026-11-04): tick the photographers who covered the event; past events credit them on the website. */
async function PhotosByCard({ event, base, canEdit }) {
  const [all, chosen] = await Promise.all([listPhotographers(), eventPhotographerIds(event.id)]);
  return (
    <section className="card">
      <h2>Photos by</h2>
      <p className="small muted" style={{ margin: "4px 0 10px" }}>Credited under “With thanks to” on the event page once the event has passed. Only photographers switched to “Show on the website” appear there. <a href={`${base}/photographers`}>Manage photographers</a>.</p>
      {all.length === 0 ? (
        <p className="small">No photographers yet. <a href={`${base}/photographers/new`}>Add one</a>, then tick them here.</p>
      ) : (
        <form action={setEventPhotographers} className="form" style={{ gap: 10 }}>
          <input type="hidden" name="event" value={event.id} />
          <ul className="tracker-pick">
            {all.map((p) => (
              <li key={p.id}><label className="check"><input type="checkbox" name="photographer" value={p.id} defaultChecked={chosen.includes(p.id)} disabled={!canEdit} /> <Avatar photo={p.photo} name={p.name} /> <span>{p.name}{!p.show_on_site && <span className="small muted"> · hidden on the website</span>}</span></label></li>
            ))}
          </ul>
          {canEdit && <div className="actions"><ConfirmButton className="btn dark" title="Save who took the photos?" items={["The ticked photographers are credited on this event", "They show on the website once the event has passed"]} yes="Yes, save">Save photographers</ConfirmButton></div>}
        </form>
      )}
    </section>
  );
}

/** Past events get an album. Before the day, a note says when it opens. */
async function AlbumCard({ event }) {
  if (!isPastDate(isoDate(event.date))) {
    return (
      <section className="card">
        <h2>Album</h2>
        <p className="small muted">Photos can be added here once the event date has passed.</p>
      </section>
    );
  }
  const config = cloudinaryConfig();
  if (!config) {
    return (
      <section className="card">
        <h2>Album</h2>
        <p className="small">Photo storage isn't connected: add the three Cloudinary keys in Vercel, then redeploy.</p>
      </section>
    );
  }
  const rows = await sql("SELECT * FROM event_photos WHERE event_id = $1 AND status = 'approved' ORDER BY position, created_at", [event.id]);
  const photos = rows.map((row) => ({ id: row.id, alt: row.alt || "", width: row.width, height: row.height, bytes: row.bytes, thumb: photoUrl(config.cloudName, row.public_id, 480) }));
  return <EventAlbum eventId={event.id} initialPhotos={photos} />;
}
