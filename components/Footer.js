import { Phone, Mail } from "lucide-react";
import WhatsAppIcon from "./WhatsAppIcon";
import { links } from "@/lib/settings";

export default function Footer({ s, t, lang }) {
  const l = links(s);
  return (
    <footer className="footer">
      <img src="/logo" alt="NALERO" />
      <strong>{s.company_name}</strong>
      <span>{s[`location_${lang}`]}</span>
      <div className="icons">
        <a href={l.whatsapp} target="_blank" rel="noreferrer" aria-label="WhatsApp"><WhatsAppIcon /></a>
        <a href={l.call} aria-label={t.callNow}><Phone /></a>
        <a href={l.email} aria-label={t.email}><Mail /></a>
      </div>
      <p>{t.rights}<br />{t.team}</p>
      <div className="ticker slow" aria-hidden="true">
        <div>{Array.from({ length: 8 }, (_, i) => <span key={i}>{s.company_name} ✦ {t.team} ✦</span>)}</div>
      </div>
    </footer>
  );
}
