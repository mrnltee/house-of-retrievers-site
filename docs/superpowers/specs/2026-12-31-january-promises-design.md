# A ball of promises: January 2027 campaign (design, 31 Dec 2026)

Status: **built on 31 Dec 2026**, with these changes from the owner while it was being built. Where the text below
differs, this list wins:

- It starts as soon as it is released, not on 7 January, and the holiday look is removed for good.
- The form is a **pop-up** that opens by itself on the first visit, not a section on the page.
- **No approval step for clean promises.** They show at once. Rude ones, spam and code are refused with what to change;
  code attempts are also kept under To check.
- So the gallery shows from the first promise; there is no minimum of 6.
- The gallery shows 14 at a time on every screen size.
- Names can have 16 characters and promises 140, each with a live count. Lettering on the ball shrinks to fit, and long
  names take two lines.
- The ball comes in ten colors, not four: gold, orange, red, pink, purple, blue, green, lime, cream and black.

Mockup (private to the owner): the "Look 3" artboards, desktop and phone, on the
"HoR January 2027 campaign mockup" canvas. The canvas is the reference for look, copy and layout;
this document is the reference for behaviour.

## Why

The holiday look switches itself off after 6 January 2027. The owner wants a January campaign to
take its place: visitors set a promise for 2027 with their furbaby, see everyone else's, and are
invited to join the pack. The site's main action stays **joining**.

## Goals

1. A home page hero that asks "What will you promise in 2027?", with dogs of many breeds in a grassy dog park.
2. A short form that puts the furbaby's and furparent's names on a tennis ball, with their promise.
3. A gallery of real promises from visitors, each checked by HoR before anyone sees it.
4. It starts and ends by itself.

**Not goals:** accounts, comments, likes, sharing images, photos of dogs, reminders about promises,
a campaign on the events or media sites, a reusable campaign builder.

**It has failed if** something offensive or private appears on the home page, if made-up promises go
live, or if it gets in the way of joining.

## Approaches considered

| Approach | Trade-off | Result |
| --- | --- | --- |
| 1. Twelve rounds of good: one promise per month on 12 balls | Twelve texts to approve; busy | Not chosen |
| 2. Golden first morning: sunrise and a name tag | Looked generic; a photo version centred on one dog | Not chosen |
| 3. **A ball of promises:** names on a ball, gallery below, nine dogs in a park | Needs a table and an approval step | **Chosen by the owner** |

For switching it on, two ways were weighed. Adding a third look to `holidayLook` was rejected: the
holiday pieces treat anything that isn't Christmas as New Year, so confetti would stay and the footer
greeting would crash. The campaign is its own small module instead, used only by the home page.

## When it shows

- From **7 January 2027 00:00** to the end of **31 January 2027**, Manila time.
- `app/lib/campaign.mjs`: `promisesOn(now)`, tested at both edges, beside `holiday.mjs`.
- Decided **on the server** in `app/page.jsx`, so nobody sees the old hero flash first. The page
  refreshes every 5 minutes, so the switch lands within about 5 minutes of midnight.
- Outside those dates the home page is exactly as it is today, video hero included.
- **Preview on any day:** `?campaign=promises` or `?campaign=off`. This is applied in the browser, so
  the old hero may show briefly in a preview. That is fine for a preview only.

## What the visitor sees

Order on the home page: hero, the ball form, the gallery, then **Coming up** and the rest as today.

### Hero

- Tagline "Good dogs. Good people. Greater Good.", then the h1 "What will you promise in 2027?".
- Buttons: **Make your promise** (to the form) and **Read the promises** (to the gallery; left out while
  the gallery is hidden).
- The header sits on near-black with the reverse logo, as it does when pinned today. No change to the logo.
- **The dogs swap places.** Nine on computers, five on phones. Each visit gets a random line-up, and
  pressing the blue ball shuffles again. Rules, from the mockup's `lineup()`:
  - every dog faces the ball, mirrored when it lands on the other side;
  - five sit in the back row, one small and one tall dog in front on each side;
  - the Aspin takes the middle of its row with the Shih Tzu in front, which covers the part painted in by hand;
  - phones always include at least one Golden or Labrador.
