"use client";
import { useCallback, useEffect, useState } from "react";
import { Briefcase, Images, Inbox, Bot, Settings, Users, Activity, KeyRound, LogOut, Globe } from "lucide-react";

async function api(path, method = "GET", body) {
  const res = await fetch(`/api/admin/${path}`, { method, headers: { "content-type": "application/json" }, body: body && JSON.stringify(body) });
  const data = await res.json().catch(() => ({ error: "Server error" }));
  if (res.status === 401) location.assign("/admin/login");
  if (!res.ok) throw new Error(data.error);
  return data;
}

/** Sends a file straight to storage, then asks the server to check it. */
async function upload(file) {
  const { id, url } = await api("uploads", "POST", { content_type: file.type, size: file.size });
  const put = await fetch(url, { method: "PUT", headers: { "content-type": file.type }, body: file });
  if (!put.ok) throw new Error(`Upload failed (${put.status})`);
  await api(`uploads/${id}/complete`, "POST");
  return { id, content_type: file.type };
}

export default function Dashboard({ admin, lang }) {
  const L = (sw, en) => (lang === "sw" ? sw : en);
  const general = admin.role === "general";
  const tabs = [
    ["services", L("Huduma", "Services"), Briefcase],
    ["projects", L("Miradi", "Projects"), Images],
    ["requests", L("Maombi ya Wateja", "Customer requests"), Inbox],
    general && ["knowledge", L("Taarifa za AI", "AI knowledge"), Bot],
    general && ["settings", L("Taarifa za Kampuni", "Company settings"), Settings],
    general && ["admins", L("Wasimamizi", "Administrators"), Users],
    general && ["activity", L("Kumbukumbu", "Activity log"), Activity],
    ["password", L("Nenosiri langu", "My password"), KeyRound],
  ].filter(Boolean);
  const [tab, setTab] = useState("services");
  const [notice, setNotice] = useState(null);

  /** Runs an action and reports how it went. */
  const run = useCallback(async (action, done) => {
    setNotice({ text: L("Subiri…", "Working…") });
    try {
      await action();
      setNotice(done === false ? null : { ok: true, text: done || L("Imehifadhiwa.", "Saved.") });
      return true;
    } catch (err) {
      setNotice({ error: true, text: err.message });
      return false;
    }
  }, [lang]);

  const props = { L, general, run, admin };
  return (
    <div className="dash">
      <aside>
        <a className="brand" href="/"><img src="/logo" alt="" /><span>NALERO ADMIN</span></a>
        <div className="who">{admin.name}<small>{general ? "General Admin" : "Normal Admin"}</small></div>
        <nav>
          {tabs.map(([id, label, Icon]) => (
            <button key={id} className={tab === id ? "on" : ""} onClick={() => { setTab(id); setNotice(null); }}><Icon size={18} />{label}</button>
          ))}
          <a href="/" target="_blank"><Globe size={18} />{L("Fungua tovuti", "View website")}</a>
          <button onClick={() => { document.cookie = `lang=${lang === "sw" ? "en" : "sw"};path=/;max-age=31536000;samesite=lax`; location.reload(); }}>
            <Globe size={18} />{lang === "sw" ? "English" : "Kiswahili"}
          </button>
          <button onClick={async () => { await fetch("/api/auth/logout", { method: "POST" }); location.assign("/admin/login"); }}><LogOut size={18} />{L("Toka", "Sign out")}</button>
        </nav>
      </aside>
      <div className="panel">
        <h1>{tabs.find(([id]) => id === tab)[1]}</h1>
        {notice && <p role="status" className={`notice ${notice.error ? "error" : notice.ok ? "ok" : ""}`}>{notice.text}</p>}
        {["services", "projects", "knowledge"].includes(tab) && <Content key={tab} table={tab} {...props} />}
        {tab === "requests" && <Requests {...props} />}
        {tab === "settings" && <CompanySettings {...props} />}
        {tab === "admins" && <Admins {...props} />}
        {tab === "activity" && <ActivityLog {...props} />}
        {tab === "password" && <Password {...props} />}
      </div>
    </div>
  );
}

function useList(path, run) {
  const [rows, setRows] = useState(null);
  const load = useCallback(() => api(path).then(setRows).catch((e) => run(() => { throw e; })), [path]);
  useEffect(() => { load(); }, [load]);
  return [rows, load];
}

