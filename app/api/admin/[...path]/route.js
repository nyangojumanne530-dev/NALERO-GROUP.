import { randomUUID } from "node:crypto";
import { route, str, fail } from "@/lib/http";
import { query, one } from "@/lib/db";
import { currentAdmin, log, hashPassword, checkPassword } from "@/lib/auth";
import { TYPES, prepareBucket, uploadUrl, verifyObject, removeObject } from "@/lib/storage";
import { getSettings, DEFAULTS } from "@/lib/settings";

// Every admin action is listed here with the role it needs. "general" = General Admin only.
// All authorization happens on the server; the dashboard only mirrors it.

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const bool = (v) => v === true;

async function mediaId(id, kind) {
  if (!id) return null;
  if (!UUID.test(id)) fail(400, "Invalid file");
  const m = await one("SELECT content_type FROM media WHERE id = $1 AND ready", [id]);
  if (!m || (kind && !m.content_type.startsWith(kind))) fail(400, "Invalid file");
  return id;
}

/** Deletes files that no service, project or logo points to any more. */
async function dropUnused(ids) {
  for (const id of ids.filter(Boolean)) {
    const row = await one(
      `DELETE FROM media m WHERE id = $1
        AND NOT EXISTS (SELECT 1 FROM services WHERE image_id = m.id)
        AND NOT EXISTS (SELECT 1 FROM projects WHERE m.id = ANY(media_ids))
        AND NOT EXISTS (SELECT 1 FROM settings WHERE key = 'logo_id' AND value = m.id::text)
       RETURNING object_key`, [id]);
    if (row) await removeObject(row.object_key).catch((e) => console.warn("Could not delete file", e.name));
  }
}

const bilingual = (body, fields) => {
  const out = {};
  for (const [name, max] of Object.entries(fields))
    for (const lang of ["sw", "en"]) out[`${name}_${lang}`] = str(body, `${name}_${lang}`, { max });
  if (!out.title_sw && !out.title_en) fail(400, "A title is required");
  return out;
};

const content = {
  services: {
    fields: async (body) => ({ ...bilingual(body, { title: 150, summary: 300, body: 8000 }), image_id: await mediaId(body.image_id, "image/") }),
    files: (row) => [row.image_id],
  },
  projects: {
    fields: async (body) => {
      const completed_on = str(body, "completed_on", { max: 10 }) || null;
      if (completed_on && (!/^\d{4}-\d{2}-\d{2}$/.test(completed_on) || Number.isNaN(Date.parse(completed_on)))) fail(400, "Invalid date");
      if (!Array.isArray(body.media_ids) || body.media_ids.length > 30) fail(400, "A project can have up to 30 files");
      const media_ids = [];
      for (const id of body.media_ids) media_ids.push(await mediaId(id));
      return { ...bilingual(body, { title: 150, body: 8000 }), completed_on, media_ids: media_ids.filter(Boolean) };
    },
    files: (row) => row.media_ids,
  },
  knowledge: {
    general: true,
    fields: async (body) => ({ title: str(body, "title", { max: 150, required: true }), body: str(body, "body", { max: 4000, required: true }) }),
    files: () => [],
  },
};

const num = (v) => (/^\d{1,9}$/.test(v) ? Number(v) : fail(404, "Not found"));

