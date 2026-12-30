/** A tennis ball with a furbaby's and furparent's names on it. The lettering scales with the ball. */
export default function PromiseBall({ furbaby, person, ball = "gold" }) {
  const name = furbaby || person || "You";
  return (
    <span className={`promise-ball is-${ball}`}>
      <img src={`/promises/ball-${ball}.webp`} alt="" width="480" height="480" />
      <span className="promise-ball-names">
        <span style={{ fontSize: `${Math.min(17, 92 / Math.max(name.length, 4))}cqw` }}>{name}</span>
        {furbaby && person ? <span className="promise-ball-person">&amp; {person}</span> : null}
      </span>
    </span>
  );
}
