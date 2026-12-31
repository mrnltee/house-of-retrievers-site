import { useEffect, useRef, useState } from "react";
import Icon from "./Icon";
import PromiseBall from "./PromiseBall";
import PromiseBurst from "./PromiseBurst";
import ShareMenu from "./ShareMenu";
import { trackCta } from "../lib/analytics.mjs";
import { PRIVACY_URL } from "../lib/siteSeo.mjs";
import { bounce } from "../lib/promiseMotion.mjs";
import { BALLS, PROMISE_IDEAS, PROMISE_LIMITS, pickBall } from "../lib/promises.mjs";
import { promiseShare } from "../lib/share.mjs";
import { HONEYPOT_FIELD } from "../lib/spamGuard.mjs";

/** A field's label with how much of its limit is used. Screen readers get the limit once, through `id`, not every key press. */
function LimitLabel({ children, id, value, max }) {
  return (
    <span className="promise-label">
      <span>{children}</span>
      <span className={`promise-count${value.length >= max ? " is-full" : ""}`} aria-hidden="true">{value.length}/{max}</span>
      <span id={id} hidden>Up to {max} characters</span>
    </span>
  );
}

const colorName = (colour) => colour[0].toUpperCase() + colour.slice(1);

/**
 * The pop-up where a visitor puts their names and promise on a ball. It opens by itself on the first visit
 * (HomePage) and from "Make your promise". Closing it keeps what was typed until the page is left.
 */
