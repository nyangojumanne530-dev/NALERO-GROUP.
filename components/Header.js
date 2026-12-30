"use client";
import { useState } from "react";
import { Menu, X, Globe } from "lucide-react";

export default function Header({ name, nav, lang }) {
  const [open, setOpen] = useState(false);
  const ids = { home: "home", about: "about", services: "services", projects: "projects", assistant: "assistant", contact: "contact", community: "community" };
  const switchLang = () => {
    document.cookie = `lang=${lang === "sw" ? "en" : "sw"};path=/;max-age=31536000;samesite=lax`;
    location.reload();
  };
  return (
    <header className="header">
      <a className="brand" href="/#home"><img src="/logo" alt="" /><span>{name}</span></a>
      <nav className={open ? "open" : ""} onClick={() => setOpen(false)}>
        {Object.entries(ids).map(([key, id]) => <a key={key} href={`/#${id}`}>{nav[key]}</a>)}
      </nav>
      <button className="lang" onClick={switchLang} aria-label="Badili lugha / Change language">
        <Globe size={16} /> {lang === "sw" ? "EN" : "SW"}
      </button>
      <button className="burger" onClick={() => setOpen(!open)} aria-label="Menu" aria-expanded={open}>
        {open ? <X /> : <Menu />}
      </button>
    </header>
  );
}
