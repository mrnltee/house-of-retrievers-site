import { hasDatabase, sql } from "./db";
import { PER_PAGE, publicPromise } from "./promises.mjs";

const COLUMNS = "id, furbaby_name, person_name, promise, ball, reactions";

/** One approved promise, for its own page and picture (app/promise/[id]); null when there is none to show. */
export async function loadPromise(id) {
  if (!hasDatabase() || !/^\d{1,15}$/.test(id)) return null;
  const [row] = await sql(`SELECT ${COLUMNS} FROM promises WHERE id = $1 AND status = 'approved'`, [id]).catch(() => []);
  return row ? publicPromise(row) : null;
}

/**
 * Approved promises, newest first; `before` is the last id already shown. `ready` is false without a database, so the home page leaves the form out.
 */
export async function loadPromises({ before = null } = {}) {
  if (!hasDatabase()) return { ready: false, list: [], more: false };
  try {
    const rows = await sql(
      `SELECT ${COLUMNS} FROM promises WHERE status = 'approved' AND ($1::bigint IS NULL OR id < $1) ORDER BY id DESC LIMIT $2`,
      [before, PER_PAGE + 1],
    );
    return { ready: true, list: rows.slice(0, PER_PAGE).map(publicPromise), more: rows.length > PER_PAGE };
  } catch {
    return { ready: false, list: [], more: false };
  }
}