function Thumb({ file }) {
  if (!file) return null;
  return file.content_type.startsWith("video/")
    ? <video src={`/media/${file.id}`} muted preload="metadata" />
    : <img src={`/media/${file.id}`} alt="" />;
}

function Content({ table, L, general, run }) {
  const [rows, load] = useList(table, run);
  const [media, loadMedia] = useList("media", run);
  const [form, setForm] = useState(null);
  const [busy, setBusy] = useState(false);
  const files = Object.fromEntries((media || []).map((m) => [m.id, m]));

  const blank = table === "knowledge" ? { title: "", body: "" }
    : { title_sw: "", title_en: "", body_sw: "", body_en: "", ...(table === "services" ? { summary_sw: "", summary_en: "", image_id: null } : { completed_on: "", media_ids: [] }) };

  const field = (key, label, rows) => (
    <label key={key}>{label}
      {rows
        ? <textarea rows={rows} value={form[key] || ""} onChange={(e) => setForm({ ...form, [key]: e.target.value })} />
        : <input type={key === "completed_on" ? "date" : "text"} value={form[key] || ""} onChange={(e) => setForm({ ...form, [key]: e.target.value })} />}
    </label>
  );

  async function addFiles(e) {
    const input = e.target;
    setBusy(true);
    await run(async () => {
      for (const file of input.files) {
        const m = await upload(file);
        setForm((f) => table === "services" ? { ...f, image_id: m.id } : { ...f, media_ids: [...f.media_ids, m.id] });
      }
      await loadMedia();
    }, L("Faili imepakiwa. Bonyeza Hifadhi.", "File uploaded. Press Save."));
    input.value = "";
    setBusy(false);
  }

  async function save(e) {
    e.preventDefault();
    setBusy(true);
    const ok = await run(() => api(form.id ? `${table}/${form.id}` : table, form.id ? "PUT" : "POST", form),
      general ? L("Imehifadhiwa.", "Saved.") : L("Imehifadhiwa. General Admin atachapisha.", "Saved. The General Admin publishes it."));
    if (ok) { setForm(null); await load(); }
    setBusy(false);
  }

  const act = (action, done) => run(async () => { await action(); await load(); }, done);

  if (form) return (
    <form className="card form" onSubmit={save}>
      {table === "knowledge" ? <>
        {field("title", L("Kichwa (mfano: Saa za kazi)", "Title (e.g. Working hours)"))}
        {field("body", L("Taarifa sahihi ambayo AI itatumia", "Verified information for the AI"), 8)}
      </> : <>
        <div className="split">
          <div>
            <h3>Kiswahili</h3>
            {field("title_sw", "Kichwa")}
            {table === "services" && field("summary_sw", "Maelezo mafupi", 2)}
            {field("body_sw", "Maelezo kamili", 8)}
          </div>
          <div>
            <h3>English</h3>
            {field("title_en", "Title")}
            {table === "services" && field("summary_en", "Short description", 2)}
            {field("body_en", "Full description", 8)}
          </div>
        </div>
        {table === "projects" && field("completed_on", L("Tarehe ya kukamilika", "Completion date"))}
        <label>{table === "services" ? L("Picha ya huduma (JPG, PNG, WEBP, hadi 10 MB)", "Service image (JPG, PNG, WEBP, up to 10 MB)") : L("Picha (hadi 10 MB) na video za MP4/WEBM (hadi 200 MB)", "Photos (up to 10 MB) and MP4/WEBM videos (up to 200 MB)")}
          <input type="file" multiple={table === "projects"} accept={table === "services" ? "image/jpeg,image/png,image/webp" : "image/jpeg,image/png,image/webp,video/mp4,video/webm"} onChange={addFiles} disabled={busy} />
        </label>
        <div className="files">
          {(table === "services" ? [form.image_id] : form.media_ids).filter(Boolean).map((id) => (
            <div key={id}>
              <Thumb file={files[id]} />
              <button type="button" className="button small outline" onClick={() => setForm(table === "services" ? { ...form, image_id: null } : { ...form, media_ids: form.media_ids.filter((x) => x !== id) })}>{L("Ondoa", "Remove")}</button>
            </div>
          ))}
        </div>
      </>}
      <div className="row">
        <button className="button" disabled={busy}>{L("Hifadhi", "Save")}</button>
        <button type="button" className="button outline" onClick={() => setForm(null)}>{L("Ghairi", "Cancel")}</button>
      </div>
    </form>
  );

  return (
    <>
      <button className="button" onClick={() => setForm(blank)}>+ {L("Ongeza", "Add")}</button>
      {rows && !rows.length && <p>{L("Hakuna kitu bado.", "Nothing here yet.")}</p>}
      {rows?.map((r) => (
        <div className="item" key={r.id}>
          <div className="item-thumb"><Thumb file={files[r.image_id || r.media_ids?.[0]]} /></div>
          <div className="item-text">
            <strong>{r.title || r.title_sw || r.title_en}</strong>
            <span className={`badge ${r.published ? "live" : ""}`}>{r.published ? L("Imechapishwa", "Published") : L("Haijachapishwa", "Draft")}</span>
          </div>
          <div className="actions">
            <button className="button small outline" onClick={() => setForm({ ...r, completed_on: r.completed_on || "" })}>{L("Hariri", "Edit")}</button>
            {general && <>
              <button className="button small" onClick={() => act(() => api(`${table}/${r.id}/publish`, "POST", { published: !r.published }))}>{r.published ? L("Ondoa hewani", "Unpublish") : L("Chapisha", "Publish")}</button>
              <button className="button small danger" onClick={() => confirm(L("Futa kabisa?", "Delete permanently?")) && act(() => api(`${table}/${r.id}`, "DELETE"), L("Imefutwa.", "Deleted."))}>{L("Futa", "Delete")}</button>
            </>}
          </div>
        </div>
      ))}
    </>
  );
}

