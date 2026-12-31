import { useState } from "react";
import Icon from "./Icon";

const PIECES = { heart: 9, thumbsUp: 5, party: 26, paw: 8 };

/** What a reaction sets off: hearts float up, tennis balls bounce out, confetti falls, paws walk across the note. Each moves its own way in globals.css. */
export default function PromiseBurst({ kind }) {
  const length = PIECES[kind];
  // Spread evenly, but not in order (every count above steps by 7 without repeating), or they leave in a neat line.
  const [pieces] = useState(() => Array.from({ length }, (_, i) => ({ "--i": i, "--x": (((((i * 7) % length) + Math.random()) / length) * 2 - 1).toFixed(2), "--y": Math.random().toFixed(2) })));
  return (
    <span className={`promise-burst is-${kind}`} aria-hidden="true">
      {pieces.map((style, i) => <span key={i} style={style}>{kind === "heart" || kind === "paw" ? <Icon name={kind} /> : null}</span>)}
    </span>
  );
}
