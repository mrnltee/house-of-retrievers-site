import HomePage from "./components/HomePage";
import { loadJourneySettings } from "./lib/journeySettingsStore";
import { loadJourney } from "./lib/journeyStore";
import { loadEvents } from "./lib/publicEvents";
import { hasEnded } from "./lib/eventTime.mjs";
import { promisesOn } from "./lib/campaign.mjs";
import { loadPromises } from "./lib/promisesStore";

// Saving in admin → Journey timeline refreshes this at once (revalidatePath("/")); this is the fallback.
export const revalidate = 300;

/** Reads the journey timeline settings and stops on the server, so the page never flashes the old layout. `shared` is the promise a shared link opens at (app/promise/[id]). */
export default async function Home({ shared = null }) {
  const now = Date.now();
  // The January 2027 promises (decided here, so nobody sees the usual opening flash first).
  const campaign = promisesOn(now);
  const [journeySettings, journeyStops, events, promises] = await Promise.all([loadJourneySettings(), loadJourney(), loadEvents().catch(() => []), campaign ? loadPromises() : null]);
  // The Coming up card under the hero: the soonest event that hasn't ended.
  const upcoming = events
    .filter((event) => !hasEnded(event, now) && event.status !== "cancelled")
    .sort((a, b) => a.date.localeCompare(b.date) || (a.startTime || "").localeCompare(b.startTime || ""));
  return <HomePage journeySettings={journeySettings} journeyStops={journeyStops} nextEvent={upcoming[0] || null} moreEvents={Math.max(0, upcoming.length - 1)} campaign={campaign} promises={promises || undefined} shared={shared} />;
}
