/** The January 2027 promises campaign on the home page (owner, 31 Dec 2026). It ends by itself; Manila time. */
export const PROMISES_UNTIL = Date.parse("2027-02-01T00:00:00+08:00");
export const NEW_YEAR = Date.parse("2027-01-01T00:00:00+08:00");

/** @param {number} now */
export const promisesOn = (now) => now < PROMISES_UNTIL;

/**
 * Puts the year on <html> for the logo's headbands (LogoYear.jsx): 26, and 27 once it is 2027 in Manila. A page open at midnight changes
 * there and then; on New Year's Day every page opens with the change, so everyone sees it, and `?campaign=newyear` plays it on any day.
 * app/layout.jsx prints this function into the page to run before anything shows, so it can use nothing from this file.
 * @param {number} newYear @param {number} until
 */
export function dressLogo(newYear, until) {
  const page = document.documentElement.dataset;
  const asked = /[?&]campaign=newyear\b/.test(location.search);
  if (Date.now() >= until && !asked) return;
  const changes = asked || Date.now() < newYear + 864e5;
  page.newYear = changes ? "26" : "27";
  if (!changes) return;
  const turn = () => {
    page.newYear = "27";
    page.yearTurned = "";
    if (!matchMedia("(prefers-reduced-motion: reduce)").matches) document.querySelectorAll(".logo-year-turn").forEach((part) => part.beginElement());
    dispatchEvent(new Event("hor-year-turned")); // NewYearSong.jsx
  };
  const wait = () => {
    const left = newYear - Date.now();
    // Looks again every half minute: a computer that sleeps through midnight wakes with its timers late.
    if (left > 0 && !asked) setTimeout(wait, Math.min(left, 30000));
    // From the first frame that can be seen (a tab in the background has none), and as the Labrador nods on the splash.
    else requestAnimationFrame(() => setTimeout(turn, 1500));
  };
  wait();
}
