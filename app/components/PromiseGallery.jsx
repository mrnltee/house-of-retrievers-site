import { useState } from "react";
import PromiseBall from "./PromiseBall";
import { promiseNames } from "../lib/promises.mjs";

/**
 * Approved promises as balls on the grass; pressing one reads it out above. `mine` is this visitor's own, first: it shows
 * here at once, before the cached page catches up or while HoR takes a look.
 */
export default function PromiseGallery({ first, more: moreAtFirst, mine }) {
  const [extra, setExtra] = useState([]);
  const [more, setMore] = useState(moreAtFirst);
  const [picked, setPicked] = useState(null);
  const [error, setError] = useState("");
  const approved = [...first, ...extra];
  const waiting = mine && !approved.some((p) => p.id === mine.id);
  const all = waiting ? [mine, ...approved] : approved;
  if (!all.length) return null;
  const open = all.find((p) => p.id === picked) || all[0];

  const loadMore = async () => {
    setError("");
    try {
      const response = await fetch(`/api/promises?before=${approved.at(-1).id}`);
      if (!response.ok) throw new Error();
      const next = await response.json();
      setExtra((list) => [...list, ...next.list]);
      setMore(next.more);
    } catch {
      setError("We couldn’t load more just now. Try again?");
    }
  };

  return (
    <section className="promise-lawn" id="promises" aria-labelledby="promises-title">
      <div className="promise-lawn-head">
        <div><h2 id="promises-title" tabIndex={-1}>What the pack has promised</h2><p>Tap a ball to read its promise.</p></div>
        <div className="promise-note" aria-live="polite">
          <p className={open.promise.length > 80 ? "is-long" : undefined}>{open.promise}</p>
          <strong>{promiseNames(open)}</strong>
          {waiting && open === mine && !mine.live ? <small>Only you can see this one until House of Retrievers has taken a look.</small> : null}
        </div>
      </div>
      <ul className="promise-balls">
        {all.map((p) => (
          <li key={p.id}><button type="button" aria-pressed={p === open} aria-label={`Read the promise from ${promiseNames(p)}`} onClick={() => setPicked(p.id)}><PromiseBall {...p} /></button></li>
        ))}
      </ul>
      {more ? <button type="button" className="promise-more" onClick={loadMore}>Show more promises</button> : null}
      {error ? <p role="alert">{error}</p> : null}
    </section>
  );
}
