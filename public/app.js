const $ = (s) => document.querySelector(s);
const el = (tag, text, cls) => Object.assign(document.createElement(tag), { textContent: text, className: cls || "" });
$("#year").textContent = new Date().getFullYear();

fetch("/api/content").then((r) => r.json()).then((c) => {
  for (const n of document.querySelectorAll("[data-text]")) n.textContent = c[n.dataset.text];
  for (const s of c.steps) {
    const li = el("li");
    li.append(el("h3", s.title), el("p", s.text));
    $("#steps").append(li);
  }
  const contact = Object.values(c.contact).filter(Boolean);
  $("#contact").hidden = !contact.length;
  $("#contact ul").append(...contact.map((v) => el("li", v)));
});

const history = [];
const add = (text, cls) => {
  const p = el("p", text, cls);
  $("#log").append(p);
  $("#log").scrollTop = $("#log").scrollHeight;
  return p;
};

$("#form").addEventListener("submit", async (e) => {
  e.preventDefault();
  const text = $("#input").value.trim();
  const button = $("#form button");
  if (!text || button.disabled) return;
  add(text, "user");
  $("#input").value = "";
  button.disabled = true;
  const pending = add("Thinking…", "bot");
  try {
    const res = await fetch("/api/chat", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ messages: [...history, { role: "user", content: text }] }),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error);
    pending.textContent = data.reply;
    history.push({ role: "user", content: text }, { role: "assistant", content: data.reply });
  } catch (err) {
    pending.textContent = err.message;
  }
  button.disabled = false;
});
