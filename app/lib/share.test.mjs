import test from "node:test";
import assert from "node:assert/strict";
import { eventShare, formatEventDate, promiseShare, promiseUrl, shareLinks } from "./share.mjs";
import { PROMISE_LIMITS } from "./promises.mjs";

const promise = { id: 12, furbaby: "Mochi", person: "Ana", promise: "We’ll join our first pack walk." };
const opened = (share) => Object.fromEntries(shareLinks(share).map(({ id, href }) => [id, new URL(href)]));

test("a promise is shared as its own page, on each site's own new-post screen", () => {
  const { facebook, x, threads } = opened(promiseShare(promise));
  assert.equal(promiseUrl(12), "https://www.houseofretrieversph.org/promise/12");
  assert.equal(facebook.origin + facebook.pathname, "https://www.facebook.com/sharer/sharer.php");
  assert.equal(facebook.searchParams.get("u"), promiseUrl(12));
  assert.equal(x.origin + x.pathname, "https://x.com/intent/tweet");
  assert.equal(threads.origin + threads.pathname, "https://www.threads.com/intent/post");
  for (const link of [x, threads]) {
    assert.equal(link.searchParams.get("url"), promiseUrl(12));
    assert.equal(link.searchParams.get("text"), "A 2027 promise from Mochi & Ana: “We’ll join our first pack walk.” What’s yours?");
  }
});

test("someone sharing their own promise speaks for themselves", () => {
  assert.match(promiseShare(promise, true).line, /^Our promise for 2027: “We’ll/);
  assert.match(promiseShare({ ...promise, furbaby: "" }, true).line, /^My promise for 2027: /);
  assert.match(promiseShare({ ...promise, furbaby: "" }).line, /^A 2027 promise from Ana: /);
});

test("the longest promise from the longest names fits a post on X, link included", () => {
  const longest = { id: 999999, furbaby: "a".repeat(PROMISE_LIMITS.furbaby), person: "b".repeat(PROMISE_LIMITS.person), promise: "c".repeat(PROMISE_LIMITS.promise) };
  assert.ok(promiseShare(longest).line.length + 1 + 23 <= 280); // X counts any link as 23
});

test("spaces go as %20: some apps show a + as it is", () => {
  for (const { href } of shareLinks(promiseShare({ ...promise, promise: "1 + 1 walks a day" }))) assert.ok(!href.includes("+"), href);
  assert.match(opened(promiseShare({ ...promise, promise: "1 + 1 walks a day" })).x.searchParams.get("text"), /1 \+ 1 walks/);
});

test("an event keeps its own wording, and a caption to copy for Instagram", () => {
  const event = { slug: "pack-walk", title: "Pack walk", date: "2027-01-10", startTime: "07:00", venue: "BGC", city: "Taguig", hashtags: ["PawsForAPurpose"] };
  const share = eventShare(event);
  const { facebook, x, threads } = opened(share);
  assert.equal(facebook.searchParams.get("u"), "https://events.houseofretrieversph.org/pack-walk");
  assert.equal(x.searchParams.get("text"), `Pack walk · ${formatEventDate("2027-01-10")} · BGC, Taguig #PawsForAPurpose`);
  assert.equal(threads.searchParams.get("url"), "https://events.houseofretrieversph.org/pack-walk");
  assert.match(share.caption, /Details: https:\/\/events\.houseofretrieversph\.org\/pack-walk/);
  // A long title is cut to fit, which can split an emoji in two: the links still have to open.
  assert.doesNotThrow(() => shareLinks(eventShare({ ...event, title: `${"a".repeat(228)}🐶🐶🐶` })));
});
