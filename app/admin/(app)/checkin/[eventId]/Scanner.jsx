"use client";

import jsQR from "jsqr";
import { useCallback, useEffect, useRef, useState } from "react";
import { checkInByCode, checkInByName, checkedInList } from "../../../actions";
import { WELCOME_COUNTDOWN_SECONDS } from "../../../../lib/manualCheckIn.mjs";
import { welcomeMessageLine } from "../../../../lib/welcomePhoto.mjs";
import ConfirmButton from "../../ConfirmButton";
import Icon from "../../../../components/Icon";
import HowTo from "../../HowTo";
import { PAGE_GUIDES } from "../../../../lib/admin/howToGuides.mjs";

const MESSAGES = {
  ok: ["Checked in", "good"],
  already: ["Already checked in", "warn"],
  "not-confirmed": ["Not confirmed (waitlist or cancelled)", "alert"],
  unpaid: ["Payment not confirmed", "alert"],
  "consent-required": ["Acknowledgement needed", "alert"],
  "wrong-event": ["This QR is for a different event", "alert"],
  unknown: ["Code not found. Check it and try again.", "alert"],
  forbidden: ["Your role can't check people in", "alert"],
};

// The camera turns itself off after this long with no scan and no tap, to save
// the door phone's battery; "Turn on camera" brings it back for the next guest.
const CAMERA_IDLE_MS = 150_000;

const FEE_TEXT = { paid: "paid", waiting: "no proof uploaded yet", review: "receipt waiting to be checked", rejected: "new receipt asked", not_due: "no fee" };

/** Pulls the 10-character code out of a scanned value (a bare code or a confirmation link). */
function codeFrom(text) {
  const match = String(text || "").toUpperCase().match(/([2-9A-HJKMNP-Z]{10})(?![2-9A-HJKMNP-Z])/);
  return match ? match[1] : "";
}

/**
 * The welcome card after a good scan: their furbaby's photo over their
 * initials (so the card never waits for the photo), the event, their name.
 */
function WelcomeCard({ base, eventId, title, person, message, onClose }) {
  const [photoShown, setPhotoShown] = useState(false);
  const [left, setLeft] = useState(WELCOME_COUNTDOWN_SECONDS);
  useEffect(() => {
    if (left <= 0) { onClose(); return undefined; }
    const timer = window.setTimeout(() => setLeft((n) => n - 1), 1000);
    return () => window.clearTimeout(timer);
  }, [left, onClose]);
  const line = welcomeMessageLine(message);
  const photo = person?.photo?.source && person.photo.source !== "initials"
    ? `${base}/checkin/photo/${eventId}/${person.id}?v=${encodeURIComponent(person.photo.version)}`
    : null;
  return (
    <div className="checkin-success" role="dialog" aria-modal="true" aria-labelledby="checkin-success-title">
      <div className="checkin-success-card">
        <span className="checkin-welcome-photo" aria-hidden="true">
          <span className="checkin-welcome-initials">{person?.initials || "?"}</span>
          {photo && <img src={photo} alt="" className={photoShown ? "is-shown" : ""} onLoad={() => setPhotoShown(true)} onError={() => setPhotoShown(false)} />}
        </span>
        <p className="tag">Welcome to</p>
        <h2 id="checkin-success-title" className="checkin-welcome-event">{title}</h2>
        {person?.comp && <p className="checkin-welcome-comp">{person.comp} · Complimentary</p>}
        <p className="checkin-welcome-name">{person?.name || "Our guest"}</p>
        {person?.furbaby && <p className="checkin-welcome-furbaby">with {person.furbaby}</p>}
        {line && <p className="checkin-welcome-message">{line}</p>}
        <button type="button" className="btn gold" autoFocus onClick={onClose}>Ready for the next guest</button>
        <p className="checkin-welcome-countdown" aria-hidden="true">Next guest in {left}…</p>
      </div>
    </div>
  );
}

