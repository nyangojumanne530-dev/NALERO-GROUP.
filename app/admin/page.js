import { redirect } from "next/navigation";
import Dashboard from "@/components/Dashboard";
import { currentAdmin } from "@/lib/auth";
import { getT } from "@/lib/i18n";

export const metadata = { title: "Admin · NALERO", robots: "noindex" };

export default async function Admin() {
  const admin = await currentAdmin();
  if (!admin) redirect("/admin/login");
  const { lang } = await getT();
  return <Dashboard admin={admin} lang={lang} />;
}
