import pg from "pg";
import { readFile } from "node:fs/promises";
import path from "node:path";

// DATE columns stay as "YYYY-MM-DD" text, so no time zone can shift them.
pg.types.setTypeParser(1082, (v) => v);

const g = globalThis;

async function init() {
  if (!process.env.DATABASE_URL) throw new Error("DATABASE_URL is not set");
  const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL, max: 5 });
  const schema = await readFile(path.join(process.cwd(), "db/schema.sql"), "utf8");
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    await client.query("SELECT pg_advisory_xact_lock(727001)");
    await client.query(schema);
    await client.query("COMMIT");
  } catch (err) {
    await client.query("ROLLBACK");
    throw err;
  } finally {
    client.release();
  }
  return pool;
}

export async function query(text, params) {
  g.naleroPool ||= init().catch((err) => { g.naleroPool = null; throw err; });
  return (await (await g.naleroPool).query(text, params)).rows;
}

export const one = async (text, params) => (await query(text, params))[0];

/** Returns false once `key` has been used more than `max` times in `seconds`. */
export async function allow(key, max, seconds) {
  const row = await one(
    `INSERT INTO rate_limits (key, hits, window_start) VALUES ($1, 1, now())
     ON CONFLICT (key) DO UPDATE SET
       hits = CASE WHEN rate_limits.window_start < now() - make_interval(secs => $2) THEN 1 ELSE rate_limits.hits + 1 END,
       window_start = CASE WHEN rate_limits.window_start < now() - make_interval(secs => $2) THEN now() ELSE rate_limits.window_start END
     RETURNING hits`,
    [key, seconds],
  );
  return row.hits <= max;
}
