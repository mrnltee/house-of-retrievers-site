"use client";

import { useEffect, useId, useRef, useState } from "react";
import Icon from "./Icon";
import { eventShare, shareLinks } from "../lib/share.mjs";

async function copyText(text) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}

/**
 * "Share" for one event, or for anything else through `share` (a 2027 promise: promiseShare).
 * On phones the system share sheet comes first (it reaches Instagram, Messenger and Viber
 * directly); every device also gets Facebook, X and Threads links, the link itself, and an
 * event's caption to paste into Instagram.
 * `inline` shows the options without the toggle (used in the admin);
 * `compact` makes the toggle an icon button with a hidden label.
 */
export default function ShareMenu({ event, share = eventShare(event), inline = false, compact = false, className = "" }) {
  const [open, setOpen] = useState(inline);
  const [note, setNote] = useState("");
  const [canNativeShare, setCanNativeShare] = useState(false);
  const wrapRef = useRef(null);
  const listId = useId();

  useEffect(() => setCanNativeShare(typeof navigator !== "undefined" && typeof navigator.share === "function"), []);

  useEffect(() => {
    if (!open || inline) return undefined;
    const onKey = (e) => {
      if (e.key !== "Escape") return;
      if (wrapRef.current?.contains(document.activeElement)) wrapRef.current.querySelector(".share-toggle").focus();
      setOpen(false);
    };
    const onClick = (e) => wrapRef.current && !wrapRef.current.contains(e.target) && setOpen(false);
    window.addEventListener("keydown", onKey);
    document.addEventListener("pointerdown", onClick);
    return () => {
      window.removeEventListener("keydown", onKey);
      document.removeEventListener("pointerdown", onClick);
    };
  }, [open, inline]);

  async function nativeShare() {
    try {
      await navigator.share({ title: share.title, text: share.line, url: share.url });
    } catch {
      // Closing the share sheet is not an error worth showing.
    }
  }

  async function copy(kind) {
    const ok = await copyText(kind === "caption" ? share.caption : share.url);
    setNote(ok ? (kind === "caption" ? "Caption copied. Paste it into your Instagram post or story." : "Link copied.") : "Couldn't copy. Press and hold to copy instead.");
  }

  return (
    <div className={`share ${inline ? "share-inline" : ""} ${className}`} ref={wrapRef}>
      {!inline && (
        <button type="button" className={`share-toggle${compact ? " is-compact" : ""}`} aria-expanded={open} aria-controls={listId} onClick={() => setOpen(!open)}>
          <Icon name="share" size={compact ? 18 : 16} /> <span className={compact ? "visually-hidden" : undefined}>Share{compact ? ` ${share.title}` : ""}</span>
        </button>
      )}
      {open && (
        <div className="share-panel" id={listId}>
          <ul className="share-options">
            {canNativeShare && (
              <li><button type="button" onClick={nativeShare}>Share from this phone…</button></li>
            )}
            {shareLinks(share).map((link) => (
              <li key={link.id}>
                <a href={link.href} target="_blank" rel="noopener noreferrer">{link.label}</a>
              </li>
            ))}
            {share.caption ? <li><button type="button" onClick={() => copy("caption")}>Instagram: copy caption</button></li> : null}
            <li><button type="button" onClick={() => copy("link")}>Copy link</button></li>
          </ul>
          <p className="share-note" role="status">{note}</p>
        </div>
      )}
    </div>
  );
}
