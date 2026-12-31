import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { hasDatabase, sql } from "../../lib/db";
import { promisesOn } from "../../lib/campaign.mjs";
import { cleanPromise, pickBall, publicPromise } from "../../lib/promises.mjs";
import { FLAG_ERRORS, flagPromise } from "../../lib/promiseFilter.mjs";
import { loadPromises } from "../../lib/promisesStore";
import { HONEYPOT_FIELD, RATE_LIMIT, checkFillTime, clientIp, createRateLimiter, isHoneypotTripped } from "../../lib/spamGuard.mjs";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// Same spam guard as Join. A clean promise shows at once; a flagged one is refused with what to change. Anything like
// code is also kept under admin → Promises → To check, so HoR knows someone tried.
const MAX_KEPT_CODE = 50;
const limiter = createRateLimiter(RATE_LIMIT);
const noStore = { "Cache-Control": "no-store" };
const fail = (error, status, headers = {}) => NextResponse.json({ error }, { status, headers: { ...noStore, ...headers } });

export async function POST(request) {
  if (!hasDatabase()) return fail("Promises aren’t open right now. Please try again later.", 503);
  if (!promisesOn(Date.now())) return fail("Promises for 2027 are closed now. Thank you!", 410);
  const rate = limiter.hit(clientIp(request.headers));
  if (!rate.allowed) return fail("You’ve added a few already. Please wait a few minutes and try again.", 429, { "Retry-After": String(rate.retryAfterSeconds) });

  let body;
  try { body = await request.json(); } catch { return fail("Something went wrong with that. Please try again.", 400); }
  const { value, error } = cleanPromise(body);
  if (error) return fail(error, 400);
  if (body?.ok !== true) return fail("Tick the box so we can show your ball here.", 400);

  const ball = pickBall(body?.ball);
  // Faster than anyone types. Said out loud, so a real promise is never lost without a word.
  if (checkFillTime(body?.elapsedMs) !== "ok") return fail("That was quick! Please press the button once more.", 400);
  // Bots: answer as if it worked, save nothing.
  if (isHoneypotTripped(body?.[HONEYPOT_FIELD])) {
    return NextResponse.json({ promise: { id: 0, furbaby: value.furbaby || "", person: value.person, promise: value.promise, ball }, live: false }, { headers: noStore });
  }
  try {
    const flag = flagPromise(value);
    if (flag) {
      if (flag === "code") await sql("INSERT INTO promises (furbaby_name, person_name, promise, ball, flag, status) SELECT $1, $2, $3, $4, 'code', 'pending' WHERE (SELECT count(*) FROM promises WHERE flag = 'code' AND status = 'pending') < $5", [value.furbaby, value.person, value.promise, ball, MAX_KEPT_CODE]);
      return fail(FLAG_ERRORS[flag], 422);
    }
    const [row] = await sql("INSERT INTO promises (furbaby_name, person_name, promise, ball, status) VALUES ($1, $2, $3, $4, 'approved') RETURNING *", [value.furbaby, value.person, value.promise, ball]);
    revalidatePath("/");
    return NextResponse.json({ promise: publicPromise(row), live: true }, { headers: noStore });
  } catch (cause) {
    console.error("promise not saved", cause?.message);
    return fail("That didn’t go through. Mind trying again?", 500);
  }
}

/** The next page of approved promises, for "Show more promises". */
export async function GET(request) {
  const before = Number(new URL(request.url).searchParams.get("before"));
  if (!Number.isSafeInteger(before) || before < 1) return fail("Pick up from a promise already shown.", 400);
  const { list, more } = await loadPromises({ before });
  return NextResponse.json({ list, more }, { headers: { "Cache-Control": "public, max-age=0, s-maxage=60" } });
}
