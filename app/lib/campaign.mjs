/** The January 2027 promises campaign on the home page (owner, 31 Dec 2026). It ends by itself; Manila time. */
export const PROMISES_UNTIL = Date.parse("2027-02-01T00:00:00+08:00");

/** @param {number} now */
export const promisesOn = (now) => now < PROMISES_UNTIL;
