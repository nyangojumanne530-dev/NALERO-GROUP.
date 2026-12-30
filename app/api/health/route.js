import { one } from "@/lib/db";

export const dynamic = "force-dynamic";

/** A deploy without a working database fails this check, so the previous version stays live. */
export async function GET() {
  try {
    await one("SELECT 1");
    return Response.json({ ok: true });
  } catch (err) {
    console.error("Health check:", err.message);
    return Response.json({ ok: false }, { status: 503 });
  }
}
