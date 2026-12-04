"use server";

import { compLabel } from "../lib/compTickets.mjs";
import { cleanDisplayBg } from "../lib/checkinDisplay.mjs";
import { pictureFrom } from "../lib/admin/imageUpload";
import { cleanPromoCodes } from "../lib/promoCodes.mjs";
import { cleanRainbow, livingFurbabyNames } from "../lib/attendeeNames.mjs";
import { cleanCustomQuestions } from "../lib/customQuestions.mjs";
import { cleanVaccines, vaccineSummary } from "../lib/vaccineTypes.mjs";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { pickedIds, supportsLine } from "../lib/eventBeneficiaries.mjs";
import { sql, transaction } from "../lib/db";
import { actionAdmin, adminHref, backWith, Forbidden } from "../lib/admin/guard";
import { logActivity } from "../lib/admin/log";
import { signInWith } from "../lib/admin/auth";
import { alertAdmins } from "../lib/admin/notify";
import { notifyEventSaved, sendEventQrToHor } from "../lib/eventNotify";
import { displayName } from "../lib/admin/profile.mjs";
import { can, canApprovePaymentChange, cleanPages, cleanRoles, parseEmailList, signedInRecently } from "../lib/admin/roles.mjs";
import { METHODS, diffChange, needsApproval, validateChange } from "../lib/admin/payments.mjs";
import { cleanSlug, manilaDate, slugify, validateEvent } from "../lib/admin/events.mjs";
import { cleanRepeatCount, cleanRule, describeRule, occurrences } from "../lib/eventRecurrence.mjs";
import { destroyPhoto } from "../lib/cloudinary.mjs";
import { checkInOutcome, normalizeCode } from "../lib/admin/registrations.mjs";
import { MEMBERSHIP_KEYS, PEOPLE_STATUSES, hasMembership, memberNumber, membershipLabel } from "../lib/admin/people.mjs";
import { supporterNumber } from "../lib/supporters.mjs";
import { readSheet } from "../lib/admin/peopleImport.mjs";
import { sendEmail } from "../lib/email";
import { acceptanceEmail, welcomeKey, welcomeMember } from "../lib/emailTemplates.mjs";
import { loadCustomTemplate, loadTemplate } from "../lib/emailSettings";
import { savePersonPhoto } from "../lib/personPhotos";
import { sendPass, sendSpotHeld } from "../lib/passEmails";
import { ticketLine } from "../lib/eventPayments.mjs";
import { CAPACITY_USED_SQL, cleanHoomanLimit, validateCapacityCounts } from "../lib/eventCapacity.mjs";
import { initialsFor } from "../lib/welcomePhoto.mjs";
import { welcomePhotoFor, welcomePhotosFor } from "../lib/welcomePhotos";
import { parseSocialProfile } from "../lib/socialProfile";
import { cleanBreeds } from "../lib/breeds.mjs";
import { cleanSexes } from "../lib/furbabySex.mjs";
import { cleanAges } from "../lib/furbabyAge.mjs";


/** Resized in the browser to ~200–400 KB; this is only a ceiling against tampering. */
const MAX_EVENT_PHOTO_BYTES = 2 * 1024 * 1024;
const MAX_CHECKIN_SOUND_BYTES = 512 * 1024;
const CHECKIN_SOUND_TYPES = new Set(["audio/mpeg", "audio/wav", "audio/x-wav", "audio/ogg"]);

const isUuid = (value) => /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(String(value || ""));
const form = (data, key) => {
  const value = data.get(key);
  return typeof value === "string" ? value : "";
};

/** Runs an action, turning a role refusal into a message instead of an error page. */
async function guarded(path, work) {
  try {
    return await work();
  } catch (error) {
    if (error instanceof Forbidden) await backWith(path, "error", error.message);
    throw error;
  }
}

// ---------- Events ----------

/** Stores a browser-made photo (a data URL) and returns its id. */
async function storeEventImage(dataUrl, email, back) {
  const match = dataUrl.match(/^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/=]+)$/);
  if (!match) await backWith(back, "error", "That photo didn't come through. Try another one.");
  const bytes = Buffer.from(match[2], "base64");
  if (bytes.length > MAX_EVENT_PHOTO_BYTES) await backWith(back, "error", "That photo is too large even after resizing. Try another one.");
  const [saved] = await sql(
    "INSERT INTO event_images (mime, data, bytes, created_by) VALUES ($1, $2, $3, $4) RETURNING id",
    [match[1], bytes, bytes.length, email],
  );
  return saved.id;
}

/** The framing sent by the editor, checked and rounded, or null. */
function parseCrop(raw) {
  try {
    const { zoom, x, y } = JSON.parse(raw || "null") || {};
    const ok = [zoom, x, y].every(Number.isFinite) && zoom >= 1 && zoom <= 4 && x >= 0 && x <= 1 && y >= 0 && y <= 1;
    return ok ? { zoom: +zoom.toFixed(4), x: +x.toFixed(4), y: +y.toFixed(4) } : null;
  } catch {
    return null;
  }
}

/** The editor's participant-form JSON with its custom questions cleaned (labels, ids, at most 10). */
function withCleanQuestions(text) {
  let config = {};
  try { config = JSON.parse(text || "{}") || {}; } catch { config = {}; }
  return JSON.stringify({ ...config, questions: cleanCustomQuestions(config.questions), vaccines: cleanVaccines(config.vaccines) });
}

