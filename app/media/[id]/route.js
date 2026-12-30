import { one } from "@/lib/db";
import { currentAdmin } from "@/lib/auth";
import { viewUrl } from "@/lib/storage";

/** Files are private. Visitors get a short-lived link only for published content. */
export async function GET(_req, { params }) {
  const { id } = await params;
  const notFound = new Response("Not found", { status: 404 });
  if (!/^[0-9a-f-]{36}$/.test(id)) return notFound;
  const m = await one(
    `SELECT object_key, (
       EXISTS (SELECT 1 FROM services WHERE published AND image_id = m.id)
       OR EXISTS (SELECT 1 FROM projects WHERE published AND m.id = ANY(media_ids))
       OR EXISTS (SELECT 1 FROM settings WHERE key = 'logo_id' AND value = m.id::text)
     ) AS public FROM media m WHERE id = $1 AND ready`, [id]);
  if (!m || (!m.public && !(await currentAdmin()))) return notFound;
  return new Response(null, { status: 302, headers: { location: await viewUrl(m.object_key), "cache-control": "private, max-age=300" } });
}
