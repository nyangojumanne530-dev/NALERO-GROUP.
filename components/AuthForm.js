"use client";
import { useState } from "react";

export default function AuthForm({ setup, lang }) {
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const L = (sw, en) => (lang === "sw" ? sw : en);
  async function submit(e) {
    e.preventDefault();
    setBusy(true); setError("");
    const res = await fetch(`/api/auth/${setup ? "setup" : "login"}`, {
      method: "POST", headers: { "content-type": "application/json" },
      body: JSON.stringify(Object.fromEntries(new FormData(e.currentTarget))),
    });
    if (res.ok) return location.assign("/admin");
    setError((await res.json()).error); setBusy(false);
  }
  return (
    <div className="center auth">
      <form className="card form" onSubmit={submit}>
        <img src="/logo" alt="NALERO" />
        <h1>{setup ? L("Unda General Admin", "Create the General Admin") : L("Ingia kwenye Dashboard", "Admin sign in")}</h1>
        {setup && <>
          <label>{L("Setup token (SETUP_TOKEN)", "Setup token (SETUP_TOKEN)")}<input name="token" type="password" required /></label>
          <label>{L("Jina kamili", "Full name")}<input name="name" required autoComplete="name" /></label>
        </>}
        <label>{L("Barua pepe", "Email")}<input name="email" type="email" required autoComplete="username" /></label>
        <label>{L("Nenosiri", "Password")}<input name="password" type="password" required minLength={setup ? 10 : undefined} autoComplete={setup ? "new-password" : "current-password"} /></label>
        <button className="button" disabled={busy}>{setup ? L("Unda Akaunti", "Create account") : L("Ingia", "Sign in")}</button>
        {error && <p className="error" role="alert">{error}</p>}
        <a href="/">{L("Rudi kwenye tovuti", "Back to website")}</a>
      </form>
    </div>
  );
}
