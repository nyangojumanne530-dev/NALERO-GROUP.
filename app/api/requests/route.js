import { route, str, fail, ip } from "@/lib/http";
import { allow, query } from "@/lib/db";

export const POST = route(async ({ req, body }) => {
  if (body.website) return; // hidden field only bots fill in
  if (!(await allow(`request:${ip(req)}`, 5, 3600))) fail(429, "Too many requests. Try again later.");
  const phone = str(body, "phone", { max: 30, required: true });
  if (!/^\+?[\d\s()-]{7,}$/.test(phone)) fail(400, "Invalid phone number");
  await query("INSERT INTO requests (name, phone, email, service, message) VALUES ($1,$2,$3,$4,$5)", [
    str(body, "name", { max: 120, required: true }), phone, str(body, "email", { max: 200 }),
    str(body, "service", { max: 200 }), str(body, "message", { max: 3000, required: true }),
  ]);
});
