import { readFile } from "node:fs/promises";
import path from "node:path";
import * as fontkit from "fontkit";
import sharp from "sharp";
import { ballInk, ballLettering } from "./promises.mjs";
import { CARD } from "./share.mjs";
import { textOutline } from "./textOutline.mjs";

/**
 * The picture Facebook, X and Threads show for a shared promise: the hero's park, with the promise across its sky and
 * the ball with their names in the middle. The park, the dogs and the black band are ready-made (public/promises/share.webp).
 */
const INK = "#0d0d0d";
const SKY = { cx: 600, top: 24, width: 1090, height: 206 };
const BALL = { cx: 600, cy: 392, size: 320 }; // its picture's size; the ball itself fills 87% of it

// Each path is written out so the build packs these files with the server code.
let kept = null;
const load = () => (kept ??= Promise.all([
  readFile(path.join(process.cwd(), "public/promises/share.webp")),
  readFile(path.join(process.cwd(), "public/fonts/dm-serif-display-latin-400-normal.woff2")).then((file) => fontkit.create(file)),
  readFile(path.join(process.cwd(), "public/fonts/oleo-script-latin-700-normal.woff2")).then((file) => fontkit.create(file)),
]));

/** What the font can draw: emoji are left out, and an accent it doesn't have leaves its plain letter. */
const drawable = (font, text) => [...text.replaceAll("₱", "P")]
  .map((char) => (font.hasGlyphForCodePoint(char.codePointAt(0)) ? char : char.normalize("NFD").replace(/[^ -~]/g, "")))
  .join("").replace(/\s+/g, " ").trim();

/** The promise in the biggest lettering that fits the sky, its lines as even as they can be. */
function headline(font, text) {
  const words = text.split(" ").map((word) => ({ word, wide: font.layout(`${word} `).advanceWidth / font.unitsPerEm }));
  const lines = (width) => words.reduce((rows, { word, wide }) => {
    const last = rows.at(-1);
    if (last && last.wide + wide <= width) { last.words.push(word); last.wide += wide; } else rows.push({ words: [word], wide });
    return rows;
  }, []);
  let size = 88;
  while (size > 40 && lines(SKY.width / size).length * size * 1.08 > SKY.height) size -= 2;
  let rows = lines(SKY.width / size);
  for (let width = SKY.width; width > 0; width -= 20) {
    const tighter = lines(width / size);
    if (tighter.length > rows.length) break;
    rows = tighter;
  }
  const top = SKY.top + (SKY.height - rows.length * size * 1.08) / 2;
  return rows.map((row, i) => textOutline(font, row.words.join(" "), { size, cx: SKY.cx, baseline: Math.round(top + size * (0.86 + i * 1.08)), maxWidth: SKY.width, fill: INK })).join("");
}

/** @param {{ furbaby: string, person: string, promise: string, ball: string }} promise as publicPromise gives it. @returns {Promise<Buffer>} a JPEG */
export async function promiseCard({ furbaby, person, promise, ball }) {
  const [park, serif, script] = await load();
  const { cx, cy, size } = BALL;
  const picture = await sharp(path.join(process.cwd(), `public/promises/ball-${ball}.webp`)).resize(size).toBuffer();

  const who = { furbaby: drawable(script, furbaby), person: drawable(script, person) };
  const { name, nameSize, and, andSize } = ballLettering(who);
  const rows = who.furbaby || who.person ? [...name.map((text) => [text, nameSize]), ...(and ? [[and, andSize]] : [])].map(([text, percent]) => [text, (percent / 100) * size]) : [];
  let y = cy - rows.reduce((sum, [, px]) => sum + px * 1.12, 0) / 2;
  const names = rows.map(([text, px]) => {
    const baseline = Math.round(y + px * 0.84);
    y += px * 1.12;
    return textOutline(script, text, { size: px, cx, baseline, maxWidth: size * 0.62, fill: ballInk(ball) });
  }).join("");

  const said = drawable(serif, promise);
  const lettering = `<svg xmlns="http://www.w3.org/2000/svg" width="${CARD.width}" height="${CARD.height}">${said ? headline(serif, `“${said}”`) : ""}<g transform="rotate(-5 ${cx} ${cy})">${names}</g></svg>`;
  return sharp(park)
    .composite([{ input: picture, left: Math.round(cx - size * 0.489), top: Math.round(cy - size * 0.478) }, { input: Buffer.from(lettering) }])
    .jpeg({ quality: 88, mozjpeg: true })
    .toBuffer();
}
