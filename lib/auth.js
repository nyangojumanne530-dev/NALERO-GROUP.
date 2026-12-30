import { randomBytes, scrypt, timingSafeEqual, createHash } from "node:crypto";
import { promisify } from "node:util";
import { cookies } from "next/headers";
import { one, query } from "./db";

const derive = promisify(scrypt);
const COOKIE = "nalero_session";
const HOURS = 12;
const sha = (v) => createHash("sha256").update(v).digest("hex");

export async function hashPassword(password) {
  const salt = randomBytes(16);
  return `${salt.toString("hex")}:${(await derive(password, salt, 64)).toString("hex")}`;
}

export async function checkPassword(password, stored) {
  const [salt, hash] = stored.split(":");
  const test = await derive(password, Buffer.from(salt, "hex"), 64);
  return timingSafeEqual(test, Buffer.from(hash, "hex"));
}

export async function startSession(adminId) {
  const token = randomBytes(32).toString("base64url");
  await query("DELETE FROM sessions WHERE expires_at < now()");
  await query("INSERT INTO sessions VALUES ($1, $2, now() + make_interval(hours => $3))", [sha(token), adminId, HOURS]);
  (await cookies()).set(COOKIE, token, {
    httpOnly: true, sameSite: "lax", path: "/", maxAge: HOURS * 3600,
    secure: process.env.NODE_ENV === "production",
  });
}

export async function currentAdmin() {
  const token = (await cookies()).get(COOKIE)?.value;
  if (!token) return null;
  return (await one(
    `SELECT a.id, a.name, a.email, a.role FROM sessions s JOIN admins a ON a.id = s.admin_id
     WHERE s.token_hash = $1 AND s.expires_at > now() AND a.active`,
    [sha(token)],
  )) || null;
}

export async function endSession() {
  const jar = await cookies();
  const token = jar.get(COOKIE)?.value;
  if (token) await query("DELETE FROM sessions WHERE token_hash = $1", [sha(token)]);
  jar.delete(COOKIE);
}

export const log = (admin, action, detail = "") =>
  query("INSERT INTO activity_log (admin_id, admin_name, action, detail) VALUES ($1, $2, $3, $4)",
    [admin.id, admin.name, action, String(detail).slice(0, 300)]);
