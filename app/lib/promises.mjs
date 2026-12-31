/** Rules for the 2027 promises (home page campaign, /api/promises and admin → Promises). */

export const PROMISE_LIMITS = { furbaby: 16, person: 16, promise: 140 };
/** In the order the picker shows them. A new one needs its pictures (`ball-<color>.webp`, `-s` for small), its lettering in `ballInk` and a migration. */
export const BALLS = ["gold", "orange", "red", "pink", "purple", "blue", "green", "lime", "cream", "black"];
/** The colour someone picked, or any of them when there is none (an older open tab, or a ball HoR adds by hand). */
export const pickBall = (picked) => (BALLS.includes(picked) ? picked : BALLS[Math.floor(Math.random() * BALLS.length)]);
export const PROMISE_STATUSES = ["pending", "approved", "hidden"];
export const PER_PAGE = 14;

export const PROMISE_IDEAS = [
  { label: "Keep someone company", text: "We’ll visit a home for the elderly twice this year." },
  { label: "Help a rescue group", text: "We’ll give our old towels and blankets to a shelter." },
  { label: "Learn good manners", text: "We’ll work on one good manner every month." },
  { label: "Meet the pack", text: "We’ll join our first pack walk." },
];

/** The ways to cheer a promise on. The key is also its icon's name; a new one needs its own ball and burst in globals.css. */
export const REACTIONS = [
  { key: "heart", label: "Love this" },
  { key: "thumbsUp", label: "Thumbs up" },
  { key: "party", label: "Celebrate" },
  { key: "paw", label: "High paw" },
];

/** Checks someone reacting (`on`) or taking it back. @returns {{ id: number, kind: string, step: 1 | -1 } | null} */
export function readReaction(input) {
  const { id, kind, on } = input || {};
  if (!Number.isSafeInteger(id) || id < 1 || typeof on !== "boolean" || !REACTIONS.some((r) => r.key === kind)) return null;
  return { id, kind, step: on ? 1 : -1 };
}

const tidy = (value) => (typeof value === "string" ? value.replace(/[\u0000-\u001f\u007f\u200b-\u200f\u202a-\u202e\u2066-\u2069]/g, " ").replace(/\s+/g, " ").trim() : "");
const NAME = /^[\p{L}\p{M}\p{N}][\p{L}\p{M}\p{N} .'’-]*$/u;
const CONTACT = /https?:|www\.|@|\b[a-z0-9-]+\.(com|net|org|ph|io|me|co|info|shop|xyz)\b|(?:\d[\s().-]*){7,}/i;

/**
 * Checks what someone typed. Contact details are refused, because an approved promise is public.
 * @returns {{ value: { furbaby: string | null, person: string, promise: string } } | { error: string }}
 */
export function cleanPromise(input) {
  const furbaby = tidy(input?.furbaby);
  const person = tidy(input?.person);
  const promise = tidy(input?.promise);
  if (!person) return { error: "Add your first name." };
  for (const [name, what, max] of [[furbaby, "Your furbaby’s name", PROMISE_LIMITS.furbaby], [person, "Your first name", PROMISE_LIMITS.person]]) {
    if (name.length > max) return { error: `${what} can be up to ${max} characters, so it fits on the ball.` };
    if (name && !NAME.test(name)) return { error: `${what} can only have letters and numbers.` };
  }
  if (!promise) return { error: "Write your promise, or pick one of the ideas." };
  if (promise.length > PROMISE_LIMITS.promise) return { error: `Keep your promise to ${PROMISE_LIMITS.promise} characters.` };
  if ([furbaby, person, promise].some((text) => CONTACT.test(text))) return { error: "Please leave out links, emails, @handles and phone numbers. Promises are public." };
  return { value: { furbaby: furbaby || null, person, promise } };
}

/** What the website may know about a promise: never its status or who checked it. */
export const publicPromise = (row) => ({
  id: Number(row.id),
  furbaby: row.furbaby_name || "",
  person: row.person_name,
  promise: row.promise,
  ball: BALLS.includes(row.ball) ? row.ball : "gold",
  reactions: Object.fromEntries(REACTIONS.map(({ key }) => [key, Number(row.reactions?.[key]) || 0])),
});

/** How a name sits on the ball: a long one with a space takes two lines, split as evenly as it can be. */
export function ballLines(name) {
  const words = name.split(" ");
  if (name.length < 10 || words.length < 2) return [name];
  const splits = words.slice(1).map((_, i) => [words.slice(0, i + 1).join(" "), words.slice(i + 1).join(" ")]);
  const longest = (lines) => Math.max(...lines.map((line) => line.length));
  return splits.reduce((best, lines) => (longest(lines) < longest(best) ? lines : best));
}

const letterSize = (length, most) => Math.min(most, 92 / Math.max(length, 4));

/** The lettering on a ball, sizes in % of the ball's width: the longer the line, the smaller. The page (PromiseBall) and the shared picture (promiseCard.js) both draw it from here. */
export function ballLettering({ furbaby, person }) {
  const name = ballLines(furbaby || person || "You");
  const and = furbaby && person ? `& ${person}` : "";
  return { name, nameSize: letterSize(Math.max(...name.map((line) => line.length)), name.length > 1 ? 13 : 17), and, andSize: letterSize(and.length, 9.5) };
}

/** Cream lettering on the dark balls, near-black on the others. */
export const ballInk = (ball) => (["red", "purple", "blue", "green", "black"].includes(ball) ? "#fff3cf" : "#1b1204");

export const promiseNames = ({ furbaby, person }) => (furbaby ? `${furbaby} & ${person}` : person);
