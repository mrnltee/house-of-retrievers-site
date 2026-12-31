import { useEffect, useRef, useState } from "react";
import Icon from "./Icon";
import { playAuldLangSyne } from "../lib/auldLangSyne.mjs";

const OFF_KEY = "hor-new-year-song-off";
const PRESSES = ["click", "touchend", "keydown"];
const COVERS = ".modal-backdrop, .brand-transition-interaction, dialog[open]";

/**
 * Auld Lang Syne on the home page, once per page load, from the moment the logo's 26 turns into 27: midnight in Manila, then all of
 * New Year's Day (`dressLogo` in campaign.mjs). Browsers keep a page silent until it is first clicked, tapped or typed on, so there it
 * starts with that press. The button stops it, which this browser remembers (WCAG 1.4.2), or plays it again; while a pop-up or form
 * covers the button, the song waits.
 */
export default function NewYearSong() {
  const [turned, setTurned] = useState(false);
  const [playing, setPlaying] = useState(false);
  const song = useRef({});

  useEffect(() => {
    const turn = () => setTurned(true);
    if ("yearTurned" in document.documentElement.dataset) turn();
    window.addEventListener("hor-year-turned", turn);
    return () => window.removeEventListener("hor-year-turned", turn);
  }, []);

  useEffect(() => {
    const Context = window.AudioContext || window.webkitAudioContext;
    if (!turned || !Context) return undefined;
    const ctx = new Context();
    let wanted = true;
    let hush;
    try { wanted = !window.localStorage.getItem(OFF_KEY); } catch { /* storage blocked: it plays */ }
    const begin = () => {
      if (!wanted || ctx.state !== "running") return;
      wanted = false;
      hush = playAuldLangSyne(ctx, () => setPlaying(false));
      setPlaying(true);
    };
    // Asked for here because a browser only allows sound from inside a press; one that doesn't count is refused, and the next asks again.
    const press = (event) => { if (wanted && !event.target.closest?.(".new-year-song")) ctx.resume().catch(() => {}); };
    // Looks a few times a second, so it doesn't matter how the pop-up or form was opened or closed.
    const watch = window.setInterval(() => {
      if (document.querySelector(COVERS)) { if (hush) ctx.suspend(); }
      else if (wanted) begin();
      else if (hush && ctx.state === "suspended") ctx.resume();
    }, 400);
    song.current = {
      play() {
        try { window.localStorage.removeItem(OFF_KEY); } catch { /* it holds until the next page */ }
        wanted = true;
        ctx.resume().then(begin, () => {});
      },
      stop() {
        try { window.localStorage.setItem(OFF_KEY, "1"); } catch { /* it holds until the next page */ }
        hush();
        setPlaying(false);
      },
    };
    PRESSES.forEach((type) => document.addEventListener(type, press));
    return () => {
      PRESSES.forEach((type) => document.removeEventListener(type, press));
      window.clearInterval(watch);
      ctx.close();
    };
  }, [turned]);

  if (!turned) return null;
  return (
    <button type="button" className="new-year-song" onClick={() => (playing ? song.current.stop?.() : song.current.play?.())}>
      <Icon name={playing ? "sound" : "play"} size={18} />
      {playing ? "Stop the music" : "Play Auld Lang Syne"}
    </button>
  );
}