export async function saveEvent(data) {
  const id = form(data, "id");
  const intent = form(data, "intent");
  const back = isUuid(id) ? `/events/${id}` : "/events/new";
  return guarded(back, async () => {
    const admin = await actionAdmin("events:edit");
    const input = Object.fromEntries([...data.entries()].filter(([, v]) => typeof v === "string"));
    input.rsvpOpen = data.get("rsvpOpen") === "on";
    input.feeRequired = data.get("feeRequired") === "on";
    input.photoUploads = data.getAll("photoUploads").filter((v) => typeof v === "string");
    delete input.imageData;
    delete input.imageSourceData;
    delete input.imageCrop;
    delete input.imageSource;

    // Cover photo: a new crop, a removal, or (by default) whatever the event already has.
    // Alongside a new crop may come the uncropped original and the framing used.
    let photo = null; // { source, crop } to store when there is a new crop
    const upload = form(data, "imageData");
    if (upload) {
      const saved = await storeEventImage(upload, admin.email, back);
      input.image = `/api/event-image/${saved}`;
      let source = null;
      const original = form(data, "imageSourceData");
      if (original) {
        source = `/api/event-image/${await storeEventImage(original, admin.email, back)}`;
      } else if (isUuid(id)) {
        // Re-framed from a photo the event already had: its original, or (for
        // photos saved before originals were kept) its previous cover.
        const reused = form(data, "imageSource");
        const [current] = await sql("SELECT image, image_source FROM events WHERE id=$1", [id]);
        if (current && reused && (reused === current.image_source || reused === current.image)) source = reused;
      }
      photo = { source, crop: source ? parseCrop(form(data, "imageCrop")) : null };
    } else if (form(data, "imageRemove")) {
      input.image = "";
      photo = { source: null, crop: null };
    } else if (isUuid(id)) {
      const [current] = await sql("SELECT image FROM events WHERE id=$1", [id]);
      input.image = current?.image || "";
    } else {
      input.image = "";
    }
    if (!input.image) input.imageAlt = "";

    // Beneficiaries ticked from the list (charity events); the "For" line fills in from them when left blank.
    const picker = data.has("beneficiaryPicker");
    let picks = [];
    if (picker) {
      const listed = await sql("SELECT id, name FROM beneficiaries WHERE deleted_at IS NULL");
      picks = pickedIds(data.getAll("beneficiaries").filter((v) => typeof v === "string"), listed.map((b) => b.id));
      if (!String(input.supports || "").trim() && picks.length) input.supports = supportsLine(picks.map((id) => listed.find((b) => b.id === id).name));
    }

    // A new repeating event: the dates come from the rule ("Every last Sunday of the month"),
    // from today in Manila. The first is this event; the rest become drafts after it is saved.
    let repeat = null;
    if (!isUuid(id) && data.get("repeats") === "on") {
      const rule = cleanRule({ nth: form(data, "repeatNth"), weekday: form(data, "repeatWeekday"), month: form(data, "repeatMonth") });
      const dates = rule ? occurrences(rule, manilaDate(), cleanRepeatCount(form(data, "repeatCount"))) : [];
      if (!dates.length) await backWith(back, "error", "Pick which day the event repeats on.");
      repeat = { rule, dates };
      input.date = dates[0];
    }

    // Validate as a draft first, so a failed Publish still saves what was typed.
    const { value, error, missing } = validateEvent(input);
    if (error) await backWith(back, "error", error);
    const blockedPublish = intent === "publish" && missing.length > 0;

    let status = null;
    if (intent === "publish" && !blockedPublish) status = "published";
    if (intent === "unpublish") status = "draft";
    if (intent === "cancel") status = "cancelled";

    // An editor tab from before these fields existed sends neither: keep whatever the event already has
    // (COALESCE in the SQL below) instead of overwriting it with validateEvent's fallback default.
    const fields = [value.title, value.category || "", value.date, value.startTime, value.endTime, value.venue, value.city, value.cost, value.supports, value.summary, value.image, value.imageAlt, value.registration, value.capacity, data.has("capacityBasis") ? value.capacityBasis : null, value.rsvpOpen, value.rsvpLabel, value.vaccinationRecordRequired, value.feeRequired, value.pricingBasis, value.includedFurbabiesPerHuman, value.additionalFurbabyFee, value.onsitePayment, data.has("rsvpFormConfig") ? withCleanQuestions(form(data, "rsvpFormConfig")) : null];
    let eventId = id;
    let unpublished = false;
    if (isUuid(id) && !status && missing.length) {
      // A published event can't lose a required fact and stay public.
      const [current] = await sql("SELECT status FROM events WHERE id=$1", [id]);
      if (current?.status === "published") {
        status = "draft";
        unpublished = true;
      }
    }
    // A new web address: check it first, so a clash saves nothing.
    let newSlug = null;
    let oldSlug = null;
    if (isUuid(id) && data.has("slug")) {
      const [current] = await sql("SELECT slug FROM events WHERE id=$1", [id]);
      const wanted = cleanSlug(form(data, "slug"));
      if (wanted.error) await backWith(back, "error", wanted.error);
      if (current && wanted.slug !== current.slug) {
        const [clash] = await sql("SELECT 1 FROM events WHERE slug=$1 AND id<>$2", [wanted.slug, id]);
        if (clash) await backWith(back, "error", `Another event already uses "${wanted.slug}". Pick a different web address.`);
        newSlug = wanted.slug;
        oldSlug = current.slug;
      }
    }

    if (isUuid(id)) {
      // The event and the journey stops linked to it change together, or not at all.
      const saved = await transaction(async (tx) => {
        const rows = await tx.sql(
        `UPDATE events SET title=$1, category=$2, date=$3, start_time=$4, end_time=$5, venue=$6, city=$7, cost=$8, supports=$9, summary=$10,
           image=$11, image_alt=$12, registration=$13, capacity=$14, capacity_basis=COALESCE($15, capacity_basis), rsvp_open=$16, rsvp_label=$17, vaccination_record_required=$18,
           fee_required=$19, pricing_basis=$20, included_furbabies_per_human=$21, additional_furbaby_fee=$22, onsite_payment=$23, rsvp_form_config=COALESCE($24::jsonb, rsvp_form_config),
           status=COALESCE($25, status), updated_at=now()
         WHERE id=$26 RETURNING id`,
        [...fields, status, id],
        );
        if (!rows.length) return false;
        // A journey stop linked to this event follows its date (migration 054).
        await tx.sql("UPDATE journey_entries SET happened_on=$1, updated_at=now() WHERE event_id=$2 AND happened_on IS DISTINCT FROM $1::date", [value.date, id]);
        return true;
      });
      if (!saved) await backWith("/events", "error", "That event no longer exists.");
    } else {
      let slug = slugify(value.title, value.date);
      const taken = await sql("SELECT slug FROM events WHERE slug = $1 OR slug LIKE $2", [slug, `${slug}-%`]);
      if (taken.length) slug = `${slug}-${taken.length + 1}`;
      const rows = await sql(
        `INSERT INTO events (title, category, date, start_time, end_time, venue, city, cost, supports, summary, image, image_alt,
           registration, capacity, capacity_basis, rsvp_open, rsvp_label, vaccination_record_required, fee_required, pricing_basis, included_furbabies_per_human, additional_furbaby_fee, onsite_payment, rsvp_form_config, status, slug)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,COALESCE($15,'registration'),$16,$17,$18,$19,$20,$21,$22,$23,COALESCE($24::jsonb,'{}'::jsonb),COALESCE($25,'draft'),$26) RETURNING id`,
        [...fields, status, slug],
      );
      eventId = rows[0].id;
    }
    if (newSlug) {
      // The old address keeps working: it forwards to the new one.
      await transaction(async (tx) => {
        await tx.sql(
          `INSERT INTO event_slug_redirects (old_slug, event_id) VALUES ($1, $2)
             ON CONFLICT (old_slug) DO UPDATE SET event_id = EXCLUDED.event_id`,
          [oldSlug, eventId],
        );
        await tx.sql("DELETE FROM event_slug_redirects WHERE old_slug=$1", [newSlug]);
        await tx.sql("UPDATE events SET slug=$1 WHERE id=$2", [newSlug, eventId]);
      });
      await logActivity(admin.email, "event.address", value.title, { eventId, from: oldSlug, to: newSlug });
    }
    await sql(
      "UPDATE events SET is_charity=$1, purpose=$2, hashtags=$3, venue_lat=$4, venue_lng=$5, map_url=$6 WHERE id=$7",
      [value.isCharity, value.purpose, value.hashtags, value.venueLat, value.venueLng, value.mapUrl, eventId],
    );
    // Repeating: the rule goes on this event, then the other dates are copied from it as drafts.
    let seriesNote = "";
    if (repeat) {
      await sql("UPDATE events SET recurrence=$1 WHERE id=$2", [JSON.stringify(repeat.rule), eventId]);
      const later = repeat.dates.slice(1);
      await makeSeries(eventId, value.title, later);
      seriesNote = later.length
        ? ` ${describeRule(repeat.rule)}: the next ${later.length === 1 ? "date is" : `${later.length} dates are`} set up as drafts (${later.map(formatShortDay).join(", ")}).`
        : "";
      await logActivity(admin.email, "event.series", value.title, { eventId, rule: repeat.rule, dates: repeat.dates });
    }
    // The event's beneficiaries: the ticked ones, in order; none when it isn't a charity event.
    if (picker || !value.isCharity) {
      const keep = value.isCharity ? picks : [];
      const had = (await sql("SELECT beneficiary_id FROM event_beneficiaries WHERE event_id = $1", [eventId])).map((r) => r.beneficiary_id);
      await sql("DELETE FROM event_beneficiaries WHERE event_id = $1 AND NOT (beneficiary_id = ANY($2::uuid[]))", [eventId, keep]);
      // Each beneficiary's history shows the events it was picked for or taken off.
      for (const beneficiaryId of keep.filter((b) => !had.includes(b))) await logActivity(admin.email, "beneficiary.event", value.title, { beneficiaryId, eventId });
      for (const beneficiaryId of had.filter((b) => !keep.includes(b))) await logActivity(admin.email, "beneficiary.unevent", value.title, { beneficiaryId, eventId });
      for (const [i, beneficiaryId] of keep.entries()) {
        await sql(
          `INSERT INTO event_beneficiaries (event_id, beneficiary_id, position) VALUES ($1, $2, $3)
           ON CONFLICT (event_id, beneficiary_id) DO UPDATE SET position = EXCLUDED.position`,
          [eventId, beneficiaryId, i],
        );
      }
    }
    // Sent only by editors that have these fields, so an older open tab can't blank them.
    if (data.has("priceTiers")) await sql("UPDATE events SET price_tiers=$1 WHERE id=$2", [JSON.stringify(value.priceTiers), eventId]);
    if (data.has("allDaySent")) await sql("UPDATE events SET all_day=$1 WHERE id=$2", [value.allDay, eventId]);
    if (data.has("rsvpOpensSent")) await sql("UPDATE events SET rsvp_opens_at=$1 WHERE id=$2", [value.rsvpOpensAt, eventId]);
    if (data.has("priceHiddenSent")) await sql("UPDATE events SET price_hidden_until_open=$1 WHERE id=$2", [data.get("priceHiddenUntilOpen") === "on", eventId]);
    if (data.has("paymentHoldMinutes")) await sql("UPDATE events SET payment_hold_minutes=$1 WHERE id=$2", [value.paymentHoldMinutes, eventId]);
    if (data.has("tiersInOrderSent")) await sql("UPDATE events SET tiers_in_order=$1, tiers_hide_later=$2 WHERE id=$3", [data.get("tiersInOrder") === "on", data.get("tiersHideLater") === "on", eventId]);
    if (data.has("attendeeLimitsSent")) await sql("UPDATE events SET max_furbabies_per_registration=$1, max_humans_per_furbaby=$2 WHERE id=$3", [value.maxFurbabiesPerRegistration, value.maxHumansPerFurbaby, eventId]);
    if (data.has("maxPublicHumans")) await sql("UPDATE events SET max_public_humans=$1 WHERE id=$2", [cleanHoomanLimit(form(data, "maxPublicHumans")), eventId]);
    if (data.has("emailTemplateId")) {
      const tid = form(data, "emailTemplateId");
      await sql("UPDATE events SET email_template_id = (SELECT id FROM custom_email_templates WHERE id::text = $1 AND kind = 'event') WHERE id = $2", [tid, eventId]);
    }
    if (data.has("partners")) await sql("UPDATE events SET partners=$1 WHERE id=$2", [value.partners, eventId]);
    if (data.has("sponsors")) await sql("UPDATE events SET sponsors=$1 WHERE id=$2", [value.sponsors, eventId]);
    if (data.has("venueAddress")) await sql("UPDATE events SET venue_address=$1 WHERE id=$2", [value.venueAddress, eventId]);
    if (data.has("included")) await sql("UPDATE events SET included=$1 WHERE id=$2", [value.included, eventId]);
    if (data.has("imageFit")) await sql("UPDATE events SET image_fit=$1 WHERE id=$2", [value.imageFit, eventId]);
    if (data.has("promoCodes")) {
      const promos = cleanPromoCodes(form(data, "promoCodes"));
      if (promos.error) await backWith(`/events/${eventId}`, "error", `Saved, except the promo codes: ${promos.error}`);
      await sql("UPDATE events SET promo_codes=$1 WHERE id=$2", [JSON.stringify(promos.codes), eventId]);
    }
    if (data.has("gallery")) await sql("UPDATE events SET gallery=$1 WHERE id=$2", [JSON.stringify(value.gallery), eventId]);
    if (data.has("photoUploadsSent")) await sql("UPDATE events SET photo_uploads=$1 WHERE id=$2", [value.photoUploads, eventId]);
    if (data.has("checkinSuccessTitle") || data.has("checkinSoundPreset")) {
      // The welcome card no longer shows a title; an older tab that still sends one may update it.
      const title = data.has("checkinSuccessTitle") ? form(data, "checkinSuccessTitle").trim().slice(0, 120) || "You’re checked in!" : null;
      // Empty is a choice (no line under the name); a form without the field keeps what's saved.
      const message = data.has("checkinSuccessMessage") ? form(data, "checkinSuccessMessage").trim().slice(0, 300) : null;
      const preset = ["dazzle", "celebration", "soft", "silent", "custom"].includes(form(data, "checkinSoundPreset")) ? form(data, "checkinSoundPreset") : "dazzle";
      const failurePreset = ["warning", "short", "silent"].includes(form(data, "checkinFailureSoundPreset")) ? form(data, "checkinFailureSoundPreset") : "warning";
      const soundData = form(data, "checkinSoundData");
      let sound = null;
      if (soundData) {
        const match = soundData.match(/^data:(audio\/(?:mpeg|wav|x-wav|ogg));base64,([A-Za-z0-9+/=]+)$/);
        if (!match) await backWith(back, "error", "That sound could not be read. Use an MP3, WAV or OGG file.");
        const bytes = Buffer.from(match[2], "base64");
        if (bytes.length > MAX_CHECKIN_SOUND_BYTES) await backWith(back, "error", "That sound is too large. Keep it under 512 KB.");
        sound = [match[1], bytes, bytes.length];
      }
      if (sound || data.get("checkinSoundRemove") === "on") {
        await sql("UPDATE events SET checkin_success_title=COALESCE($1, checkin_success_title), checkin_success_message=COALESCE($2, checkin_success_message), checkin_sound_preset=$3, checkin_failure_sound_preset=$4, checkin_sound_mime=$5, checkin_sound_data=$6, checkin_sound_bytes=$7 WHERE id=$8", [title, message, sound ? "custom" : (data.get("checkinSoundRemove") === "on" && preset === "custom" ? "dazzle" : preset), failurePreset, sound?.[0] || null, sound?.[1] || null, sound?.[2] || null, eventId]);
      } else {
        await sql("UPDATE events SET checkin_success_title=COALESCE($1, checkin_success_title), checkin_success_message=COALESCE($2, checkin_success_message), checkin_sound_preset=$3, checkin_failure_sound_preset=$4 WHERE id=$5", [title, message, preset, failurePreset, eventId]);
      }
    }
    // Check-in display screen background; an older tab without the field keeps what's saved.
    if (data.has("checkinDisplayBg")) {
      const bg = cleanDisplayBg(form(data, "checkinDisplayBg"));
      const picture = bg === "image" ? await pictureFrom(data, "checkinDisplayImage", admin.email, { private: true }) : { url: null };
      if (picture.error) await backWith(back, "error", `Saved, except the display background: ${picture.error}`);
      await sql("UPDATE events SET checkin_display_bg=$1, checkin_display_image=CASE WHEN $1 = 'image' THEN $2 ELSE checkin_display_image END WHERE id=$3", [bg === "image" && !picture.url ? "dark" : bg, picture.url, eventId]);
    }
    if (photo) {
      await sql("UPDATE events SET image_source=$1, image_crop=$2 WHERE id=$3", [photo.source, photo.crop && JSON.stringify(photo.crop), eventId]);
    }
    await logActivity(admin.email, status ? `event.${intent}` : "event.save", value.title, { eventId });
    // HoR's inbox hears about a new event, or a draft's first publish, with its QR code and link.
    const noticed = await notifyEventSaved(eventId, { created: !isUuid(id), status, by: displayName(admin) });
    const noticeNote = noticed ? " HoR's inbox was emailed its QR code and link." : "";
    revalidatePath("/events", "layout");
    if (unpublished) await backWith(`/events/${eventId}`, "error", `Saved and moved back to draft, because it's missing: ${missing.join(", ")}.`);
    if (blockedPublish) await backWith(`/events/${eventId}`, "error", `Saved as a draft. Fill these before publishing: ${missing.join(", ")}.`);
    await backWith(`/events/${eventId}`, "ok", `${status === "published" ? "Published. It's on the events page now." : "Saved."}${seriesNote}${noticeNote}`);
  });
}

