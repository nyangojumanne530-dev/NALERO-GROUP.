import "./globals.css";
import { getLang } from "@/lib/i18n";

export const dynamic = "force-dynamic";
export const metadata = {
  title: "NALERO COMPANY LIMITED",
  description: "NALERO COMPANY LIMITED – Ubungo, Dar es Salaam, Tanzania.",
  icons: { icon: "/logo", apple: "/logo" },
};
export const viewport = { width: "device-width", initialScale: 1, themeColor: "#0b1f3a" };

export default async function Layout({ children }) {
  return (
    <html lang={await getLang()} data-scroll-behavior="smooth">
      <body>
        {/* Loading screen: shows the logo, then fades away on its own. */}
        <div className="splash" aria-hidden="true"><img src="/logo" alt="" /><span /></div>
        {children}
      </body>
    </html>
  );
}
