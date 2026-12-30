import { Phone, Mail, MapPin, ArrowRight, Briefcase, Images } from "lucide-react";
import Shell from "@/components/Shell";
import Chat from "@/components/Chat";
import RequestForm from "@/components/RequestForm";
import WhatsAppIcon from "@/components/WhatsAppIcon";
import { query } from "@/lib/db";
import { getSettings, links } from "@/lib/settings";
import { getT } from "@/lib/i18n";
import { pick } from "@/lib/dict";

export default async function Home() {
  const [s, { t, lang }, services, projects] = await Promise.all([
    getSettings(), getT(),
    query("SELECT * FROM services WHERE published ORDER BY id"),
    query(`SELECT p.*, m.id AS cover, m.content_type AS cover_type FROM projects p
           LEFT JOIN LATERAL (SELECT id, content_type FROM media WHERE id = ANY(p.media_ids)
             ORDER BY content_type LIKE 'video/%', array_position(p.media_ids, id) LIMIT 1) m ON true
           WHERE p.published ORDER BY p.completed_on DESC NULLS LAST, p.id DESC`),
  ]);
  const l = links(s);
  const contacts = [
    [l.call, t.callNow, s.phone, <Phone key="i" />, "call"],
    [l.whatsapp, t.whatsapp, s.whatsapp, <WhatsAppIcon key="i" />, "wa"],
    [l.email, t.email, s.email, <Mail key="i" />, "mail"],
  ];
  return (
    <Shell banner>
      <section id="home" className="hero">
        <div>
          <p className="eyebrow"><MapPin size={16} /> {s[`location_${lang}`]}</p>
          <h1>{s[`hero_${lang}`]}</h1>
          <p>{s[`intro_${lang}`]}</p>
          <div className="row">
            <a className="button" href="#services">{t.ourServices} <ArrowRight size={18} /></a>
            <a className="button ghost" href="#assistant">{t.askAssistant}</a>
          </div>
        </div>
        <div className="emblem"><img src="/logo" alt={s.company_name} /></div>
      </section>

      <section id="about" className="reveal">
        <h2>{t.nav.about}</h2>
        <p className="lead">{s[`about_${lang}`]}</p>
      </section>

      <section id="services" className="tint reveal">
        <h2>{t.nav.services}</h2>
        {!services.length && <p className="empty"><Briefcase /> {t.noServices}</p>}
        <div className="grid">
          {services.map((x) => (
            <a className="card link" key={x.id} href={`/services/${x.id}`}>
              <div className="thumb">{x.image_id ? <img src={`/media/${x.image_id}`} alt="" loading="lazy" /> : <Briefcase size={40} />}</div>
              <h3>{pick(x, "title", lang)}</h3>
              <p>{pick(x, "summary", lang)}</p>
              <span className="more">{t.learnMore} <ArrowRight size={16} /></span>
            </a>
          ))}
        </div>
      </section>

      <section id="projects" className="reveal">
        <h2>{t.nav.projects}</h2>
        {!projects.length && <p className="empty"><Images /> {t.noProjects}</p>}
        <div className="grid">
          {projects.map((p) => (
            <a className="card link" key={p.id} href={`/projects/${p.id}`}>
              <div className="thumb">
                {!p.cover ? <Images size={40} /> : p.cover_type.startsWith("video/")
                  ? <video src={`/media/${p.cover}#t=0.1`} muted playsInline preload="metadata" />
                  : <img src={`/media/${p.cover}`} alt="" loading="lazy" />}
              </div>
              <h3>{pick(p, "title", lang)}</h3>
              {p.completed_on && <small>{t.completed}: {p.completed_on}</small>}
              <span className="more">{t.viewProject} <ArrowRight size={16} /></span>
            </a>
          ))}
        </div>
      </section>

      <section id="assistant" className="dark reveal">
        <h2>{t.nav.assistant}</h2>
        <Chat t={t} />
      </section>

      <section id="contact" className="reveal">
        <h2>{t.nav.contact}</h2>
        <div className="split">
          <div>
            <p className="eyebrow"><MapPin size={16} /> {t.office}: {s[`location_${lang}`]}</p>
            <div className="contacts">
              {contacts.map(([href, label, value, icon, cls]) => (
                <a key={cls} className={`contact ${cls}`} href={href} {...(cls === "wa" && { target: "_blank", rel: "noreferrer" })}>
                  {icon}<span><strong>{label}</strong><small>{value}</small></span>
                </a>
              ))}
            </div>
          </div>
          <RequestForm t={t} services={services.map((x) => pick(x, "title", lang))} />
        </div>
      </section>

      <section id="community" className="community reveal">
        <WhatsAppIcon size={48} />
        <h2>{t.community}</h2>
        <p>{t.communityText}</p>
        {s.whatsapp_group
          ? <a className="button" href={s.whatsapp_group} target="_blank" rel="noreferrer">{t.joinGroup}</a>
          : <><button className="button" disabled>{t.joinGroup}</button><small>{t.noGroup}</small></>}
      </section>

      <a className="float" href={l.whatsapp} target="_blank" rel="noreferrer" aria-label="WhatsApp"><WhatsAppIcon size={28} /></a>
    </Shell>
  );
}
