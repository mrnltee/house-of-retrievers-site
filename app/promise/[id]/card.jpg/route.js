import { promiseCard } from "../../../lib/promiseCard";
import { loadPromise } from "../../../lib/promisesStore";

export const runtime = "nodejs";

/** A shared promise's picture. Not under /api/, where robots.txt would keep Facebook and X out. It stays up after January, for posts already made. */
export async function GET(_request, { params }) {
  const promise = await loadPromise((await params).id);
  if (!promise) return new Response("Not found", { status: 404 });
  return new Response(await promiseCard(promise), { headers: { "Content-Type": "image/jpeg", "Cache-Control": "public, max-age=300, s-maxage=300" } });
}
