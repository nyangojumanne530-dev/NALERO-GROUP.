"use client";
import { useRef, useState } from "react";
import { Bot, Send } from "lucide-react";

export default function Chat({ t }) {
  const [messages, setMessages] = useState([]);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const log = useRef(null);
  const scroll = () => setTimeout(() => log.current?.scrollTo({ top: log.current.scrollHeight, behavior: "smooth" }), 50);

  async function ask(question) {
    const content = question.trim();
    if (!content || busy) return;
    const next = [...messages, { role: "user", content }];
    setMessages(next); setText(""); setError(""); setBusy(true); scroll();
    try {
      const res = await fetch("/api/chat", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ messages: next }) });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      setMessages([...next, { role: "assistant", content: data.reply }]);
    } catch (err) {
      // Keep the history alternating: drop the unanswered question and give it back to the visitor.
      setMessages(messages); setText(content); setError(err.message);
    }
    setBusy(false); scroll();
  }

  return (
    <div className="chat">
      <div className="chat-head"><span className="avatar"><Bot size={22} /></span><strong>{t.assistantName}</strong></div>
      <div className="chat-log" ref={log} aria-live="polite">
        <p className="bot">{t.greeting}</p>
        {messages.map((m, i) => <p key={i} className={m.role === "user" ? "user" : "bot"}>{m.content}</p>)}
        {busy && <p className="bot typing">{t.typing}</p>}
        {error && <p className="error">{error}</p>}
      </div>
      {!messages.length && <div className="chips">{t.suggestions.map((q) => <button key={q} onClick={() => ask(q)}>{q}</button>)}</div>}
      <form onSubmit={(e) => { e.preventDefault(); ask(text); }}>
        <input value={text} onChange={(e) => setText(e.target.value)} placeholder={t.type} aria-label={t.type} maxLength={2000} />
        <button className="button" disabled={busy || !text.trim()} aria-label={t.chatSend}><Send size={18} /></button>
      </form>
    </div>
  );
}
