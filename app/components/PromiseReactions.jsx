import { useEffect, useRef, useState } from "react";
import Icon from "./Icon";
import PromiseBurst from "./PromiseBurst";
import { bounce } from "../lib/promiseMotion.mjs";
import { REACTIONS, promiseNames } from "../lib/promises.mjs";

// What this browser has reacted to, with the count it made: { "12:heart": 5 }. The site itself never knows who reacted.
const REACTED_KEY = "hor-promise-reacted";

/** Four ways to cheer a promise on, each once per browser; pressing one again takes it back. `onReact` lets its ball on the grass join in. */
export default function PromiseReactions({ promise, onReact }) {
  const [reacted, setReacted] = useState({});
  const [counts, setCounts] = useState({}); // what the server last answered, which the page's own counts can be minutes behind
  const [burst, setBurst] = useState({ kind: null, n: 0 });
  const [error, setError] = useState("");
  const sending = useRef(new Set());

  useEffect(() => { try { setReacted(JSON.parse(window.localStorage.getItem(REACTED_KEY)) || {}); } catch { /* not ours to read */ } }, []);
  useEffect(() => { if (Object.keys(reacted).length) try { window.localStorage.setItem(REACTED_KEY, JSON.stringify(reacted)); } catch { /* storage blocked: nothing to remember */ } }, [reacted]);
  useEffect(() => setError(""), [promise.id]);

  const keyOf = (kind) => `${promise.id}:${kind}`;
  const countOf = (kind) => counts[keyOf(kind)] ?? Math.max(promise.reactions?.[kind] || 0, Number(reacted[keyOf(kind)]) || 0);

  const react = async (kind, button) => {
    const key = keyOf(kind);
    if (sending.current.has(key)) return;
    const before = countOf(kind);
    const on = !reacted[key];
    const show = (mine, count) => {
      setReacted((all) => ({ ...all, [key]: mine ? count : 0 }));
      setCounts((all) => ({ ...all, [key]: count }));
    };
    sending.current.add(key);
    setError("");
    show(on, Math.max(before + (on ? 1 : -1), 0));
    if (on) {
      setBurst(({ n }) => ({ kind, n: n + 1 }));
      bounce(button.firstElementChild, 0.5);
      onReact();
    }
    try {
      const response = await fetch("/api/promises", { method: "PATCH", keepalive: true, headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id: promise.id, kind, on }) });
      const result = await response.json().catch(() => null);
      if (response.ok && result) show(on, result.count);
      else { show(!on, before); setError(result?.error || "That didn’t go through. Mind trying again?"); }
    } catch {
      show(!on, before);
      setError("We couldn’t reach the server. Check your connection and give it another go?");
    } finally {
      sending.current.delete(key);
    }
  };

  return (
    <div className="promise-react" role="group" aria-label={`Cheer on ${promiseNames(promise)}`}>
      {REACTIONS.map(({ key: kind, label }) => {
        const count = countOf(kind);
        return (
          <button key={kind} type="button" className={`is-${kind}`} aria-pressed={Boolean(reacted[keyOf(kind)])} aria-label={count ? `${label}, ${count}` : label} onClick={(e) => react(kind, e.currentTarget)}>
            <span className="promise-react-ball"><span><Icon name={kind} size={22} /></span></span>
            <span key={`count-${count}`} className="promise-react-count">{count || ""}</span>
            {burst.kind === kind ? <PromiseBurst key={`burst-${burst.n}`} kind={kind} /> : null}
          </button>
        );
      })}
      {error ? <p role="alert">{error}</p> : null}
    </div>
  );
}