function Requests({ L, general, run }) {
  const [rows, load] = useList("requests", run);
  const status = { pending: L("Inasubiri", "Pending"), approved: L("Imekubaliwa", "Approved"), rejected: L("Imekataliwa", "Rejected") };
  const set = (id, s) => run(async () => { await api(`requests/${id}`, "POST", { status: s }); await load(); });
  if (rows && !rows.length) return <p>{L("Hakuna maombi bado.", "No requests yet.")}</p>;
  return rows?.map((r) => (
    <div className="item" key={r.id}>
      <div className="item-text">
        <strong>{r.name} · {r.service}</strong>
        <span><a href={`tel:${r.phone.replace(/[^\d+]/g, "")}`}>{r.phone}</a> {r.email && <a href={`mailto:${r.email}`}>{r.email}</a>}</span>
        <p className="prose">{r.message}</p>
        <small>{new Date(r.created_at).toLocaleString()}</small>
        <span className={`badge ${r.status === "approved" ? "live" : ""}`}>{status[r.status]}</span>
      </div>
      {general && <div className="actions">
        <button className="button small" onClick={() => set(r.id, "approved")}>{L("Kubali", "Approve")}</button>
        <button className="button small danger" onClick={() => set(r.id, "rejected")}>{L("Kataa", "Reject")}</button>
      </div>}
    </div>
  ));
}

function CompanySettings({ L, run }) {
  const [s, setS] = useState(null);
  useEffect(() => { api("settings").then(setS).catch((e) => run(() => { throw e; })); }, []);
  if (!s) return null;
  const input = (key, label, rows) => (
    <label key={key}>{label}
      {rows ? <textarea rows={rows} value={s[key]} onChange={(e) => setS({ ...s, [key]: e.target.value })} />
        : <input value={s[key]} onChange={(e) => setS({ ...s, [key]: e.target.value })} />}
    </label>
  );
  const setLogo = async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    await run(async () => {
      const m = await upload(file);
      await api("settings", "PUT", { logo_id: m.id });
      location.reload();
    });
  };
  return (
    <form className="card form" onSubmit={(e) => { e.preventDefault(); run(() => api("settings", "PUT", s)); }}>
      <label>{L("Nembo rasmi (PNG, JPG au WEBP)", "Official logo (PNG, JPG or WEBP)")}
        <img className="logo-preview" src="/logo" alt="" />
        <input type="file" accept="image/png,image/jpeg,image/webp" onChange={setLogo} />
      </label>
      {input("company_name", L("Jina la kampuni", "Company name"))}
      <div className="split">
        <div>{input("hero_sw", "Kichwa cha ukurasa (SW)")}{input("intro_sw", "Utangulizi (SW)", 3)}{input("about_sw", "Kuhusu sisi (SW)", 6)}{input("location_sw", "Mahali (SW)")}</div>
        <div>{input("hero_en", "Headline (EN)")}{input("intro_en", "Introduction (EN)", 3)}{input("about_en", "About us (EN)", 6)}{input("location_en", "Location (EN)")}</div>
      </div>
      {input("phone", L("Simu ya kawaida", "Phone"))}
      {input("whatsapp", "WhatsApp")}
      {input("email", "Email")}
      {input("whatsapp_group", L("Kiungo cha kundi la WhatsApp (https://chat.whatsapp.com/…)", "WhatsApp group invite link (https://chat.whatsapp.com/…)"))}
      {input("announcement", L("Tangazo la sikukuu", "Holiday announcement"))}
      <label className="check"><input type="checkbox" checked={s.festive === "on"} onChange={(e) => setS({ ...s, festive: e.target.checked ? "on" : "off" })} />{L("Onyesha tangazo la sikukuu", "Show the holiday banner")}</label>
      <button className="button">{L("Hifadhi", "Save")}</button>
    </form>
  );
}

