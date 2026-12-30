"use client";
import { useState } from "react";

export default function RequestForm({ t, services }) {
  const [state, setState] = useState({});
  async function submit(e) {
    e.preventDefault();
    const form = e.currentTarget;
    setState({ busy: true });
    try {
      const res = await fetch("/api/requests", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(Object.fromEntries(new FormData(form))) });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      form.reset();
      setState({ done: true });
    } catch (err) {
      setState({ error: err.message });
    }
  }
  return (
    <form className="card form" onSubmit={submit}>
      <h3>{t.requestTitle}</h3>
      <label>{t.name}<input name="name" required maxLength={120} autoComplete="name" /></label>
      <label>{t.phone}<input name="phone" required type="tel" maxLength={30} autoComplete="tel" /></label>
      <label>{t.emailOpt}<input name="email" type="email" maxLength={200} autoComplete="email" /></label>
      <label>{t.service}
        <select name="service">
          {services.map((s) => <option key={s}>{s}</option>)}
          <option>{t.other}</option>
        </select>
      </label>
      <label>{t.message}<textarea name="message" required rows={4} maxLength={3000} /></label>
      <input name="website" tabIndex={-1} autoComplete="off" className="honeypot" aria-hidden="true" />
      <button className="button" disabled={state.busy}>{t.send}</button>
      {state.done && <p className="ok" role="status">{t.sent}</p>}
      {state.error && <p className="error" role="alert">{state.error}</p>}
    </form>
  );
}
