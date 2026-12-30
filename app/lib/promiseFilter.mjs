/**
 * Decides whether a promise can show at once or HoR should look first (owner, 31 Dec 2026: no approval for clean
 * ones). It never refuses anything: a wrong guess only means a short wait. It can't catch everything, such as an
 * unkind word about someone by name, so admin → Promises can hide any of them.
 */

// Whole words, English and Filipino, after spelling tricks are undone.
const RUDE = new Set(("ass arse asshole bastard bitch bitches bullshit cock crap cum cunt dick dildo faggot fag fck fuk fuq horny jerkoff motherfucker nazi nude nudes orgasm penis piss porn porno pussy rape rapist retard retarded sex sexy shit shitty slut tits twat vagina wank whore wtf stfu "
  + "bayag bobo boba bubu burat bwisit buwisit engot gaga gago gagong gagu hindot hinayupak inutil iyot jakol kantot kantutan kupal leche letse lintik pakshet pakyu pekpek pokpok potangina pucha puke puki puta putcha punyeta punyemas shunga siraulo tamod tanga tangang tarantado tite titi ulol ungas").split(" "));
// Rude wherever they appear, even spelled out with spaces: "f u c k", "putang ina mo".
const RUDE_ANYWHERE = /fuck|nigger|nigga|tangina|putangina|kinangina|hindot|kantot|motherf/;
const SPAM = /\b(casino|crypto|bitcoin|forex|viagra|cialis|sabong|onlyfans|telegram|whatsapp|viber|loans?|pautang|betting|jackpot|investment|giveaway|dropship\w*|click here|buy now|order now|promo code|earn (money|cash)|sugar (daddy|mommy))\b/;
const CODE = /[<>{}\\`]|&#|&lt;|javascript:|\bon\w+\s*=|\b(union\s+select|select\s.+\sfrom|drop\s+table|insert\s+into|delete\s+from)\b|--\s*$/i;
const SWAPS = { 0: "o", 1: "i", 3: "e", 4: "a", 5: "s", 7: "t", 8: "b", "@": "a", $: "s", "!": "i" };

/** Lower case, no accents, look-alike digits turned back into letters, and stretched letters shortened. */
const plain = (text) => text.toLowerCase().normalize("NFD").replace(/\p{M}/gu, "")
  .replace(/[^\s]+/g, (word) => (/[a-z]/.test(word) ? word.replace(/[0134578@$!]/g, (c, i) => (c === "!" && i === word.length - 1 ? c : SWAPS[c] || c)) : word))
  .replace(/([a-z])\1{2,}/g, "$1");

/** @returns {"language" | "spam" | "code" | null} why HoR should look first, or null when it can show at once */
export function flagPromise({ furbaby, person, promise }) {
  const all = [furbaby, person, promise].filter(Boolean).join(" . ");
  if (CODE.test(all)) return "code";
  const text = plain(all);
  const words = text.match(/[a-z]+/g) || [];
  if (words.some((word) => RUDE.has(word)) || RUDE_ANYWHERE.test(text.replace(/[^a-z]/g, ""))) return "language";
  const letters = promise.match(/\p{L}/gu) || [];
  const shouting = letters.length > 12 && letters.filter((c) => c !== c.toLowerCase()).length / letters.length > 0.8;
  const gibberish = /(.)\1{5,}/u.test(promise) || /[bcdfghjklmnpqrstvwxz]{7,}/i.test(promise) || letters.length < 4;
  return SPAM.test(text) || shouting || gibberish ? "spam" : null;
}

export const FLAG_LABELS = { language: "Rude word", spam: "Looks like spam", code: "Looks like code" };
