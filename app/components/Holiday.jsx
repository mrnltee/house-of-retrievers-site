"use client";

import { useState, useSyncExternalStore } from "react";
import { holidayHere, holidayLook } from "../lib/holiday.mjs";

const subscribe = () => () => {};
const read = () => {
  const { hostname, pathname, search } = window.location;
  return holidayHere(hostname, pathname) ? holidayLook(Date.now(), new URLSearchParams(search).get("holiday")) : null;
};

/** "christmas", "newyear" or null. Read in the browser, because pages are cached across the change of day. */
export const useHoliday = () => useSyncExternalStore(subscribe, read, () => null);

/** Someone is filling in a form, or the opening splash is up: the holiday pieces wait. */
export const holidayWaits = () => Boolean(document.querySelector(".modal-backdrop, .brand-transition, dialog[open]"));

/** On or off, as last left on this browser: `[off, toggle]`. `offAtFirst` is for a browser that hasn't chosen yet. */
export function useSavedOff(key, offAtFirst = false) {
  const [off, setOff] = useState(() => {
    try { return (window.localStorage.getItem(key) ?? (offAtFirst ? "off" : "on")) === "off"; } catch { return offAtFirst; }
  });
  const toggle = () => {
    try { window.localStorage.setItem(key, off ? "on" : "off"); } catch { /* storage blocked: it holds until the next page */ }
    setOff(!off);
  };
  return [off, toggle];
}

/**
 * A hat for one logo dog, on the logo's own 1396 x 564 canvas. It is laid over the supplied artwork, which
 * stays as it is. Drawn for the Golden; the Labrador's head is her mirror image, so his is the same hat flipped.
 */
export function LogoHat({ dog, look }) {
  if (!look) return null;
  const golden = dog === "golden";
  return (
    <g className="logo-hat" transform={golden ? undefined : "translate(558 0) scale(-1 1)"}>
      {look === "christmas" ? (
        <>
          <path d="M50 84C54 42 82 7 122 8c38 1 62 20 70 52-14-10-28-13-41-10 5 16 7 32 7 52Z" fill="#cf3527" />
          <path d="M151 50c5 16 7 32 7 52l-32-5c6-20 6-38-2-56 9 5 18 8 27 9Z" fill="#98221a" />
          <path d="M45 67c36-3 78 3 113 15 11 4 14 12 11 20s-10 12-20 9c-34-11-70-16-104-15-10 0-16-6-16-14s6-14 16-15Z" fill="#fff8e8" stroke="#6b5232" strokeOpacity=".4" strokeWidth="3" />
          <circle cx="193" cy="66" r="18" fill="#fff8e8" stroke="#6b5232" strokeOpacity=".4" strokeWidth="3" />
        </>
      ) : (
        <>
          <path d="M112 8 56 72c26 13 58 17 88 10Z" fill={golden ? "#cf3527" : "#e0ab3f"} />
          <g fill={golden ? "#fff8e8" : "#7c1d14"}>
            <circle cx="104" cy="38" r="7" /><circle cx="86" cy="60" r="7.5" /><circle cx="116" cy="66" r="7.5" /><circle cx="124" cy="44" r="5.5" /><circle cx="136" cy="78" r="5" />
          </g>
          <circle cx="112" cy="11" r="13" fill={golden ? "#e0ab3f" : "#cf3527"} />
        </>
      )}
    </g>
  );
}

const GREETING = {
  christmas: {
    title: "Merry Christmas from the whole pack",
    alt: "Nine illustrated dogs sit in the snow around a snowman in a top hat, who is holding up a Filipino parol.",
  },
  newyear: {
    title: "Happy New Year 2027 from the whole pack",
    alt: "Nine illustrated dogs, some in polka-dot party hats, sit in the snow around a snowman wearing a 2027 sash and holding a torotot.",
  },
};

/** The snowman and the dogs of the Christmas 2026 card, standing on the footer of every public page. */
export function HolidayPack() {
  const look = useHoliday();
  if (!look) return null;
  const { title, alt } = GREETING[look];
  return (
    <section className="holiday-pack" data-look={look} aria-label="Holiday greeting">
      <p className="holiday-greeting">{title}</p>
      <img src={`/holiday/pack-${look}.webp`} alt={alt} width="1560" height="720" loading="lazy" />
      <svg className="holiday-ground" viewBox="0 0 1440 90" preserveAspectRatio="none" aria-hidden="true" focusable="false">
        <path d="M0 30C150 6 300 8 470 18s300 10 470 0 330-14 500 10v62H0Z" fill="#fffdf7" />
        <path d="M0 62c200-22 380-8 600 4s520 8 840-14v38H0Z" fill="#eef0f2" />
      </svg>
    </section>
  );
}