function Admins({ L, run, admin }) {
  const [rows, load] = useList("admins", run);
  const act = (action) => run(async () => { await action(); await load(); });
  async function create(e) {
    e.preventDefault();
    const form = e.currentTarget;
    if (await run(() => api("admins", "POST", Object.fromEntries(new FormData(form))))) { form.reset(); load(); }
  }
  return (
    <>
      {rows?.map((r) => (
        <div className="item" key={r.id}>
          <div className="item-text">
            <strong>{r.name}</strong><span>{r.email}</span>
            <span className={`badge ${r.active ? "live" : ""}`}>{r.role === "general" ? "General Admin" : "Normal Admin"}{!r.active && ` · ${L("Imezimwa", "Disabled")}`}</span>
          </div>
          {r.id !== admin.id && <div className="actions">
            <button className="button small outline" onClick={() => act(() => api(`admins/${r.id}`, "PUT", { role: r.role === "general" ? "normal" : "general" }))}>{r.role === "general" ? L("Fanya Normal", "Make Normal") : L("Fanya General", "Make General")}</button>
            <button className="button small outline" onClick={() => act(() => api(`admins/${r.id}`, "PUT", { active: !r.active }))}>{r.active ? L("Zima", "Disable") : L("Washa", "Enable")}</button>
            <button className="button small outline" onClick={() => { const password = prompt(L("Nenosiri jipya (herufi 10+)", "New password (10+ characters)")); if (password) act(() => api(`admins/${r.id}`, "PUT", { password })); }}>{L("Badili nenosiri", "Reset password")}</button>
            <button className="button small danger" onClick={() => confirm(L("Futa akaunti hii?", "Delete this account?")) && act(() => api(`admins/${r.id}`, "DELETE"))}>{L("Futa", "Delete")}</button>
          </div>}
        </div>
      ))}
      <form className="card form" onSubmit={create}>
        <h3>{L("Ongeza msimamizi", "Add administrator")}</h3>
        <label>{L("Jina", "Name")}<input name="name" required /></label>
        <label>Email<input name="email" type="email" required autoComplete="off" /></label>
        <label>{L("Nenosiri (herufi 10+)", "Password (10+ characters)")}<input name="password" type="password" required minLength={10} autoComplete="new-password" /></label>
        <label>{L("Cheo", "Role")}<select name="role"><option value="normal">Normal Admin</option><option value="general">General Admin</option></select></label>
        <button className="button">{L("Unda akaunti", "Create account")}</button>
      </form>
    </>
  );
}

function ActivityLog({ run }) {
  const [rows] = useList("activity", run);
  return (
    <div className="table"><table><tbody>
      {rows?.map((r) => <tr key={r.id}><td>{new Date(r.created_at).toLocaleString()}</td><td>{r.admin_name}</td><td>{r.action}</td><td>{r.detail}</td></tr>)}
    </tbody></table></div>
  );
}

function Password({ L, run }) {
  async function submit(e) {
    e.preventDefault();
    const form = e.currentTarget;
    if (await run(() => api("password", "POST", Object.fromEntries(new FormData(form))))) form.reset();
  }
  return (
    <form className="card form" onSubmit={submit}>
      <label>{L("Nenosiri la sasa", "Current password")}<input name="current" type="password" required autoComplete="current-password" /></label>
      <label>{L("Nenosiri jipya (herufi 10+)", "New password (10+ characters)")}<input name="next" type="password" required minLength={10} autoComplete="new-password" /></label>
      <button className="button">{L("Badilisha", "Change")}</button>
    </form>
  );
}