export default function Scanner({ base = "", eventId, title, confirmed, initialChecked, successMessage, soundPreset, failureSoundPreset, hasCustomSound, canOverride = false }) {
  const video = useRef(null);
  const canvas = useRef(null);
  const busy = useRef(false);
  const lastCode = useRef({ code: "", at: 0 });
  const [camera, setCamera] = useState("off");
  const [result, setResult] = useState(null);
  const [overrideId, setOverrideId] = useState(null);
  const [checked, setChecked] = useState(initialChecked);
  const [manual, setManual] = useState("");
  const [successOpen, setSuccessOpen] = useState(false);
  const [list, setList] = useState(null);
  const [waiting, setWaiting] = useState(null);
  const [view, setView] = useState("in");
  const [search, setSearch] = useState("");
  const [confirmingId, setConfirmingId] = useState(null);
  const searchBox = useRef(null);
  const resultCard = useRef(null);
  const closeSuccess = useCallback(() => setSuccessOpen(false), []);

  // Start the camera straight away when this browser already allowed it (design review, 18 Nov 2026):
  // one tap fewer at the door. Otherwise the button asks, as before.
  useEffect(() => {
    let live = true;
    navigator.permissions?.query({ name: "camera" }).then((state) => { if (live && state.state === "granted") setCamera((c) => (c === "off" ? "on" : c)); }).catch(() => null);
    return () => { live = false; };
  }, []);

  // Who's in: on open, after each good scan here, and every 30 s so door phones agree.
  const loadList = useCallback(async () => {
    try {
      const response = await checkedInList(eventId);
      setList(response.rows || []);
      setWaiting(response.waiting || []);
    } catch { /* The list is a convenience; scanning keeps working without it. */ }
  }, [eventId]);
  useEffect(() => {
    const refreshIfVisible = () => {
      if (document.visibilityState === "visible") loadList();
    };
    refreshIfVisible();
    const timer = window.setInterval(refreshIfVisible, 30_000);
    document.addEventListener("visibilitychange", refreshIfVisible);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", refreshIfVisible);
    };
  }, [loadList]);

  function playSuccessSound() {
    if (soundPreset === "silent") return;
    if (soundPreset === "custom" && hasCustomSound) {
      new Audio(`/api/checkin-sound/${eventId}`).play().catch(() => null);
      return;
    }
    try {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      if (!AudioContext) return;
      const context = new AudioContext();
      const now = context.currentTime;
      const notes = soundPreset === "soft" ? [[523.25, 0]] : soundPreset === "celebration" ? [[523.25, 0], [659.25, 0.12], [783.99, 0.24]] : [[659.25, 0], [783.99, 0.1], [1046.5, 0.2]];
      notes.forEach(([frequency, offset]) => {
        const oscillator = context.createOscillator();
        const gain = context.createGain();
        oscillator.type = "sine";
        oscillator.frequency.value = frequency;
        gain.gain.setValueAtTime(0.0001, now + offset);
        gain.gain.exponentialRampToValueAtTime(soundPreset === "soft" ? 0.07 : 0.12, now + offset + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + offset + 0.32);
        oscillator.connect(gain).connect(context.destination);
        oscillator.start(now + offset);
        oscillator.stop(now + offset + 0.34);
      });
      setTimeout(() => context.close(), 900);
    } catch { /* Sound is a welcome extra; check-in must still work without it. */ }
  }

  function playFailureSound() {
    if (failureSoundPreset === "silent") return;
    try {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      if (!AudioContext) return;
      const context = new AudioContext();
      const now = context.currentTime;
      const notes = failureSoundPreset === "short" ? [261.63, 196] : [220, 174.61];
      notes.forEach((frequency, index) => {
        const oscillator = context.createOscillator();
        const gain = context.createGain();
        oscillator.type = "triangle";
        oscillator.frequency.value = frequency;
        gain.gain.setValueAtTime(0.0001, now + index * 0.13);
        gain.gain.exponentialRampToValueAtTime(0.09, now + index * 0.13 + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + index * 0.13 + 0.22);
        oscillator.connect(gain).connect(context.destination);
        oscillator.start(now + index * 0.13);
        oscillator.stop(now + index * 0.13 + 0.24);
      });
      setTimeout(() => context.close(), 700);
    } catch { /* Sound is optional feedback; the visible result is authoritative. */ }
  }

  // One path for a scan, a typed code and a name from the list. `fromList`
  // brings a refusal into view, since the list sits below the result card.
  const record = useCallback(async (call, fromList = false, tapped = false) => {
    // A deliberate tap (Check in anyway) isn't a QR held in view twice.
    if (busy.current && !tapped) return;
    busy.current = true;
    try {
      const response = await call();
      setResult(response);
      if (response.outcome === "ok") {
        setChecked((n) => n + 1);
        loadList();
        setSuccessOpen(true);
        playSuccessSound();
      } else {
        playFailureSound();
        if (fromList) {
          const smooth = !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
          requestAnimationFrame(() => resultCard.current?.scrollIntoView({ block: "center", behavior: smooth ? "smooth" : "auto" }));
        }
      }
      if (navigator.vibrate) navigator.vibrate(response.outcome === "ok" ? 80 : [60, 60, 60]);
    } finally {
      // A short pause so one QR held in view isn't read twice.
      setTimeout(() => { busy.current = false; }, 1500);
    }
  }, [loadList]);
  const submit = useCallback((code) => { if (code) record(() => checkInByCode(eventId, code)); }, [eventId, record]);

  function findByName() {
    setView("waiting");
    searchBox.current?.focus();
    searchBox.current?.scrollIntoView({ block: "center" });
  }

  useEffect(() => {
    if (camera !== "on") return undefined;
    let stream;
    let frame;
    let stopped = false;
    let idleTimer;
    const stillHere = () => {
      window.clearTimeout(idleTimer);
      idleTimer = window.setTimeout(() => setCamera("idle"), CAMERA_IDLE_MS);
    };
    stillHere();
    window.addEventListener("pointerdown", stillHere);
    window.addEventListener("keydown", stillHere);
    (async () => {
      try {
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" }, audio: false });
        if (stopped) return;
        video.current.srcObject = stream;
        await video.current.play();
        const tick = () => {
          if (stopped) return;
          const v = video.current;
          // The video leaves the page a moment before this effect is cleaned up.
          if (!v) return;
          if (v.readyState >= 2) {
            const c = canvas.current;
            c.width = v.videoWidth;
            c.height = v.videoHeight;
            const ctx = c.getContext("2d", { willReadFrequently: true });
            ctx.drawImage(v, 0, 0);
            const found = jsQR(ctx.getImageData(0, 0, c.width, c.height).data, c.width, c.height);
            const code = found && codeFrom(found.data);
            // The same QR stays in view for a while; read it once, not every frame.
            const now = Date.now();
            if (code && (code !== lastCode.current.code || now - lastCode.current.at > 6000)) {
              lastCode.current = { code, at: now };
              stillHere();
              submit(code);
            }
          }
          frame = requestAnimationFrame(tick);
        };
        tick();
      } catch {
        setCamera("denied");
      }
    })();
    return () => {
      stopped = true;
      window.clearTimeout(idleTimer);
      window.removeEventListener("pointerdown", stillHere);
      window.removeEventListener("keydown", stillHere);
      cancelAnimationFrame(frame);
      stream?.getTracks().forEach((track) => track.stop());
    };
  }, [camera, submit]);

  const [label, tone] = result ? MESSAGES[result.outcome] || MESSAGES.unknown : [];

  return (
    <div className="checkin">
      <div className="checkin-top">
        <div className="checkin-top-title">
          <a className="tag checkin-back" href={`${base}/checkin`}><Icon name="chevronLeft" /> Check-in · all events</a>
          <h1>{title}</h1>
        </div>
        <div className="checkin-count" aria-live="polite">
          <strong>{checked}</strong><span> of {confirmed} checked in</span>
          <span className="checkin-meter" aria-hidden="true"><i style={{ width: `${confirmed ? Math.min(100, (checked / confirmed) * 100) : 0}%` }} /></span>
        </div>
        <div className="checkin-top-links">
          <a className="linkish checkin-display-link" href={`${base}/checkin/${eventId}/display`} target="_blank" rel="noreferrer" title="For a laptop or TV: welcomes every guest checked in by any phone">Display screen <Icon name="external" /></a>
          <HowTo guide={PAGE_GUIDES.checkin[0]} guides={PAGE_GUIDES.checkin} className="linkish checkin-howto" />
        </div>
      </div>
      <div className="checkin-body">
        <div className="checkin-main">
        {successOpen && result?.outcome === "ok" && (
          <WelcomeCard key={result.person?.id} base={base} eventId={eventId} title={title} person={result.person} message={successMessage} onClose={closeSuccess} />
        )}
        <div className="viewfinder">
          {camera === "on" ? (
            <>
              <video ref={video} muted playsInline aria-label="Camera view" />
              <span className="frame" aria-hidden="true" />
              <button type="button" className="btn ghost small camera-off" onClick={() => setCamera("stopped")}>Turn off camera</button>
            </>
          ) : (
            <div className="form" style={{ justifyItems: "center" }}>
              <p role={camera === "idle" || camera === "stopped" ? "status" : undefined}>{camera === "denied" ? "The camera is blocked. Allow it in the browser, or type the code below." : camera === "idle" ? "The camera turned off after a few quiet minutes, to save battery. Turn it on when the next guest is ready." : camera === "stopped" ? "The camera is off. Turn it on when the next guest is ready, or type the code or find them by name below." : "Point the camera at the QR on their confirmation."}</p>
              <button type="button" className="btn gold" onClick={() => setCamera("on")}>{camera === "idle" || camera === "stopped" ? "Turn on camera" : "Start camera"}</button>
            </div>
          )}
          <canvas ref={canvas} hidden />
        </div>

        {result && (
          <section className={`checkin-result is-${tone}`} role="status" aria-live="assertive" ref={resultCard}>
            <div className="checkin-result-head">
              <Icon name={tone === "good" ? "check" : "warning"} />
              <strong>{label}</strong>
              <button type="button" className="checkin-result-close" aria-label="Dismiss" onClick={() => setResult(null)}><Icon name="close" /></button>
            </div>
            {result.person && (
              <>
                <p className="checkin-result-name">{result.person.name || "—"}</p>
                <p className="small">{result.person.furbaby ? `with ${result.person.furbaby}` : "No furbaby listed"}{result.person.ticket ? ` · ${result.person.ticket}` : ""}{result.person.feeStatus ? ` · fee: ${FEE_TEXT[result.person.feeStatus] || result.person.feeStatus}` : ""}</p>
                {result.outcome === "unpaid" && <p className="small">Not checked in. Someone with fee access checks the payment on their registration, then scan again or check them in by name.</p>}
                {result.outcome === "consent-required" && <p className="small">Not checked in yet. Ask them to open their private RSVP page and complete the acknowledgement, then scan again.{canOverride ? " Or, if they've agreed in person, check them in anyway." : ""}</p>}
                {result.outcome === "consent-required" && canOverride && result.person.id && (
                  overrideId === result.person.id ? (
                    <div className="actions checkin-override" role="group" aria-label="Check in without the acknowledgement">
                      <p className="small"><strong>Check {result.person.name || "them"} in without the acknowledgement?</strong> Your name and the time are saved on their registration.</p>
                      <button type="button" className="btn gold small" onClick={() => { const id = result.person.id; setOverrideId(null); record(() => checkInByName(eventId, id, { overrideConsent: true }), false, true); }}>Yes, check in anyway</button>
                      <button type="button" className="btn ghost small" onClick={() => setOverrideId(null)}>Not now</button>
                    </div>
                  ) : (
                    <div className="actions"><button type="button" className="btn gold small" onClick={() => setOverrideId(result.person.id)}>Check in anyway</button></div>
                  )
                )}
                <div className="actions">
                  {result.person.under18 && <span className="chip warn">Under 18 · guardian: {result.person.guardian}</span>}
                  {!result.person.photoConsent && <span className="chip alert">No photos · tell the photographers</span>}
                  {tone !== "good" && result.person.id && <a className="btn ghost small" href={`${base}/registrations/${eventId}/r/${result.person.id}`}>Open their registration</a>}
                </div>
                {result.person.vaccines?.length > 0 && (
                  <p className="checkin-vaccines small">
                    <span>Vaccines:</span>
                    {result.person.vaccines.map((v) => (
                      <span key={v.key} className={`chip${v.state === "verified" ? " good" : v.state === "missing" && v.required ? " warn" : ""}`}>
                        {v.state === "verified" && <Icon name="check" />} {v.short}{v.state === "uploaded" ? " · to check" : v.state === "missing" ? " · missing" : ""}
                      </span>
                    ))}
                  </p>
                )}
              </>
            )}
          </section>
        )}

        <form className="checkin-code" onSubmit={(event) => { event.preventDefault(); submit(codeFrom(manual)); setManual(""); }}>
          <label className="field">
            <span>No camera? Type the code</span>
            <span className="checkin-code-row">
              <input type="text" inputMode="text" autoCapitalize="characters" autoComplete="off" value={manual} onChange={(event) => setManual(event.target.value)} placeholder="10 letters and numbers" />
              <ConfirmButton
                className="btn ghost"
                title="Check in this code?"
                echo={[]}
                items={[`The matching registration is checked in to ${title}`, "The check-in time is saved under your admin account"]}
                yes="Yes, check in"
                tone="ghost"
              >Check in</ConfirmButton>
            </span>
          </label>
        </form>
        <p className="small checkin-noqr">No QR with them? <button type="button" className="btn ghost small" onClick={findByName}>Find them by name</button></p>
        </div>

        <section className="card checkin-list" aria-label="Guests">
          <nav className="tabs" aria-label="Show">
            <button type="button" aria-pressed={view === "in"} aria-current={view === "in" ? "page" : undefined} onClick={() => setView("in")}>Checked in{list ? ` · ${list.length}` : ""}</button>
            <button type="button" aria-pressed={view === "waiting"} aria-current={view === "waiting" ? "page" : undefined} onClick={() => setView("waiting")}>Not checked in{waiting ? ` · ${waiting.length}` : ""}</button>
          </nav>
          <label className="field"><span className="visually-hidden">Search guests</span><input ref={searchBox} type="search" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search by name or furbaby" /></label>
          {(list === null || waiting === null) ? <p className="small muted">Loading…</p> : (() => {
            const q = search.trim().toLowerCase();
            const match = (row) => row.name.toLowerCase().includes(q) || row.furbaby.toLowerCase().includes(q);
            // Searching looks through everyone, in or not, so a name is found whichever tab is open.
            const shown = q
              ? [...waiting.filter(match).map((row) => ({ ...row, isIn: false })), ...list.filter(match).map((row) => ({ ...row, isIn: true }))]
              : (view === "in" ? list.map((row) => ({ ...row, isIn: true })) : waiting.map((row) => ({ ...row, isIn: false })));
            if (!shown.length) return <p className="small muted">{q ? "No one by that name. Check the spelling, or try their furbaby's name." : view === "in" ? "No one has checked in yet." : "Everyone confirmed is in."}</p>;
            return (
              <ol>
                {shown.map((row) => (
                  <li key={row.id}>
                    {row.photo.source !== "initials"
                      ? <img className="person-avatar" src={`${base}/checkin/photo/${eventId}/${row.id}?v=${encodeURIComponent(row.photo.version)}`} alt="" width={36} height={36} style={{ width: 36, height: 36 }} loading="lazy" />
                      : <span className="person-avatar is-empty" style={{ width: 36, height: 36, fontSize: 13 }} aria-hidden="true">{row.initials}</span>}
                    <span><strong>{row.name}</strong>{row.furbaby && <><br /><span className="small muted">with {row.furbaby}</span></>}{row.manual && <><br /><span className="small muted">Added by hand</span></>}</span>
                    {!row.isIn && (confirmingId === row.id ? (
                      <span className="checkin-list-act is-confirming">
                        <button type="button" className="btn gold small" onClick={() => { setConfirmingId(null); record(() => checkInByName(eventId, row.id), true); }}>Yes, check in</button>
                        <button type="button" className="btn ghost small" onClick={() => setConfirmingId(null)}>Cancel</button>
                      </span>
                    ) : (
                      <button type="button" className="btn ghost small checkin-list-act" aria-label={`Check in ${row.name}`} onClick={() => setConfirmingId(row.id)}>Check in</button>
                    ))}
                    {row.isIn && <span className="small checkin-list-time">{q && <span className="chip good">In</span>} {row.at ? new Intl.DateTimeFormat("en-PH", { timeStyle: "short", timeZone: "Asia/Manila" }).format(new Date(row.at)) : ""}</span>}
                  </li>
                ))}
              </ol>
            );
          })()}
        </section>
      </div>
    </div>
  );
}
