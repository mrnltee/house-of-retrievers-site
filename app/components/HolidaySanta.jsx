"use client";

import { useEffect, useRef, useState } from "react";
import Icon from "./Icon";
import { holidayWaits, useSavedOff } from "./Holiday";
import { playChristmas } from "../lib/christmasSound.mjs";

const FIRST = 2500;
const AGAIN = 45000;
const PRESSES = ["click", "touchend", "keydown"];

/**
 * Santa crossing the top of the page, now and then, with bells and his "Ho ho ho". The sound is on until
 * the visitor turns it off with the round button, which this browser remembers (WCAG 1.4.2). Browsers keep
 * a page silent until it is first clicked, tapped or typed on, so that press brings him round to be heard.
 */
export default function HolidaySanta() {
  const [flying, setFlying] = useState(false);
  const [silent, toggleSilent] = useSavedOff("hor-holiday-sound");
  const [calls, setCalls] = useState(0);
  const audio = useRef(null);
  const laugh = useRef(null);
  const wait = useRef(FIRST);

  useEffect(() => {
    const Context = window.AudioContext || window.webkitAudioContext;
    if (!Context) return undefined;
    const ctx = new Context();
    audio.current = ctx;
    fetch("/holiday/ho-ho-ho.mp3")
      .then((file) => file.arrayBuffer())
      .then((bytes) => ctx.decodeAudioData(bytes))
      .then((sound) => { laugh.current = sound; })
      .catch(() => { /* the bells play without him */ });
    return () => { ctx.close(); };
  }, []);

  // Runs inside a press, which is what lets a browser play sound. He sets off at once, or again as soon as he lands.
  const call = () => audio.current?.resume().then(() => {
    wait.current = 0;
    setCalls((count) => count + 1);
  }, () => { /* the page was left first */ });

  useEffect(() => {
    if (silent) return undefined;
    const wake = () => { if (audio.current?.state !== "running") call(); };
    PRESSES.forEach((press) => document.addEventListener(press, wake));
    return () => PRESSES.forEach((press) => document.removeEventListener(press, wake));
  }, [silent]);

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
  }, [flying, calls]);

  useEffect(() => {
    if (!flying || silent || audio.current?.state !== "running") return undefined;
    return playChristmas(audio.current, laugh.current);
  }, [flying, silent]);

  const toggle = () => {
    toggleSilent();
    if (silent) call();
  };
  const label = `Turn ${silent ? "on" : "off"} the Christmas sounds`;
  return (
    <>
      {flying && (
        <div className="holiday-santa" aria-hidden="true" onAnimationEnd={(event) => { if (event.target === event.currentTarget) setFlying(false); }}>
          <img src="/holiday/santa.svg" alt="" width="484" height="146" />
          <span>Ho ho ho!</span>
        </div>
      )}
      <button type="button" className={`holiday-toggle${silent ? " is-off" : ""}`} onClick={toggle} aria-label={label} title={label}>
        <Icon name="sound" size={20} />
      </button>
    </>
  );
}
