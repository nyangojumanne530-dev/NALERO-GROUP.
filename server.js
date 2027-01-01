const http = require("http");
const fs = require("fs");
const path = require("path");

const SYSTEM = `Wewe ni msaidizi wa NALERO COMPANY LIMITED, kampuni inayotoa huduma za usafi. Jibu kwa Kiswahili rahisi na kwa ufupi (au Kiingereza ukiulizwa hivyo). Eleza huduma za usafi. Usibuni bei, ahadi au anwani. Kwa bei na kuweka miadi, mwelekeze mteja abonyeze kitufe cha 'Piga simu' au 'WhatsApp' juu ya ukurasa. Usitaje namba za simu.`;
const crypto = require("crypto");
const DIR =
  process.env.RAILWAY_VOLUME_MOUNT_PATH || path.join(__dirname, "data");
fs.mkdirSync(DIR, { recursive: true });
const read = (n) => {
  const f = path.join(DIR, n);
  return fs.existsSync(f) ? JSON.parse(fs.readFileSync(f)) : [];
};
const save = (n, v) => fs.writeFileSync(path.join(DIR, n), JSON.stringify(v));
const posts = () =>
  read("posts.json").map((p) => (p.after ? p : { ...p, after: p.id + ".jpg" }));
const NAME = /^[a-f0-9]{8,32}\.(jpg|mp4|webm)$|^\d+\.jpg$/;
const TYPES = { jpg: "image/jpeg", mp4: "video/mp4", webm: "video/webm" };
const sessions = new Map(),
  tries = new Map(),
  hits = new Map();
setInterval(() => tries.clear(), 900000);
setInterval(() => hits.clear(), 3600000);
const send = (res, code, type, body) => {
  res.writeHead(code, { "Content-Type": type });
  res.end(body);
};
const json = (res, code, obj) =>
  send(res, code, "application/json", JSON.stringify(obj));
const scrypt = (p, salt) => crypto.scryptSync(String(p), salt, 32);

function login(email, pass) {
  const main = String(process.env.ADMIN_EMAIL || "").toLowerCase(),
    secret = process.env.ADMIN_PASSWORD;
  if (email === main)
    return (
      !!secret &&
      crypto.timingSafeEqual(scrypt(pass, "x"), scrypt(secret, "x")) && {
        email,
        main: true,
      }
    );
  const a = read("admins.json").find((a) => a.email === email);
  return (
    !!a &&
    crypto.timingSafeEqual(
      scrypt(pass, a.salt),
      Buffer.from(a.hash, "hex")
    ) && { email, main: false }
  );
}

function upload(req, res) {
  const chunks = [];
  let size = 0;
  req.on("data", (c) => {
    size += c.length;
    if (size > 50e6) req.destroy();
    else chunks.push(c);
  });
  req.on("end", () => {
    const b = Buffer.concat(chunks);
    const ext =
      b[0] === 0xff && b[1] === 0xd8
        ? "jpg"
        : b.toString("latin1", 4, 8) === "ftyp"
        ? "mp4"
        : b.readUInt32BE.length && b.toString("hex", 0, 4) === "1a45dfa3"
        ? "webm"
        : null;
    if (!ext)
      return json(res, 400, { error: "Tumia picha, au video ya MP4/WebM." });
    const name = crypto.randomBytes(12).toString("hex") + "." + ext;
    fs.writeFileSync(path.join(DIR, name), b);
    json(res, 200, { name });
  });
}

function action(req, res, user, d) {
  if (req.url === "/api/logout") sessions.delete(req.headers.authorization);
  else if (req.url === "/api/post") {
    if (
      ![d.before, d.after].every(
        (n) => NAME.test(n) && fs.existsSync(path.join(DIR, n))
      )
    )
      return json(res, 400, { error: "Weka faili zote mbili." });
    save("posts.json", [
      {
        id: Date.now(),
        title: String(d.title).slice(0, 100),
        text: String(d.text).slice(0, 600),
        before: d.before,
        after: d.after,
      },
      ...posts(),
    ]);
  } else if (req.url === "/api/delete") {
    const p = posts().find((p) => p.id === d.id);
    if (p)
      for (const n of [p.before, p.after])
        if (n && NAME.test(n)) fs.rmSync(path.join(DIR, n), { force: true });
    save(
      "posts.json",
      posts().filter((p) => p.id !== d.id)
    );
  } else {
    if (!user.main) return json(res, 403, { error: "Ni admin mkuu tu." });
    const email = String(d.email || "")
      .trim()
      .toLowerCase();
    const others = read("admins.json").filter((a) => a.email !== email);
    if (req.url === "/api/admin-add") {
      if (
        !email.includes("@") ||
        String(d.password).length < 8 ||
        email === user.email
      )
        return json(res, 400, {
          error: "Weka barua pepe mpya na nenosiri la herufi 8 au zaidi.",
        });
      const salt = crypto.randomBytes(16).toString("hex");
      save("admins.json", [
        ...others,
        { email, salt, hash: scrypt(d.password, salt).toString("hex") },
      ]);
    } else if (req.url === "/api/admin-remove") save("admins.json", others);
    else return json(res, 404, { error: "Haipo." });
    for (const [t, u] of sessions) if (u.email === email) sessions.delete(t);
  }
  json(res, 200, {});
}

