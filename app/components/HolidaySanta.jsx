"use client";

import { useEffect, useRef, useState } from "react";
import Icon from "./Icon";
import { holidayWaits } from "./Holiday";
import { playChristmas } from "../lib/christmasSound.mjs";

const FIRST = 2500;
const AGAIN = 45000;

/**
 * Santa crossing the top of the page, now and then, with his "Ho ho ho". The bells and his voice stay
 * silent until the visitor presses the sound button: browsers block sound before a press, and nobody
 * likes a page that starts playing by itself. The choice lasts until the page is left.
 */
export default function HolidaySanta() {
  const [flying, setFlying] = useState(false);
  const [sound, setSound] = useState(false);
  const audio = useRef(null);
  const wait = useRef(FIRST);

  useEffect(() => {
    if (flying) return undefined;
    let timer;
    const leave = () => {
      if (document.hidden || holidayWaits()) {
        timer = window.setTimeout(leave, 1000);
        return;
      }
      wait.current = AGAIN;
      setFlying(true);
    };
    timer = window.setTimeout(leave, wait.current);
    return () => window.clearTimeout(timer);
  }, [flying]);

  useEffect(() => {
    if (!flying || !sound) return undefined;
    audio.current.resume();
    return playChristmas(audio.current);
  }, [flying, sound]);

  useEffect(() => () => { audio.current?.close(); }, []);

  const toggle = () => {
    // Made inside the press, which is what lets a browser play it.
    audio.current ??= new (window.AudioContext || window.webkitAudioContext)();
    setSound(!sound);
    if (!sound) setFlying(true);
  };
  const label = `Turn ${sound ? "off" : "on"} the Christmas sounds`;
  return (
    <>
      {flying && (
        <div className="holiday-santa" aria-hidden="true" onAnimationEnd={(event) => { if (event.target === event.currentTarget) setFlying(false); }}>
          <img src="/holiday/santa.svg" alt="" width="484" height="146" />
          <span>Ho ho ho!</span>
        </div>
      )}
      <button type="button" className={`holiday-toggle${sound ? "" : " is-off"}`} onClick={toggle} aria-label={label} title={label}>
        <Icon name="sound" size={20} />
      </button>
    </>
  );
}
