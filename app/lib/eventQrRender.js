import * as fontkit from "fontkit";
import sharp from "sharp";
import QRCode from "qrcode";
import { eventUrl } from "./share.mjs";
import { QR_INK } from "./passQr.mjs";
import { cleanEventSlug, shortEventLink } from "./eventQr.mjs";
import { SANS_WOFF } from "./invitations/fonts.mjs";

/**
 * Draws an event's QR code (app/lib/eventQr.mjs) as SVG, and PNG through sharp. With `label`, the
 * short link is printed under the code. The text is turned into outlines with fontkit (Josefin Sans,
 * embedded), like the invitation cards, so it looks the same without any font installed.
 */
let sans = null;
const font = () => (sans ??= fontkit.create(Buffer.from(SANS_WOFF, "base64")));

/** One line of text as an SVG <g> of paths, centred at `cx`, fitted to `maxWidth`. */
function textOutline(text, { size, cx, baseline, maxWidth, fill }) {
  const f = font();
  const run = f.layout(text);
  const width = run.positions.reduce((sum, p) => sum + p.xAdvance, 0);
  const scale = Math.min(size / f.unitsPerEm, maxWidth / Math.max(1, width));
  let x = 0;
  const parts = run.glyphs.map((glyph, i) => {
    const pos = run.positions[i];
    const d = glyph.path.toSVG();
    const at = x + pos.xOffset;
    x += pos.xAdvance;
    return d ? `<path transform="translate(${at.toFixed(1)} ${pos.yOffset.toFixed(1)})" d="${d}"/>` : "";
  }).join("");
  const left = cx - (width * scale) / 2;
  return `<g fill="${fill}" transform="translate(${left.toFixed(1)} ${baseline}) scale(${scale.toFixed(5)} ${(-scale).toFixed(5)})">${parts}</g>`;
}

const SIZE = 1000;
const QUIET = 60;

/** The QR as an SVG string (1000 wide; 1110 tall with the label). Throws on a bad slug. */
export function eventQrSvg(slug, { label = true } = {}) {
  const clean = cleanEventSlug(slug);
  if (!clean) throw new Error("Not an event address");
  const qr = QRCode.create(eventUrl(clean), { errorCorrectionLevel: "M" });
  const n = qr.modules.size;
  const cell = (SIZE - QUIET * 2) / n;
  let d = "";
  for (let y = 0; y < n; y += 1) {
    for (let x = 0; x < n; x += 1) if (qr.modules.get(y, x)) d += `M${x} ${y}h1v1h-1z`;
  }
  const height = label ? SIZE + 110 : SIZE;
  const text = label
    ? textOutline(shortEventLink(clean), { size: 40, cx: SIZE / 2, baseline: SIZE + 30, maxWidth: SIZE - QUIET * 2, fill: QR_INK })
    : "";
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${SIZE}" height="${height}" viewBox="0 0 ${SIZE} ${height}"><title>${shortEventLink(clean)}</title>`
    + `<rect width="${SIZE}" height="${height}" fill="#ffffff"/>`
    + `<path fill="${QR_INK}" shape-rendering="crispEdges" transform="translate(${QUIET} ${QUIET}) scale(${cell.toFixed(5)})" d="${d}"/>`
    + text
    + "</svg>";
}

/** The same picture as a PNG, `width` pixels wide. */
export async function eventQrPng(slug, { label = true, width = SIZE } = {}) {
  return sharp(Buffer.from(eventQrSvg(slug, { label }))).resize({ width }).png({ compressionLevel: 9 }).toBuffer();
}
