import { createHash, timingSafeEqual } from "node:crypto";
import { route, str, fail, ip } from "@/lib/http";
import { allow, one } from "@/lib/db";
import { hashPassword, startSession, log } from "@/lib/auth";

const sha = (v) => createHash("sha256").update(v).digest();

/** Creates the first General Admin. Works only while no account exists. */
export const POST = route(async ({ req, body }) => {
  if (!(await allow(`setup:${ip(req)}`, 10, 900))) fail(429, "Too many attempts. Wait 15 minutes.");
  const expected = process.env.SETUP_TOKEN;
  if (!expected || expected.length < 16) fail(503, "Set SETUP_TOKEN (at least 16 characters) on the server first.");
  if (!timingSafeEqual(sha(str(body, "token", { max: 300, required: true })), sha(expected))) fail(401, "Wrong setup token");
  const name = str(body, "name", { required: true });
  const email = str(body, "email", { required: true }).toLowerCase();
  const hash = await hashPassword(str(body, "password", { required: true, min: 10 }));
  // The table lock inside one statement stops two people both becoming "first".
  const admin = await one(
    `WITH lock AS (SELECT pg_advisory_xact_lock(727002))
     INSERT INTO admins (name, email, password_hash, role)
     SELECT $1, $2, $3, 'general' FROM lock WHERE NOT EXISTS (SELECT 1 FROM admins)
     RETURNING id, name`,
    [name, email, hash],
  );
  if (!admin) fail(409, "An administrator already exists. Sign in instead.");
  await startSession(admin.id);
  await log(admin, "first general admin created", email);
});
