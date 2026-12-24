import { adminBase, pageAdmin } from "../../../../lib/admin/guard";
import { can } from "../../../../lib/admin/roles.mjs";
import { PAGE_GUIDES } from "../../../../lib/admin/howToGuides.mjs";
import { CHRISTMAS_RIGHTS } from "../../../../lib/christmasCard.mjs";
import { loadChristmasList } from "../../../../lib/christmasCardStore";
import { emailReady } from "../../../../lib/email";
import { horCopyAddress } from "../../../../lib/horCopy.mjs";
import HowTo from "../../HowTo";
import { NotAllowed, PageHead } from "../../ui";
import Icon from "../../../../components/Icon";
import ChristmasList from "./ChristmasList";
import EmailLimit from "../../EmailLimit";
import { loadEmailUsage } from "../../../../lib/emailUsageStore";

// Each server call sends a small lot (CARDS_PER_CALL), well inside this.
export const maxDuration = 60;

/** Letters → Christmas card (owner, 24 Dec 2026): who gets it, what each card says, and sending it. */
export default async function ChristmasPage() {
  const { admin, allowed } = await pageAdmin("letters:edit");
  if (!allowed || !CHRISTMAS_RIGHTS.every((right) => can(admin, right))) return <NotAllowed />;
  const base = await adminBase();
  const people = await loadChristmasList({ refresh: true });
  const usage = await loadEmailUsage();
  return (
    <>
      <a className="btn ghost small page-back" href={`${base}/letters`}><Icon name="arrowLeft" /> All letters</a>
      <PageHead title="Christmas card" lead="Everyone on People, plus everyone who signed up for a past event. Someone who came to several events is listed once.">
        <HowTo guide={PAGE_GUIDES.christmas[0]} guides={PAGE_GUIDES.christmas} className="btn ghost" />
      </PageHead>
      <EmailLimit usage={usage} copied={Boolean(horCopyAddress())} />
      <ChristmasList people={people.map(({ refs, ...p }) => p)} base={base} ready={emailReady()} copyTo={horCopyAddress()} usage={usage} />
    </>
  );
}
