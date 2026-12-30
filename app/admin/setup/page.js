import { redirect } from "next/navigation";
import AuthForm from "@/components/AuthForm";
import { one } from "@/lib/db";
import { getLang } from "@/lib/i18n";

export const metadata = { title: "Setup · NALERO", robots: "noindex" };

export default async function Setup() {
  if (await one("SELECT 1 FROM admins LIMIT 1")) redirect("/admin/login");
  return <AuthForm setup lang={await getLang()} />;
}