- The server draws one fixed line-up. The browser shuffles before the opening splash lifts, so nobody
  sees the dogs jump.
- Dogs are decorative: one description covers the scene. The ball is a real button, "Throw the ball so
  the dogs swap places". Under reduced motion they change places without sliding. Nothing moves by itself.

### The ball form

- **Your furbaby** (optional, up to 10 characters) and **You, first name only** (required, up to 10).
  Both appear on the big ball as they are typed. With no furbaby, only the person's name shows.
- **Our promise for 2027** (required, up to 90 characters), with four ideas that fill it in.
- A required tick: "HoR can show our names and promise on this website."
- **Add our promise.** Mistakes are named in words beside the button, and nothing typed is lost.
- After sending: "Your ball is on the grass. Everyone else will see it once HoR has checked it."
  Their own ball shows in the gallery on that page only, until they reload.
- Then **Join the pack** opens the Join form as Member, with the furbaby's name filled in and the
  promise in the Message box ("Our 2027 promise: …"). Both can be edited. Today `JoinModal` always
  opens blank, so it needs these two starting values. Nothing in the Join route or the Sheet changes.

### The gallery: "What the pack has promised"

- Balls on the grass in gold, green, cream and red, each with the names. Pressing one shows its promise above.
- Newest first: 14 on computers, 12 on phones, then **Show more promises** adds the next set.
- **Hidden until 6 promises are approved**, so it never looks empty. No sample promises ever go live.

### Reactions and motion (added 31 Dec 2026)

Asked for by the owner: "add a reaction, either heart, thumbs up, celebration, etc. add some interesting animations".

- **Four reactions on the open promise:** heart, thumbs up, celebration, and a paw for HoR. Each is an outline until
  pressed, then a small tennis ball: red, green, gold or cream. Pressing it again takes it back.
- **Only how many is kept, never who.** One of each per browser is that browser's own memory, so the counts are a
  cheer and not a vote. The alternative, an ID for every visitor, would keep more about people than this needs.
- **Everything moves like a ball.** Balls drop onto the grass as they come into view, hop when picked and spin when
  cheered on, while their shadows stay on the ground. Hearts float up, tennis balls bounce out, confetti falls, and paws
  walk across the note.
- **With reduced motion** nothing moves; the button still turns into a ball and the count still changes.

### Sharing (added 31 Dec 2026)

Asked for by the owner: "add a share button to be posted on facebook, threads, x if possible".

- **Where:** beside the reactions, for any promise, and on the thank-you screen, for the one just made. Facebook, X,
  Threads and Copy link; phones also get their own share sheet, which reaches Messenger, Viber and Instagram.
- **What gets posted:** a link to that promise's own page. The picture is the hero's park with their ball in the middle
  and their promise across the sky, so the post shows the promise and not the usual home page photo.
- **Who follows it** lands on that promise, with Make your promise beside it. The pop-up stays out of the way.
- **Taken down or after January:** the link shows the usual home page.
- **Ways considered:** sharing the plain home page (one line, but the post would show an old photo and no promise);
  Next.js's own picture tool (needs extra font files and fetches emoji from another company's server); drawing it with
  the tools the event QR codes and invitation cards already use (chosen).
- **Permission:** the tick now says anyone can share the promise. The ones added before that agreed to being shown on
  the website, which is where every shared link leads.

### Logo headbands (added 31 Dec 2026)

Asked for by the owner: "add a festive 2027 head wear for the logos, the left dog wears 20 and the right one wear 27".

- **A headband with big numbers**, gold with a red edge, in the lettering of the promise balls. The supplied dogs are
  not redrawn; the headbands are laid over them and nod with their heads.
- **Everywhere the live logo shows:** splash, header, footer, events, media hub, privacy and the 404 page. Off by itself
  with the campaign.
- **Ways considered:** numbers on springs (the springs turn to noise at header size) and a paper crown (the numbers get
  too small to read on phones).
