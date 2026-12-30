import { NextResponse } from "next/server";

export class HttpError extends Error {
  constructor(status, message) { super(message); this.status = status; }
}

export const fail = (status, message) => { throw new HttpError(status, message); };

export const ip = (req) => req.headers.get("x-real-ip") || req.headers.get("x-forwarded-for")?.split(",")[0].trim() || "local";

/** Rejects cross-site writes (CSRF). Browsers always send Origin on these requests. */
function sameOrigin(req) {
  const origin = req.headers.get("origin");
  const host = req.headers.get("x-forwarded-host") || req.headers.get("host");
  return !!origin && URL.canParse(origin) && new URL(origin).host === host;
}

/** Wraps a route handler: origin check, JSON body, readable errors. */
export const route = (handler) => async (req, context) => {
  try {
    let body = {};
    if (req.method !== "GET") {
      if (!sameOrigin(req)) fail(403, "Cross-site request refused");
      const raw = await req.text();
      if (raw.length > 100_000) fail(413, "Request too large");
      try { body = raw ? JSON.parse(raw) : {}; } catch { fail(400, "Invalid JSON"); }
      if (!body || typeof body !== "object") fail(400, "Invalid JSON");
    }
    return NextResponse.json(await handler({ req, body, params: await context?.params }) ?? { ok: true });
  } catch (err) {
    if (err.status) return NextResponse.json({ error: err.message }, { status: err.status });
    console.error(err);
    return NextResponse.json({ error: "Server error. Please try again." }, { status: 500 });
  }
};

/** Reads a trimmed string from a request body and enforces its limits. */
export function str(body, key, { max = 200, required = false, min = 0 } = {}) {
  const v = body[key] ?? "";
  if (typeof v !== "string") fail(400, `${key} must be text`);
  const t = v.trim();
  if ((required && !t) || (t && t.length < min)) fail(400, `${key} is ${t ? `too short (min ${min})` : "required"}`);
  if (t.length > max) fail(400, `${key} is too long (max ${max})`);
  return t;
}
