import { hasDatabase, sql } from "./db";
import { PER_PAGE, publicPromise } from "./promises.mjs";

/**
 * Approved promises, newest first; `before` is the last id already shown. `ready` is false without a database, so the home page leaves the form out.
 */
export async function loadPromises({ before = null } = {}) {
  if (!hasDatabase()) return { ready: false, list: [], more: false };
  try {
    const rows = await sql(
      "SELECT id, furbaby_name, person_name, promise, ball, reactions FROM promises WHERE status = 'approved' AND ($1::bigint IS NULL OR id < $1) ORDER BY id DESC LIMIT $2",
      [before, PER_PAGE + 1],
    );
    return { ready: true, list: rows.slice(0, PER_PAGE).map(publicPromise), more: rows.length > PER_PAGE };
  } catch {
    return { ready: false, list: [], more: false };
  }
}