- **26 becomes 27** (asked for the same day: "make the 27, 26 first then it will morph or change to 27 once the year
  change"). At midnight in Manila on any open page. Few people are on the site at that second, so on New Year's Day every
  page opens with the change as well.
- **Auld Lang Syne** ("will play later upon page load"): the home page, on New Year's Day. Not on every page, because the
  events pages take sign-ups and payments. Played by the browser from the notes: a recording would need a licence for the
  performance, even of an old song. It needs a stop button (WCAG 1.4.2), and browsers hold it back until a first press.

## Data

Migration `128_promises.sql` (check the number at build time), additive:

`promises`: `id`, `furbaby_name` (null when none), `person_name`, `promise`, `ball` (gold, green,
cream, red), `status` (`pending`, `approved`, `hidden`; default `pending`), `added_by` (null for
visitors), `created_at`, `reviewed_at`, `reviewed_by`.

**No email, surname, photo or IP address is stored.** The tick is required, so a row's `created_at` is
also when permission was given.

## Server

- `POST /api/promises`: the same spam guard as Join (hidden field, fill time, limit per visitor),
  with its own limiter. Always saves as `pending`. Rules live in `app/lib/promises.mjs`, tested:
  trims and limits lengths, and refuses links, email addresses, @handles and phone numbers with a clear message.
- `GET /api/promises?before=<id>`: approved ones only, for **Show more**. Returns names, promise and ball
  colour, never status or reviewer.
- The first set is read with the page. Approving or hiding refreshes the home page at once.
- Without `DATABASE_URL` the hero still shows; the form and gallery are left out.

## Admin

- A new **Promises** page in the Publish group, for Owners and Content editors, with its own
  view and edit rights and an entry in page-by-page access.
- Tabs **To check**, **Approved**, **Hidden**, with counts. Each row has **Approve** and **Hide**; several can be
  ticked at once. Every change asks first and is written to the activity log.
- **+ Add a promise**, for ones families send HoR directly. The admin confirms they have permission.
- **Delete** removes a promise for good, for people who ask.
- The Dashboard's **Needs you** shows how many are waiting. No email alerts, since the email plan has a daily limit.
- A **How it works** guide and a sidebar icon, as every admin page has.
- Promises stay in the admin after 31 January until HoR deletes them. They leave the website by themselves.

## Privacy

The privacy notice gets one paragraph: what a promise stores, that it is public once approved, and that
people can ask for removal through HoR's Instagram or Facebook. **HoR approves this wording before launch.**

## Artwork

- The dogs come from HoR's Christmas 2026 card; the park, balls and grass were painted to match.
  The final images are on the canvas and go into `public/promises/`.
- Weight: the full hero must stay under **700 KB** on computers and **450 KB** on phones. The mockup's files are
  larger and need re-exporting. Only the size a visitor needs is loaded.
- Lettering on the balls: Oleo Script (open licence), hosted by the site like its other fonts.
- Red and green come from the Christmas card. They are for this campaign only, not new brand colours.

## Measuring it

Google Analytics `cta_click` events, through the existing `trackCta`: make a promise, promise sent, join
from a promise. No names or promise text are ever sent.

## Checks before it goes live

- `npm test` and the build pass; new tests for the dates, promise rules, line-up rules and admin rights.
- Looked at on a computer and at phone width, by keyboard only, and with reduced motion on.
- Tried with throwaway promises on a preview, then deleted.
- `CLAUDE.md` updated in the same change.

## If time runs short

Launch on 7 January with the hero, the form and the approval page. The gallery appears by itself once 6
promises are approved, so it needs no second launch.

## Needed from HoR

1. Confirmation that the Christmas card's artwork can be reused here. **Blocks launch.**
2. Approval of the privacy paragraph. **Blocks launch.**
3. 10 to 15 real promises from HoR families, with permission. Blocks the gallery only.
4. Who will check promises in January.

## Calls made while writing this

The owner hasn't decided these; each can be changed:

- Names are limited to 10 characters, so they stay readable on phones.
- **Coming up** moves below the gallery for January, so the hero leads straight to the ball.
- The gallery waits for 6 approved promises.
- **Join the pack** opens as Member for everyone.
- Content editors, as well as Owners, can approve.
