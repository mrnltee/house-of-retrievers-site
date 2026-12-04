import { cleanEventSlug, eventQrFilename } from "../../../lib/eventQr.mjs";
import { eventQrPng, eventQrSvg } from "../../../lib/eventQrRender.js";

export const runtime = "nodejs";

/**
 * An event's QR code (app/lib/eventQr.mjs): the public event link as a picture, with the short link
 * under it unless ?label=0. ?format=svg for print, ?download=1 to save it. It encodes the public
 * address and looks nothing up, so it can be cached for good.
 */
export async function GET(request, { params }) {
  const { slug: raw } = await params;
  const slug = cleanEventSlug(raw);
  if (!slug) return new Response("Not found", { status: 404 });
  const query = new URL(request.url).searchParams;
  const label = query.get("label") !== "0";
  const svg = query.get("format") === "svg";
  const headers = { "Cache-Control": "public, max-age=31536000, immutable" };
  if (query.get("download") === "1") headers["Content-Disposition"] = `attachment; filename="${eventQrFilename(slug, svg ? "svg" : "png")}"`;
  if (svg) return new Response(eventQrSvg(slug, { label }), { headers: { ...headers, "Content-Type": "image/svg+xml; charset=utf-8" } });
  const png = await eventQrPng(slug, { label, width: label ? 1000 : 600 });
  return new Response(png, { headers: { ...headers, "Content-Type": "image/png" } });
}
