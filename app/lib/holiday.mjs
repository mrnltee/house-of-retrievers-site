/**
 * The temporary holiday look (24 Dec 2026, owner): Christmas, then New Year 2027, then nothing after
 * Epiphany (6 Jan 2027). It ends by itself; to change the days, change these two moments (Manila).
 */
const NEW_YEAR_FROM = Date.parse("2026-12-31T00:00:00+08:00");
const OVER_FROM = Date.parse("2027-01-07T00:00:00+08:00");

/**
 * @param {number} now
 * @param {string | null} asked `?holiday=` in the address, to preview a look on any day: christmas, newyear or off
 * @returns {"christmas" | "newyear" | null}
 */
export function holidayLook(now, asked = null) {
  if (asked === "christmas" || asked === "newyear") return asked;
  if (asked === "off" || now >= OVER_FROM) return null;
  return now >= NEW_YEAR_FROM ? "newyear" : "christmas";
}

/** The admin stays plain, on its own host and at /admin on previews. */
export const holidayHere = (hostname, pathname) => !hostname.startsWith("admin.") && !/^\/admin(\/|$)/.test(pathname);

/** Nothing falls over a check-in pass: the door has to scan its QR code. */
export const snowHere = (pathname) => !/^(\/events)?\/r\//.test(pathname);
