"use server";

import { revalidatePath } from "next/cache";
import { sql } from "../lib/db";
import { actionAdmin, backWith, Forbidden } from "../lib/admin/guard";
import { logActivity } from "../lib/admin/log";
import { PROMISE_STATUSES, cleanPromise, pickBall, promiseNames } from "../lib/promises.mjs";

/* Promises for 2027 (admin → Promises, promises:edit). Every change refreshes the home page and the shared promises' own pages. */

const back = (data) => `/promises?show=${PROMISE_STATUSES.includes(data.get("show")) ? data.get("show") : "pending"}`;
const isId = (value) => /^\d{1,18}$/.test(String(value || ""));

async function guarded(path, work) {
  try {
    return await work(await actionAdmin("promises:edit"));
  } catch (error) {
    if (error instanceof Forbidden) await backWith(path, "error", error.message);
    throw error;
  }
}

async function review(data, ids, status) {
  const path = back(data);
  return guarded(path, async (admin) => {
    const chosen = ids.filter(isId);
    if (!chosen.length) await backWith(path, "error", "Tick at least one promise first.");
    const rows = await sql("UPDATE promises SET status = $1, reviewed_at = now(), reviewed_by = $2 WHERE id = ANY($3::bigint[]) AND status <> $1 RETURNING id, furbaby_name, person_name", [status, admin.email, chosen]);
    const verb = status === "approved" ? "Approved" : "Hid";
    if (rows.length) {
      const about = rows.length === 1 ? promiseNames({ furbaby: rows[0].furbaby_name, person: rows[0].person_name }) : `${rows.length} promises`;
      await logActivity(admin.email, status === "approved" ? "promise.approve" : "promise.hide", about, { promises: rows.map((r) => String(r.id)) });
      revalidatePath("/");
      revalidatePath("/promise/[id]", "page");
    }
    await backWith(path, "ok", rows.length ? `${verb} ${rows.length} promise${rows.length === 1 ? "" : "s"}.` : "Nothing to change there.");
  });
}

export async function approvePromise(id, data) { return review(data, [id], "approved"); }
export async function hidePromise(id, data) { return review(data, [id], "hidden"); }
export async function approveTicked(data) { return review(data, data.getAll("id"), "approved"); }
export async function hideTicked(data) { return review(data, data.getAll("id"), "hidden"); }

/** For someone who asks to be removed. The log keeps the number, never the names. */
export async function deletePromise(id, data) {
  const path = back(data);
  return guarded(path, async (admin) => {
    const rows = isId(id) ? await sql("DELETE FROM promises WHERE id = $1 AND status = 'hidden' RETURNING id", [id]) : [];
    if (rows.length) await logActivity(admin.email, "promise.delete", `Promise ${id}`, {});
    await backWith(path, "ok", rows.length ? "Deleted for good." : "That promise is already gone.");
  });
}

/** One a family sent HoR directly: approved from the start. */
export async function addPromise(data) {
  const path = back(data);
  return guarded(path, async (admin) => {
    const { value, error } = cleanPromise({ furbaby: data.get("furbaby"), person: data.get("person"), promise: data.get("promise") });
    if (error) await backWith(path, "error", error);
    if (!data.get("allowed")) await backWith(path, "error", "Tick that they said yes to showing it.");
    await sql(
      "INSERT INTO promises (furbaby_name, person_name, promise, ball, status, added_by, reviewed_at, reviewed_by) VALUES ($1, $2, $3, $4, 'approved', $5, now(), $5)",
      [value.furbaby, value.person, value.promise, pickBall(), admin.email],
    );
    await logActivity(admin.email, "promise.add", promiseNames({ furbaby: value.furbaby, person: value.person }), {});
    revalidatePath("/");
    await backWith("/promises?show=approved", "ok", "Added.");
  });
}
