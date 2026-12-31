"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import BrandTransition from "./BrandTransition";
import NewYearSong from "./NewYearSong";
import Header from "./Header";
import Hero from "./Hero";
import PromiseHero from "./PromiseHero";
import PromiseDialog from "./PromiseDialog";
import PromiseGallery from "./PromiseGallery";
import ComingUp from "./ComingUp";
import PurposeStories from "./PurposeStories";
import Journey from "./Journey";
import InstagramFeed from "./InstagramFeed";
import Pack from "./Pack";
import FinalCta from "./FinalCta";
import Supporters from "./Supporters";
import Beneficiaries from "./Beneficiaries";
import Footer from "./Footer";
import JoinModal from "./JoinModal";
import SupportModal from "./SupportModal";
import ScrollProgress from "./ScrollProgress";
import { promiseNames } from "../lib/promises.mjs";

// This browser has already been shown the promise pop-up, and the ball it added (seen here at once, before the cached page has it).
const SEEN_KEY = "hor-promise-seen";
const MINE_KEY = "hor-promise-mine";
const NO_PROMISES = { ready: false, list: [], more: false };
const remember = (key, value) => { try { window.localStorage.setItem(key, value); } catch { /* storage blocked: nothing to remember */ } };
const recall = (key) => { try { return window.localStorage.getItem(key); } catch { return null; } };

/**
 * The homepage. app/page.jsx (server) passes in the admin-set journey timeline settings and, while the January 2027
 * campaign is on, the approved promises and the one a shared link opens at. `?campaign=promises` or `?campaign=off` previews either opening on any day.
 */
export default function HomePage({ journeySettings, journeyStops, nextEvent = null, moreEvents = 0, campaign: campaignOn = false, promises = NO_PROMISES, shared = null }) {
  const [packView, setPackView] = useState("families");
  const [modalOpen, setModalOpen] = useState(false);
  const [supportOpen, setSupportOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [interest, setInterest] = useState("Member");
  const [joinTransitionId, setJoinTransitionId] = useState(0);
  const [joinStart, setJoinStart] = useState(null);
  const [campaign, setCampaign] = useState(campaignOn);
  const [promiseOpen, setPromiseOpen] = useState(false);
  const [mine, setMine] = useState(null);
  const canPromise = campaign && promises.ready;

  useEffect(() => {
    const asked = new URLSearchParams(window.location.search).get("campaign");
    if (asked === "promises" || asked === "off") setCampaign(asked === "promises");
    try { setMine(JSON.parse(recall(MINE_KEY))); } catch { /* not ours to read */ }
  }, []);

  // The pop-up opens by itself once per browser, after the splash; never over a shared promise or a link to something else on the page.
  const greet = () => {
    const { search, hash } = window.location;
    if (!canPromise || shared || hash || /[?&](view|supporter)=/.test(search) || recall(SEEN_KEY)) return;
    remember(SEEN_KEY, "1");
    window.setTimeout(() => { if (!document.querySelector(".modal-backdrop, dialog[open]")) setPromiseOpen(true); }, 900);
  };
  const seeBall = () => {
    setPromiseOpen(false);
    window.setTimeout(() => {
      document.getElementById("promises")?.scrollIntoView();
      document.getElementById("promises-title")?.focus({ preventScroll: true });
    }, 50);
  };
  useEffect(() => { if (shared) seeBall(); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    document.body.style.overflow = modalOpen ? "hidden" : "";
    return () => {
      document.body.style.overflow = "";
    };
  }, [modalOpen]);

  useEffect(() => {
    if (!modalOpen) return;
    const onKeyDown = (event) => {
      if (event.key === "Escape") setModalOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [modalOpen]);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const view = params.get("view");
    // "How to join" opens from ?view=join (older links say ?view=impact).
    if (view === "join" || view === "impact") setPackView("impact");
    // ?view=families is now the default: tidy it away.
    if (view === "families") {
      params.delete("view");
      const query = params.toString();
      window.history.replaceState(null, "", `${window.location.pathname}${query ? `?${query}` : ""}${window.location.hash}`);
    }
  }, []);

  // Keep the address clean: only write ?view= after a visitor switches tabs,
  // and only for the non-default tab, so shared links stay
  // houseofretrieversph.org/ unless they point at How to join.
  const viewChanged = useRef(false);
  useEffect(() => {
    if (!viewChanged.current) {
      viewChanged.current = true;
      return;
    }
    const params = new URLSearchParams(window.location.search);
    if (packView === "families") params.delete("view");
    else params.set("view", "join");
    params.delete("story");
    const query = params.toString();
    window.history.replaceState(null, "", `${window.location.pathname}${query ? `?${query}` : ""}${window.location.hash}`);
  }, [packView]);

  const openJoin = (nextInterest = "Member", start = null) => {
    setMenuOpen(false);
    setJoinStart(start);
    setInterest(nextInterest);
    setJoinTransitionId((current) => current + 1);
  };

  const finishJoinTransition = useCallback(() => {
    setModalOpen(true);
  }, []);

  return (
    <>
      <a href="#main" className="skip-link">Skip to content</a>
      <NewYearSong />
      <ScrollProgress />
      <BrandTransition interactionId={joinTransitionId} onInteractionComplete={finishJoinTransition} onIntroEnd={greet} />

      <Header menuOpen={menuOpen} setMenuOpen={setMenuOpen} onJoin={openJoin} onSupport={() => { setMenuOpen(false); setSupportOpen(true); }} />
      <main id="main" tabIndex={-1}>
      {campaign ? <PromiseHero canPromise={canPromise} hasPromises={promises.list.length > 0 || Boolean(mine)} onPromise={() => setPromiseOpen(true)} /> : <Hero onJoin={openJoin} />}
      {canPromise ? <PromiseGallery first={promises.list} more={promises.more} mine={mine} shared={shared} onPromise={() => setPromiseOpen(true)} /> : null}
      <ComingUp event={nextEvent} more={moreEvents} />
      <PurposeStories onJoin={openJoin} onSupport={() => setSupportOpen(true)} nextEvent={nextEvent} />
      <Journey onJoin={openJoin} settings={journeySettings} stops={journeyStops} />
      <InstagramFeed />
      <Pack packView={packView} setPackView={setPackView} onSupport={() => setSupportOpen(true)} />
      <Supporters onJoin={openJoin} />
      <Beneficiaries />
      <FinalCta onJoin={openJoin} />
      </main>
      <Footer />

      {modalOpen && (
        <JoinModal start={joinStart} interest={interest} setInterest={setInterest} onClose={() => setModalOpen(false)} />
      )}
      {canPromise ? (
        <PromiseDialog
          open={promiseOpen}
          onClose={() => setPromiseOpen(false)}
          onSent={(promise) => { setMine(promise); remember(MINE_KEY, JSON.stringify(promise)); }}
          onSeeBall={seeBall}
          onJoin={(promise) => { setPromiseOpen(false); openJoin("Member", { furbaby: promise.furbaby, message: `Our 2027 promise: ${promise.promise} (${promiseNames(promise)})` }); }}
        />
      ) : null}
      {supportOpen && <SupportModal onClose={() => setSupportOpen(false)} onJoin={() => { setSupportOpen(false); openJoin("Sponsor"); }} />}
    </>
  );
}
