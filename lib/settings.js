import { query } from "./db";

// Verified company details. The General Admin can change any of them in the dashboard.
export const DEFAULTS = {
  company_name: "NALERO COMPANY LIMITED",
  location_sw: "Ubungo, Dar es Salaam, Tanzania",
  location_en: "Ubungo, Dar es Salaam, Tanzania",
  phone: "+255 616 489 763",
  whatsapp: "+255 662 847 486",
  email: "Nalerogroup@gmail.com",
  whatsapp_group: "",
  hero_sw: "Karibu NALERO COMPANY LIMITED",
  hero_en: "Welcome to NALERO COMPANY LIMITED",
  intro_sw: "Tazama huduma zetu, kazi tulizokamilisha, au uliza msaidizi wetu wa AI.",
  intro_en: "Explore our services and completed work, or ask our AI assistant.",
  about_sw: "NALERO COMPANY LIMITED ina ofisi Ubungo, Dar es Salaam, Tanzania.",
  about_en: "NALERO COMPANY LIMITED has its office in Ubungo, Dar es Salaam, Tanzania.",
  announcement: "HERI YA CHRISTMAS NA MWAKA MPYA",
  festive: "on",
  logo_id: "",
};

export async function getSettings() {
  const rows = await query("SELECT key, value FROM settings");
  return { ...DEFAULTS, ...Object.fromEntries(rows.map((r) => [r.key, r.value])) };
}

const digits = (v) => v.replace(/\D/g, "");

export const links = (s) => ({
  call: `tel:+${digits(s.phone)}`,
  whatsapp: `https://wa.me/${digits(s.whatsapp)}`,
  email: `mailto:${s.email}`,
});