function media(req, res, name) {
  const file = path.join(DIR, name);
  if (!NAME.test(name) || !fs.existsSync(file))
    return send(res, 404, "text/plain", "Not found");
  const size = fs.statSync(file).size,
    m = /bytes=(\d*)-(\d*)/.exec(req.headers.range || "");
  let start = 0,
    end = size - 1;
  if (m && m[1]) {
    start = +m[1];
    if (m[2]) end = Math.min(+m[2], end);
  }
  if (start > end) return send(res, 416, "text/plain", "");
  res.writeHead(m ? 206 : 200, {
    "Content-Type": TYPES[name.split(".").pop()],
    "Accept-Ranges": "bytes",
    "Content-Length": end - start + 1,
    ...(m && { "Content-Range": `bytes ${start}-${end}/${size}` }),
  });
  fs.createReadStream(file, { start, end }).pipe(res);
}

http
  .createServer((req, res) => {
    if (req.method === "GET" && req.url.split("?")[0] === "/")
      return send(
        res,
        200,
        "text/html; charset=utf-8",
        fs.readFileSync(path.join(__dirname, "index.html"))
      );
    if (req.method === "GET" && req.url === "/api/posts")
      return json(res, 200, posts());
    if (req.method === "GET" && req.url.startsWith("/media/"))
      return media(req, res, req.url.slice(7));
    const who = String(
      req.headers["x-forwarded-for"] || req.socket.remoteAddress
    )
      .split(",")
      .pop()
      .trim();
    if (
      req.method === "POST" &&
      req.url.startsWith("/api/") &&
      req.url !== "/api/chat"
    ) {
      const s = sessions.get(req.headers.authorization),
        user = s && s.until > Date.now() && s;
      if (req.url !== "/api/login" && !user)
        return json(res, 401, { error: "Ingia tena." });
      if (req.url === "/api/upload") return upload(req, res);
      let body = "";
      req.on("data", (c) => {
        body += c;
        if (body.length > 5000) req.destroy();
      });
      req.on("end", () => {
        try {
          const d = JSON.parse(body);
          if (req.url !== "/api/login") return action(req, res, user, d);
          tries.set(who, (tries.get(who) || 0) + 1);
          if (tries.get(who) > 8)
            return json(res, 429, { error: "Subiri dakika 15." });
          const u = login(String(d.email).toLowerCase(), d.password);
          if (!u)
            return json(res, 401, {
              error: "Barua pepe au nenosiri si sahihi.",
            });
          const token = crypto.randomBytes(32).toString("hex");
          sessions.set(token, { ...u, until: Date.now() + 7200000 });
          const admins = u.main ? read("admins.json").map((a) => a.email) : [];
          json(res, 200, { token, main: u.main, admins });
        } catch (e) {
          console.error(e.message);
          json(res, 400, { error: "Imeshindikana." });
        }
      });
      return;
    }
    if (req.method !== "POST" || req.url !== "/api/chat")
      return send(res, 404, "text/plain", "Not found");

    const ip = String(
      req.headers["x-forwarded-for"] || req.socket.remoteAddress
    )
      .split(",")
      .pop()
      .trim();
    hits.set(ip, (hits.get(ip) || 0) + 1);
    if (hits.get(ip) > 30)
      return json(res, 429, {
        reply: "Umeuliza maswali mengi. Tafadhali tumia kitufe cha Piga simu.",
      });

    let body = "";
    req.on("data", (c) => {
      body += c;
      if (body.length > 20000) req.destroy();
    });
    req.on("end", async () => {
      try {
        const messages = JSON.parse(body)
          .messages.slice(-9)
          .map((m) => ({
            role: m.role === "assistant" ? "assistant" : "user",
            content: String(m.content).slice(0, 2000),
          }));
        while (messages[0].role !== "user") messages.shift();
        const r = await fetch("https://api.anthropic.com/v1/messages", {
          method: "POST",
          headers: {
            "content-type": "application/json",
            "x-api-key": process.env.ANTHROPIC_API_KEY,
            "anthropic-version": "2023-06-01",
          },
          body: JSON.stringify({
            model: process.env.AI_MODEL || "claude-haiku-5-5",
            max_tokens: 1000,
            system: SYSTEM,
            messages,
          }),
        });
        if (!r.ok) throw new Error(await r.text());
        const data = await r.json();
        json(res, 200, {
          reply: data.content
            .filter((b) => b.type === "text")
            .map((b) => b.text)
            .join(""),
        });
      } catch (e) {
        console.error(e.message);
        json(res, 500, {
          reply: "Msaidizi hapatikani kwa sasa. Tumia kitufe cha Piga simu.",
        });
      }
    });
  })
  .listen(process.env.PORT || 3000);