export default function PromiseDialog({ open, onClose, onSent, onJoin, onSeeBall }) {
  const dialog = useRef(null);
  const openedAt = useRef(0);
  const [furbaby, setFurbaby] = useState("");
  const [person, setPerson] = useState("");
  const [promise, setPromise] = useState("");
  const [ball, setBall] = useState("gold");
  const [ok, setOk] = useState(false);
  const [sent, setSent] = useState(null);
  const [error, setError] = useState("");
  const [sending, setSending] = useState(false);

  const hop = (size) => bounce(dialog.current?.querySelector(".promise-ball"), size);

  useEffect(() => {
    if (!open) { dialog.current?.close(); return; }
    if (dialog.current?.open) return;
    openedAt.current ||= Date.now(); // the first time: reopening keeps what was typed
    dialog.current?.showModal();
    dialog.current?.querySelector("h2")?.focus();
  }, [open]);
  // Starts on any of them, so the gallery stays mixed. Picked in the browser: the page is cached for everyone.
  useEffect(() => setBall(pickBall()), []);
  // The button they pressed is gone once it's sent: take them to the good news.
  useEffect(() => { if (sent) { dialog.current?.querySelector("h2")?.focus(); hop(0.12); } }, [sent]);

  const submit = async (event) => {
    event.preventDefault();
    if (sending) return;
    if (!ok) { setError("Tick the box so we can show your ball here."); return; }
    setSending(true);
    setError("");
    try {
      const response = await fetch("/api/promises", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ furbaby, person, promise, ball, ok, [HONEYPOT_FIELD]: new FormData(event.target).get(HONEYPOT_FIELD) || "", elapsedMs: Date.now() - openedAt.current }),
      });
      const result = await response.json().catch(() => null);
      if (!response.ok || !result?.promise) { setError(result?.error || "That didn’t go through. Mind trying again?"); return; }
      trackCta("promise_sent", "promise_dialog");
      const mine = { ...result.promise, live: Boolean(result.live) };
      setSent(mine);
      onSent(mine);
    } catch {
      setError("We couldn’t reach the server. Check your connection and give it another go?");
    } finally {
      setSending(false);
    }
  };

  return (
    <dialog ref={dialog} className="promise-dialog" aria-labelledby="promise-title" onClose={(e) => { if (e.target === e.currentTarget) onClose(); }} onClick={(e) => { if (e.target === dialog.current) onClose(); }} data-lenis-prevent>
      <div className="promise-box">
        <button type="button" className="promise-close" onClick={onClose} aria-label="Close"><Icon name="close" size={20} /></button>
        <div className="promise-preview" aria-hidden="true"><PromiseBall furbaby={sent ? sent.furbaby : furbaby.trim()} person={sent ? sent.person : person.trim()} ball={sent?.ball || ball} />{sent ? <PromiseBurst kind="party" /> : null}</div>
        {sent ? (
          <div className="promise-form">
            <h2 id="promise-title" tabIndex={-1}>Your ball is on the grass</h2>
            <p>{sent.live ? "Everyone can read it now." : "We’ll take a quick look before everyone else can see it."} Come and keep that promise with us?</p>
            <div className="promise-actions">
              <button type="button" className="button primary" onClick={() => { trackCta("join_from_promise", "promise_dialog"); onJoin(sent); }}>Join the pack <Icon name="arrow" size={20} /></button>
              <button type="button" className="promise-link" onClick={onSeeBall}>See your ball</button>
            </div>
            {sent.live ? <><p>Share it with your friends:</p><ShareMenu share={promiseShare(sent, true)} inline /></> : null}
          </div>
        ) : (
          <form className="promise-form" onSubmit={submit}>
            <h2 id="promise-title" tabIndex={-1}>What will you promise in 2027?</h2>
            <p>Put your names on the ball and add it to the pack’s.</p>
            <div className="join-trap" aria-hidden="true"><label>Website<input type="text" name={HONEYPOT_FIELD} tabIndex={-1} autoComplete="off" defaultValue="" /></label></div>
            <div className="promise-names">
              <label><LimitLabel id="promise-furbaby-max" value={furbaby} max={PROMISE_LIMITS.furbaby}>Your furbaby</LimitLabel><input type="text" aria-describedby="promise-furbaby-max" maxLength={PROMISE_LIMITS.furbaby} autoComplete="off" placeholder="Mochi" value={furbaby} onChange={(e) => setFurbaby(e.target.value)} /></label>
              <label><LimitLabel id="promise-person-max" value={person} max={PROMISE_LIMITS.person}>You, first name only</LimitLabel><input type="text" aria-describedby="promise-person-max" required maxLength={PROMISE_LIMITS.person} autoComplete="given-name" placeholder="Ana" value={person} onChange={(e) => setPerson(e.target.value)} /></label>
            </div>
            <small>No dog yet? Leave the first one blank.</small>
            <fieldset className="promise-colours">
              <legend>Ball color <span aria-hidden="true">{colorName(ball)}</span></legend>
              {BALLS.map((colour) => (
                <label key={colour} title={colorName(colour)}>
                  <input type="radio" name="ball" value={colour} checked={ball === colour} onChange={() => { setBall(colour); hop(0.1); }} />
                  <img src={`/promises/ball-${colour}-s.webp`} alt={colorName(colour)} width="38" height="38" />
                </label>
              ))}
            </fieldset>
            <label className="promise-text"><LimitLabel id="promise-text-max" value={promise} max={PROMISE_LIMITS.promise}>Your promise for 2027</LimitLabel><textarea aria-describedby="promise-text-max promise-rules" rows={2} required maxLength={PROMISE_LIMITS.promise} value={promise} onChange={(e) => setPromise(e.target.value)} placeholder="We’ll…" /></label>
            <div className="promise-rules" id="promise-rules">
              <p>It goes on the website right away. Please leave out:</p>
              <ul>
                <li>Swearing, or unkind words about anyone</li>
                <li>Full names, addresses and contact details</li>
                <li>Links, ads and selling</li>
                <li>Code or scripts (we block these)</li>
              </ul>
            </div>
            <div className="promise-ideas"><span>Need an idea?</span>
              {PROMISE_IDEAS.map((idea) => <button type="button" className="promise-link" key={idea.label} onClick={() => setPromise(idea.text)}>{idea.label}</button>)}
            </div>
            <label className="promise-ok"><input type="checkbox" checked={ok} onChange={(e) => { setOk(e.target.checked); setError(""); }} /><span>House of Retrievers can show our names and promise on this website, where anyone can share them. <a href={PRIVACY_URL} target="_blank" rel="noreferrer">Privacy notice</a></span></label>
            {error ? <p className="promise-error" role="alert">{error}</p> : null}
            <button type="submit" className="button promise-dark" disabled={sending}>{sending ? "Adding…" : "Add your promise"}</button>
          </form>
        )}
      </div>
    </dialog>
  );
}
