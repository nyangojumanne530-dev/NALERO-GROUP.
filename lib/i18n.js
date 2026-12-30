import { cookies } from "next/headers";
import { DICT } from "./dict";

export async function getLang() {
  return (await cookies()).get("lang")?.value === "en" ? "en" : "sw";
}
export async function getT() {
  const lang = await getLang();
  return { lang, t: DICT[lang] };
}
