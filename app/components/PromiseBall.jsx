import { Fragment } from "react";
import { ballLines } from "../lib/promises.mjs";

/** Lettering size as a share of the ball: the longer the line, the smaller, but never too small to read. */
const fit = (length, most, least) => ({ fontSize: `max(${least}px, ${Math.min(most, 92 / Math.max(length, 4)).toFixed(2)}cqw)` });

/** A tennis ball with a furbaby's and furparent's names on it. The lettering scales with the ball and the names. The body is what bounces (promiseMotion.mjs). */
export default function PromiseBall({ furbaby, person, ball = "gold" }) {
  const lines = ballLines(furbaby || person || "You");
  return (
    <span className={`promise-ball is-${ball}`}>
      <span className="promise-ball-body">
        {/* The small picture, already loaded by the color picker, shows until the big one is in; the key drops the last color at once. */}
        <img key={ball} src={`/promises/ball-${ball}.webp`} style={{ backgroundImage: `url(/promises/ball-${ball}-s.webp)` }} alt="" width="480" height="480" />
        <span className="promise-ball-names">
          <span style={fit(Math.max(...lines.map((line) => line.length)), lines.length > 1 ? 13 : 17, 9)}>
            {lines.map((line, i) => <Fragment key={line + i}>{i > 0 ? <br /> : null}{line}</Fragment>)}
          </span>
          {furbaby && person ? <span style={fit(person.length + 2, 9.5, 8)}>&amp; {person}</span> : null}
        </span>
      </span>
    </span>
  );
}
