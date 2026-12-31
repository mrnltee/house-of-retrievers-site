import { useEffect, useLayoutEffect, useRef, useState } from "react";
import PromiseBall from "./PromiseBall";
import PromiseReactions from "./PromiseReactions";
import ShareMenu from "./ShareMenu";
import { trackCta } from "../lib/analytics.mjs";
import { bounce, calm } from "../lib/promiseMotion.mjs";
import { promiseNames } from "../lib/promises.mjs";
import { promiseShare } from "../lib/share.mjs";

/** One ball on the grass. It drops in the first time it comes into view; `late` ones were added since the page opened, so they always do. */
function LawnBall({ promise, open, late, onPick }) {
  const button = useRef(null);
  useLayoutEffect(() => {
    if (calm()) return;
    const ball = button.current.firstElementChild;
    ball.toggleAttribute("data-waiting", late); // hidden until it drops
    const seen = new IntersectionObserver((entries) => {
      if (!entries.at(-1).isIntersecting) { ball.toggleAttribute("data-waiting", true); return; }
      seen.disconnect();
      if (!ball.hasAttribute("data-waiting")) return; // on screen when the page opened: leave it be
      ball.removeAttribute("data-waiting");
      bounce(ball, 1.4, { drop: true, delay: Math.random() * 260 });
    }, { threshold: 0.3 });
    seen.observe(ball);
    return () => seen.disconnect();
  }, []);
  const hop = (size) => bounce(button.current.firstElementChild, size);
  return (
    <button ref={button} type="button" aria-pressed={open} aria-label={`Read the promise from ${promiseNames(promise)}`} onPointerEnter={(e) => { if (e.pointerType === "mouse") hop(0.12); }} onClick={() => { onPick(); hop(0.25); }}>
      <PromiseBall {...promise} />
    </button>
  );
}

/**
 * Approved promises as balls on the grass; pressing one reads it out above, where visitors can cheer it on and share it.
 * `mine` is this visitor's own, first: it shows here at once, before the cached page catches up or while HoR takes a look.
 * `shared` is the one a shared link opens at; whoever follows it gets a button to make their own.
 */
export default function PromiseGallery({ first, more: moreAtFirst, mine, shared, onPromise }) {
  const [extra, setExtra] = useState([]);
  const [more, setMore] = useState(moreAtFirst);
  const [picked, setPicked] = useState(shared?.id);
  const [error, setError] = useState("");
  const [awake, setAwake] = useState(false);
  const note = useRef(null);
  const balls = useRef(null);
  useEffect(() => setAwake(true), []);
  const listed = [...first, ...extra];
  const approved = shared && !listed.some((p) => p.id === shared.id) ? [shared, ...listed] : listed;
  const waiting = mine && !approved.some((p) => p.id === mine.id);
  const all = waiting ? [mine, ...approved] : approved;
  if (!all.length) return null;
  const open = all.find((p) => p.id === picked) || all[0];
  const onlyMine = waiting && open === mine && !mine.live;

  const pick = (id) => {
    setPicked(id);
    // The note is above the balls, so from the lower rows of a phone it has scrolled away.
    if (note.current.getBoundingClientRect().top < 0) note.current.scrollIntoView();
  };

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
        <div><h2 id="promises-title" tabIndex={-1}>What the pack has promised</h2><p>Tap a ball to read its promise, then cheer it on.</p>{shared ? <button type="button" className="button primary" onClick={() => { trackCta("make_promise", "shared_promise"); onPromise(); }}>Make your promise</button> : null}</div>
        <div className="promise-note" ref={note}>
          <div aria-live="polite">
            <div key={open.id} className="promise-read">
              <p className={open.promise.length > 80 ? "is-long" : undefined}>{open.promise}</p>
              <strong>{promiseNames(open)}</strong>
              {onlyMine ? <small>Only you can see this one until House of Retrievers has taken a look.</small> : null}
            </div>
          </div>
          {onlyMine ? null : (
            <div className="promise-foot">
              <PromiseReactions promise={open} onReact={() => bounce(balls.current.querySelector('[aria-pressed="true"]').firstElementChild, 0.5, { spin: true })} />
              <ShareMenu key={open.id} share={promiseShare(open, open.id === mine?.id)} />
            </div>
          )}
        </div>
      </div>
      <ul className="promise-balls" ref={balls}>
        {all.map((p) => <li key={p.id}><LawnBall promise={p} open={p === open} late={awake} onPick={() => pick(p.id)} /></li>)}
      </ul>
      {more ? <button type="button" className="promise-more" onClick={loadMore}>Show more promises</button> : null}
      {error ? <p role="alert">{error}</p> : null}
    </section>
  );
}
