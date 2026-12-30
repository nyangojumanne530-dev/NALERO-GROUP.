import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import Shell from "@/components/Shell";
import { one, query } from "@/lib/db";
import { getT } from "@/lib/i18n";
import { pick } from "@/lib/dict";

export default async function Project({ params }) {
  const { id } = await params;
  const p = /^\d{1,9}$/.test(id) && (await one("SELECT * FROM projects WHERE id = $1 AND published", [id]));
  if (!p) notFound();
  const { t, lang } = await getT();
  const media = await query("SELECT id, content_type FROM media WHERE id = ANY($1) ORDER BY array_position($1, id)", [p.media_ids]);
  return (
    <Shell>
      <article className="detail">
        <a className="back" href="/#projects"><ArrowLeft size={16} /> {t.back}</a>
        <h1>{pick(p, "title", lang)}</h1>
        {p.completed_on && <p className="eyebrow">{t.completed}: {p.completed_on}</p>}
        <p className="prose">{pick(p, "body", lang)}</p>
        <div className="gallery">
          {media.map((m) => m.content_type.startsWith("video/")
            ? <video key={m.id} src={`/media/${m.id}`} controls playsInline preload="metadata" />
            : <a key={m.id} href={`/media/${m.id}`} target="_blank"><img src={`/media/${m.id}`} alt={pick(p, "title", lang)} loading="lazy" /></a>)}
        </div>
      </article>
    </Shell>
  );
}
