import { getT } from "@/lib/i18n";

export default async function NotFound() {
  const { t } = await getT();
  return (
    <div className="center">
      <p>{t.notFound}</p>
      <a className="button" href="/">{t.nav.home}</a>
    </div>
  );
}