function contentActions(table) {
  const c = content[table];
  const edit = c.general ? "general" : "normal";
  const name = (r) => `#${r.id} ${r.title_sw || r.title_en || r.title || ""}`;
  return {
    [`GET ${table}`]: [edit, () => query(`SELECT * FROM ${table} ORDER BY id DESC`)],
    [`POST ${table}`]: [edit, async ({ body, admin }) => {
      const v = await c.fields(body);
      const keys = Object.keys(v);
      const row = await one(`INSERT INTO ${table} (${keys}) VALUES (${keys.map((_, i) => `$${i + 1}`)}) RETURNING *`, Object.values(v));
      await log(admin, `created ${table}`, name(row));
      return row;
    }],
    [`PUT ${table}/:id`]: [edit, async ({ body, admin, id }) => {
      const old = await one(`SELECT * FROM ${table} WHERE id = $1`, [num(id)]);
      if (!old) fail(404, "Not found");
      const v = await c.fields(body);
      const keys = Object.keys(v);
      const row = await one(`UPDATE ${table} SET ${keys.map((k, i) => `${k} = $${i + 2}`)}, updated_at = now() WHERE id = $1 RETURNING *`, [old.id, ...Object.values(v)]);
      await dropUnused(c.files(old));
      await log(admin, `edited ${table}`, name(row));
      return row;
    }],
    [`POST ${table}/:id/publish`]: ["general", async ({ body, admin, id }) => {
      const row = await one(`UPDATE ${table} SET published = $2, updated_at = now() WHERE id = $1 RETURNING *`, [num(id), bool(body.published)]);
      if (!row) fail(404, "Not found");
      await log(admin, `${row.published ? "published" : "unpublished"} ${table}`, name(row));
    }],
    [`DELETE ${table}/:id`]: ["general", async ({ admin, id }) => {
      const row = await one(`DELETE FROM ${table} WHERE id = $1 RETURNING *`, [num(id)]);
      if (!row) fail(404, "Not found");
      await dropUnused(c.files(row));
      await log(admin, `deleted ${table}`, name(row));
    }],
  };
}