const formatShortDay = (date) => new Date(`${date}T00:00:00Z`).toLocaleDateString("en-PH", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" });

/**
 * Copies an event to each of the given dates as a draft, all sharing one series_id with the original
 * (the original gets the series_id even when there are no other dates yet).
 * Everything but the date, address, status and RSVP opening time is carried over (columns are read from
 * the table, so later migrations are included). The opening time is a fixed moment, so it isn't copied.
 */
async function makeSeries(eventId, title, dates) {
  const skip = ["id", "slug", "date", "status", "created_at", "updated_at", "series_id", "rsvp_opens_at"];
  const columns = (await sql("SELECT column_name FROM information_schema.columns WHERE table_schema = current_schema() AND table_name = 'events'"))
    .map((r) => r.column_name)
    .filter((c) => !skip.includes(c));
  const list = columns.map((c) => `"${c}"`).join(", ");
  await transaction(async (tx) => {
    const [{ id: seriesId }] = await tx.sql("SELECT gen_random_uuid() AS id");
    await tx.sql("UPDATE events SET series_id = $1 WHERE id = $2", [seriesId, eventId]);
    for (const date of dates) {
      let slug = slugify(title, date);
      const taken = await tx.sql("SELECT slug FROM events WHERE slug = $1 OR slug LIKE $2", [slug, `${slug}-%`]);
      if (taken.length) slug = `${slug}-${taken.length + 1}`;
      await tx.sql(
        `INSERT INTO events (${list}, date, slug, status, series_id) SELECT ${list}, $2::date, $3, 'draft', $4 FROM events WHERE id = $1`,
        [eventId, date, slug, seriesId],
      );
    }
  });
}

// ---------- Registrations ----------

async function registrationWithEvent(regId) {
  if (!isUuid(regId)) return null;
  const rows = await sql(
    `SELECT r.*, e.capacity, e.capacity_basis, e.title FROM registrations r JOIN events e ON e.id = r.event_id WHERE r.id = $1 AND r.deleted_at IS NULL`,
    [regId],
  );
  return rows[0] || null;
}

export async function changeRegistration(data) {
  const regId = form(data, "id");
  const op = form(data, "op");
  const reg = await registrationWithEvent(regId);
  const back = reg ? `/registrations/${reg.event_id}` : "/registrations";
  return guarded(back, async () => {
    const admin = await actionAdmin("registrations:edit");
    if (!reg) await backWith("/registrations", "error", "That registration no longer exists.");
    if (op === "cancel") {
      await sql("UPDATE registrations SET status='cancelled' WHERE id=$1", [regId]);
      await logActivity(admin.email, "registration.cancel", reg.title, { registrationId: regId });
      revalidatePath("/events", "layout");
      await backWith(back, "ok", "Cancelled. Offer the slot to the first person on the waitlist if there is one.");
    }
    if (op === "confirm") {
      // Re-count inside a transaction so two admins can't both fill the last slot.
      const moved = await transaction(async (tx) => {
        await tx.sql("SELECT id FROM events WHERE id=$1 FOR UPDATE", [reg.event_id]);
        const capacityRequest = validateCapacityCounts(reg.capacity_basis, reg.human_count, reg.furbaby_count, { allowNoFurbaby: true, comp: Boolean(reg.comp_type) });
        if (capacityRequest.error) return false;
        const [{ used }] = await tx.sql(`SELECT ${CAPACITY_USED_SQL} AS used FROM registrations r JOIN events e ON e.id = r.event_id WHERE r.event_id=$1 AND r.status='confirmed' AND r.deleted_at IS NULL AND (r.fee_status <> 'waiting' OR r.hold_expires_at IS NULL OR r.hold_expires_at > now())`, [reg.event_id]);
        if (reg.capacity != null && Number(used || 0) + capacityRequest.units > reg.capacity) return false;
        await tx.sql(
          `UPDATE registrations SET status='confirmed',
             fee_status = CASE WHEN (SELECT fee_required FROM events WHERE id=$2) AND fee_status='not_due' AND ticket_amount IS DISTINCT FROM 0 THEN 'waiting' ELSE fee_status END
           WHERE id=$1 AND status='waitlist'`,
          [regId, reg.event_id],
        );
        return true;
      });
      if (!moved) await backWith(back, "error", "The event is full. Cancel someone or raise the capacity first.");
      await logActivity(admin.email, "registration.confirm", reg.title, { registrationId: regId });
      revalidatePath("/events", "layout");
      // Their next email: how to pay (paid event), or the QR pass.
      const [now] = await sql("SELECT fee_status FROM registrations WHERE id=$1", [regId]);
      const sent = now?.fee_status === "waiting" ? await sendSpotHeld(regId) : await sendPass(regId);
      await backWith(back, "ok", `Moved from the waitlist to confirmed.${sent.ok ? (now?.fee_status === "waiting" ? " They were emailed how to pay." : " Their QR pass was emailed.") : " Email isn't sent; let them know."}`);
    }
    await backWith(back, "error", "Unknown action.");
  });
}

/** Called from the check-in screen. Returns a result instead of redirecting. */
/**
 * The door's check-in, shared by a scanned or typed code and a name picked
 * from "Not checked in": the same rules either way (`checkInOutcome`), so a
 * guest with payment or the acknowledgement missing is flagged, not let in.
 * `column` is one of two fixed names, never user input.
 */
async function doorVaccines(reg) {
  const vaccines = cleanVaccines(reg.vaccines);
  if (!vaccines.length || !(Number(reg.furbaby_count) > 0)) return [];
  const [records, checks] = await Promise.all([
    sql("SELECT furbaby_index AS index, vaccine FROM registration_vaccination_records WHERE registration_id = $1", [reg.id]),
    sql("SELECT furbaby_index AS index, vaccine FROM registration_vaccine_checks WHERE registration_id = $1", [reg.id]),
  ]);
  return vaccineSummary(records, checks, reg.furbaby_count, vaccines);
}

async function checkInAtDoor(admin, eventId, column, value, source, { overrideConsent = false } = {}) {
  const rows = await sql(
    `SELECT r.id, r.event_id, r.name, r.email, r.furbaby_name, r.status, r.comp_type, r.checked_in_at, r.consent_completed_at, r.photo_consent, r.under_18, r.guardian_name, r.fee_status, r.ticket_label, r.ticket_amount, r.amount_due, e.fee_required, (e.rsvp_form_config->>'consentRequiredBeforeCheckin')::boolean AS consent_required_before_checkin, r.furbaby_count, e.rsvp_form_config->'vaccines' AS vaccines
     FROM registrations r JOIN events e ON e.id = r.event_id WHERE r.${column} = $1 AND r.deleted_at IS NULL`,
    [value],
  );
  const reg = rows[0];
  // "Check in anyway": only Owners and Events admins, and only past the acknowledgement.
  const mayOverride = overrideConsent && can(admin, "registrations:edit");
  const blockedByConsent = checkInOutcome(reg, eventId) === "consent-required";
  const outcome = checkInOutcome(reg, eventId, { overrideConsent: mayOverride });
  const person = reg && reg.event_id === eventId
    ? { name: reg.name, furbaby: reg.furbaby_name, photoConsent: reg.photo_consent, under18: reg.under_18, guardian: reg.guardian_name, feeStatus: reg.fee_required ? reg.fee_status : null, consentCompleted: Boolean(reg.consent_completed_at), ticket: reg.fee_required && !reg.comp_type ? ticketLine(reg.ticket_label, reg.amount_due ?? reg.ticket_amount) : "", comp: compLabel(reg.comp_type), id: reg.id }
    : null;
  // Vaccine records by type (22 Nov 2026): shown at the door, never blocking the check-in.
  if (person) person.vaccines = await doorVaccines(reg).catch(() => []);
  if (outcome === "ok") {
    const overridden = mayOverride && blockedByConsent;
    await sql(
      `UPDATE registrations SET checked_in_at = now(), checked_in_by = $2, checked_in_source = $3${overridden ? ", consent_overridden_at = now(), consent_overridden_by = $2" : ""} WHERE id = $1 AND checked_in_at IS NULL`,
      [reg.id, admin.email, source],
    );
    await logActivity(admin.email, overridden ? "registration.checkin.override" : "registration.checkin", null, { registrationId: reg.id, ...(source === "manual" ? { from: "door name search" } : {}), ...(overridden ? { acknowledgement: "not completed" } : {}) });
    // The welcome card's photo; a lookup failure must never block the check-in.
    const welcome = await welcomePhotoFor(reg.id, eventId).catch(() => null);
    Object.assign(person, { id: reg.id, initials: initialsFor(reg.name), photo: welcome ? { source: welcome.source, version: welcome.version } : { source: "initials", version: "initials-none" } });
  }
  return { outcome, person };
}

export async function checkInByCode(eventId, rawCode) {
  try {
    const admin = await actionAdmin("checkin");
    const code = normalizeCode(rawCode);
    if (!isUuid(eventId) || !code) return { outcome: "unknown" };
    return await checkInAtDoor(admin, eventId, "check_in_code", code, "scan");
  } catch (error) {
    if (error instanceof Forbidden) return { outcome: "forbidden", message: error.message };
    throw error;
  }
}

/** A guest without their QR, found by name in the door's "Not checked in" list. */
export async function checkInByName(eventId, registrationId, { overrideConsent = false } = {}) {
  try {
    const admin = await actionAdmin("checkin");
    if (!isUuid(eventId) || !isUuid(registrationId)) return { outcome: "unknown" };
    return await checkInAtDoor(admin, eventId, "id", registrationId, "manual", { overrideConsent: Boolean(overrideConsent) });
  } catch (error) {
    if (error instanceof Forbidden) return { outcome: "forbidden", message: error.message };
    throw error;
  }
}

/** Everyone checked in to this event, newest first, for the bottom of the door screen. */
export async function checkedInList(eventId) {
  try {
    await actionAdmin("checkin");
    if (!isUuid(eventId)) return { rows: [], waiting: [] };
    const live = await sql(
      `SELECT id, event_id, name, email, furbaby_name, status, deleted_at, welcome_photo, welcome_photo_id, checked_in_at, checked_in_source
         FROM registrations WHERE event_id = $1 AND deleted_at IS NULL AND status <> 'cancelled'`,
      [eventId],
    );
    const photos = await welcomePhotosFor(live).catch(() => new Map());
    const row = (r) => {
      const photo = photos.get(r.id);
      return { id: r.id, name: r.name, furbaby: r.furbaby_name || "", at: r.checked_in_at ? new Date(r.checked_in_at).toISOString() : null, manual: r.checked_in_source === "manual", initials: initialsFor(r.name), photo: photo ? { source: photo.source, version: photo.version } : { source: "initials", version: "initials-none" } };
    };
    const confirmed = live.filter((r) => r.status === "confirmed");
    const rows = confirmed.filter((r) => r.checked_in_at).sort((a, b) => new Date(b.checked_in_at) - new Date(a.checked_in_at)).map(row);
    // Still expected: confirmed and not here yet, A–Z, so the door can read names off quickly.
    const waiting = confirmed.filter((r) => !r.checked_in_at).sort((a, b) => a.name.localeCompare(b.name)).map(row);
    return { rows, waiting };
  } catch (error) {
    if (error instanceof Forbidden) return { rows: [], waiting: [], forbidden: true };
    throw error;
  }
}

/**
 * The check-in display screen's feed (owner, 2026-11-12): guests checked in to
 * this event after `since` (an ISO time the server gave last time), oldest
 * first, plus the counts. Names, furbabies, the complimentary label and the
 * welcome photo version only: never emails, payments or codes. The photo is
 * left off when the guest said no to photos, since the display is public.
 */
export async function checkinFeed(eventId, since) {
  try {
    // The same right as the scanner's arrivals list (checkedInList).
    await actionAdmin("checkin");
    if (!isUuid(eventId)) return { arrivals: [], cursor: null };
    const [{ now }] = await sql("SELECT now() AS now");
    const after = since && !Number.isNaN(Date.parse(since)) ? new Date(since).toISOString() : null;
    const rows = await sql(
      `SELECT id, event_id, name, email, furbaby_name, status, deleted_at, welcome_photo, welcome_photo_id, checked_in_at, photo_consent, comp_type
         FROM registrations
        WHERE event_id = $1 AND deleted_at IS NULL AND status = 'confirmed' AND checked_in_at IS NOT NULL
          AND ($2::timestamptz IS NULL OR checked_in_at > $2::timestamptz - interval '5 seconds')
        ORDER BY checked_in_at DESC LIMIT 40`,
      [eventId, after],
    );
    const photos = await welcomePhotosFor(rows).catch(() => new Map());
    const arrivals = rows.map((r) => {
      const photo = r.photo_consent ? photos.get(r.id) : null;
      return { id: r.id, name: r.name, furbaby: r.furbaby_name || "", at: new Date(r.checked_in_at).toISOString(), initials: initialsFor(r.name), comp: compLabel(r.comp_type), photo: photo && photo.source !== "initials" ? { version: photo.version } : null };
    });
    const [counts] = await sql(
      `SELECT count(*) FILTER (WHERE checked_in_at IS NOT NULL)::int AS checked, count(*)::int AS confirmed
         FROM registrations WHERE event_id = $1 AND deleted_at IS NULL AND status = 'confirmed'`,
      [eventId],
    );
    return { arrivals, cursor: new Date(now).toISOString(), checked: counts.checked, confirmed: counts.confirmed, first: !after };
  } catch (error) {
    if (error instanceof Forbidden) return { arrivals: [], cursor: null, forbidden: true };
    throw error;
  }
}

// ---------- People ----------

/** Correct a person's details (not their email, which is how Join and events find them). */
export async function updatePersonDetails(data) {
  const id = form(data, "id");
  const back = isUuid(id) ? `/people/${id}` : "/people";
  return guarded(back, async () => {
    const admin = await actionAdmin("people:edit");
    const [person] = isUuid(id) ? await sql("SELECT id, name, kind FROM people WHERE id=$1", [id]) : [];
    if (!person) await backWith("/people", "error", "That person no longer exists.");
    const name = form(data, "name").trim().replace(/\s+/g, " ").slice(0, 120);
    if (!name) await backWith(back, "error", "Their name can't be empty.");
    const { profile, error } = parseSocialProfile(form(data, "socialProfile"), form(data, "socialPlatform"));
    if (error) await backWith(back, "error", error);
    const organization = form(data, "organization").trim().replace(/\s+/g, " ").slice(0, 160) || null;
    const furbabyName = form(data, "furbabyName").trim().replace(/\s+/g, " ").slice(0, 120) || null;
    const furbabyCount = Math.min(10, Math.max(0, Number(form(data, "furbabyCount")) || 0)) || (furbabyName ? 1 : 0);
    const breeds = cleanBreeds(Array.from({ length: furbabyCount }, (_, i) => form(data, `furbabyBreed${i}`)), furbabyCount);
    const rainbow = cleanRainbow(Array.from({ length: furbabyCount }, (_, i) => data.get(`furbabyRainbow${i}`) === "on"), furbabyCount);
    const sexes = cleanSexes(Array.from({ length: furbabyCount }, (_, i) => form(data, `furbabySex${i}`)), furbabyCount);
    const ages = cleanAges(Array.from({ length: furbabyCount }, (_, i) => form(data, `furbabyAge${i}`)), furbabyCount);
    await sql(
      `UPDATE people SET name=$2, social_profile=$3, social_url=$4, organization=$5, furbaby_name=$6,
         furbaby_breeds=CASE WHEN $8 THEN $7 ELSE furbaby_breeds END,
         furbaby_rainbow=CASE WHEN $10 THEN $9 ELSE furbaby_rainbow END,
         furbaby_sexes=CASE WHEN $12 THEN $11 ELSE furbaby_sexes END,
         furbaby_ages=CASE WHEN $14 THEN $13 ELSE furbaby_ages END,
         furbaby_ages_on=CASE WHEN $14 THEN (CASE WHEN $13::text[] IS NULL THEN NULL ELSE (now() AT TIME ZONE 'Asia/Manila')::date END) ELSE furbaby_ages_on END, updated_at=now() WHERE id=$1`,
      [id, name, profile?.display || null, profile?.url || null, organization, furbabyName, breeds, data.has("breedsSent"), rainbow, data.has("rainbowSent"), sexes, data.has("sexesSent"), ages, data.has("agesSent")],
    );
    await logActivity(admin.email, "person.details", person.kind, { personId: id });
    await backWith(back, "ok", `Saved ${name}'s details.`);
  });
}

export async function updatePerson(data) {
  const id = form(data, "id");
  const kind = form(data, "kind");
  const back = form(data, "back") === "profile" && isUuid(id) ? `/people/${id}` : `/people?kind=${encodeURIComponent(kind || "Member")}`;
  return guarded(back, async () => {
    const admin = await actionAdmin("people:edit");
    if (!isUuid(id) || !PEOPLE_STATUSES[kind]) await backWith(back, "error", "That person no longer exists.");
    const status = form(data, "status");
    if (!PEOPLE_STATUSES[kind].includes(status)) await backWith(back, "error", "Pick a status from the list.");
    const notes = form(data, "notes").trim().slice(0, 2000) || null;
    const rows = await sql("UPDATE people SET status=$1, notes=$2, updated_at=now() WHERE id=$3 AND kind=$4 RETURNING name", [status, notes, id, kind]);
    if (!rows.length) await backWith(back, "error", "That person no longer exists.");
    await logActivity(admin.email, "person.update", kind, { personId: id, status });
    await backWith(back, "ok", `Saved ${rows[0].name}.`);
  });
}

/**
 * The welcome a member or volunteer gets: "standard" (HOR's welcome for their
 * kind), an Acceptance template's id, or "none".
 */
async function welcomeFor(choice, person, number) {
  const base = { name: person.name, memberNo: number, furbaby: livingFurbabyNames(person.furbaby_name, person.furbaby_rainbow), organization: person.organization || "", kind: person.kind };
  if (choice === "standard") return { mail: welcomeMember({ ...base, custom: await loadTemplate(welcomeKey(person.kind)) }), template: "welcome" };
  const own = isUuid(choice) ? await loadCustomTemplate(choice, "acceptance") : null;
  if (own) return { mail: welcomeMember({ ...base, custom: own, ref: "custom:acceptance" }), template: own.name };
  return null;
}

/**
 * Membership for a Member or Volunteer: applicant → active → inactive / left.
 * The first time someone becomes active they get a number (HOR-YY-NNNN for
 * members, HORV-YY-NNNN for volunteers) and "member since", and (if email is
 * set up) the welcome picked in the form.
 */
export async function updateMembership(data) {
  const id = form(data, "id");
  const back = isUuid(id) ? `/people/${id}` : "/people";
  return guarded(back, async () => {
    const admin = await actionAdmin("people:edit");
    const membership = form(data, "membership");
    if (!isUuid(id) || !MEMBERSHIP_KEYS.includes(membership)) await backWith(back, "error", "Pick a membership status from the list.");
    const [before] = await sql("SELECT name, email, kind, membership, member_no, furbaby_name, furbaby_rainbow, organization FROM people WHERE id=$1", [id]);
    if (!before || !hasMembership(before.kind)) await backWith(back, "error", "Membership applies to Members and Volunteers only.");
    // First activation takes the next number for their kind in the year they
    // registered (YY = Join form year, Manila). The lock makes two admins
    // activating at once get different numbers.
    const after = await transaction(async (tx) => {
      await tx.sql("SELECT pg_advisory_xact_lock(727010)");
      const [row] = await tx.sql(
        `WITH me AS (SELECT kind, extract(year FROM created_at AT TIME ZONE 'Asia/Manila')::smallint AS y FROM people WHERE id = $2)
         UPDATE people SET membership=$1,
           member_year = CASE WHEN $1 = 'active' AND member_no IS NULL THEN (SELECT y FROM me) ELSE member_year END,
           member_no = CASE WHEN $1 = 'active' AND member_no IS NULL
             THEN (SELECT coalesce(max(p.member_no), 0) + 1 FROM people p WHERE p.kind = (SELECT kind FROM me) AND p.member_year = (SELECT y FROM me))
             ELSE member_no END,
           member_since = CASE WHEN $1 = 'active' AND member_since IS NULL THEN (now() AT TIME ZONE 'Asia/Manila')::date ELSE member_since END,
           updated_at = now()
         WHERE id=$2 RETURNING kind, member_no, member_year`,
        [membership, id],
      );
      return row;
    });
    await logActivity(admin.email, "person.membership", before.name, { personId: id, from: before.membership, to: membership });
    const number = memberNumber(after);
    let note = `${before.name} is now ${membershipLabel(membership).toLowerCase()}${membership === "active" && before.member_no == null && number ? `, ${number}` : ""}.`;
    const firstActivation = membership === "active" && before.member_no == null;
    // Older forms sent a "sendWelcome" checkbox; treat it as the standard welcome.
    const choice = form(data, "welcome") || (data.get("sendWelcome") === "on" ? "standard" : "none");
    if (firstActivation && choice !== "none") {
      const picked = await welcomeFor(choice, before, number);
      if (picked) {
        const sent = await sendEmail({ to: before.email, ...picked.mail, idempotencyKey: `welcome/${id}` });
        if (sent.ok) {
          await logActivity(admin.email, "person.email", before.name, { personId: id, template: picked.template });
          note += " Welcome email sent.";
        } else {
          note += sent.skipped ? " Email isn't set up yet, so no welcome email went out." : " The welcome email didn't go through; use “Send an email” to try again.";
        }
      }
    }
    await backWith(back, "ok", note);
  });
}

/** Sends (again) the standard welcome email to an active member or volunteer. */
export async function resendWelcome(data) {
  const id = form(data, "id");
  const back = isUuid(id) ? `/people/${id}` : "/people";
  return guarded(back, async () => {
    const admin = await actionAdmin("people:edit");
    const [person] = isUuid(id) ? await sql("SELECT name, email, kind, membership, member_no, member_year, furbaby_name, furbaby_rainbow, organization FROM people WHERE id=$1", [id]) : [];
    if (!person || !hasMembership(person.kind) || person.membership !== "active") await backWith(back, "error", "Only active members and volunteers get the welcome email.");
    const { mail } = await welcomeFor("standard", person, memberNumber(person));
    const sent = await sendEmail({ to: person.email, ...mail, idempotencyKey: `welcome/${id}/${Date.now()}` });
    if (!sent.ok) await backWith(back, "error", sent.skipped ? "Email isn't set up yet (Resend key missing)." : "The email didn't go through. Try again in a moment.");
    await logActivity(admin.email, "person.email", person.name, { personId: id, template: "welcome" });
    await backWith(back, "ok", `Welcome email sent to ${person.email}.`);
  });
}

/**
 * "Send an email" on a profile: one of HOR's Acceptance templates, filled in
 * for this person. {{member_no}} is their number: HOR-/HORV- for members and
 * volunteers, HOR-XXXX- from the sponsor or partner record.
 */
export async function sendTemplateToPerson(data) {
  const id = form(data, "id");
  const back = isUuid(id) ? `/people/${id}` : "/people";
  return guarded(back, async () => {
    const admin = await actionAdmin("people:edit");
    const [person] = isUuid(id) ? await sql("SELECT id, name, email, kind, member_no, member_year, furbaby_name, furbaby_rainbow, organization FROM people WHERE id=$1", [id]) : [];
    if (!person) await backWith("/people", "error", "That person is no longer in People.");
    const template = await loadCustomTemplate(form(data, "templateId"), "acceptance");
    if (!template) await backWith(back, "error", "Pick one of your Acceptance templates.");
    let number = memberNumber(person);
    if (["Sponsor", "Partner"].includes(person.kind)) {
      const [rec] = await sql("SELECT code, number_year, number_no FROM supporters WHERE person_id = $1 OR lower(name) = lower($2) LIMIT 1", [id, (person.organization || person.name || "").trim()]);
      number = supporterNumber(rec);
    }
    const mail = acceptanceEmail({ person: { name: person.name, furbaby: livingFurbabyNames(person.furbaby_name, person.furbaby_rainbow), organization: person.organization || "", kind: person.kind, memberNo: number }, custom: template });
    const sent = await sendEmail({ to: person.email, ...mail, idempotencyKey: `custom/${template.id}/${id}/${Date.now()}` });
    if (!sent.ok) await backWith(back, "error", sent.skipped ? "Email isn't set up yet (Resend key missing)." : "The email didn't go through. Try again in a moment.");
    await logActivity(admin.email, "person.email", person.name, { personId: id, template: template.name });
    await backWith(back, "ok", `“${template.name}” sent to ${person.email}.`);
  });
}

/**
 * Imports the Join sheet (downloaded as CSV). New people are added; people
 * already here keep their details, gaining only what was blank, and the
 * earlier join date.
 */
export async function importPeople(data) {
  const back = "/people/import";
  return guarded(back, async () => {
    const admin = await actionAdmin("people:edit");
    const file = data.get("file");
    if (!file || typeof file === "string" || !file.size) await backWith(back, "error", "Choose the CSV file downloaded from the sheet.");
    if (file.size > 5 * 1024 * 1024) await backWith(back, "error", "That file is larger than a Join sheet should be (5 MB). Check it's the right one.");
    const { people, skipped, columns } = readSheet(await file.text());
    if (!columns.includes("email") || !columns.includes("kind")) await backWith(back, "error", "That file doesn't look like the Join sheet: no Email or Join type column.");
    let added = 0;
    let matched = 0;
    for (const p of people) {
      const [row] = await sql(
        `INSERT INTO people (kind, name, email, social_profile, organization, furbaby_name, message, status, notes, created_at, membership)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, COALESCE($10, now()), CASE WHEN $1 IN ('Member', 'Volunteer') THEN 'applicant' END)
         ON CONFLICT (kind, lower(email)) DO UPDATE SET
           social_profile = COALESCE(people.social_profile, EXCLUDED.social_profile),
           organization = COALESCE(people.organization, EXCLUDED.organization),
           furbaby_name = COALESCE(people.furbaby_name, EXCLUDED.furbaby_name),
           message = COALESCE(people.message, EXCLUDED.message),
           notes = COALESCE(people.notes, EXCLUDED.notes),
           created_at = LEAST(people.created_at, EXCLUDED.created_at)
         RETURNING (xmax = 0) AS inserted`,
        [p.kind, p.name, p.email, p.socialProfile, p.organization, p.furbabyName, p.message, p.status, p.notes, p.createdAt],
      );
      if (row.inserted) added += 1;
      else matched += 1;
    }
    await logActivity(admin.email, "people.import", `${added} added`, { added, matched, skipped: skipped.length });
    const skippedNote = skipped.length ? ` Skipped ${skipped.length}: ${skipped.slice(0, 5).map((s) => `row ${s.row} (${s.reason})`).join(", ")}${skipped.length > 5 ? "…" : ""}.` : "";
    await backWith(back, "ok", `Imported. ${added} added, ${matched} already here.${skippedNote}`);
  });
}

// ---------- Payments ----------

export async function requestPaymentChange(data) {
  const key = form(data, "method");
  const back = "/payments";
  return guarded(back, async () => {
    const admin = await actionAdmin("payments:request");
    if (!METHODS[key]) await backWith(back, "error", "Unknown payment method.");
    const details = Object.fromEntries(METHODS[key].fields.map(([field]) => [field, form(data, field)]));
    if (data.get("maskNumber") === "on") details.maskNumber = true;
    const [current] = await sql("SELECT enabled, details, qr_image FROM payment_methods WHERE key=$1", [key]);
    const { value, error } = validateChange(key, {
      enabled: data.get("enabled") === "on",
      details,
      qrImage: form(data, "qrImage"),
      qrPayload: form(data, "qrPayload"),
      hasQr: Boolean(current.qr_image),
    });
    if (error) await backWith(back, "error", error);
    const live = { enabled: current.enabled, details: current.details, qrImage: current.qr_image };
    if (diffChange(live, value).length === 0) await backWith(back, "error", `Nothing changed for ${METHODS[key].label}.`);

    if (!needsApproval(live, value)) {
      await sql("UPDATE payment_methods SET enabled=false, updated_at=now() WHERE key=$1", [key]);
      await logActivity(admin.email, "payment.disable", METHODS[key].label);
      await alertAdmins(`${METHODS[key].label} hidden from the Support panel`, [`${admin.email} switched ${METHODS[key].label} off.`]);
      await backWith(back, "ok", `${METHODS[key].label} is hidden from the site now.`);
    }

    try {
      await sql(
        `INSERT INTO payment_change_requests (method_key, enabled, details, qr_image, qr_payload, requested_by)
         VALUES ($1, $2, $3, $4, $5, $6)`,
        [key, value.enabled, JSON.stringify(value.details), value.qrImage, value.qrPayload, admin.email],
      );
    } catch (dbError) {
      if (dbError?.code === "23505") await backWith(back, "error", `A ${METHODS[key].label} change is already waiting. Approve, reject or cancel it first.`);
      throw dbError;
    }
    await logActivity(admin.email, "payment.request", METHODS[key].label, { enabled: value.enabled });
    await alertAdmins(`${METHODS[key].label} change waiting for approval`, [
      `${admin.email} asked to change the ${METHODS[key].label} details shown to donors.`,
      "A different Owner needs to review it in the admin, under Payment settings.",
    ]);
    await backWith(back, "ok", "Request sent. A different Owner needs to approve it before it goes live.");
  });
}

export async function cancelPaymentRequest(data) {
  const id = form(data, "id");
  return guarded("/payments", async () => {
    const admin = await actionAdmin("payments:request");
    if (!isUuid(id)) await backWith("/payments", "error", "That request no longer exists.");
    const rows = await sql(
      `UPDATE payment_change_requests SET status='cancelled', decided_at=now()
       WHERE id=$1 AND status='pending' AND (requested_by=$2 OR $3) RETURNING method_key`,
      [id, admin.email, admin.roles.includes("owner")],
    );
    if (!rows.length) await backWith("/payments", "error", "Only the requester or an Owner can cancel this, and only while it's waiting.");
    await logActivity(admin.email, "payment.cancel", METHODS[rows[0].method_key].label, { requestId: id });
    await backWith("/payments", "ok", "Request cancelled. Nothing changed on the site.");
  });
}

export async function decidePaymentRequest(data) {
  const id = form(data, "id");
  const decision = form(data, "decision");
  const back = `/payments/review/${id}`;
  return guarded(back, async () => {
    const admin = await actionAdmin("payments:approve");
    if (!isUuid(id) || !["approve", "reject"].includes(decision)) await backWith("/payments", "error", "That request no longer exists.");
    const [request] = await sql("SELECT * FROM payment_change_requests WHERE id=$1 AND status='pending'", [id]);
    if (!request) await backWith("/payments", "error", "That request was already decided or cancelled.");
    if (!canApprovePaymentChange({ requestedBy: request.requested_by, approverEmail: admin.email, approverRoles: admin.roles })) {
      await backWith(back, "error", "A different Owner from the one who asked has to decide this.");
    }
    const label = METHODS[request.method_key].label;

    if (decision === "reject") {
      await sql("UPDATE payment_change_requests SET status='rejected', decided_by=$1, decided_at=now() WHERE id=$2", [admin.email, id]);
      await logActivity(admin.email, "payment.reject", label, { requestId: id, requestedBy: request.requested_by });
      await alertAdmins(`${label} change rejected`, [`${admin.email} rejected the ${label} change requested by ${request.requested_by}. Nothing changed on the site.`]);
      await backWith("/payments", "ok", "Rejected. The site keeps the current details.");
    }

    if (data.get("confirmed") !== "on") await backWith(back, "error", "Tick the box to confirm you checked the details against HOR's own records.");
    if (!signedInRecently(admin.authTime)) {
      redirect(`${await adminHref("/sign-in")}?reauth=1&next=${encodeURIComponent(await adminHref(back))}`);
    }

    await transaction(async (tx) => {
      await tx.sql(
        `UPDATE payment_methods SET enabled=$1, details=$2, qr_image=COALESCE($3, qr_image), qr_payload=COALESCE($4, qr_payload),
           updated_at=now(), requested_by=$5, approved_by=$6 WHERE key=$7`,
        [request.enabled, JSON.stringify(request.details), request.qr_image, request.qr_payload, request.requested_by, admin.email, request.method_key],
      );
      await tx.sql("UPDATE payment_change_requests SET status='approved', decided_by=$1, decided_at=now() WHERE id=$2", [admin.email, id]);
      await logActivity(admin.email, "payment.approve", label, { requestId: id, requestedBy: request.requested_by }, tx.sql);
    });
    await alertAdmins(`${label} details changed on the Support panel`, [
      `Requested by ${request.requested_by}, approved by ${admin.email}.`,
      "If you didn't expect this, sign in to the admin and switch the method off straight away.",
    ]);
    await backWith("/payments", "ok", `Approved. The Support panel shows the new ${label} details now.`);
  });
}

// ---------- Admins ----------

async function activeOwnerCount(excluding) {
  const [{ count }] = await sql("SELECT count(*)::int AS count FROM admins WHERE active AND 'owner' = ANY(roles) AND email <> $1", [excluding]);
  return count;
}

export async function inviteAdmin(data) {
  return guarded("/admins", async () => {
    const admin = await actionAdmin("admins:manage");
    const [email] = parseEmailList(form(data, "email"));
    const roles = cleanRoles(data.getAll("roles"));
    // Ticked pages win over roles (Owners always get everything).
    const pages = roles.includes("owner") ? [] : cleanPages(data.getAll("pages"));
    if (!email) await backWith("/admins", "error", "Enter the email they'll sign in with.");
    if (!roles.length && !pages.length) await backWith("/admins", "error", "Tick the pages they can use (or pick a role).");
    await sql(
      `INSERT INTO admins (email, roles, pages, active, invited_by) VALUES ($1, $2, $3, true, $4)
       ON CONFLICT (email) DO UPDATE SET roles=EXCLUDED.roles, pages=EXCLUDED.pages, active=true`,
      [email, roles, pages.length ? pages : null, admin.email],
    );
    await logActivity(admin.email, "admin.invite", email, { roles, pages });
    await backWith("/admins", "ok", `${email} can sign in now with ${signInWith}, using that email.`);
  });
}

export async function updateAdmin(data) {
  return guarded("/admins", async () => {
    const admin = await actionAdmin("admins:manage");
    const email = parseEmailList(form(data, "email"))[0];
    if (!email) await backWith("/admins", "error", "That admin no longer exists.");
    const remove = form(data, "op") === "remove";
    const roles = remove ? [] : cleanRoles(data.getAll("roles"));
    const envOwners = parseEmailList(process.env.ADMIN_OWNER_EMAILS);
    if (envOwners.includes(email) && (remove || !roles.includes("owner"))) {
      await backWith("/admins", "error", "This Owner is set in Vercel (ADMIN_OWNER_EMAILS). Change it there first.");
    }
    if ((remove || !roles.includes("owner")) && (await activeOwnerCount(email)) === 0) {
      await backWith("/admins", "error", "Keep at least one other Owner before removing this one.");
    }
    if (!remove && !roles.length) await backWith("/admins", "error", "Pick at least one role, or remove the admin.");
    await sql("UPDATE admins SET roles=$1, active=$2 WHERE email=$3", [roles, !remove, email]);
    await logActivity(admin.email, remove ? "admin.remove" : "admin.roles", email, { roles });
    await backWith("/admins", "ok", remove ? `${email} can no longer sign in.` : `Roles saved for ${email}.`);
  });
}

/**
 * Saves which sidebar pages a person can use (owner, 2026-10-27). "Use their
 * roles" clears the ticks so their roles decide again. Owners always have
 * every page, so ticks are not saved for them.
 */
export async function saveAdminPages(data) {
  return guarded("/admins", async () => {
    const admin = await actionAdmin("admins:manage");
    const email = parseEmailList(form(data, "email"))[0];
    const [target] = email ? await sql("SELECT roles FROM admins WHERE email=$1 AND active", [email]) : [];
    if (!target) await backWith("/admins", "error", "That admin no longer exists.");
    if (target.roles.includes("owner")) await backWith("/admins", "error", "Owners always see every page.");
    const useRoles = form(data, "mode") === "roles";
    const pages = useRoles ? null : cleanPages(data.getAll("pages"));
    if (!useRoles && !pages.length) await backWith("/admins", "error", "Tick at least one page, or remove the admin.");
    await sql("UPDATE admins SET pages=$1 WHERE email=$2", [pages, email]);
    await logActivity(admin.email, "admin.pages", email, { pages });
    await backWith("/admins", "ok", useRoles ? `${email} now follows their roles.` : `Page access saved for ${email}.`);
  });
}

/**
 * Page access → Save all: every changed person in one go (owner, 2026-10-31).
 * Sends `email` per person and `pages:<email>` for their pages; nothing is
 * saved if anyone would be left with no page.
 */
export async function saveAllAdminPages(data) {
  return guarded("/admins", async () => {
    const admin = await actionAdmin("admins:manage");
    const emails = [...new Set(data.getAll("email").flatMap((e) => parseEmailList(typeof e === "string" ? e : "")))].slice(0, 100);
    if (!emails.length) await backWith("/admins", "error", "Nothing to save.");
    const rows = await sql("SELECT email, roles FROM admins WHERE email = ANY($1::text[]) AND active", [emails]);
    const updates = [];
    for (const email of emails) {
      const target = rows.find((r) => r.email === email);
      if (!target) await backWith("/admins", "error", `${email} is no longer an admin.`);
      if (target.roles.includes("owner")) await backWith("/admins", "error", `${email} is an Owner and always sees every page.`);
      const pages = cleanPages(data.getAll(`pages:${email}`));
      if (!pages.length) await backWith("/admins", "error", `Give ${email} at least one page, or remove them as an admin.`);
      updates.push([email, pages]);
    }
    for (const [email, pages] of updates) {
      await sql("UPDATE admins SET pages=$1 WHERE email=$2", [pages, email]);
      await logActivity(admin.email, "admin.pages", email, { pages });
    }
    await backWith("/admins", "ok", `Page access saved for ${updates.length} ${updates.length === 1 ? "person" : "people"}.`);
  });
}

/** "Use their roles instead": clears the page ticks (own action; see below). */
export async function resetAdminPages(data) {
  data.set("mode", "roles");
  return saveAdminPages(data);
}

// A form's submit buttons can't be told apart reliably (the clicked button's
// name/value is dropped on some submit paths), so each button gets its own action.
/**
 * Deletes an event for good, with its cover photo. Only when nobody has
 * registered: an event with sign-ups is cancelled instead, so those records
 * stay. The activity log keeps a note of what was deleted.
 */
export async function deleteEvent(data) {
  const id = form(data, "id");
  const back = isUuid(id) ? `/events/${id}` : "/events";
  return guarded(back, async () => {
    const admin = await actionAdmin("events:delete");
    if (!isUuid(id)) await backWith("/events", "error", "That event no longer exists.");
    if (form(data, "confirm") !== "on") await backWith(back, "error", "Tick the box to confirm you want to delete this event for good.");
    const [event] = await sql("SELECT id, title, slug, date, image, image_source, gallery FROM events WHERE id=$1", [id]);
    if (!event) await backWith("/events", "error", "That event no longer exists.");
    const [{ count }] = await sql("SELECT count(*)::int AS count FROM registrations WHERE event_id=$1", [id]);
    if (count > 0) {
      await backWith(back, "error", `${count} ${count === 1 ? "person has" : "people have"} registered for this event, so it can't be deleted. Use "Cancel event" instead; their records stay.`);
    }
    const photoIds = [event.image, event.image_source, ...(Array.isArray(event.gallery) ? event.gallery.map((g) => g?.src) : [])]
      .map((path) => String(path || "").match(/^\/api\/event-image\/([0-9a-f-]{36})$/i)?.[1])
      .filter(Boolean);
    const album = await sql("SELECT public_id FROM event_photos WHERE event_id=$1", [id]);
    await transaction(async (tx) => {
      await tx.sql("DELETE FROM events WHERE id=$1", [id]);
      if (photoIds.length) {
        // Only photos no other event uses.
        await tx.sql(
          `DELETE FROM event_images i WHERE i.id = ANY($1::uuid[])
             AND NOT EXISTS (SELECT 1 FROM events e WHERE e.image = '/api/event-image/' || i.id OR e.image_source = '/api/event-image/' || i.id
                OR e.gallery @> jsonb_build_array(jsonb_build_object('src', '/api/event-image/' || i.id)))`,
          [photoIds],
        );
      }
    });
    // Album photos live in Cloudinary: remove them there too (best effort).
    for (const { public_id: publicId } of album) {
      if (!(await destroyPhoto(publicId))) console.warn("Cloudinary photo not removed; delete it in the Media Library", publicId);
    }
    await logActivity(admin.email, "event.delete", event.title, { slug: event.slug, date: String(event.date).slice(0, 10) });
    revalidatePath("/events", "layout");
    await backWith("/events", "ok", `Deleted "${event.title}".`);
  });
}

/** The editor's Share card: email the event's QR code and link to HoR's inbox (owner, 4 Dec 2026). */
export async function sendEventQr(data) {
  const id = form(data, "id");
  const back = isUuid(id) ? `/events/${id}` : "/events";
  return guarded(back, async () => {
    const admin = await actionAdmin("events:view");
    if (!isUuid(id)) await backWith("/events", "error", "That event no longer exists.");
    const result = await sendEventQrToHor(id, { by: displayName(admin) });
    if (!result.ok) await backWith(back, "error", result.error);
    const [event] = await sql("SELECT title FROM events WHERE id = $1", [id]);
    await logActivity(admin.email, "event.qr.send", event?.title || "", { eventId: id });
    await backWith(back, "ok", "Sent. HoR's inbox has the QR code and link.");
  });
}

export async function publishEvent(data) { data.set("intent", "publish"); return saveEvent(data); }
export async function unpublishEvent(data) { data.set("intent", "unpublish"); return saveEvent(data); }
export async function cancelEvent(data) { data.set("intent", "cancel"); return saveEvent(data); }
export async function approvePaymentRequest(data) { data.set("decision", "approve"); return decidePaymentRequest(data); }
export async function rejectPaymentRequest(data) { data.set("decision", "reject"); return decidePaymentRequest(data); }
export async function removeAdmin(data) { data.set("op", "remove"); return updateAdmin(data); }

// ---------- Profile photos ----------

/** Sets (or replaces) a person's profile photo from the admin. Resized in the browser, then to 480 px WebP here. */
export async function uploadPersonPhoto(data) {
  const id = form(data, "id");
  const back = isUuid(id) ? `/people/${id}` : "/people";
  return guarded(back, async () => {
    const admin = await actionAdmin("people:edit");
    const [person] = isUuid(id) ? await sql("SELECT name FROM people WHERE id=$1", [id]) : [];
    if (!person) await backWith("/people", "error", "That person no longer exists.");
    const dataUrl = form(data, "photoData");
    if (!dataUrl || dataUrl.length > 4 * 1024 * 1024) await backWith(back, "error", "Pick a photo first (JPG or PNG).");
    const saved = await savePersonPhoto(id, dataUrl);
    if (!saved) await backWith(back, "error", "That photo couldn't be saved. Try another one.");
    await logActivity(admin.email, "person.photo", person.name, { personId: id });
    await backWith(back, "ok", "Photo saved.");
  });
}

/** Takes the profile photo off (the stored copy stays, unlinked, like other uploads). */
export async function removePersonPhoto(data) {
  const id = form(data, "id");
  const back = isUuid(id) ? `/people/${id}` : "/people";
  return guarded(back, async () => {
    const admin = await actionAdmin("people:edit");
    const [person] = isUuid(id) ? await sql("UPDATE people SET photo_id = NULL WHERE id=$1 RETURNING name", [id]) : [];
    if (!person) await backWith("/people", "error", "That person no longer exists.");
    await logActivity(admin.email, "person.photo", person.name, { personId: id, removed: true });
    await backWith(back, "ok", "Photo removed.");
  });
}
