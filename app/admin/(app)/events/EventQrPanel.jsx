"use client";

import { useState } from "react";
import Icon from "../../../components/Icon";
import ConfirmButton from "../ConfirmButton";
import { sendEventQr } from "../../actions";
import { eventQrFilename, eventQrPath, eventQrSnippet, shortEventLink } from "../../../lib/eventQr.mjs";
import { eventUrl } from "../../../lib/share.mjs";

/**
 * The event's QR code in the editor's Share card (owner, 4 Dec 2026): the code with its link under
 * it, downloads (PNG for chats and emails, SVG for print), and Copy for email, which puts the QR and
 * the link on the clipboard so they paste into Gmail together. Send to HoR's inbox emails the same
 * QR code and link to HoR (also sent by itself when an event is created or first published).
 */
export default function EventQrPanel({ id, slug, title, live, inbox = "" }) {
  const [note, setNote] = useState("");
  const url = eventUrl(slug);

  async function copyForEmail() {
    const { html, text } = eventQrSnippet({ slug, title });
    try {
      if (window.ClipboardItem && navigator.clipboard?.write) {
        await navigator.clipboard.write([new ClipboardItem({ "text/html": new Blob([html], { type: "text/html" }), "text/plain": new Blob([text], { type: "text/plain" }) })]);
        setNote("QR code and link copied. Paste them into your email.");
        return;
      }
      await navigator.clipboard.writeText(url);
      setNote("This browser can only copy the link. Download the QR code to add the picture.");
    } catch {
      setNote("Couldn't copy. Download the QR code instead.");
    }
  }

  return (
    <div className="event-qr">
      <img className="event-qr-img" src={eventQrPath(slug)} width={160} height={178} alt={`QR code for ${title}, with the link ${shortEventLink(slug)} under it`} />
      <div className="event-qr-body">
        <h3>QR code</h3>
        <p className="small">
          Scanning it opens <a className="linkish" href={url} target="_blank" rel="noreferrer">{shortEventLink(slug)}</a>, where people see the details{live ? " and RSVP" : ""}. The link is printed under the code, so it works in an email too.
        </p>
        {!live && <p className="small muted">It starts working once the event is published. If the address changes later, the old code still forwards.</p>}
        <div className="event-qr-actions">
          <a className="btn small" href={eventQrPath(slug, { download: true })} download={eventQrFilename(slug)}><Icon name="download" /> Download PNG</a>
          <a className="btn small ghost" href={eventQrPath(slug, { format: "svg", download: true })} download={eventQrFilename(slug, "svg")}><Icon name="download" /> SVG for print</a>
          <button type="button" className="btn small ghost" onClick={copyForEmail}>Copy for email</button>
          {inbox && (
            <form action={sendEventQr} className="event-qr-send">
              <input type="hidden" name="id" value={id} />
              <ConfirmButton
                className="btn small ghost"
                title="Send the QR code to HoR's inbox?"
                items={[`An email to ${inbox} with the QR code, the link under it and the event's details`, "The QR code is attached as a picture, ready for posters and chats"]}
                yes="Yes, send it"
              ><Icon name="share" /> Send to HoR&apos;s inbox</ConfirmButton>
            </form>
          )}
        </div>
        <p className="small muted" role="status" aria-live="polite">{note}</p>
      </div>
    </div>
  );
}
