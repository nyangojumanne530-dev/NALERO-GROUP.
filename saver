const http = require('http');
const fs = require('fs');
const path = require('path');

const SYSTEM = `Wewe ni msaidizi wa NALERO COMPANY LIMITED, kampuni inayotoa huduma za usafi.
Jibu kwa Kiswahili rahisi na kwa ufupi (au Kiingereza ukiulizwa hivyo). Eleza huduma za usafi.
Usibuni bei, ahadi au anwani. Kwa bei na kuweka miadi, mwelekeze mteja abonyeze kitufe cha 'Piga simu' au 'WhatsApp' juu ya ukurasa. Usitaje namba za simu.`;
const crypto = require('crypto');
const DIR = process.env.RAILWAY_VOLUME_MOUNT_PATH || path.join(__dirname, 'data');
fs.mkdirSync(DIR, { recursive: true });
const DB = path.join(DIR, 'posts.json');
const posts = () => fs.existsSync(DB) ? JSON.parse(fs.readFileSync(DB)) : [];
const save = list => fs.writeFileSync(DB, JSON.stringify(list));
const sessions = new Map(), tries = new Map();
setInterval(() => tries.clear(), 900000);
const hash = v => crypto.createHash('sha256').update(String(v)).digest();
const same = (a, b) => crypto.timingSafeEqual(hash(a), hash(b));

function admin(req, res, ip) {
  let body = '';
  req.on('data', c => { body += c; if (body.length > 3e6) req.destroy(); });
  req.on('end', () => {
    try {
      const d = JSON.parse(body);
      if (req.url === '/api/login') {
        tries.set(ip, (tries.get(ip) || 0) + 1);
        const { ADMIN_EMAIL: email, ADMIN_PASSWORD: pass } = process.env;
        if (tries.get(ip) > 8) return json(res, 429, { error: 'Subiri dakika 15.' });
        if (!email || !pass || !same(String(d.email).toLowerCase(), email.toLowerCase()) || !same(d.password, pass))
          return json(res, 401, { error: 'Barua pepe au nenosiri si sahihi.' });
        const token = crypto.randomBytes(32).toString('hex');
        sessions.set(token, Date.now() + 7200000);
        return json(res, 200, { token });
      }
      if (!(sessions.get(req.headers.authorization) > Date.now())) return json(res, 401, { error: 'Ingia tena.' });
      if (req.url === '/api/post') {
        const img = Buffer.from(String(d.image), 'base64');
        if (img[0] !== 0xff || img[1] !== 0xd8) return json(res, 400, { error: 'Picha haikubaliki.' });
        const id = Date.now();
        fs.writeFileSync(path.join(DIR, id + '.jpg'), img);
        save([{ id, title: String(d.title).slice(0, 100), text: String(d.text).slice(0, 600) }, ...posts()]);
      } else {
        const id = Number(d.id);
        save(posts().filter(p => p.id !== id));
        fs.rmSync(path.join(DIR, id + '.jpg'), { force: true });
      }
      json(res, 200, {});
    } catch (e) { console.error(e.message); json(res, 400, { error: 'Imeshindikana. Jaribu tena.' }); }
  });
}
const hits = new Map();
setInterval(() => hits.clear(), 3600000);

const send = (res, code, type, body) => { res.writeHead(code, { 'Content-Type': type }); res.end(body); };
const json = (res, code, obj) => send(res, code, 'application/json', JSON.stringify(obj));

http.createServer((req, res) => {
  if (req.method === 'GET' && req.url.split('?')[0] === '/')
    return send(res, 200, 'text/html; charset=utf-8', fs.readFileSync(path.join(__dirname, 'index.html')));
  if (req.method === 'GET' && req.url === '/api/posts') return json(res, 200, posts());
  const img = req.method === 'GET' && req.url.match(/^\/img\/(\d+)\.jpg$/);
  if (img) {
    const file = path.join(DIR, img[1] + '.jpg');
    return fs.existsSync(file) ? send(res, 200, 'image/jpeg', fs.readFileSync(file)) : send(res, 404, 'text/plain', 'Not found');
  }
  const who = String(req.headers['x-forwarded-for'] || req.socket.remoteAddress).split(',').pop().trim();
  if (req.method === 'POST' && ['/api/login', '/api/post', '/api/delete'].includes(req.url)) return admin(req, res, who);
  if (req.method !== 'POST' || req.url !== '/api/chat') return send(res, 404, 'text/plain', 'Not found');

  const ip = String(req.headers['x-forwarded-for'] || req.socket.remoteAddress).split(',').pop().trim();
  hits.set(ip, (hits.get(ip) || 0) + 1);
  if (hits.get(ip) > 30) return json(res, 429, { reply: 'Umeuliza maswali mengi. Tafadhali tumia kitufe cha Piga simu.' });

  let body = '';
  req.on('data', c => { body += c; if (body.length > 20000) req.destroy(); });
  req.on('end', async () => {
    try {
      const messages = JSON.parse(body).messages.slice(-9).map(m => ({ role: m.role === 'assistant' ? 'assistant' : 'user', content: String(m.content).slice(0, 2000) }));
      while (messages[0].role !== 'user') messages.shift();
      const r = await fetch('https://api.anthropic.com/v1/messages', {
        method: 'POST',
        headers: { 'content-type': 'application/json', 'x-api-key': process.env.ANTHROPIC_API_KEY, 'anthropic-version': '2023-06-01' },
        body: JSON.stringify({ model: process.env.AI_MODEL || 'claude-haiku-5-5', max_tokens: 1000, system: SYSTEM, messages })
      });
      if (!r.ok) throw new Error(await r.text());
      const data = await r.json();
      json(res, 200, { reply: data.content.filter(b => b.type === 'text').map(b => b.text).join('') });
    } catch (e) {
      console.error(e.message);
      json(res, 500, { reply: 'Msaidizi hapatikani kwa sasa. Tumia kitufe cha Piga simu.' });
    }
  });
}).listen(process.env.PORT || 3000);
