import { adminBase, pageAdmin } from "../../../lib/admin/guard";
import { PAGE_GUIDES } from "../../../lib/admin/howToGuides.mjs";
import { can } from "../../../lib/admin/roles.mjs";
import { sql } from "../../../lib/db";
import { FLAG_LABELS } from "../../../lib/promiseFilter.mjs";
import { PROMISE_LIMITS, PROMISE_STATUSES, promiseNames } from "../../../lib/promises.mjs";
import { addPromise, approvePromise, approveTicked, deletePromise, hidePromise, hideTicked } from "../../promiseActions";
import ConfirmButton from "../ConfirmButton";
import EditDialog from "../EditDialog";
import HowTo from "../HowTo";
import { Flash, NotAllowed, PageHead } from "../ui";

const TABS = [["pending", "To check"], ["approved", "On the website"], ["hidden", "Hidden"]];
const EMPTY = { pending: "Nothing to check. If someone tries to add code, it’s blocked and a copy comes here.", approved: "None yet.", hidden: "Nothing hidden." };
const when = (value) => new Date(value).toLocaleString("en-PH", { timeZone: "Asia/Manila", month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });
const LIMIT = 200;

/** Promises for 2027 (owner, 31 Dec 2026): clean ones show on the home page at once; attempts to add code are kept here. */
export default async function PromisesPage({ searchParams }) {
  const params = await searchParams;
  const { admin, allowed } = await pageAdmin("promises:view");
  if (!allowed) return <NotAllowed />;
  const base = await adminBase();
  const edit = can(admin, "promises:edit");
  const show = PROMISE_STATUSES.includes(params.show) ? params.show : "pending";
  const [counts, rows] = await Promise.all([
    sql("SELECT status, count(*)::int AS n FROM promises GROUP BY status"),
    sql("SELECT * FROM promises WHERE status = $1 ORDER BY id DESC LIMIT $2", [show, LIMIT]),
  ]);
  const count = (status) => counts.find((c) => c.status === status)?.n || 0;
  return (
    <>
      <PageHead title="Promises" lead="Promises for 2027 from the home page. They show right away. Swearing and ads are refused, and anything like code is blocked, with a copy under To check so you know someone tried.">
        <HowTo guide={PAGE_GUIDES.promises[0]} guides={PAGE_GUIDES.promises} className="btn ghost" />
        {edit && (
          <EditDialog label="+ Add a promise" buttonClass="btn gold" title="Add a promise" lead="For one a family sent you directly. It goes on the website right away.">
            <form action={addPromise} className="stack">
              <input type="hidden" name="show" value={show} />
              <label className="field"><span>Furbaby (optional)</span><input name="furbaby" maxLength={PROMISE_LIMITS.furbaby} autoComplete="off" /></label>
              <label className="field"><span>Furparent, first name only</span><input name="person" required maxLength={PROMISE_LIMITS.person} autoComplete="off" /></label>
              <label className="field"><span>Promise (up to {PROMISE_LIMITS.promise} characters)</span><textarea name="promise" rows={2} required maxLength={PROMISE_LIMITS.promise} /></label>
              <label className="check"><input type="checkbox" name="allowed" required /> <span>They said we can show their names and promise on the website.</span></label>
              <div className="actions"><ConfirmButton title="Add this promise?" echo={[{ name: "furbaby", label: "Furbaby" }, { name: "person", label: "Furparent" }, { name: "promise", label: "Promise" }]} items={["It shows on the website right away."]} yes="Yes, add it">Add promise</ConfirmButton></div>
            </form>
          </EditDialog>
        )}
      </PageHead>
      <Flash params={params} />
      <nav className="tabs" aria-label="Show">
        {TABS.map(([key, label]) => <a key={key} href={`${base}/promises?show=${key}`} aria-current={show === key ? "page" : undefined}>{label} · {count(key)}</a>)}
      </nav>
      {rows.length === 0 ? <p className="card muted">{EMPTY[show]}</p> : (
        <form className="card">
          <input type="hidden" name="show" value={show} />
          <div className="table-wrap">
            <table className="stack-table">
              <thead><tr>{edit && <th><span className="sr-only">Tick</span></th>}<th>Promise</th><th>From</th><th>Sent</th>{edit && <th><span className="sr-only">Actions</span></th>}</tr></thead>
              <tbody>
                {rows.map((row) => {
                  const names = promiseNames({ furbaby: row.furbaby_name, person: row.person_name });
                  const items = [`“${row.promise}”`, `From ${names}`];
                  return (
                    <tr key={row.id}>
                      {edit && <td className="st-pick"><input type="checkbox" name="id" value={row.id} aria-label={`Tick the promise from ${names}`} /></td>}
                      <td className="st-1 strong">{row.promise}{show === "pending" && row.flag ? <> <span className="chip warn">{FLAG_LABELS[row.flag]}</span></> : null}</td>
                      <td className="st-2" data-label="From">{names}</td>
                      <td className="st-3 small muted" data-label="Sent">{when(row.created_at)}{row.added_by ? " · added by hand" : ""}</td>
                      {edit && (
                        <td className="st-4"><div className="actions">
                          {show !== "approved" && <ConfirmButton className="btn small" formAction={approvePromise.bind(null, String(row.id))} title="Show this promise on the website?" items={items} yes="Yes, approve">Approve</ConfirmButton>}
                          {show !== "hidden" && <ConfirmButton className="btn ghost small" formAction={hidePromise.bind(null, String(row.id))} title="Hide this promise?" items={[...items, "It won’t show on the website. You can approve it later."]} yes="Yes, hide it">Hide</ConfirmButton>}
                          {show === "hidden" && <ConfirmButton className="btn ghost small" tone="danger" formAction={deletePromise.bind(null, String(row.id))} title="Delete this promise for good?" items={items} note="This can’t be undone." yes="Yes, delete it">Delete</ConfirmButton>}
                        </div></td>
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          {edit && (
            <div className="actions">
              {show !== "approved" && <ConfirmButton formAction={approveTicked} title="Approve every ticked promise?" items={["They show on the website right away."]} yes="Yes, approve them">Approve ticked</ConfirmButton>}
              {show !== "hidden" && <ConfirmButton className="btn ghost" formAction={hideTicked} title="Hide every ticked promise?" items={["They won’t show on the website."]} yes="Yes, hide them">Hide ticked</ConfirmButton>}
            </div>
          )}
          {count(show) > LIMIT && <p className="small muted">Showing the newest {LIMIT}.</p>}
        </form>
      )}
    </>
  );
}
