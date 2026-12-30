import { createServer } from "node:http";
import { readFile } from "node:fs/promises";

const PORT = process.env.PORT || 8080;
const KEY = process.env.ANTHROPIC_API_KEY;
const MODEL = process.env.ANTHROPIC_MODEL || "claude-sonnet-5-6";
const content = JSON.parse(await readFile(new URL("./content.json", import.meta.url)));

const files = {
  "/": ["index.html", "text/html; charset=utf-8"],
  "/style.css": ["style.css", "text/css"],
  "/app.js": ["app.js", "text/javascript"],
};

const system = `You are the website assistant for ${content.name}. Answer briefly, in the visitor's language.
Use only the company information below. If something is not in it (services, prices, contacts, history), say you do not know; never invent it.
Help visitors describe what they need so they can send it to the company.
Company information: ${JSON.stringify(content)}`;

// Each reply costs money, so limit requests: per visitor and for the whole site.
const hits = new Map();
let total = 0;
setInterval(() => { hits.clear(); total = 0; }, 60_000).unref();

function send(res, status, body, type = "application/json") {
  res.writeHead(status, { "content-type": type, "x-content-type-options": "nosniff" });
  res.end(type === "application/json" ? JSON.stringify(body) : body);
}

async function chat(req, res) {
  if (!KEY) return send(res, 503, { error: "The assistant is not switched on yet." });
  const ip = req.headers["x-real-ip"] || req.socket.remoteAddress;
  hits.set(ip, (hits.get(ip) || 0) + 1);
  if (hits.get(ip) > 10 || ++total > 60) return send(res, 429, { error: "Too many messages. Try again in a minute." });

  let raw = "";
  for await (const chunk of req) {
    raw += chunk;
    if (raw.length > 20_000) return send(res, 413, { error: "That message is too long." });
  }
  let messages;
  try {
    messages = JSON.parse(raw).messages.slice(-9).map(({ role, content }) => {
      if (!["user", "assistant"].includes(role) || typeof content !== "string" || !content) throw new Error();
      return { role, content: content.slice(0, 2000) };
    });
    while (messages[0].role !== "user") messages.shift();
  } catch {
    return send(res, 400, { error: "Invalid message." });
  }

  const r = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: { "content-type": "application/json", "x-api-key": KEY, "anthropic-version": "2023-06-01" },
    body: JSON.stringify({ model: MODEL, max_tokens: 1024, system, messages }),
    signal: AbortSignal.timeout(30_000),
  });
  if (!r.ok) throw new Error(`Anthropic ${r.status}: ${await r.text()}`);
  const data = await r.json();
  const reply = data.content.filter((b) => b.type === "text").map((b) => b.text).join("");
  send(res, 200, { reply });
}

createServer(async (req, res) => {
  try {
    const path = req.url.split("?")[0];
    if (req.method === "POST" && path === "/api/chat") return await chat(req, res);
    if (path === "/api/content") return send(res, 200, content);
    const file = files[path];
    if (!file) return send(res, 404, "Not found", "text/plain");
    send(res, 200, await readFile(new URL(`./public/${file[0]}`, import.meta.url)), file[1]);
  } catch (err) {
    console.error(err);
    send(res, 502, { error: "The assistant could not answer. Try again." });
  }
}).listen(PORT, "0.0.0.0", () => console.log(`Listening on ${PORT}`));
