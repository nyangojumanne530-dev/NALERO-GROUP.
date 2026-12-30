import Header from "./Header";
import Footer from "./Footer";
import Festive from "./Festive";
import Reveal from "./Reveal";
import { getSettings } from "@/lib/settings";
import { getT } from "@/lib/i18n";

export default async function Shell({ children, banner = false }) {
  const [s, { t, lang }] = await Promise.all([getSettings(), getT()]);
  return (
    <>
      {banner && s.festive === "on" && s.announcement && <Festive text={s.announcement} />}
      <Header name={s.company_name} nav={t.nav} lang={lang} />
      <main>{children}</main>
      <Footer s={s} t={t} lang={lang} />
      <Reveal />
    </>
  );
}
