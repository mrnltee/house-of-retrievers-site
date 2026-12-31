/** One line of text as an SVG <g> of paths, centred at `cx`, fitted to `maxWidth`. `font` is a fontkit font; the server has none installed. */
export function textOutline(font, text, { size, cx, baseline, maxWidth, fill }) {
  const run = font.layout(text);
  const width = run.positions.reduce((sum, p) => sum + p.xAdvance, 0);
  const scale = Math.min(size / font.unitsPerEm, maxWidth / Math.max(1, width));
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
