import { route, fail, ip } from "@/lib/http";
import { allow } from "@/lib/db";
import { buildSystemPrompt } from "@/lib/ai";

export const maxDuration = 60;

export const POST = route(async ({ req, body }) => {
  const key = process.env.ANTHROPIC_API_KEY;
  if (!key) fail(503, "Msaidizi hajawashwa bado. / The assistant is not switched on yet.");
  // Each reply costs money: limit per visitor and for the whole site.
  if (!(await allow(`chat:${ip(req)}`, 10, 60)) || !(await allow("chat:all", 1000, 3600)))
    fail(429, "Umetuma ujumbe mwingi. Subiri kidogo. / Too many messages, please wait a moment.");

  if (!Array.isArray(body.messages)) fail(400, "Invalid message");
  const messages = body.messages.slice(-9).map((m) => {
    if (!["user", "assistant"].includes(m?.role) || typeof m.content !== "string" || !m.content.trim()) fail(400, "Invalid message");
    return { role: m.role, content: m.content.slice(0, 2000) };
  });
  while (messages.length && messages[0].role !== "user") messages.shift();
  if (!messages.length) fail(400, "Invalid message");

  const res = await fetch(`${process.env.ANTHROPIC_BASE_URL || "https://api.anthropic.com"}/v1/messages`, {
    method: "POST",
    headers: { "content-type": "application/json", "x-api-key": key, "anthropic-version": "2023-06-01" },
    body: JSON.stringify({ model: process.env.ANTHROPIC_MODEL || "claude-sonnet-5-6", max_tokens: 1024, system: await buildSystemPrompt(), messages }),
    signal: AbortSignal.timeout(45_000),
  });
  if (!res.ok) {
    console.error("Anthropic", res.status, await res.text());
    fail(502, "Msaidizi hapatikani kwa sasa. / The assistant could not answer.");
  }
  const data = await res.json();
  return { reply: data.content.filter((b) => b.type === "text").map((b) => b.text).join("") };
});
