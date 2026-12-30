import { redirect } from "next/navigation";
import AuthForm from "@/components/AuthForm";
import { currentAdmin } from "@/lib/auth";
import { one } from "@/lib/db";
import { getLang } from "@/lib/i18n";

export const metadata = { title: "Sign in · NALERO", robots: "noindex" };

export default async function Login() {
  if (await currentAdmin()) redirect("/admin");
  if (!(await one("SELECT 1 FROM admins LIMIT 1"))) redirect("/admin/setup");
  return <AuthForm lang={await getLang()} />;
}
