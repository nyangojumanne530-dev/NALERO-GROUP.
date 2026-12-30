import { notFound } from "next/navigation";
import { ArrowLeft, Phone } from "lucide-react";
import Shell from "@/components/Shell";
import WhatsAppIcon from "@/components/WhatsAppIcon";
import { one } from "@/lib/db";
import { getSettings, links } from "@/lib/settings";
import { getT } from "@/lib/i18n";
import { pick } from "@/lib/dict";

export default async function Service({ params }) {
  const { id } = await params;
  const x = /^\d{1,9}$/.test(id) && (await one("SELECT * FROM services WHERE id = $1 AND published", [id]));
  if (!x) notFound();
  const [s, { t, lang }] = await Promise.all([getSettings(), getT()]);
  const l = links(s);
  return (
    <Shell>
      <article className="detail">
        <a className="back" href="/#services"><ArrowLeft size={16} /> {t.back}</a>
        <h1>{pick(x, "title", lang)}</h1>
        {x.image_id && <img className="wide" src={`/media/${x.image_id}`} alt="" />}
        <p className="lead">{pick(x, "summary", lang)}</p>
        <p className="prose">{pick(x, "body", lang)}</p>
        <div className="row">
          <a className="button" href="/#contact">{t.requestTitle}</a>
          <a className="button outline" href={l.whatsapp} target="_blank" rel="noreferrer"><WhatsAppIcon size={18} /> {t.whatsapp}</a>
          <a className="button outline" href={l.call}><Phone size={18} /> {t.callNow}</a>
        </div>
      </article>
    </Shell>
  );
}
