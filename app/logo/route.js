import { getSettings } from "@/lib/settings";

export const dynamic = "force-dynamic";

/** The uploaded logo (also the favicon). A plain "N" stands in until one is uploaded. */
export async function GET(req) {
  const { logo_id } = await getSettings().catch(() => ({}));
  if (logo_id) return new Response(null, { status: 302, headers: { location: `/media/${logo_id}`, "cache-control": "no-cache" } });
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><circle cx="32" cy="32" r="32" fill="#0b1f3a"/><text x="32" y="44" font-family="Georgia,serif" font-size="34" font-weight="700" text-anchor="middle" fill="#d9ae4f">N</text></svg>`;
  return new Response(svg, { headers: { "content-type": "image/svg+xml", "cache-control": "no-cache" } });
}
