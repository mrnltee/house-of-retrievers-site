import { cache } from "react";
import Home from "../../page";
import { promisesOn } from "../../lib/campaign.mjs";
import { loadPromise } from "../../lib/promisesStore";
import { CARD, promiseShare } from "../../lib/share.mjs";
import { SITE_NAME } from "../../lib/siteSeo.mjs";

/* A shared promise's own address: the home page, opened at that promise. Facebook, X and Threads read its title and picture from here. */

// Made on the first visit, then kept like the home page.
export const revalidate = 300;
export const generateStaticParams = () => [];

// The metadata and page read the same promise during one render.
const promiseForRender = cache(loadPromise);

export async function generateMetadata({ params }) {
  const promise = await promiseForRender((await params).id);
  if (!promise) return {};
  const { title, url } = promiseShare(promise);
  const description = `“${promise.promise}” What will you promise? Put your names on a ball and add it to the pack’s.`;
  const image = { url: `${url}/card.jpg`, ...CARD, type: "image/jpeg", alt: `${title}, on a tennis ball in a dog park: “${promise.promise}”` };
  return {
    title: `${title} | ${SITE_NAME}`,
    description,
    // Its own address here, or Facebook would show the home page instead. Search engines still get the home page (canonical, in the layout).
    openGraph: { type: "website", url, title, description, siteName: SITE_NAME, locale: "en_PH", images: [image] },
    twitter: { card: "summary_large_image", title, description, images: [image] },
  };
}

/** After January, or once HoR has taken a promise down, its link shows the usual home page. */
export default async function PromisePage({ params }) {
  return <Home shared={promisesOn(Date.now()) ? await promiseForRender((await params).id) : null} />;
}
