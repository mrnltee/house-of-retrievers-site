"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { usePathname } from "next/navigation";
import Icon from "./Icon";
import { holidayWaits, useHoliday } from "./Holiday";
import HolidaySanta from "./HolidaySanta";
import { snowHere } from "../lib/holiday.mjs";

const CALM = "(prefers-reduced-motion: reduce)";
const watchCalm = (tell) => {
  const query = window.matchMedia(CALM);
  query.addEventListener("change", tell);
  return () => query.removeEventListener("change", tell);
};
const SAVED = "hor-holiday-snow";
const savedOff = () => {
  try { return window.localStorage.getItem(SAVED) === "off"; } catch { return false; }
};

const between = (min, max) => min + Math.random() * (max - min);
const pick = (list) => list[Math.floor(Math.random() * list.length)];
const PARTY = ["#e0ab3f", "#fff8e8", "#cf3527", "#2c6b4d"];
// White alone disappears on the ivory sections, so every flake carries a soft slate edge.
const EDGE = "rgba(84, 104, 134, .62)";

function sprite(size, draw) {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext("2d");
  ctx.translate(size / 2, size / 2);
  draw(ctx, size / 2);
  return canvas;
}

/** A six-armed crystal with its own random branches, so no two of the set are alike. */
const crystal = () => sprite(72, (ctx, half) => {
  const reach = half - 6;
  const branches = Array.from({ length: 2 + Math.floor(Math.random() * 3) }, () => [between(0.28, 0.86), between(0.16, 0.4)]);
  const core = Math.random() < 0.5 ? between(0.14, 0.26) * reach : 0;
  const arm = new Path2D();
  arm.moveTo(0, 0);
  arm.lineTo(0, -reach);
  for (const [along, length] of branches) {
    const y = -reach * along;
    const out = reach * length * (1.15 - along * 0.55);
    arm.moveTo(-out * 0.87, y - out * 0.5);
    arm.lineTo(0, y);
    arm.lineTo(out * 0.87, y - out * 0.5);
  }
  if (core) {
    arm.moveTo(0, -core);
    arm.lineTo(core * 0.87, -core / 2);
  }
  ctx.lineCap = "round";
  for (const [color, width] of [[EDGE, 6], ["#ffffff", 3]]) {
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    for (let i = 0; i < 6; i++) {
      ctx.stroke(arm);
      ctx.rotate(Math.PI / 3);
    }
  }
});

const bit = () => sprite(32, (ctx, half) => {
  const glow = ctx.createRadialGradient(0, 0, 0, 0, 0, half);
  glow.addColorStop(0, "#ffffff");
  glow.addColorStop(0.3, "#ffffff");
  glow.addColorStop(0.66, "rgba(170, 184, 206, .8)");
  glow.addColorStop(1, "rgba(150, 166, 192, 0)");
  ctx.fillStyle = glow;
  ctx.fillRect(-half, -half, half * 2, half * 2);
});

const spark = (color) => sprite(32, (ctx, half) => {
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const r = i % 2 ? half * 0.24 : half * 0.94;
    ctx.lineTo(Math.sin(i * Math.PI / 4) * r, -Math.cos(i * Math.PI / 4) * r);
  }
  ctx.closePath();
  ctx.fillStyle = color;
  ctx.fill();
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = "rgba(60, 40, 20, .35)";
  ctx.stroke();
});

