/**
 * Decides whether a promise can go up (owner, 31 Dec 2026: at once, no approval). A flagged one isn't added and the
 * person is told what to change, so a wrong guess costs a real one: keep these lists narrow. It can't catch
 * everything, such as an unkind word about someone by name, so admin → Promises can hide any of them.
 */

// Whole words, English and Filipino, after spelling tricks are undone.
const RUDE = new Set(("ass arse asshole bastard bitch bitches bullshit cock crap cum cunt dick dildo faggot fag fck fuk fuq horny jerkoff motherfucker nazi nude nudes orgasm penis piss porn porno pussy rape rapist retard retarded sex sexy shit shitty slut tits twat vagina wank whore wtf stfu "
  + "bayag bobo boba burat bwisit buwisit engot gaga gago gagong gagu hindot hinayupak inutil iyot jakol kantot kantutan kupal leche letse lintik pakshet pakyu pekpek pokpok potangina pucha puke puki puta putcha punyeta punyemas shunga siraulo tamod tanga tangang tarantado tite ulol ungas").split(" "));
// Rude in a sentence, but real names for dogs and people.
const NAMES = new Set(["bobo", "boba", "dick"]);
// Rude wherever they appear, even spelled out with spaces: "f u c k", "putang ina mo".
const RUDE_ANYWHERE = /fuck|nigger|nigga|tangina|putangina|kinangina|hindot|kantot|motherf/;
const SPAM = /\b(casino|crypto|bitcoin|forex|viagra|cialis|sabong|onlyfans|telegram|whatsapp|viber|loans?|pautang|betting|jackpot|investment (plan|opportunity)|dropship\w*|click here|(buy|order) now|promo code|earn (money|cash)|sugar (daddy|mommy))\b/;
const CODE = /<[/!?a-z]|<\s*\/?\s*(script|img|svg|iframe|body|style|object|embed|link|a\s)|\{\{|\$\{|&#\w|&lt;|%3c|(java|vb)script\s*:|\bdata:text|\bon[a-z]{3,}\s*=|\b(eval|alert)\(|\bfetch\(\s*['"]|\b(union\s+select|select\s+\*|select\s.+\sfrom\s+\w+\s+where|drop\s+table|insert\s+into|delete\s+from)\b|['"];?\s*(--\s*$|or\s+['"\d]+\s*=)/i;
const SWAPS = { 0: "o", 1: "i", 3: "e", 4: "a", 5: "s", 7: "t", 8: "b", "@": "a", $: "s", "!": "i" };

/** Lower case, no accents, look-alike digits turned back into letters, and stretched letters shortened. */
const plain = (text) => text.toLowerCase().normalize("NFD").replace(/\p{M}/gu, "")
  .replace(/[^\s]+/g, (word) => (/[a-z]/.test(word) ? word.replace(/[0134578@$!]/g, (c, i) => (c === "!" && i === word.length - 1 ? c : SWAPS[c] || c)) : word))
  .replace(/([a-z])\1{2,}/g, "$1");

/** @returns {"language" | "spam" | "code" | null} why it can't go up, or null when it can */
export function flagPromise({ furbaby, person, promise }) {
  const all = [furbaby, person, promise].filter(Boolean).join(" . ");
  if (CODE.test(all)) return "code";
  const text = plain(all);
  const own = (plain(`${furbaby || ""} ${person}`).match(/[a-z]+/g) || []).filter((word) => NAMES.has(word));
  const words = (text.replace(/leche flan/g, "").match(/[a-z]+/g) || []).filter((word) => !own.includes(word));
  if (words.some((word) => RUDE.has(word)) || RUDE_ANYWHERE.test(text.replace(/[^a-z]/g, ""))) return "language";
  const letters = promise.match(/\p{L}/gu) || [];
  const gibberish = /[bcdfghjklmnpqrstvwxz]{7,}/i.test(plain(promise)) || new Set(letters.map((c) => c.toLowerCase())).size < 3;
  return SPAM.test(text) || gibberish ? "spam" : null;
}

/** What the person is told, so they can fix it and send it again. */
export const FLAG_ERRORS = {
  language: "Please keep it kind. One of those words looks rude, so change it and your promise goes up right away.",
  spam: "That looks like an ad or random letters. Write it as a promise and it goes up right away.",
  code: "That looks like code, so we stopped it. Use plain words only.",
};

export const FLAG_LABELS = { language: "Rude word", spam: "Looks like spam", code: "Looks like code" };