const actions = {
  ...contentActions("services"),
  ...contentActions("projects"),
  ...contentActions("knowledge"),

  "POST uploads": ["normal", async ({ req, body, admin }) => {
    const type = TYPES[body.content_type];
    if (!type) fail(400, "Only JPG, PNG, WEBP images and MP4, WEBM videos are allowed");
    if (!Number.isInteger(body.size) || body.size < 1 || body.size > type.max * 1024 * 1024) fail(400, `File is too large (max ${type.max} MB)`);
    await prepareBucket(req.headers.get("origin"));
    const key = `uploads/${randomUUID()}.${type.ext}`;
    const m = await one("INSERT INTO media (object_key, content_type, size, uploaded_by) VALUES ($1,$2,$3,$4) RETURNING id", [key, body.content_type, body.size, admin.id]);
    return { id: m.id, url: await uploadUrl(key, body.content_type, body.size) };
  }],
  "POST uploads/:id/complete": ["normal", async ({ admin, id }) => {
    if (!UUID.test(id)) fail(404, "Not found");
    const m = await one("SELECT * FROM media WHERE id = $1 AND uploaded_by = $2 AND NOT ready", [id, admin.id]);
    if (!m) fail(404, "Not found");
    if (!(await verifyObject(m.object_key, m.content_type, Number(m.size)).catch(() => false))) {
      await removeObject(m.object_key).catch(() => {});
      await query("DELETE FROM media WHERE id = $1", [id]);
      fail(400, "The file is damaged or is not the type it claims to be");
    }
    await query("UPDATE media SET ready = true WHERE id = $1", [id]);
    await log(admin, "uploaded file", m.object_key);
  }],
  "GET media": ["normal", () => query("SELECT id, content_type FROM media WHERE ready")],

  "GET requests": ["normal", () => query("SELECT * FROM requests ORDER BY id DESC LIMIT 500")],
  "POST requests/:id": ["general", async ({ body, admin, id }) => {
    if (!["approved", "rejected", "pending"].includes(body.status)) fail(400, "Invalid status");
    const r = await one("UPDATE requests SET status = $2 WHERE id = $1 RETURNING id, name", [num(id), body.status]);
    if (!r) fail(404, "Not found");
    await log(admin, `request ${body.status}`, `#${r.id} ${r.name}`);
  }],

  "GET settings": ["general", () => getSettings()],
  "PUT settings": ["general", async ({ body, admin }) => {
    const old = await getSettings();
    const changed = [];
    for (const key of Object.keys(DEFAULTS)) {
      if (!(key in body) || body[key] === old[key]) continue;
      const value = str(body, key, { max: 4000 });
      if (key === "logo_id") await mediaId(value, "image/");
      if (key === "whatsapp_group" && value && !/^https:\/\/chat\.whatsapp\.com\/[A-Za-z0-9_-]+(\?.*)?$/.test(value))
        fail(400, "The group link must start with https://chat.whatsapp.com/");
      if (["company_name", "phone", "whatsapp", "email"].includes(key) && !value) fail(400, `${key} is required`);
      await query("INSERT INTO settings VALUES ($1, $2) ON CONFLICT (key) DO UPDATE SET value = $2", [key, value]);
      if (key === "logo_id") await dropUnused([old.logo_id]);
      changed.push(key);
    }
    if (changed.length) await log(admin, "changed settings", changed.join(", "));
  }],

  "GET admins": ["general", () => query("SELECT id, name, email, role, active FROM admins ORDER BY id")],
  "POST admins": ["general", async ({ body, admin }) => {
    const email = str(body, "email", { required: true }).toLowerCase();
    if (!/^\S+@\S+\.\S+$/.test(email)) fail(400, "Invalid email");
    if (!["general", "normal"].includes(body.role)) fail(400, "Invalid role");
    const row = await one(
      "INSERT INTO admins (name, email, password_hash, role) VALUES ($1,$2,$3,$4) ON CONFLICT (email) DO NOTHING RETURNING id",
      [str(body, "name", { required: true }), email, await hashPassword(str(body, "password", { required: true, min: 10 })), body.role]);
    if (!row) fail(409, "That email already has an account");
    await log(admin, "created administrator", `${email} (${body.role})`);
  }],
  "PUT admins/:id": ["general", async ({ body, admin, id }) => {
    const target = await one("SELECT * FROM admins WHERE id = $1", [num(id)]);
    if (!target) fail(404, "Not found");
    const role = body.role ?? target.role;
    const active = body.active ?? target.active;
    if (!["general", "normal"].includes(role) || typeof active !== "boolean") fail(400, "Invalid value");
    if (target.id === admin.id && (role !== "general" || !active)) fail(400, "You cannot demote or disable your own account");
    const password = str(body, "password", { min: 10 });
    await query("UPDATE admins SET role = $2, active = $3, password_hash = $4 WHERE id = $1",
      [target.id, role, active, password ? await hashPassword(password) : target.password_hash]);
    // A changed account must sign in again.
    if (target.id !== admin.id) await query("DELETE FROM sessions WHERE admin_id = $1", [target.id]);
    await log(admin, "changed administrator", `${target.email}: ${role}, ${active ? "active" : "disabled"}${password ? ", password reset" : ""}`);
  }],
  "DELETE admins/:id": ["general", async ({ admin, id }) => {
    if (num(id) === admin.id) fail(400, "You cannot delete your own account");
    const row = await one("DELETE FROM admins WHERE id = $1 RETURNING email", [num(id)]);
    if (!row) fail(404, "Not found");
    await log(admin, "deleted administrator", row.email);
  }],

  "POST password": ["normal", async ({ body, admin }) => {
    const { password_hash } = await one("SELECT password_hash FROM admins WHERE id = $1", [admin.id]);
    if (!(await checkPassword(str(body, "current", { required: true }), password_hash))) fail(400, "Current password is wrong");
    await query("UPDATE admins SET password_hash = $2 WHERE id = $1", [admin.id, await hashPassword(str(body, "next", { required: true, min: 10 }))]);
    await log(admin, "changed own password");
  }],

  "GET activity": ["general", () => query("SELECT * FROM activity_log ORDER BY id DESC LIMIT 200")],
};

const handler = route(async ({ req, body, params }) => {
  const admin = await currentAdmin();
  if (!admin) fail(401, "Please sign in");
  const [resource, id, verb] = params.path;
  if (params.path.length > 3) fail(404, "Not found");
  const key = [resource, id && ":id", verb].filter(Boolean).join("/");
  const action = actions[`${req.method} ${key}`];
  if (!action) fail(404, "Not found");
  const [role, run] = action;
  if (role === "general" && admin.role !== "general") fail(403, "Only the General Admin can do this");
  return run({ req, body, admin, id });
});

export { handler as GET, handler as POST, handler as PUT, handler as DELETE };
