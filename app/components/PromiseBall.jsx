import { Fragment } from "react";
import { ballInk, ballLettering } from "../lib/promises.mjs";

/** Lettering that grows with the ball, but is never too small to read. */
const fit = (size, least) => ({ fontSize: `max(${least}px, ${size.toFixed(2)}cqw)` });

/** A tennis ball with a furbaby's and furparent's names on it. The lettering scales with the ball and the names. The body is what bounces (promiseMotion.mjs). */
export default function PromiseBall({ furbaby, person, ball = "gold" }) {
  const { name, nameSize, and, andSize } = ballLettering({ furbaby, person });
  return (
    <span className="promise-ball" style={{ color: ballInk(ball) }}>
      <span className="promise-ball-body">
        {/* The small picture, already loaded by the color picker, shows until the big one is in; the key drops the last color at once. */}
        <img key={ball} src={`/promises/ball-${ball}.webp`} style={{ backgroundImage: `url(/promises/ball-${ball}-s.webp)` }} alt="" width="480" height="480" />
        <span className="promise-ball-names">
          <span style={fit(nameSize, 9)}>
            {name.map((line, i) => <Fragment key={line + i}>{i > 0 ? <br /> : null}{line}</Fragment>)}
          </span>
          {and ? <span style={fit(andSize, 8)}>{and}</span> : null}
        </span>
      </span>
    </span>
  );
}
