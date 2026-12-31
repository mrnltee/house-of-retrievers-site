import { useEffect, useRef, useState } from "react";
import { trackCta } from "../lib/analytics.mjs";
import { packLineup } from "../lib/packLineup.mjs";
import usePackGaze from "./usePackGaze";

const pc = (n) => `${n.toFixed(3)}%`;

/** One size of the park. The other is display: none, so its lazy pictures are never fetched. */
function Park({ size, dogs, onThrow }) {
  const end = size === "phone" ? "-phone" : "";
  return (
    <div className={`promise-park is-${size}`}>
      <div className="promise-grass is-back" style={{ backgroundImage: `url(/promises/grass-back${end}.webp)` }} />
      <div className="promise-pack">
        {dogs?.map((d) => (
          <span key={d.dog} className="promise-dog" data-dog={d.dog} data-flip={d.flip} style={{ left: pc(d.left), bottom: pc(d.bottom), width: pc(d.width), zIndex: d.z, transform: d.flip ? "scaleX(-1)" : undefined }}>
            <img src={`/promises/dog-${d.dog}.webp`} alt="" loading="lazy" />
            <canvas aria-hidden="true" />
          </span>
        ))}
        <button type="button" className="promise-toss" onClick={onThrow} aria-label="Throw the ball so the dogs swap places" title="Throw the ball">
          <img src="/promises/toss.webp" alt="" width="500" height="360" loading="lazy" />
        </button>
      </div>
      <div className="promise-grass is-front" style={{ backgroundImage: `url(/promises/grass-front${end}.webp)` }} />
    </div>
  );
}

/** The home page's opening screen for the January 2027 promises. The dogs take new places on every visit. */
export default function PromiseHero({ canPromise, hasPromises, onPromise }) {
  const [dogs, setDogs] = useState(null);
  const shuffle = () => setDogs({ wide: packLineup(), phone: packLineup({ phone: true }) });
  // Picked in the browser, behind the opening splash: the page itself is cached and the same for everyone.
  useEffect(shuffle, []);
  const hero = useRef(null);
  usePackGaze(hero);
  return (
    <section className="promise-hero" id="top" ref={hero}>
      <div className="promise-scene">
        <picture>
          <source media="(max-width: 640px)" srcSet="/promises/park-phone.webp" />
          <img className="promise-sky" src="/promises/park.webp" alt="Illustration: dogs of many breeds sit in a grassy dog park at sunrise, watching a blue tennis ball fly over the ramp and tunnel" fetchPriority="high" />
        </picture>
        <div className="promise-copy">
          <p className="promise-tagline">Good dogs. Good people. Greater Good.</p>
          <h1>What will you promise in 2027?</h1>
          <p>Pick one good thing you and your furbaby will do this year. Write it on a ball and add it to the pack’s.</p>
          <div className="promise-actions">
            {canPromise ? <button type="button" className="button promise-dark" onClick={() => { trackCta("make_promise", "hero"); onPromise(); }}>Make your promise</button> : null}
            {hasPromises ? <a href="#promises">Read the promises</a> : null}
          </div>
        </div>
        <Park size="wide" dogs={dogs?.wide} onThrow={shuffle} />
        <Park size="phone" dogs={dogs?.phone} onThrow={shuffle} />
      </div>
    </section>
  );
}