/** Snow (and confetti at New Year) over the page, plus a sprinkle that falls from the mouse. Returns its stop. */
function startSnow(canvas, look) {
  const ctx = canvas.getContext("2d");
  if (!ctx) return () => {};
  const newYear = look === "newyear";
  const crystals = Array.from({ length: 10 }, crystal);
  const dot = bit();
  const sparks = (newYear ? PARTY : ["#e0ab3f", "#fff8e8", "#cf3527"]).map(spark);
  let width = 0;
  let height = 0;
  let falling = [];
  const sprinkles = [];

  const drop = () => {
    const depth = between(0.35, 1);
    const roll = Math.random();
    const kind = newYear && roll < 0.5 ? "confetti" : roll > 0.74 ? "crystal" : "bit";
    return {
      kind,
      depth,
      image: kind === "crystal" ? pick(crystals) : dot,
      color: pick(PARTY),
      round: Math.random() < 0.4,
      size: depth * (kind === "crystal" ? between(14, 34) : kind === "confetti" ? between(7, 11) : between(4, 10)),
      x: Math.random() * width,
      y: Math.random() * height,
      speed: depth * (kind === "confetti" ? between(46, 84) : between(26, 62)),
      sway: between(6, 22),
      phase: between(0, 6.28),
      turn: between(0, 6.28),
      spin: between(-0.7, 0.7) * (kind === "confetti" ? 3 : 1),
    };
  };

  const fit = () => {
    const ratio = Math.min(window.devicePixelRatio || 1, 2);
    width = window.innerWidth;
    height = window.innerHeight;
    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(height * ratio);
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    const count = Math.round(Math.min(110, Math.max(32, (width * height) / 13000)));
    falling = Array.from({ length: count }, (_, i) => falling[i] ?? drop());
  };

  const paint = (p, alpha) => {
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.translate(p.x, p.y);
    ctx.rotate(p.turn);
    if (p.kind === "confetti") {
      ctx.scale(1, Math.cos(p.phase * 2.2)); // tumbling
      ctx.fillStyle = p.color;
      ctx.beginPath();
      if (p.round) ctx.arc(0, 0, p.size / 2, 0, 6.2832);
      else ctx.rect(-p.size / 2, -p.size / 3.4, p.size, p.size / 1.7);
      ctx.fill();
    } else {
      ctx.drawImage(p.image, -p.size / 2, -p.size / 2, p.size, p.size);
    }
    ctx.restore();
  };

  let frame = 0;
  let last = performance.now();
  let scrolled = 0;
  let still = true;
  let lookAgain = 0;
  const tick = (now) => {
    frame = requestAnimationFrame(tick);
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    // Hold still behind dialogs and the opening splash: someone is filling in a form, and their blurred
    // backdrop would be redrawn on every frame.
    if (now >= lookAgain) {
      still = holidayWaits();
      lookAgain = now + 300;
    }
    if (still) return;
    ctx.clearRect(0, 0, width, height);
    const wind = Math.sin(now / 7300) * 16 + Math.sin(now / 2900) * 6;
    for (const p of falling) {
      p.phase += dt;
      p.turn += p.spin * dt;
      p.x += (wind * p.depth + Math.sin(p.phase) * p.sway) * dt;
      p.y += p.speed * dt - scrolled * p.depth * 0.22;
      if (p.y > height + 20 || p.y < -40) {
        // Wrapped by the remainder, so a long jump down the page keeps them spread out.
        const lap = height + 60;
        p.y = ((((p.y + 40) % lap) + lap) % lap) - 40;
        p.x = Math.random() * width;
      }
      if (p.x > width + 20) p.x = -20; else if (p.x < -20) p.x = width + 20;
      paint(p, 0.45 + p.depth * 0.5);
    }
    scrolled = 0;
    for (let i = sprinkles.length - 1; i >= 0; i--) {
      const p = sprinkles[i];
      p.age += dt;
      if (p.age >= p.life) { sprinkles.splice(i, 1); continue; }
      p.phase += dt * 3;
      p.turn += p.spin * dt;
      p.fall += 130 * dt;
      p.x += p.drift * dt;
      p.y += p.fall * dt;
      paint(p, 1 - (p.age / p.life) ** 2);
    }
  };

  let from = null;
  const onMove = (event) => {
    if (still || event.pointerType !== "mouse") return;
    if (from && Math.hypot(event.clientX - from.x, event.clientY - from.y) < 14) return;
    from = { x: event.clientX, y: event.clientY };
    for (let i = 0; i < 2 && sprinkles.length < 90; i++) {
      const roll = Math.random();
      const kind = newYear && roll < 0.45 ? "confetti" : roll < 0.7 ? "bit" : "spark";
      sprinkles.push({
        kind,
        image: kind === "spark" ? pick(sparks) : Math.random() < 0.35 ? pick(crystals) : dot,
        color: pick(PARTY),
        round: Math.random() < 0.5,
        size: kind === "spark" ? between(8, 14) : between(5, 10),
        x: from.x + between(-5, 5),
        y: from.y + between(4, 14),
        drift: between(-34, 34),
        fall: between(-28, 24),
        phase: between(0, 6.28),
        turn: between(0, 6.28),
        spin: between(-3, 3),
        age: 0,
        life: between(0.7, 1.3),
      });
    }
  };
  let top = window.scrollY;
  const onScroll = () => { scrolled += window.scrollY - top; top = window.scrollY; };

  fit();
  frame = requestAnimationFrame(tick);
  window.addEventListener("resize", fit);
  window.addEventListener("scroll", onScroll, { passive: true });
  window.addEventListener("pointermove", onMove, { passive: true });
  return () => {
    cancelAnimationFrame(frame);
    window.removeEventListener("resize", fit);
    window.removeEventListener("scroll", onScroll);
    window.removeEventListener("pointermove", onMove);
  };
}

/**
 * The falling part of the holiday look, on every public page. Decorative: it never takes a click, stays
 * under the header and dialogs, and is off under reduced motion. The round button switches it off for
 * good on this browser (WCAG 2.2.2: anything that keeps moving needs a way to stop it).
 */
export default function HolidaySnow() {
  const look = useHoliday();
  const pathname = usePathname();
  const calm = useSyncExternalStore(watchCalm, () => window.matchMedia(CALM).matches, () => true);
  const [off, setOff] = useState(() => typeof window !== "undefined" && savedOff());
  const canvas = useRef(null);
  const falls = Boolean(look) && !calm && snowHere(pathname);

  // The snow caps in holiday.css hang off this.
  useEffect(() => {
    if (!look) return undefined;
    document.documentElement.dataset.holiday = look;
    return () => { delete document.documentElement.dataset.holiday; };
  }, [look]);

  useEffect(() => (falls && !off ? startSnow(canvas.current, look) : undefined), [falls, off, look]);

  if (!falls) return null;
  const toggle = () => {
    try { window.localStorage.setItem(SAVED, off ? "on" : "off"); } catch { /* storage blocked: it holds until the next page */ }
    setOff(!off);
  };
  const label = `Turn ${off ? "on" : "off"} the ${look === "newyear" ? "confetti" : "snow and Santa"}`;
  return (
    <>
      {!off && <canvas ref={canvas} className="holiday-snow" aria-hidden="true" />}
      <div className="holiday-buttons">
        {!off && look === "christmas" && <HolidaySanta />}
        <button type="button" className={`holiday-toggle${off ? " is-off" : ""}`} onClick={toggle} aria-label={label} title={label}>
          <Icon name={look === "newyear" ? "party" : "snowflake"} size={20} />
        </button>
      </div>
    </>
  );
}
