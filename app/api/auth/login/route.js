import { route, str, fail, ip } from "@/lib/http";
import { allow, one } from "@/lib/db";
import { checkPassword, startSession, log, hashPassword } from "@/lib/auth";

// Compared against when the email is unknown, so both cases take the same time.
const dummy = hashPassword("no-such-account");

export const POST = route(async ({ req, body }) => {
  const email = str(body, "email", { required: true }).toLowerCase();
  const password = str(body, "password", { required: true });
  if (!(await allow(`login:${ip(req)}`, 20, 900)) || !(await allow(`login:${email}`, 8, 900)))
    fail(429, "Too many attempts. Wait 15 minutes.");
  const admin = await one("SELECT * FROM admins WHERE email = $1 AND active", [email]);
  const ok = await checkPassword(password, admin?.password_hash || (await dummy));
  if (!admin || !ok) fail(401, "Wrong email or password");
  await startSession(admin.id);
  await log(admin, "login");
});
